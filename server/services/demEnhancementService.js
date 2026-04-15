/**
 * DEM Enhancement Service
 * Orchestrates ML-based DEM enhancement from 30m to 10m resolution
 * 
 * This service acts as a bridge between the Node.js backend and Python ML service,
 * handling caching, error recovery, and integration with terrain analysis.
 */

const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class DEMEnhancementService {
  constructor() {
    // ML service configuration
    this.mlServiceUrl = process.env.ML_SERVICE_URL || 'http://localhost:5006';
    this.timeout = 300000; // 300 seconds (5 minutes) - large grids take 230s+ on CPU
    
    // Cache configuration (in-memory)
    this.cache = new Map();
    this.cacheEnabled = process.env.ENABLE_DEM_CACHE !== 'false';
    this.cacheTTL = 24 * 60 * 60 * 1000; // 24 hours
    this.maxCacheSize = 100; // Maximum 100 cached DEMs
    
    // Metrics
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      cacheHits: 0,
      cacheMisses: 0,
      totalEnhancementTime: 0
    };
    
    // Circuit breaker
    this.circuitBreaker = {
      failures: 0,
      lastFailureTime: null,
      threshold: 5, // Open circuit after 5 failures
      resetTimeout: 60000 // Reset after 1 minute
    };
    
    console.log('🔧 DEM Enhancement Service initialized');
    console.log(`   ML Service URL: ${this.mlServiceUrl}`);
    console.log(`   Cache enabled: ${this.cacheEnabled}`);
    console.log(`   Timeout: ${this.timeout}ms`);
  }

  /**
   * Check if ML service is healthy
   * @returns {Promise<object>} Health status
   */
  async checkHealth() {
    try {
      const response = await axios.get(`${this.mlServiceUrl}/health`, {
        timeout: 5000
      });
      
      return {
        healthy: response.data.status === 'healthy',
        modelLoaded: response.data.model_loaded,
        device: response.data.device,
        gpuAvailable: response.data.gpu_available,
        gpuName: response.data.gpu_name
      };
    } catch (error) {
      console.error('❌ ML service health check failed:', error.message);
      return {
        healthy: false,
        error: error.message
      };
    }
  }

  /**
   * Check circuit breaker status
   * @returns {boolean} True if circuit is open (service unavailable)
   */
  isCircuitOpen() {
    if (this.circuitBreaker.failures >= this.circuitBreaker.threshold) {
      const timeSinceLastFailure = Date.now() - this.circuitBreaker.lastFailureTime;
      
      if (timeSinceLastFailure < this.circuitBreaker.resetTimeout) {
        return true; // Circuit still open
      } else {
        // Reset circuit breaker
        console.log('🔄 Circuit breaker reset');
        this.circuitBreaker.failures = 0;
        this.circuitBreaker.lastFailureTime = null;
        return false;
      }
    }
    
    return false;
  }

  /**
   * Record circuit breaker failure
   */
  recordFailure() {
    this.circuitBreaker.failures++;
    this.circuitBreaker.lastFailureTime = Date.now();
    
    if (this.circuitBreaker.failures >= this.circuitBreaker.threshold) {
      console.warn(`⚠️  Circuit breaker opened after ${this.circuitBreaker.failures} failures`);
    }
  }

  /**
   * Record circuit breaker success
   */
  recordSuccess() {
    if (this.circuitBreaker.failures > 0) {
      this.circuitBreaker.failures = Math.max(0, this.circuitBreaker.failures - 1);
    }
  }

  /**
   * Generate cache key from bbox coordinates or elevation data header
   * @param {object} bboxOrHeader - Bounding box {minLat, maxLat, minLng, maxLng} or elevation header
   * @returns {string} MD5 hash
   */
  generateCacheKey(bboxOrHeader) {
    let minLat, maxLat, minLng, maxLng;
    
    // Check if it's a bbox object or elevation data header
    if (bboxOrHeader.minLat !== undefined) {
      // It's a bbox object
      minLat = bboxOrHeader.minLat;
      maxLat = bboxOrHeader.maxLat;
      minLng = bboxOrHeader.minLng;
      maxLng = bboxOrHeader.maxLng;
    } else if (bboxOrHeader.xllcorner !== undefined) {
      // It's an elevation data header - calculate bbox
      minLng = bboxOrHeader.xllcorner;
      minLat = bboxOrHeader.yllcorner;
      maxLng = bboxOrHeader.xllcorner + (bboxOrHeader.ncols * bboxOrHeader.cellsize);
      maxLat = bboxOrHeader.yllcorner + (bboxOrHeader.nrows * bboxOrHeader.cellsize);
    } else {
      throw new Error('Invalid bbox or header object for cache key generation');
    }
    
    const key = `${minLat}_${maxLat}_${minLng}_${maxLng}`;
    return crypto.createHash('md5').update(key).digest('hex');
  }

  /**
   * Get cached enhanced DEM
   * @param {string} cacheKey - Cache key
   * @returns {object|null} Cached DEM or null
   */
  getCached(cacheKey) {
    if (!this.cacheEnabled) return null;
    
    const cached = this.cache.get(cacheKey);
    
    if (cached) {
      const age = Date.now() - cached.timestamp;
      
      if (age < this.cacheTTL) {
        this.metrics.cacheHits++;
        console.log(`✅ Cache hit for key: ${cacheKey} (age: ${Math.round(age / 1000)}s)`);
        return cached.data;
      } else {
        // Expired
        this.cache.delete(cacheKey);
        console.log(`🗑️  Cache expired for key: ${cacheKey}`);
      }
    }
    
    this.metrics.cacheMisses++;
    return null;
  }

  /**
   * Set cached enhanced DEM
   * @param {string} cacheKey - Cache key
   * @param {object} data - DEM data to cache
   */
  setCached(cacheKey, data) {
    if (!this.cacheEnabled) return;
    
    // Implement LRU eviction if cache is full
    if (this.cache.size >= this.maxCacheSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
      console.log(`🗑️  Cache full, evicted oldest entry`);
    }
    
    this.cache.set(cacheKey, {
      data: data,
      timestamp: Date.now()
    });
    
    console.log(`💾 Cached DEM with key: ${cacheKey} (cache size: ${this.cache.size})`);
  }

  /**
   * Save DEM data to temporary file
   * @param {Array} demGrid - 2D array of elevation values
   * @param {object} header - DEM header metadata
   * @returns {Promise<string>} Path to temporary file
   */
  async saveDEMToTempFile(demGrid, header) {
    const tempDir = path.join(__dirname, '../../temp');
    
    // Create temp directory if it doesn't exist
    try {
      await fs.mkdir(tempDir, { recursive: true });
    } catch (error) {
      // Directory already exists
    }
    
    const timestamp = Date.now();
    const tempFilePath = path.join(tempDir, `dem_30m_${timestamp}.asc`);
    
    // Write ASC file
    let content = '';
    content += `ncols ${header.ncols}\n`;
    content += `nrows ${header.nrows}\n`;
    content += `xllcorner ${header.xllcorner}\n`;
    content += `yllcorner ${header.yllcorner}\n`;
    content += `cellsize ${header.cellsize}\n`;
    content += `nodata_value ${header.nodata_value}\n`;
    
    // Write grid data
    for (let row of demGrid) {
      content += row.join(' ') + '\n';
    }
    
    await fs.writeFile(tempFilePath, content);
    
    console.log(`💾 Saved 30m DEM to temp file: ${tempFilePath}`);
    
    return tempFilePath;
  }

  /**
   * Clean up temporary file
   * @param {string} filePath - Path to file to delete
   */
  async cleanupTempFile(filePath) {
    try {
      await fs.unlink(filePath);
      console.log(`🗑️  Cleaned up temp file: ${filePath}`);
    } catch (error) {
      console.warn(`⚠️  Failed to cleanup temp file: ${error.message}`);
    }
  }

  /**
   * Enhance DEM using ML service
   * @param {Array} demGrid - 30m elevation grid (2D array)
   * @param {object} header - DEM header metadata
   * @returns {Promise<object>} Enhanced 10m DEM
   */
  async enhanceDEM(demGrid, header) {
    const startTime = Date.now();
    let tempFilePath = null;
    
    try {
      // Check circuit breaker
      if (this.isCircuitOpen()) {
        throw new Error('ML service circuit breaker is open. Service temporarily unavailable.');
      }
      
      // Save DEM to temp file (for backup/debugging)
      tempFilePath = await this.saveDEMToTempFile(demGrid, header);
      console.log(`💾 Saved 30m DEM to temp file: ${tempFilePath}`);
      
      // Call ML service with grid data (not file path - works across containers)
      console.log(`🚀 Calling ML service for enhancement...`);
      
      const response = await axios.post(
        `${this.mlServiceUrl}/enhance-dem`,
        {
          demGrid: demGrid,  // Send grid array directly
          header: header
        },
        {
          timeout: this.timeout,
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );
      
      const enhancementTime = Date.now() - startTime;
      
      if (response.data.success) {
        console.log(`✅ ML enhancement successful (${enhancementTime}ms)`);
        console.log(`   Device: ${response.data.performance.device}`);
        console.log(`   Inference time: ${response.data.performance.inference_time_seconds}s`);
        
        this.recordSuccess();
        
        return {
          success: true,
          enhancedDEM: response.data.enhanced_dem,
          performance: response.data.performance,
          enhancementTime: enhancementTime
        };
      } else {
        throw new Error(response.data.message || 'Enhancement failed');
      }
      
    } catch (error) {
      this.recordFailure();
      
      if (error.code === 'ECONNREFUSED') {
        throw new Error('ML service is not running. Please start the Python ML service on port 5006.');
      } else if (error.code === 'ETIMEDOUT') {
        throw new Error('Enhancement timeout — grid too large for CPU. Try a smaller route area.');
      } else {
        throw new Error(`ML enhancement failed: ${error.message}`);
      }
      
    } finally {
      // Cleanup temp file
      if (tempFilePath) {
        await this.cleanupTempFile(tempFilePath);
      }
    }
  }

  /**
   * Full enhancement + analysis pipeline
   * Enhances 30m DEM to 10m and runs terrain analysis
   * 
   * @param {object} route - Route data from ORS
   * @param {object} elevationData - 30m elevation data
   * @param {object} vehicleData - Vehicle information
   * @param {object} terrainAnalysisService - Instance of TerrainAnalysisService
   * @param {string} userId - User ID for logging
   * @returns {Promise<object>} Comparison of 30m vs 10m analysis
   */
  async enhanceAndAnalyze(route, elevationData, vehicleData, terrainAnalysisService, userId = 'anonymous') {
    this.metrics.totalRequests++;
    const startTime = Date.now();
    
    try {
      console.log(`\n${'='.repeat(60)}`);
      console.log(`🔬 ML DEM Enhancement Request`);
      console.log(`   User: ${userId}`);
      console.log(`   Route distance: ${(route.distance / 1000).toFixed(1)}km`);
      console.log(`   30m DEM size: ${elevationData.grid.length}×${elevationData.grid[0].length}`);
      console.log(`${'='.repeat(60)}`);
      
      // Generate cache key from elevation data header
      const cacheKey = this.generateCacheKey(elevationData.header);
      
      // Check cache
      const cached = this.getCached(cacheKey);
      if (cached) {
        console.log(`✅ Using cached enhanced DEM`);
        this.metrics.successfulRequests++;
        
        return {
          success: true,
          source: 'cache',
          data: cached,
          cacheHit: true
        };
      }
      
      // Enhance DEM
      const enhancementResult = await this.enhanceDEM(elevationData.grid, elevationData.header);
      
      if (!enhancementResult.success) {
        throw new Error('Enhancement failed');
      }
      
      // Prepare enhanced elevation data for terrain analysis
      const enhanced10mData = {
        grid: enhancementResult.enhancedDEM.grid,
        header: enhancementResult.enhancedDEM.header,
        bbox: elevationData.bbox,
        source: 'ML-Enhanced-10m'
      };
      
      // Run terrain analysis with 10m DEM
      console.log(`📊 Running terrain analysis with 10m DEM...`);
      const analysis10m = await terrainAnalysisService.analyzeRouteComprehensive(
        route,
        enhanced10mData,
        null, // No bbox needed, we have elevation data
        vehicleData
      );
      
      // Also run analysis with original 30m DEM for accurate comparison
      console.log(`📊 Running terrain analysis with 30m DEM for comparison...`);
      const analysis30m = await terrainAnalysisService.analyzeRouteComprehensive(
        route,
        elevationData, // Original 30m data
        null,
        vehicleData
      );
      
      // Calculate total time
      const totalTime = Date.now() - startTime;
      
      // Prepare result
      const result = {
        analysis10m: analysis10m,
        analysis30m: analysis30m, // Include 30m analysis for comparison
        enhancement: {
          device: enhancementResult.performance.device,
          inferenceTime: enhancementResult.performance.inference_time_seconds,
          totalEnhancementTime: enhancementResult.enhancementTime / 1000,
          totalTime: totalTime / 1000
        },
        stats: enhancementResult.enhancedDEM.stats
      };
      
      // Cache result
      this.setCached(cacheKey, result);
      
      // Update metrics
      this.metrics.successfulRequests++;
      this.metrics.totalEnhancementTime += totalTime;
      
      console.log(`\n✅ Enhancement and analysis complete!`);
      console.log(`   Total time: ${(totalTime / 1000).toFixed(2)}s`);
      console.log(`   Device: ${enhancementResult.performance.device}`);
      console.log(`${'='.repeat(60)}\n`);
      
      return {
        success: true,
        source: 'ml-enhanced',
        data: result,
        cacheHit: false
      };
      
    } catch (error) {
      this.metrics.failedRequests++;
      
      console.error(`\n❌ Enhancement and analysis failed:`);
      console.error(`   Error: ${error.message}`);
      console.error(`${'='.repeat(60)}\n`);
      
      throw error;
    }
  }

  /**
   * Get service metrics
   * @returns {object} Service metrics
   */
  getMetrics() {
    const avgTime = this.metrics.successfulRequests > 0
      ? this.metrics.totalEnhancementTime / this.metrics.successfulRequests / 1000
      : 0;
    
    const cacheHitRate = (this.metrics.cacheHits + this.metrics.cacheMisses) > 0
      ? (this.metrics.cacheHits / (this.metrics.cacheHits + this.metrics.cacheMisses)) * 100
      : 0;
    
    return {
      totalRequests: this.metrics.totalRequests,
      successfulRequests: this.metrics.successfulRequests,
      failedRequests: this.metrics.failedRequests,
      successRate: this.metrics.totalRequests > 0
        ? (this.metrics.successfulRequests / this.metrics.totalRequests * 100).toFixed(2)
        : 0,
      cacheHits: this.metrics.cacheHits,
      cacheMisses: this.metrics.cacheMisses,
      cacheHitRate: cacheHitRate.toFixed(2),
      cacheSize: this.cache.size,
      averageEnhancementTime: avgTime.toFixed(2),
      circuitBreakerStatus: this.isCircuitOpen() ? 'open' : 'closed',
      circuitBreakerFailures: this.circuitBreaker.failures
    };
  }

  /**
   * Clear cache
   */
  clearCache() {
    this.cache.clear();
    console.log('🗑️  Cache cleared');
  }
}

module.exports = DEMEnhancementService;
