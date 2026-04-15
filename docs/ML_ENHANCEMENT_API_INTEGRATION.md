# ML Enhancement API Integration

**Date:** February 10, 2026  
**Status:** ✅ Complete - Frontend client implemented

## Overview

A new frontend API client (`mlEnhancementAPI.js`) has been created to integrate with the Python ML service for DEM (Digital Elevation Model) enhancement. This client provides three main functions for communicating with the ML enhancement microservice.

## What Changed

### New File Created
- **Location:** `client/src/utils/mlEnhancementAPI.js`
- **Purpose:** Frontend API client for ML DEM enhancement service
- **Size:** 133 lines
- **Dependencies:** `axios` (via `./axiosConfig`)

### API Functions Implemented

#### 1. `checkMLServiceHealth()`
**Purpose:** Check if the Python ML service is running and healthy

**Endpoint:** `GET /api/v1/ml-service/health`

**Returns:**
```javascript
{
  success: true,
  healthy: true,
  // ... other health metrics
}
```

**Error Handling:** Returns `{ success: false, healthy: false, error: message }` on failure

#### 2. `enhanceAndAnalyze(route, elevationData, vehicleData)`
**Purpose:** Main function to enhance 30m DEM to 10m using ML model and analyze the route

**Endpoint:** `POST /api/v1/terrain/enhance-and-analyze`

**Parameters:**
- `route` - Route geometry and metadata
- `elevationData` - 30m elevation grid data
- `vehicleData` - Vehicle specifications for analysis

**Request Configuration:**
- Timeout: 35 seconds (ML service has 30s internal timeout)
- Headers: `X-API-Key`, `Content-Type: application/json`

**Returns:**
```javascript
{
  success: true,
  source: 'ml-enhanced',
  cacheHit: false,
  // ... enhanced terrain analysis results
}
```

**Error Handling:**
- **503 Service Unavailable:** ML service not running
- **504 Gateway Timeout:** Enhancement took too long (GPU issue or large area)
- **429 Rate Limit:** Too many requests
- **Other errors:** Generic failure with fallback availability flag

#### 3. `getMLServiceMetrics()`
**Purpose:** Retrieve ML service performance metrics

**Endpoint:** `GET /api/v1/ml-service/metrics`

**Returns:**
```javascript
{
  success: true,
  // ... service metrics (cache hits, processing times, etc.)
}
```

## Architecture Impact

### Frontend Layer
- **New utility module:** `mlEnhancementAPI.js` joins existing terrain utilities
- **Axios integration:** Uses centralized axios configuration for consistent error handling
- **API key authentication:** All requests include `X-API-Key` header

### Backend Integration Points
The client expects these backend endpoints to exist:
1. `/api/v1/ml-service/health` - Health check endpoint
2. `/api/v1/terrain/enhance-and-analyze` - Main enhancement endpoint
3. `/api/v1/ml-service/metrics` - Metrics endpoint

### Python ML Service
The client communicates with a separate Python microservice that:
- Runs RCAN (Residual Channel Attention Network) model
- Enhances 30m DEM to 10m resolution (3× upscaling)
- Uses GPU acceleration (CUDA) when available
- Has 30-second timeout for inference

## Error Handling Strategy

### User-Friendly Messages
The client translates technical errors into actionable user messages:

| Status Code | User Message | Can Retry |
|-------------|--------------|-----------|
| 503 | "ML service is unavailable. Please ensure the Python ML service is running." | Yes |
| 504 | "Enhancement timeout. Try a smaller area or check GPU availability." | Yes |
| 429 | "Rate limit exceeded. Please wait before trying again." | No |
| Other | Custom message from backend or generic failure | Yes |

### Fallback Availability
The client checks for `fallback_available` flag in error responses to inform users if 30m analysis is still possible when ML enhancement fails.

## Console Logging

The client includes comprehensive console logging for debugging:

```javascript
console.log('🔬 Requesting ML enhancement...');
console.log('   Route distance:', (route.distance / 1000).toFixed(1), 'km');
console.log('✅ ML enhancement successful');
console.log('   Source:', response.data.source);
console.log('   Cache hit:', response.data.cacheHit);
```

## Configuration

### Environment Variables
- `REACT_APP_API_KEY` - API key for backend authentication (defaults to `demo_key_fracadapt_phase1_2024`)

### Timeout Configuration
- **Client timeout:** 35 seconds
- **ML service timeout:** 30 seconds (internal)
- **Buffer:** 5 seconds for network overhead

## Usage Example

```javascript
import { checkMLServiceHealth, enhanceAndAnalyze } from './utils/mlEnhancementAPI';

// Check if ML service is available
const health = await checkMLServiceHealth();
if (!health.healthy) {
  console.warn('ML service unavailable, using 30m DEM');
  return;
}

// Enhance and analyze route
const result = await enhanceAndAnalyze(route, elevationData, vehicleData);
if (result.success) {
  // Use enhanced terrain analysis
  displayEnhancedResults(result);
} else {
  // Fall back to 30m analysis
  console.error(result.message);
  displayFallbackResults();
}
```

## Documentation Updates Needed

### 1. README.md
**Section:** Technology Stack → ML Enhancement Service

**Current content:**
```markdown
### **ML Enhancement Service** ⭐ NEW
- **Python 3.8+** - ML service runtime
- **Flask 2.3.0** - Lightweight web framework for ML API
- **PyTorch 2.0+** - Deep learning framework for RCAN model
- **NumPy 1.24+** - Numerical computing for DEM processing
- **CUDA 11.8+** - GPU acceleration (optional, 60× faster than CPU)
```

**Add:**
```markdown
### **Frontend ML Integration**
- **mlEnhancementAPI.js** - Frontend client for ML service communication
- **Axios-based** - Consistent error handling and authentication
- **35s timeout** - Accommodates GPU inference time
- **Fallback support** - Graceful degradation to 30m DEM when ML unavailable
```

### 2. API Documentation (openapi.yaml)
**Add new endpoints:**
- `GET /api/v1/ml-service/health`
- `POST /api/v1/terrain/enhance-and-analyze`
- `GET /api/v1/ml-service/metrics`

### 3. Project Structure (README.md)
**Update:** `client/src/utils/` section

**Add:**
```markdown
├── utils/
│   ├── mlEnhancementAPI.js      # ML DEM enhancement client ⭐ NEW
│   ├── realTerrainAnalysisAPI.js
│   ├── routing.js
│   └── ...
```

### 4. Environment Variables (README.md)
**No changes needed** - Already uses existing `REACT_APP_API_KEY`

## Testing Recommendations

### Unit Tests
```javascript
describe('mlEnhancementAPI', () => {
  test('checkMLServiceHealth returns success when service is up', async () => {
    // Mock axios response
    // Assert success: true, healthy: true
  });
  
  test('enhanceAndAnalyze handles 503 error gracefully', async () => {
    // Mock 503 response
    // Assert error message and canRetry flag
  });
  
  test('enhanceAndAnalyze respects 35s timeout', async () => {
    // Mock slow response
    // Assert timeout error
  });
});
```

### Integration Tests
1. Test with ML service running (happy path)
2. Test with ML service stopped (503 error)
3. Test with large DEM (timeout scenario)
4. Test rate limiting (429 error)
5. Test cache hit/miss behavior

## Bug Fix: Elevation Data Not Passed to ML Service

### Issue (RESOLVED ✅)
**Date Fixed:** February 10, 2026

**Symptom:** ML enhancement failed with error:
```
❌ ML enhancement failed: Error: 30m elevation data is required for enhancement
```

**Root Cause:** The `handleEnhanceDEM` function in `TerrainIntelligence.jsx` was passing `null` for elevation data instead of the actual 30m DEM grid that was used for the original terrain analysis.

**Original Code (Incorrect):**
```javascript
// Get elevation data - we need to fetch it if not available
// The backend will fetch 30m DEM if elevationData is null
const elevationData = null; // Let backend fetch full 30m DEM
```

**Fixed Code:**
```javascript
// Get elevation data from the route analysis
// The backend needs the 30m DEM data that was used for the original analysis
const elevationData = selectedAnalysis.elevationData || selectedAnalysis.rawElevationData;

if (!elevationData) {
  throw new Error('No elevation data available. Please re-analyze the route.');
}

console.log('   Elevation data:', elevationData.source || 'unknown source');
console.log('   Grid size:', elevationData.grid?.length, 'x', elevationData.grid?.[0]?.length);
```

**Impact:**
- ML enhancement now receives the 30m DEM grid data it needs
- Backend no longer needs to re-fetch elevation data (faster, more efficient)
- Ensures consistency between 30m analysis and 10m enhancement (same source data)
- Added validation to catch missing elevation data early with clear error message

**Files Changed:**
- `client/src/components/TerrainIntelligence.jsx` (lines 1562-1571)

**Testing:**
After this fix, the ML enhancement flow should work as follows:
1. User analyzes route → 30m DEM fetched and stored in `selectedAnalysis.elevationData`
2. User clicks "Enhance to 10m" → Frontend passes stored 30m DEM to backend
3. Backend forwards 30m DEM to Python ML service
4. ML service enhances 30m → 10m and returns enhanced grid
5. Backend analyzes route with 10m DEM and returns comparison

### Remaining Known Issues

#### Issue: Model Training Configuration
**Symptom:** Model trained without `res_scale=0.1` parameter

**Warning in logs:**
```
⚠️  WARNING: Model trained without res_scale=0.1
   Output may contain NaN values due to numerical instability
```

**Impact:** 
- Model may produce NaN values in some scenarios (numerical instability)
- Current test data works fine, but edge cases may fail

**Next Steps:**
1. Monitor for NaN values in production usage
2. Consider retraining ML model with `res_scale=0.1` for production use
3. Add NaN detection and fallback in backend if needed

## Related Files

### Frontend
- `client/src/utils/mlEnhancementAPI.js` - This new file
- `client/src/utils/axiosConfig.js` - Shared axios configuration
- `client/src/components/TerrainIntelligence.jsx` - Will use this API

### Backend (Expected)
- `server/routes/mlService.js` - ML service routes (to be created)
- `server/services/demEnhancementService.js` - ML service integration (to be created)
- `server.js` - Route registration

### Python ML Service
- `ml-service/server.py` - Flask API server
- `ml-service/enhance_dem_simple.py` - DEM enhancement logic
- `ml-service/models.py` - RCAN model architecture
- `RCAN-SR/best_model.pth` - Trained model weights

## Performance Considerations

### Timeout Strategy
- **35s client timeout** allows for:
  - Network latency (1-2s)
  - ML inference (2-25s depending on GPU/CPU)
  - Backend processing (1-5s)
  - Buffer for variability (5s)

### Caching
- Backend should implement caching for enhanced DEMs
- Cache key: Route bounding box + resolution
- Reduces repeated ML inference for same area

### Rate Limiting
- ML inference is computationally expensive
- Consider implementing rate limits:
  - Per user: 10 requests/hour
  - Per IP: 20 requests/hour
  - Global: 100 requests/hour

## Security Considerations

### API Key Authentication
- All requests include `X-API-Key` header
- Uses same authentication as other terrain endpoints
- No additional security layer needed

### Input Validation
- Backend must validate:
  - Route geometry (valid coordinates)
  - Elevation data format (AAIGrid)
  - Vehicle data structure
  - Bounding box size (prevent abuse)

### Error Information Disclosure
- Error messages are user-friendly but not overly technical
- No stack traces or internal paths exposed
- Generic "Enhancement failed" for unexpected errors

## Future Enhancements

### 1. Progress Indicators
Add WebSocket support for real-time progress updates during long ML inference

### 2. Batch Processing
Allow multiple routes to be enhanced in a single request

### 3. Quality Metrics
Return enhancement quality metrics (PSNR, SSIM) for validation

### 4. Model Selection
Allow users to choose between different ML models (fast/accurate)

### 5. Partial Enhancement
Enhance only critical route segments instead of entire bounding box

## Conclusion

The `mlEnhancementAPI.js` client provides a clean, well-documented interface for ML DEM enhancement. It follows FracAdapt's existing patterns for API communication, error handling, and authentication. The main remaining work is:

1. Implement backend endpoints (`/api/v1/ml-service/*`)
2. Integrate Python ML service with backend
3. Fix route analysis compatibility with ML-enhanced DEMs
4. Update API documentation (openapi.yaml)
5. Add comprehensive error handling and logging
6. Implement caching strategy for enhanced DEMs

Once these are complete, the frontend can seamlessly request ML-enhanced terrain analysis for improved accuracy in mission planning.
