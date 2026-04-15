# ML DEM Enhancement Service Documentation

**Date:** February 10, 2026  
**Component:** `server/services/demEnhancementService.js`  
**Status:** ✅ Implemented  
**Related:** Python ML Service (`server/ml-service/`)

---

## Overview

The DEM Enhancement Service is a Node.js orchestration layer that bridges the FracAdapt backend with the Python ML service for enhancing 30m resolution Digital Elevation Models (DEMs) to 10m resolution using a trained RCAN (Residual Channel Attention Network) neural network.

This service provides:
- **ML Service Integration**: HTTP communication with Python Flask ML service
- **Caching**: In-memory LRU cache for enhanced DEMs (24-hour TTL)
- **Circuit Breaker**: Automatic failure detection and service protection
- **Error Recovery**: Graceful degradation and timeout handling
- **Metrics Tracking**: Performance monitoring and success rate tracking

---

## Architecture

### Service Flow

```
Frontend Request
    ↓
Node.js Backend (server.js)
    ↓
DEMEnhancementService.enhanceAndAnalyze()
    ↓
├─→ Check Cache (MD5 bbox key)
│   └─→ Cache Hit → Return cached result
│
└─→ Cache Miss
    ↓
    DEMEnhancementService.enhanceDEM()
    ↓
    ├─→ Check Circuit Breaker
    ├─→ Save 30m DEM to temp file
    ├─→ HTTP POST to Python ML Service (port 5006)
    ├─→ Receive enhanced 10m DEM
    └─→ Cleanup temp file
    ↓
    TerrainAnalysisService.analyzeRouteComprehensive()
    ↓
    Cache Result → Return to Frontend
```

### Component Interaction

```
┌─────────────────────────────────────────────────────────────┐
│ Node.js Backend (Port 5005)                                 │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  DEMEnhancementService                                      │
│  ├─ Cache (Map)                                            │
│  ├─ Circuit Breaker                                        │
│  ├─ Metrics Tracker                                        │
│  └─ HTTP Client (axios)                                    │
│       │                                                     │
│       │ HTTP POST /enhance-dem                             │
│       ↓                                                     │
└───────┼─────────────────────────────────────────────────────┘
        │
        │ JSON: {demFilePath, header}
        │
┌───────┼─────────────────────────────────────────────────────┐
│       ↓                                                     │
│  Python ML Service (Port 5006)                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Flask App (app.py)                                        │
│  ├─ Model Loader (model_loader.py)                        │
│  │   └─ RCAN Model (15.6M parameters)                     │
│  └─ DEM Processor (dem_processor.py)                      │
│      ├─ Read ASC file                                     │
│      ├─ Preprocess (normalize)                            │
│      ├─ Enhance (model inference)                         │
│      ├─ Postprocess (denormalize)                         │
│      └─ Return enhanced grid                              │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Class: DEMEnhancementService

### Constructor

```javascript
constructor()
```

**Initializes:**
- ML service URL (default: `http://localhost:5006`)
- Timeout: 30 seconds
- In-memory cache (Map) with 24-hour TTL
- Circuit breaker (threshold: 5 failures, reset: 1 minute)
- Metrics tracking

**Environment Variables:**
- `ML_SERVICE_URL`: Python ML service endpoint (default: `http://localhost:5006`)
- `ENABLE_DEM_CACHE`: Enable/disable caching (default: `true`)

---

## Public Methods

### checkHealth()

Check if ML service is healthy and ready.

```javascript
async checkHealth()
```

**Returns:**
```javascript
{
  healthy: boolean,
  modelLoaded: boolean,
  device: string,        // "cuda" or "cpu"
  gpuAvailable: boolean,
  gpuName: string,       // e.g., "NVIDIA GeForce RTX 2070 Super"
  error?: string         // Only present if unhealthy
}
```

**Example:**
```javascript
const demService = new DEMEnhancementService();
const health = await demService.checkHealth();

if (health.healthy) {
  console.log(`ML service ready on ${health.device}`);
  if (health.gpuAvailable) {
    console.log(`GPU: ${health.gpuName}`);
  }
} else {
  console.error(`ML service unavailable: ${health.error}`);
}
```

---

### enhanceDEM()

Enhance a 30m DEM to 10m resolution using the ML model.

```javascript
async enhanceDEM(elevationData, header)
```

**Parameters:**
- `elevationData` (object): 30m elevation data with `grid` array
- `header` (object): DEM metadata (ncols, nrows, xllcorner, yllcorner, cellsize, nodata_value)

**Returns:**
```javascript
{
  success: boolean,
  enhancedDEM: {
    grid: number[][],      // 2D array (3× larger than input)
    header: object,        // Updated header with 10m cellsize
    stats: {
      min_elevation: number,
      max_elevation: number,
      mean_elevation: number,
      nan_count: number,
      nan_percent: number
    }
  },
  performance: {
    device: string,
    inference_time_seconds: number,
    total_time_seconds: number
  },
  enhancementTime: number  // Total time in milliseconds
}
```

**Throws:**
- `Error` if circuit breaker is open
- `Error` if ML service is not running (ECONNREFUSED)
- `Error` if enhancement times out (>30 seconds)
- `Error` if enhancement fails

**Example:**
```javascript
const elevationData = {
  grid: [[1234.5, 1235.2, ...], ...],
  header: {
    ncols: 720,
    nrows: 720,
    xllcorner: -119.7,
    yllcorner: 37.5,
    cellsize: 0.000277778,
    nodata_value: -32768
  }
};

try {
  const result = await demService.enhanceDEM(elevationData, elevationData.header);
  console.log(`Enhanced DEM: ${result.enhancedDEM.grid.length}×${result.enhancedDEM.grid[0].length}`);
  console.log(`Inference time: ${result.performance.inference_time_seconds}s`);
} catch (error) {
  console.error(`Enhancement failed: ${error.message}`);
}
```

---

### enhanceAndAnalyze()

Full pipeline: enhance DEM + run terrain analysis.

```javascript
async enhanceAndAnalyze(route, elevationData, vehicleData, terrainAnalysisService, userId = 'anonymous')
```

**Parameters:**
- `route` (object): Route data from OpenRouteService
- `elevationData` (object): 30m elevation data
- `vehicleData` (object): Vehicle information for analysis
- `terrainAnalysisService` (object): Instance of TerrainAnalysisService
- `userId` (string): User ID for logging (optional)

**Returns:**
```javascript
{
  success: boolean,
  source: string,        // "cache" or "ml-enhanced"
  cacheHit: boolean,
  data: {
    analysis10m: object,   // Full terrain analysis result
    enhancement: {
      device: string,
      inferenceTime: number,
      totalEnhancementTime: number,
      totalTime: number
    },
    stats: {
      min_elevation: number,
      max_elevation: number,
      mean_elevation: number,
      nan_count: number,
      nan_percent: number
    }
  }
}
```

**Example:**
```javascript
const result = await demService.enhanceAndAnalyze(
  route,
  elevationData30m,
  vehicleData,
  terrainAnalysisService,
  'user123'
);

if (result.cacheHit) {
  console.log('Using cached enhanced DEM');
} else {
  console.log(`Enhanced in ${result.data.enhancement.totalTime}s`);
}

const analysis = result.data.analysis10m;
console.log(`Avg slope: ${analysis.slopeMetrics.avgSlope}°`);
```

---

### getMetrics()

Get service performance metrics.

```javascript
getMetrics()
```

**Returns:**
```javascript
{
  totalRequests: number,
  successfulRequests: number,
  failedRequests: number,
  successRate: string,           // Percentage
  cacheHits: number,
  cacheMisses: number,
  cacheHitRate: string,          // Percentage
  cacheSize: number,
  averageEnhancementTime: string, // Seconds
  circuitBreakerStatus: string,  // "open" or "closed"
  circuitBreakerFailures: number
}
```

**Example:**
```javascript
const metrics = demService.getMetrics();
console.log(`Success rate: ${metrics.successRate}%`);
console.log(`Cache hit rate: ${metrics.cacheHitRate}%`);
console.log(`Avg enhancement time: ${metrics.averageEnhancementTime}s`);
```

---

### clearCache()

Clear all cached enhanced DEMs.

```javascript
clearCache()
```

**Example:**
```javascript
demService.clearCache();
console.log('Cache cleared');
```

---

## Internal Methods

### isCircuitOpen()

Check if circuit breaker is open (service unavailable).

```javascript
isCircuitOpen()
```

**Returns:** `boolean`

**Logic:**
- Opens after 5 consecutive failures
- Resets after 1 minute of no requests
- Prevents cascading failures

---

### recordFailure()

Record a failure and update circuit breaker state.

```javascript
recordFailure()
```

---

### recordSuccess()

Record a success and decrement circuit breaker failure count.

```javascript
recordSuccess()
```

---

### generateCacheKey()

Generate MD5 hash from bounding box coordinates.

```javascript
generateCacheKey(bbox)
```

**Parameters:**
- `bbox` (object): `{minLat, maxLat, minLng, maxLng}`

**Returns:** `string` (MD5 hash)

---

### getCached()

Retrieve cached enhanced DEM if available and not expired.

```javascript
getCached(cacheKey)
```

**Returns:** `object | null`

---

### setCached()

Store enhanced DEM in cache with LRU eviction.

```javascript
setCached(cacheKey, data)
```

---

### saveDEMToTempFile()

Save DEM data to temporary ASC file for ML service.

```javascript
async saveDEMToTempFile(elevationData, header)
```

**Returns:** `string` (file path)

**Location:** `temp/dem_30m_{timestamp}.asc`

---

### cleanupTempFile()

Delete temporary DEM file.

```javascript
async cleanupTempFile(filePath)
```

---

## Error Handling

### Error Types

1. **Circuit Breaker Open**
   ```
   Error: ML service circuit breaker is open. Service temporarily unavailable.
   ```
   - **Cause:** 5+ consecutive failures
   - **Recovery:** Wait 1 minute for automatic reset

2. **Service Not Running**
   ```
   Error: ML service is not running. Please start the Python ML service on port 5006.
   ```
   - **Cause:** Python ML service not started
   - **Recovery:** Start ML service: `cd server/ml-service && python app.py`

3. **Timeout**
   ```
   Error: Enhancement timeout (>30 seconds). Try a smaller area or check GPU availability.
   ```
   - **Cause:** Enhancement took >30 seconds
   - **Recovery:** Reduce DEM size or use GPU

4. **Enhancement Failed**
   ```
   Error: ML enhancement failed: {specific error}
   ```
   - **Cause:** Various (NaN values, model error, etc.)
   - **Recovery:** Check ML service logs

---

## Caching Strategy

### Cache Key Generation

```javascript
const bbox = {
  minLat: 37.5,
  maxLat: 37.7,
  minLng: -119.7,
  maxLng: -119.5
};

const cacheKey = generateCacheKey(bbox);
// Result: "a3f2c1b4d5e6f7g8h9i0j1k2l3m4n5o6"
```

### Cache Behavior

- **TTL:** 24 hours
- **Max Size:** 100 DEMs (~500MB)
- **Eviction:** LRU (Least Recently Used)
- **Key:** MD5 hash of bbox coordinates

### Cache Hit Example

```
Request 1: bbox={37.5, 37.7, -119.7, -119.5}
  → Cache miss → Enhance DEM (3.2s) → Cache result

Request 2: Same bbox
  → Cache hit → Return cached result (0.1s)
```

---

## Circuit Breaker

### Purpose

Prevent cascading failures when ML service is down.

### Behavior

```
Failure 1: Record failure (count: 1)
Failure 2: Record failure (count: 2)
...
Failure 5: Circuit opens → All requests fail immediately
Wait 60 seconds
First request after 60s: Circuit closes → Try again
```

### Configuration

```javascript
circuitBreaker: {
  failures: 0,
  lastFailureTime: null,
  threshold: 5,        // Open after 5 failures
  resetTimeout: 60000  // Reset after 1 minute
}
```

---

## Performance

### Timing Breakdown

**GPU (NVIDIA RTX 2070 Super):**
```
Save temp file:        50ms
HTTP request:          100ms
ML inference:          3000ms
HTTP response:         100ms
Cleanup:               50ms
Terrain analysis:      500ms
─────────────────────────────
Total:                 3800ms (3.8s)
```

**CPU (Intel i7):**
```
Save temp file:        50ms
HTTP request:          100ms
ML inference:          180000ms (3 minutes)
HTTP response:         100ms
Cleanup:               50ms
Terrain analysis:      500ms
─────────────────────────────
Total:                 180800ms (3 minutes)
```

**Cached:**
```
Cache lookup:          1ms
Return result:         100ms
─────────────────────────────
Total:                 101ms (0.1s)
```

---

## Integration Example

### Backend Endpoint

```javascript
// server.js
const DEMEnhancementService = require('./server/services/demEnhancementService');
const demService = new DEMEnhancementService();

app.post('/api/v1/terrain/enhance-and-analyze', async (req, res) => {
  try {
    const { route, elevationData, vehicleData } = req.body;
    
    // Check ML service health
    const health = await demService.checkHealth();
    if (!health.healthy) {
      return res.status(503).json({
        success: false,
        error: 'ML service unavailable',
        message: health.error
      });
    }
    
    // Enhance and analyze
    const result = await demService.enhanceAndAnalyze(
      route,
      elevationData,
      vehicleData,
      terrainAnalysisService,
      req.user?.id || 'anonymous'
    );
    
    res.json(result);
    
  } catch (error) {
    console.error('Enhancement failed:', error);
    res.status(500).json({
      success: false,
      error: 'Enhancement failed',
      message: error.message
    });
  }
});
```

---

## Monitoring & Metrics

### Metrics Endpoint

```javascript
app.get('/api/v1/ml/metrics', (req, res) => {
  const metrics = demService.getMetrics();
  res.json(metrics);
});
```

### Example Response

```json
{
  "totalRequests": 42,
  "successfulRequests": 40,
  "failedRequests": 2,
  "successRate": "95.24",
  "cacheHits": 15,
  "cacheMisses": 25,
  "cacheHitRate": "37.50",
  "cacheSize": 25,
  "averageEnhancementTime": "3.45",
  "circuitBreakerStatus": "closed",
  "circuitBreakerFailures": 0
}
```

---

## Troubleshooting

### Issue: ML service not responding

**Symptoms:**
```
Error: ML service is not running. Please start the Python ML service on port 5006.
```

**Solution:**
```bash
cd server/ml-service
python app.py
```

**Verify:**
```bash
curl http://localhost:5006/health
```

---

### Issue: Enhancement timeout

**Symptoms:**
```
Error: Enhancement timeout (>30 seconds). Try a smaller area or check GPU availability.
```

**Solutions:**
1. Reduce DEM size (limit route area)
2. Use GPU instead of CPU
3. Increase timeout in constructor:
   ```javascript
   this.timeout = 60000; // 60 seconds
   ```

---

### Issue: Circuit breaker open

**Symptoms:**
```
Error: ML service circuit breaker is open. Service temporarily unavailable.
```

**Solutions:**
1. Wait 1 minute for automatic reset
2. Fix underlying ML service issue
3. Restart ML service
4. Clear circuit breaker manually:
   ```javascript
   demService.circuitBreaker.failures = 0;
   demService.circuitBreaker.lastFailureTime = null;
   ```

---

### Issue: High memory usage

**Symptoms:**
- Cache size growing indefinitely
- Memory warnings

**Solutions:**
1. Reduce max cache size:
   ```javascript
   this.maxCacheSize = 50; // Default: 100
   ```
2. Clear cache periodically:
   ```javascript
   setInterval(() => {
     demService.clearCache();
   }, 3600000); // Every hour
   ```
3. Disable caching:
   ```
   ENABLE_DEM_CACHE=false
   ```

---

## Testing

### Unit Tests

```javascript
const DEMEnhancementService = require('./demEnhancementService');

describe('DEMEnhancementService', () => {
  let service;
  
  beforeEach(() => {
    service = new DEMEnhancementService();
  });
  
  test('should check ML service health', async () => {
    const health = await service.checkHealth();
    expect(health).toHaveProperty('healthy');
    expect(health).toHaveProperty('modelLoaded');
  });
  
  test('should generate consistent cache keys', () => {
    const bbox = { minLat: 37.5, maxLat: 37.7, minLng: -119.7, maxLng: -119.5 };
    const key1 = service.generateCacheKey(bbox);
    const key2 = service.generateCacheKey(bbox);
    expect(key1).toBe(key2);
  });
  
  test('should open circuit breaker after 5 failures', () => {
    for (let i = 0; i < 5; i++) {
      service.recordFailure();
    }
    expect(service.isCircuitOpen()).toBe(true);
  });
});
```

---

## Related Documentation

- **Python ML Service:** `server/ml-service/README.md`
- **ML Model Test Results:** `Reports/00_ML_MODEL_TEST_RESULTS_SUMMARY.md`
- **Requirements:** `.kiro/specs/ml-dem-enhancement/requirements.md`
- **Coordinate Densification:** `docs/COORDINATE_DENSIFICATION_IMPLEMENTATION_FEB_2026.md`

---

## Future Enhancements

1. **Redis Cache**: Replace in-memory cache with Redis for distributed caching
2. **Queue System**: Background processing with job queue (Bull, RabbitMQ)
3. **Multiple ML Services**: Load balancing across multiple GPU servers
4. **Adaptive Timeout**: Dynamic timeout based on DEM size
5. **Compression**: Compress cached DEMs to reduce memory usage
6. **Metrics Dashboard**: Real-time monitoring UI
7. **A/B Testing**: Compare different ML models

---

## Changelog

### February 10, 2026 - Initial Implementation
- Created `DEMEnhancementService` class
- Implemented caching with LRU eviction
- Added circuit breaker pattern
- Integrated with Python ML service
- Added metrics tracking
- Implemented error handling and recovery
