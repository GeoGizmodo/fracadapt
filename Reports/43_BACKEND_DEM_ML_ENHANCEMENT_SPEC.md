# DEM ML Enhancement Integration - Specification

**Status:** Phase 1-3 Complete - Ready for Testing  
**Priority:** High  
**Target:** Phase II Enhancement  
**Created:** 2026-02-08  
**Updated:** 2026-02-08 - Full implementation complete

---

## 1. Overview

Integrate ML-based DEM super-resolution (30m → 10m) into FracAdapt terrain intelligence system as an optional enhancement feature.

**Key Decision:** Microservice architecture to isolate ML processing from main Node.js application.

---

## 2. Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    FracAdapt Frontend                        │
│  (React - TerrainIntelligence.jsx)                          │
│                                                              │
│  [Get Route] → 30m Results → [Enhance DEM ✨] Button       │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│              Node.js Backend (Port 5005)                     │
│                                                              │
│  elevationService.js ──→ OpenTopography API (30m SRTM)     │
│         │                                                    │
│         ├──→ Cache 30m DEM (90 days)                       │
│         │                                                    │
│  demEnhancementService.js ──→ Python ML Service (HTTP)     │
│         │                                                    │
│         └──→ Cache 10m DEM (90 days)                       │
│                                                              │
│  terrainAnalysisService.js ──→ Recalculate with 10m data   │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│         Python ML Microservice (Port 8000)                   │
│         Flask/FastAPI + PyTorch                              │
│                                                              │
│  POST /enhance-dem                                           │
│    Input: 30m AAIGrid + bbox metadata                       │
│    Process: inference_v2.py (RCAN model)                    │
│    Output: 10m AAIGrid                                       │
│                                                              │
│  Device: CUDA (GPU) for local, CPU for AWS                  │
│  Model: best_model.pth (RCAN-SR)                            │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. User Flow

### Current Flow (30m):
1. User enters address
2. Backend fetches 30m SRTM from OpenTopography
3. Backend calculates terrain physics
4. Results displayed

### Enhanced Flow (10m):
1. User enters address
2. Backend fetches 30m SRTM (cached)
3. Results displayed with **"Enhance DEM ✨"** button
4. User clicks button → Loading state (30-60s)
5. Backend sends 30m DEM to ML service
6. ML service returns 10m enhanced DEM (cached)
7. Backend recalculates physics with 10m data
8. Enhanced results displayed with resolution badge

---

## 4. Technical Requirements

### 4.1 Python ML Microservice
- **Framework:** Flask or FastAPI
- **Port:** 8000 (configurable)
- **Endpoint:** `POST /enhance-dem`
- **Input Format:** JSON with AAIGrid data + metadata
- **Output Format:** JSON with enhanced AAIGrid
- **Model:** `RCAN-SR/best_model.pth`
- **Device:** GPU (CUDA) for local, CPU for AWS deployment
- **Timeout:** 120 seconds
- **Error Handling:** Graceful degradation to 30m if fails

### 4.2 Backend Integration (Node.js)
- **New Service:** `server/services/demEnhancementService.js`
- **New Endpoint:** `POST /api/v1/terrain/enhance-dem`
- **Caching:** Same strategy as 30m (in-memory, 90 days)
- **Rate Limiting:** Stricter than standard (5 requests/15min)
- **Dependencies:** axios for HTTP calls to Python service

### 4.3 Frontend Integration (React)
- **Component:** `TerrainIntelligence.jsx`
- **New Button:** "Enhance DEM ✨" (only visible after 30m analysis)
- **Loading State:** Progress indicator with estimated time
- **UI Pattern:** Three independent collapsible sections
  - Section 1: 30m Resolution Analysis (existing format)
  - Section 2: 10m Enhanced Analysis (same format as 30m)
  - Section 3: Compare 30m vs 10m (comparison table)
- **Resolution Badge:** "30m SRTM" vs "10m Enhanced"

---

## 5. Data Flow Details

### 5.1 30m DEM Caching (Existing)
```javascript
// elevationService.js
cacheKey = hash(bbox)
if (cache.has(cacheKey)) return cache.get(cacheKey)
data = fetchFromOpenTopography(bbox)
cache.set(cacheKey, data, 90days)
```

### 5.2 10m DEM Caching (New)
```javascript
// demEnhancementService.js
enhancedCacheKey = hash(bbox + "_enhanced")
if (cache.has(enhancedCacheKey)) return cache.get(enhancedCacheKey)
enhanced = callMLService(dem30m, bbox)
cache.set(enhancedCacheKey, enhanced, 90days)
```

---

## 6. UI Design (Three Independent Sections)

**Default View (30m Only):**
```
┌─────────────────────────────────────────────────────┐
│ ▼ 30m Resolution Analysis        [Collapse] 🔵      │
│                                                      │
│ [All existing terrain metrics]                      │
│ Max Slope: 15.2°                                    │
│ Roughness: 45/100                                   │
│ Suspension: 2.3%/100km                              │
│ ...                                                  │
└─────────────────────────────────────────────────────┘

          [✨ Enhance DEM (10m Resolution)]
```

**After Enhancement (Three Sections):**
```
┌─────────────────────────────────────────────────────┐
│ ▼ 30m Resolution Analysis        [Collapse] 🔵      │
│                                                      │
│ [All 30m terrain analysis data]                     │
│ Max Slope: 15.2°                                    │
│ Roughness: 45/100                                   │
│ Suspension: 2.3%/100km                              │
│ ...                                                  │
└─────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────┐
│ ▼ 10m Enhanced Analysis          [Collapse] ✨🟢    │
│                                                      │
│ [All 10m terrain analysis data - same format]      │
│ Max Slope: 18.7°                                    │
│ Roughness: 52/100                                   │
│ Suspension: 2.8%/100km                              │
│ ...                                                  │
└─────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────┐
│ ▼ Compare 30m vs 10m             [Collapse] 📊      │
│                                                      │
│ Metric      | 30m    | 10m    | Difference          │
│ Max Slope   | 15.2°  | 18.7°  | +3.5° ⬆️            │
│ Roughness   | 45     | 52     | +7 ⬆️               │
│ Susp. Wear  | 2.3%   | 2.8%   | +0.5% ⬆️            │
│ ...                                                  │
└─────────────────────────────────────────────────────┘
```

**Key Points:**
- Three independent collapsible sections
- 30m section: Existing analysis (unchanged)
- 10m section: Same format as 30m, new data
- Comparison section: Side-by-side table
- Each section can be collapsed/expanded independently

---

## 7. Implementation Phases

### Phase 1: Python ML Service (Week 1) ✅ COMPLETE
- [x] Create `ml-service/` directory
- [x] Implement Flask server
- [x] Integrate `inference_v2.py`
- [x] Add health check endpoint
- [x] Configure GPU/CPU switching

### Phase 2: Backend Integration (Week 1-2) ✅ COMPLETE
- [x] Create `demEnhancementService.js`
- [x] Add `/api/v1/terrain/enhance-dem` endpoint
- [x] Add `/api/v1/terrain/enhance-and-analyze` endpoint
- [x] Implement caching logic
- [x] Add error handling & timeouts
- [x] Update `.env.example` with ML config

### Phase 3: Frontend Integration (Week 2) ✅ COMPLETE
- [x] Create `EnhancedTerrainSection.jsx` component
- [x] Create `demEnhancementAPI.js` utility
- [x] Add state management to TerrainIntelligence
- [x] Add "Enhance DEM" button
- [x] Implement enhancement handler function
- [x] Integrate EnhancedTerrainSection component
- [x] Add loading state UI
- [x] Ready for testing

### Phase 4: Testing & Optimization (Week 3) ⏳ PENDING
- [ ] Test various route lengths
- [ ] Measure processing times
- [ ] Optimize cache strategy
- [ ] Add performance monitoring
- [ ] Document deployment for AWS

---

## 8. Configuration

### Environment Variables (.env)
```bash
# ML Service Configuration
ML_SERVICE_URL=http://localhost:8000
ML_SERVICE_TIMEOUT=120000  # 2 minutes
ML_SERVICE_ENABLED=true

# Model Configuration
ML_MODEL_PATH=RCAN-SR/best_model.pth
ML_DEVICE=cuda  # or 'cpu' for AWS
```

### Python Service Config
```python
# ml-service/config.py
MODEL_PATH = "../RCAN-SR/best_model.pth"
DEVICE = "cuda"  # Switch to "cpu" for AWS
PORT = 8000
TILE_SIZE = 256
OVERLAP = 32
```

---

## 9. Performance Targets

| Metric | Target | Notes |
|--------|--------|-------|
| ML Processing Time | 30-60s | Depends on route size & GPU |
| Cache Hit Rate | >80% | For repeated routes |
| API Timeout | 120s | Fail gracefully after |
| Accuracy Improvement | +15-25% | Slope, roughness metrics |
| Uptime (ML Service) | >95% | Microservice isolation |

---

## 10. Error Handling

### ML Service Down
- Show friendly error: "Enhancement unavailable"
- Keep 30m results visible
- Log error for monitoring

### Processing Timeout
- After 120s, cancel request
- Show message: "Enhancement taking longer than expected"
- Offer retry option

### Invalid Input
- Validate bbox size before sending
- Reject if >25 deg² (same as OpenTopography limit)

---

## 11. AWS Deployment Notes

### Changes for AWS:
1. Switch `ML_DEVICE=cpu` in config
2. Deploy Python service as separate ECS task
3. Use internal VPC networking (not public HTTP)
4. Consider Lambda for on-demand scaling
5. Add CloudWatch monitoring

### Cost Considerations:
- GPU instance: ~$0.50-1.00/hour (local testing)
- CPU instance: ~$0.10/hour (AWS production)
- Lambda: Pay per invocation (cost-effective for low volume)

---

## 12. Success Criteria

✅ ML service runs independently without affecting main app  
✅ Enhancement completes in <60s for typical routes  
✅ 10m results show measurably improved accuracy  
✅ Cache prevents redundant ML processing  
✅ UI clearly shows resolution difference  
✅ Graceful degradation if ML service fails  

---

## 13. Next Steps

1. **Review this spec** with stakeholder
2. **Create UI mockup** for collapsible comparison
3. **Set up Python ML service** (Phase 1)
4. **Test with sample routes** (Kabul-Kandahar)
5. **Integrate with backend** (Phase 2)
6. **Deploy to production** (Phase 4)

---

**Document Version:** 1.0  
**Last Updated:** 2026-02-08  
**Owner:** Backend Team
