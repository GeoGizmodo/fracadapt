/**
 * Elevation Data Service
 * Fetches elevation data from OpenTopography SRTM API
 * Implements caching and DoD security compliance
 */

const axios = require('axios');
const crypto = require('crypto');
const quotaTracker = require('../../middleware/quotaTracker');
const Logger = require('../utils/logger');
const logger = new Logger('ElevationService');

class ElevationService {
    constructor() {
        this.cacheEnabled = process.env.ENABLE_ELEVATION_CACHE !== 'false';
        this.memoryCache = new Map();  // Simple in-memory cache for Phase I
        this.cacheDuration = 90 * 24 * 60 * 60 * 1000;  // 90 days in milliseconds
    }
    
    /**
     * Fetch elevation data with intelligent caching
     * @param {object} bbox - Bounding box {south, north, west, east}
     * @param {string} userId - User ID for audit logging
     * @param {object} routeInfo - Optional route information for capture {routeName, startLocation, destinationLocation, route}
     * @returns {Promise<object>} Elevation data with grid and metadata
     */
    async getElevationData(bbox, userId = 'anonymous', routeInfo = null) {
        // Validate bounding box
        if (!this.validateBBox(bbox)) {
            throw new Error('Invalid bounding box parameters');
        }
        
        // Generate cache key
        const cacheKey = this.generateCacheKey(bbox);
        
        // Check cache first
        if (this.cacheEnabled) {
            const cached = this.checkCache(cacheKey);
            if (cached) {
                logger.logCache('GET', cacheKey, true);
                
                // Track cache hit
                quotaTracker.trackOpenTopo(0, true);
                
                return {
                    ...cached,
                    source: 'cache',
                    cached: true
                };
            }
        }
        
        logger.logCache('GET', cacheKey, false);
        
        // Fetch from OpenTopography
        const elevationData = await this.fetchFromOpenTopography(bbox);
        
        // Store in cache
        if (this.cacheEnabled) {
            this.storeInCache(cacheKey, elevationData);
        }
        
        // Audit log
        this.logElevationFetch(userId, bbox, 'opentopography');
        
        // Auto-save DEM data to disk if route info provided
        if (routeInfo) {
            this.saveDEMToFile(elevationData, bbox, routeInfo).catch(err => {
                console.error('⚠️  Failed to save DEM to file:', err.message);
            });
        }
        
        return {
            ...elevationData,
            source: 'opentopography',
            cached: false
        };
    }
    
    /**
     * Normalize longitude to -180 to 180 range
     */
    normalizeLongitude(lng) {
        // Wrap longitude to -180 to 180 range
        while (lng > 180) lng -= 360;
        while (lng < -180) lng += 360;
        return lng;
    }
    
    /**
     * Validate and normalize bounding box parameters
     */
    validateBBox(bbox) {
        let { south, north, west, east } = bbox;
        
        // Normalize longitudes if they're out of range
        if (west < -180 || west > 180) {
            const originalWest = west;
            west = this.normalizeLongitude(west);
            logger.debug(`Normalized west longitude: ${originalWest.toFixed(2)}° → ${west.toFixed(2)}°`);
            bbox.west = west;
        }
        if (east < -180 || east > 180) {
            const originalEast = east;
            east = this.normalizeLongitude(east);
            logger.debug(`Normalized east longitude: ${originalEast.toFixed(2)}° → ${east.toFixed(2)}°`);
            bbox.east = east;
        }
        
        // Type and range validation
        if (typeof south !== 'number' || south < -90 || south > 90) return false;
        if (typeof north !== 'number' || north < -90 || north > 90) return false;
        if (typeof west !== 'number' || west < -180 || west > 180) return false;
        if (typeof east !== 'number' || east < -180 || east > 180) return false;
        
        // Logical validation
        if (north <= south) return false;
        
        // Handle dateline crossing
        if (east < west) {
            // Dateline crossing detected, this is valid
            console.log(`🌐 Dateline crossing detected: west=${west.toFixed(2)}°, east=${east.toFixed(2)}°`);
        }
        
        // Limit area to prevent abuse (max 25 degrees squared for long routes)
        // Allows routes like Kabul-Kandahar (~500km) and longer
        const area = (north - south) * Math.abs(east - west);
        if (area > 25.0) {
            console.warn(`⚠️  Bounding box too large: ${area.toFixed(2)} deg² (max 25.0)`);
            return false;
        }
        
        return true;
    }
    
    /**
     * Generate consistent cache key from bbox
     */
    generateCacheKey(bbox) {
        // Round to 2 decimal places to group similar requests
        const rounded = {
            south: Math.floor(bbox.south * 100) / 100,
            north: Math.ceil(bbox.north * 100) / 100,
            west: Math.floor(bbox.west * 100) / 100,
            east: Math.ceil(bbox.east * 100) / 100
        };
        
        const str = `${rounded.south},${rounded.north},${rounded.west},${rounded.east}`;
        return crypto.createHash('md5').update(str).digest('hex');
    }
    
    /**
     * Check memory cache
     */
    checkCache(cacheKey) {
        if (!this.memoryCache.has(cacheKey)) {
            return null;
        }
        
        const cached = this.memoryCache.get(cacheKey);
        
        // Check expiration
        const age = Date.now() - cached.timestamp;
        if (age > this.cacheDuration) {
            this.memoryCache.delete(cacheKey);
            return null;
        }
        
        return cached.data;
    }
    
    /**
     * Store in memory cache
     */
    storeInCache(cacheKey, data) {
        this.memoryCache.set(cacheKey, {
            data: data,
            timestamp: Date.now()
        });
        
        console.log(`💾 Cached elevation data: ${cacheKey} (${this.memoryCache.size} tiles cached)`);
    }
    
    /**
     * Fetch from OpenTopography API with automatic key fallback.
     * Reads OPENTOPOGRAPHY_API_KEY, OPENTOPOGRAPHY_API_KEY_2, OPENTOPOGRAPHY_API_KEY_3
     * from env and tries each in order on 401 / 429 / timeout failures.
     */
    async fetchFromOpenTopography(bbox) {
        // Collect all configured keys in priority order
        const apiKeys = [
            process.env.OPENTOPOGRAPHY_API_KEY,
            process.env.OPENTOPOGRAPHY_API_KEY_2,
            process.env.OPENTOPOGRAPHY_API_KEY_3,
        ].filter(k => k && k !== 'your_key_here');

        if (apiKeys.length === 0) {
            if (process.env.NODE_ENV !== 'production') {
                console.warn('⚠️  OpenTopography API key not configured - using lightweight approximation for development');
                return this.generateLightweightElevationApproximation(bbox);
            }
            throw new Error('❌ OpenTopography API key not configured. Please set OPENTOPOGRAPHY_API_KEY in .env file and restart the server.');
        }

        // Calculate shared values once
        const areaKm2 = this.calculateArea(bbox);

        if (!quotaTracker.canMakeRequest('opentopo', null, areaKm2)) {
            throw new Error('❌ OpenTopography API quota exceeded. Please wait before making another request or upgrade your API plan.');
        }

        const latRange = bbox.north - bbox.south;
        const lonRange = bbox.east - bbox.west;
        const approxPoints = (latRange * 111000 / 30) * (lonRange * 111000 / 30);
        if (approxPoints > 10000000) {
            throw new Error(`Bounding box too large: ~${Math.round(approxPoints / 1000000)}M points. Maximum 10M points allowed. Please reduce route length or margin.`);
        }

        let lastError;
        for (let i = 0; i < apiKeys.length; i++) {
            const keyLabel = i === 0 ? 'primary' : `backup-${i}`;
            try {
                if (i > 0) console.warn(`⚠️  Retrying elevation fetch with ${keyLabel} API key...`);
                const result = await this.tryFetchWithKey(bbox, apiKeys[i], areaKm2);
                if (i > 0) console.log(`✅ Elevation data fetched successfully using ${keyLabel} key`);
                return result;
            } catch (error) {
                lastError = error;
                const willRetry = i < apiKeys.length - 1 && this.shouldTryNextKey(error);
                console.warn(`⚠️  OpenTopography ${keyLabel} key failed: ${error.message}${willRetry ? ' — trying next key' : ''}`);
                if (!willRetry) break;
            }
        }

        throw lastError;
    }

    /**
     * Returns true for error types where a different API key might succeed.
     */
    shouldTryNextKey(error) {
        if (error.response?.status === 401) return true;  // invalid / expired key
        if (error.response?.status === 429) return true;  // rate limit on this key
        if (error.code === 'ECONNABORTED') return true;   // timeout — worth one retry
        return false;
    }

    /**
     * Single attempt to fetch elevation data with one specific API key.
     */
    async tryFetchWithKey(bbox, apiKey, areaKm2) {
        try {
            const response = await axios.get(
                'https://portal.opentopography.org/API/globaldem',
                {
                    params: {
                        demtype: 'SRTMGL1',
                        south: bbox.south,
                        north: bbox.north,
                        west: bbox.west,
                        east: bbox.east,
                        outputFormat: 'AAIGrid',
                        API_Key: apiKey
                    },
                    timeout: 60000,
                    responseType: 'text',
                    maxContentLength: 100 * 1024 * 1024,
                    maxBodyLength: 100 * 1024 * 1024
                }
            );

            const dataSize = response.data.length;
            if (dataSize > 50 * 1024 * 1024) {
                console.warn(`⚠️  Large elevation data: ${(dataSize / 1024 / 1024).toFixed(1)}MB`);
            }

            quotaTracker.trackOpenTopo(dataSize, false, areaKm2);
            return this.parseAAIGrid(response.data);

        } catch (error) {
            if (error.response?.status === 401) {
                throw new Error('API key invalid or expired (401)');
            }
            if (error.response?.status === 429) {
                throw new Error('Rate limit exceeded (429)');
            }
            if (error.message.includes('string longer than')) {
                throw new Error('Elevation data too large for this route. Please select a shorter route or smaller area.');
            }
            if (error.code === 'ECONNABORTED') {
                throw new Error('Request timed out');
            }
            throw new Error(`Failed to fetch elevation data: ${error.message}`);
        }
    }
    
    /**
     * Parse AAIGrid format from OpenTopography
     */
    parseAAIGrid(data) {
        const lines = data.toString().split('\n');
        
        // Parse header (first 6 lines)
        const header = {};
        for (let i = 0; i < 6; i++) {
            const parts = lines[i].trim().split(/\s+/);
            header[parts[0].toLowerCase()] = parseFloat(parts[1]);
        }
        
        // Parse grid data
        const grid = [];
        for (let i = 6; i < lines.length; i++) {
            if (lines[i].trim()) {
                const row = lines[i].trim().split(/\s+/).map(parseFloat);
                grid.push(row);
            }
        }
        
        return {
            header: {
                ncols: header.ncols,
                nrows: header.nrows,
                xllcorner: header.xllcorner,
                yllcorner: header.yllcorner,
                cellsize: header.cellsize,
                nodata_value: header.nodata_value
            },
            grid: grid,
            resolution_m: 30,
            source: 'SRTM-30m',
            format: 'AAIGrid'
        };
    }
    

    
    /**
     * Audit logging for DoD compliance
     */
    logElevationFetch(userId, bbox, source) {
        const area_sq_km = this.calculateArea(bbox);
        
        console.log(JSON.stringify({
            event: 'ELEVATION_FETCH',
            timestamp: new Date().toISOString(),
            user_id: userId,
            bbox: bbox,
            area_sq_km: area_sq_km.toFixed(2),
            source: source
        }));
        
        // In production: Send to CloudWatch Logs
        // For Phase I: Console logging is sufficient
    }
    
    /**
     * Calculate area in square kilometers
     */
    calculateArea(bbox) {
        const latDiff = bbox.north - bbox.south;
        const lngDiff = bbox.east - bbox.west;
        const avgLat = (bbox.north + bbox.south) / 2;
        
        const kmPerDegLat = 111.32;
        const kmPerDegLng = 111.32 * Math.cos(avgLat * Math.PI / 180);
        
        return (latDiff * kmPerDegLat) * (lngDiff * kmPerDegLng);
    }

    /**
     * Save DEM data to file system
     * @param {object} elevationData - Elevation data with grid and header
     * @param {object} bbox - Bounding box
     * @param {object} routeInfo - Route information {routeName, startLocation, destinationLocation, route}
     */
    async saveDEMToFile(elevationData, bbox, routeInfo) {
        const fs = require('fs').promises;
        const path = require('path');
        
        try {
            // Create capture folder structure
            const captureDir = path.join(__dirname, '../../dem-captures');
            await fs.mkdir(captureDir, { recursive: true });
            
            // Generate unique folder name with timestamp
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
            const safeName = (routeInfo.routeName || 'route').replace(/[^a-zA-Z0-9-_]/g, '_').slice(0, 50);
            const folderName = `${timestamp}_${safeName}`;
            const routeDir = path.join(captureDir, folderName);
            
            await fs.mkdir(routeDir, { recursive: true });
            
            // Save DEM data as JSON
            const demFile = path.join(routeDir, 'dem_30m.json');
            await fs.writeFile(demFile, JSON.stringify(elevationData, null, 2));
            
            // Convert grid to AAIGrid format (standard GIS format)
            const aaiGridContent = this.convertToAAIGrid(elevationData);
            const aaiFile = path.join(routeDir, 'dem_30m.asc');
            await fs.writeFile(aaiFile, aaiGridContent);
            
            // Save route metadata
            const metadata = {
                routeName: routeInfo.routeName || 'Unnamed Route',
                startLocation: routeInfo.startLocation || 'Unknown',
                destinationLocation: routeInfo.destinationLocation || 'Unknown',
                bbox: bbox,
                captureTimestamp: new Date().toISOString(),
                demSource: elevationData.source || 'opentopography',
                resolution: '30m',
                gridSize: {
                    rows: elevationData.header?.nrows || elevationData.grid.length,
                    cols: elevationData.header?.ncols || elevationData.grid[0]?.length || 0
                },
                route: routeInfo.route ? {
                    distance: routeInfo.route.distance,
                    duration: routeInfo.route.duration,
                    coordinateCount: routeInfo.route.coordinates?.length || 0
                } : null
            };
            
            const metadataFile = path.join(routeDir, 'metadata.json');
            await fs.writeFile(metadataFile, JSON.stringify(metadata, null, 2));
            
            // Save route coordinates if provided
            if (routeInfo.route && routeInfo.route.coordinates) {
                const routeFile = path.join(routeDir, 'route.json');
                await fs.writeFile(routeFile, JSON.stringify(routeInfo.route, null, 2));
            }
            
            // Create README
            const readme = `# DEM Capture: ${routeInfo.routeName || 'Unnamed Route'}

## Capture Information
- **Date**: ${new Date().toISOString()}
- **Route**: ${routeInfo.startLocation || 'Unknown'} → ${routeInfo.destinationLocation || 'Unknown'}
- **Resolution**: 30m SRTM
- **Source**: ${elevationData.source || 'OpenTopography'}

## Bounding Box
- South: ${bbox.south}°
- North: ${bbox.north}°
- West: ${bbox.west}°
- East: ${bbox.east}°

## Grid Size
- Rows: ${metadata.gridSize.rows}
- Columns: ${metadata.gridSize.cols}
- Total Points: ${metadata.gridSize.rows * metadata.gridSize.cols}

## Files
- \`dem_30m.json\` - DEM data in JSON format
- \`dem_30m.asc\` - DEM data in AAIGrid format (GIS compatible)
- \`metadata.json\` - Route and capture metadata
- \`route.json\` - Route coordinates and details
- \`README.md\` - This file

## Usage
The AAIGrid file (.asc) can be opened in GIS software like QGIS, ArcGIS, or GRASS GIS.
The JSON files can be used for custom analysis or ML training.
`;
            
            const readmeFile = path.join(routeDir, 'README.md');
            await fs.writeFile(readmeFile, readme);
            
            console.log(`📸 DEM data auto-saved to: ${routeDir}`);
            
        } catch (error) {
            console.error('❌ Failed to save DEM to file:', error);
            throw error;
        }
    }

    /**
     * Convert elevation data to AAIGrid format
     */
    convertToAAIGrid(elevationData) {
        const header = elevationData.header;
        const grid = elevationData.grid;
        
        let content = '';
        content += `ncols         ${header.ncols}\n`;
        content += `nrows         ${header.nrows}\n`;
        content += `xllcorner     ${header.xllcorner}\n`;
        content += `yllcorner     ${header.yllcorner}\n`;
        content += `cellsize      ${header.cellsize}\n`;
        content += `NODATA_value  ${header.nodata_value}\n`;
        
        // Add grid data
        for (let row of grid) {
            content += row.join(' ') + '\n';
        }
        
        return content;
    }

    /**
     * Generate lightweight elevation approximation for development/testing
     * Only used when API key is missing and NODE_ENV !== 'production'
     * NOT for production use
     */
    generateLightweightElevationApproximation(bbox) {
        console.log('📊 Generating lightweight elevation approximation (development only)...');
        
        const latRange = bbox.north - bbox.south;
        const lonRange = bbox.east - bbox.west;
        
        // Create small grid for fast approximation
        const rows = Math.max(3, Math.ceil(latRange * 111 / 5));  // ~5km per cell
        const cols = Math.max(3, Math.ceil(lonRange * 111 / 5));
        
        const grid = [];
        const baseElevation = 1000;
        
        for (let i = 0; i < rows; i++) {
            const row = [];
            for (let j = 0; j < cols; j++) {
                // Simple terrain model
                const elevation = baseElevation + 
                    Math.sin(i / rows * Math.PI) * 200 + 
                    Math.cos(j / cols * Math.PI) * 150;
                row.push(Math.round(elevation));
            }
            grid.push(row);
        }
        
        console.log(`✅ Lightweight approximation generated: ${rows}x${cols} grid`);
        
        return {
            grid: grid,
            header: {
                ncols: cols,
                nrows: rows,
                xllcorner: bbox.west,
                yllcorner: bbox.south,
                cellsize: 5.0,
                nodata_value: -9999
            },
            source: 'approximation',
            cached: false,
            isApproximation: true,
            warning: '⚠️  Using lightweight elevation approximation (development only). Results may be less accurate than real SRTM data.'
        };
    }
}

module.exports = new ElevationService();

