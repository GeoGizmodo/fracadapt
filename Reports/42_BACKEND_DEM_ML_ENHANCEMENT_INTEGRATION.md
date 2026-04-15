# DEM ML Enhancement Integration Spec

**Status:** Draft for Review  
**Date:** 2026-02-08  
**Type:** Backend Integration + ML Microservice

---

## 1. Overview

Integrate ML-based DEM super-resolution (30m → 10m) into FracAdapt terrain analysis pipeline as an optional enhancement feature.

**Key Principle:** Microservice architecture - ML service failure does not impact main app.

---

## 2. Architecture

```
┌─────────────────────────────────────────────────────────────┐
│ Frontend (React)                                            │
│  - User clicks "Enhance DEM" button                         │
│  - Shows loading state (30-60s)                             │
│  - Displays enhanced results in collapsible comparison      │
└────────────────────┬────────────────────────────────────────┘
                     │ HTTP
┌────────────────────▼────────────────────────────────────────┐
│ Node.js Backend (Port 5005)                                 │
│  - New endpoint: POST /api/v1/terrain/enhance-dem          │
│  - New service: demEnhancementService.js                    │
│  - Caches 10m DEMs (90 days, same as 30m)                  │
└────────────────────┬────────────────────────────────────────┘
                     │ HTTP
┌────────────────────▼────────────────────────────────────────┐
│ Python ML Microservice (Port 8000)                          │
│  - Flask/FastAPI server                                     │
│  - Endpoint: POST /enhance-dem                              │
│  - Uses inference_v2.py + RCAN model                        │
│  - GPU support (CUDA) for local testing                     │
│  - CPU fallback for AWS deployment                          │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. User Flow

### Current Flow (30m DEM):
1. User enters address → Route calculated
2. Backend fetches 30m SRTM from OpenTopography
3. Terrain analysis with 30m data → Results displayed

### Enhanced Flow (10m DEM):
1. User enters address → Route calculated → 30m results shown
2. **User clicks "Enhance DEM" button**
3. Loading indicator (30-60s)
4. Backend sends cached 30m DEM to ML service
5. ML service returns 10m enhanced DEM
6. Backend recalculates terrain analysis with 10m data
7. Enhanced results displayed in collapsible comparison UI

---

## 4. Components to Create

### 4.1 Python ML Microservice
**Location:** `ml-service/`

**Files:**
- `server.py` - Flask/FastAPI server
- `requirements.txt` - Python dependencies
- `config.py` - Configuration (GPU/CPU, model path)

**Endpoint:**
```python
POST /enhance-dem
Input: {
  "dem_data": "AAIGrid format string",
  "bbox": { south, north, west, east },
  "metadata": { cellsize, nodata_value, ... }
}
Output: {
  "enhanced_dem": "AAIGrid format string (10m)",
  "metadata": { cellsize, resolution_m, ... },
  "processing_time_ms": 45000
}
```

**Model Path:** `RCAN-SR/best_model.pth`

### 4.2 Node.js Backend Service
**Location:** `server/services/demEnhancementService.js`

**Functions:**
- `enhanceDEM(demData, bbox)` - Calls ML service
- `getCachedEnhancedDEM(cacheKey)` - Check cache
- `cacheEnhancedDEM(cacheKey, data)` - Store in cache

**Cache Strategy:** Same as elevationService (in-memory, 90 days)

### 4.3 Backend API Endpoint
**Location:** `server.js`

**New Endpoint:**
```javascript
POST /api/v1/terrain/enhance-dem
Body: {
  route: { coordinates, distance, ... },
  bbox: { south, north, west, east },
  vehicleData: { ... }
}
Response: {
  success: true,
  data: { enhanced terrain analysis with 10m DEM },
  resolution: "10m",
  processing_time_ms: 45000
}
```

### 4.4 Frontend Integration
**Location:** `client/src/components/TerrainIntelligence.jsx`

**Changes:**
- Add "Enhance DEM" button (disabled until 30m analysis complete)
- Add loading state with progress indicator
- Call new API endpoint
- Update RouteAnalysisCard with enhanced data

**Location:** `client/src/components/RouteAnalysisCard.jsx`

**Changes:**
- Add resolution indicator badge (30m vs 10m)
- Add collapsible comparison section (Option C)
- Highlight improved metrics (slope, roughness, wear rates)

---

## 5. UI Design - Collapsible Comparison (Option C)

### Default View (10m Enhanced Results):
```
┌─────────────────────────────────────────────────────────────┐
│ Mission Analysis                    ✨ Enhanced (10m)       │
│ ─────────────────────────────────────────────────────────── │
│ Route Summary: 245 km, 4h 30m, Moderate Stress             │
│                                                              │
│ Terrain Parameters (10m Resolution):                        │
│  • Max Slope: 18.3° (more accurate)                         │
│  • Roughness: 42/100                                        │
│  • Suspension Wear: 2.8%/100km                              │
│                                                              │
│ [▼ Compare with 30m Resolution]  ← Collapsed by default    │
└─────────────────────────────────────────────────────────────┘
```

### Expanded Comparison View:
```
┌─────────────────────────────────────────────────────────────┐
│ Mission Analysis                    ✨ Enhanced (10m)       │
│ ─────────────────────────────────────────────────────────── │
│ Route Summary: 245 km, 4h 30m, Moderate Stress             │
│                                                              │
│ Terrain Parameters (10m Resolution):                        │
│  • Max Slope: 18.3° (more accurate)                         │
│  • Roughness: 42/100                                        │
│  • Suspension Wear: 2.8%/100km                              │
│                                                              │
│ [▲ Compare with 30m Resolution]  ← Expanded                │
│ ┌───────────────────────────────────────────────────────┐  │
│ │ 30m vs 10m Comparison:                                │  │
│ │                                                        │  │
│ │ Max Slope:         15.2° → 18.3° (+3.1°)             │  │
│ │ Roughness:         38/100 → 42/100 (+4)              │  │
│ │ Suspension Wear:   2.4% → 2.8% (+0.4%)               │  │
│ │                                                        │  │
│ │ ℹ️ 10m resolution captures finer terrain details     │  │
│ │    resulting in more accurate wear predictions        │  │
│ └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 6. Error Handling

### ML Service Down:
- Show friendly error: "Enhancement service unavailable. Using 30m data."
- Keep 30m results visible
- Log error for debugging

### Timeout (>60s):
- Show warning: "Enhancement taking longer than expected..."
- Option to cancel and keep 30m results

### Enhancement Fails:
- Fallback to 30m results
- Show error message with retry option

---

## 7. Configuration

### GPU/CPU Toggle:
**Local Testing (GPU):**
```python
# ml-service/config.py
DEVICE = "cuda"  # Use GPU
```

**AWS Deployment (CPU):**
```python
# ml-service/config.py
DEVICE = "cpu"  # Use CPU
```

### Model Path:
```python
MODEL_PATH = "../RCAN-SR/best_model.pth"
```

---

## 8. Performance Targets

- **ML Processing Time:** 30-60 seconds (GPU), 2-5 minutes (CPU)
- **Cache Hit Rate:** >80% for repeated routes
- **API Timeout:** 120 seconds
- **Memory Usage:** <2GB for ML service

---

## 9. Testing Strategy

### Phase 1: Local Testing
1. Start ML service on localhost:8000
2. Test with sample route (Kabul-Kandahar)
3. Verify 10m DEM output quality
4. Measure processing time

### Phase 2: Integration Testing
1. Test backend → ML service communication
2. Test caching behavior
3. Test error handling (ML service down)
4. Test timeout scenarios

### Phase 3: UI Testing
1. Test "Enhance DEM" button flow
2. Test loading states
3. Test comparison UI
4. Test error messages

---

## 10. Deployment Plan

### Local (Current):
- ML service runs on Windows laptop (GPU)
- Node.js backend on localhost:5005
- Frontend on localhost:3005

### AWS (Future):
- ML service: EC2 instance or Lambda (CPU mode)
- Node.js backend: Railway/ECS
- Frontend: Amplify

---

## 11. Open Questions

1. ✅ Caching strategy: Same as 30m (90 days in-memory)
2. ✅ UI display: Option C (collapsible comparison)
3. ⏳ Processing time: Test with different routes, adjust timeout
4. ✅ Model checkpoint: `RCAN-SR/best_model.pth`

---

## 12. Next Steps

1. **Review this spec** - User approval
2. **Create UI mockup** - Visual confirmation
3. **Implement ML microservice** - Flask server + inference integration
4. **Implement backend service** - demEnhancementService.js
5. **Implement frontend** - Button + comparison UI
6. **Test locally** - End-to-end flow
7. **Document** - Update memory + API docs

---

**Estimated Implementation Time:** 4-6 hours  
**Risk Level:** Low (microservice isolation prevents main app impact)
