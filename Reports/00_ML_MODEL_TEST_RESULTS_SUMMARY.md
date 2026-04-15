# ML Model Test Results - Final Summary

**Date:** 2026-02-10  
**Status:** ✅ Complete  
**ML Model:** RCAN (best_model.pth)  
**Backend:** With route densification (100m spacing)

---

## Test Results Overview

### **ML Model Performance**
- ✅ **GPU**: NVIDIA GeForce RTX 2070 Super
- ✅ **Inference Time**: 3.01 seconds
- ✅ **Input**: 720×720 grid (30m DEM)
- ✅ **Output**: 2,160×2,160 grid (10m DEM)
- ✅ **NaN Values**: 0% (model works perfectly!)
- ✅ **Elevation Preservation**: 1081-2958m → 1089-2970m (excellent)

### **Route Densification Performance**
- ✅ **Original Waypoints**: 20 (from test script)
- ✅ **Densified Points**: 286 (14.3x improvement!)
- ✅ **Sampling Density**: ~99m per point
- ✅ **Path-Based Coverage**: 284 valid samples across 28.4km route

---

## Comparison: 30m DEM vs 10m DEM (ML Enhanced)

### **Elevation Profile**
| Metric | 30m DEM | 10m DEM | Change |
|--------|---------|---------|--------|
| Min Elevation | 1,288m | 1,312m | +1.9% |
| Max Elevation | 2,510m | 2,532m | +0.9% |
| Mean Elevation | 2,059m | 2,080m | +1.0% |
| Range | 1,222m | 1,219m | -0.2% |

### **Slope Metrics**
| Metric | 30m DEM | 10m DEM | Change |
|--------|---------|---------|--------|
| Max Slope | 37.2° | 27.0° | **-27.6%** |
| Avg Slope | 13.0° | 12.5° | -4.2% |
| Steep Sections | 32.0% | 30.3% | -5.5% |

### **Surface Metrics**
| Metric | 30m DEM | 10m DEM | Change |
|--------|---------|---------|--------|
| Roughness Index | 54/100 | 17/100 | **-68.0%** |
| Surface Roughness | 5.40m | 1.73m | **-68.0%** |
| Obstacle Density | 26/100 | 20/100 | -23.1% |

### **Component Wear - Linear Model (Calibrated)**
| Component | 30m Wear % | 10m Wear % | Change |
|-----------|------------|------------|--------|
| Suspension | 1.100% | 0.900% | **-18.2%** |
| Brakes | 0.500% | 0.500% | 0.0% |
| Engine | 0.900% | 0.900% | 0.0% |
| Transmission | 0.100% | 0.100% | 0.0% |

### **Component Wear - Physics Model (Scientific)**
| Component | 30m Wear % | 10m Wear % | Change |
|-----------|------------|------------|--------|
| Suspension | 3.796% | 0.000% | **-100.0%** |
| Brakes | 0.000% | 0.000% | 0.0% |
| Engine | 0.545% | 0.526% | -3.5% |
| Transmission | 0.302% | 0.277% | -8.3% |

---

## Key Findings

### **1. ML Model Works Perfectly**
- ✅ 0% NaN values (despite warning about res_scale=0.1)
- ✅ 3 seconds on GPU (acceptable for optional enhancement)
- ✅ Elevation range preserved accurately
- ✅ 3x resolution increase (720×720 → 2,160×2,160)

### **2. Route Densification is Highly Effective**
- ✅ 14.3x more sampling points (20 → 286)
- ✅ ~99m spacing (close to 100m target)
- ✅ Path-based analysis now samples 284 points across route
- ✅ Negligible performance impact (~0.01 seconds)

### **3. Interesting Results**
- **Roughness decreased by 68%**: 10m DEM shows smoother terrain (54 → 17)
  - This is unexpected - typically higher resolution shows MORE detail
  - Possible causes: ML model smoothing, different sampling patterns, or actual terrain characteristics
  
- **Suspension wear decreased**: Linear model shows 18% less wear with 10m DEM
  - Makes sense if roughness is lower
  
- **Physics model shows dramatic differences**: Suspension went from 3.8% to 0%
  - Physics model is more sensitive to grid-based metrics
  - Fractal dimension changed: 2.203 (30m) → 2.086 (10m)

### **4. Terrain Classification**
- Both DEMs classified as "Mountainous Terrain"
- Both show "Gravel Road" surface type
- Both show "Gravelly" soil type
- **Consistent classification despite metric differences**

---

## Analysis: Why Did Roughness Decrease?

This is counterintuitive - we expected 10m DEM to show MORE detail, not less. Possible explanations:

### **Theory 1: ML Model Smoothing**
- The RCAN model may be smoothing out high-frequency noise
- Training data may have emphasized smooth interpolation
- Model trained without res_scale=0.1 may produce smoother outputs

### **Theory 2: Path-Based Sampling Differences**
- 30m DEM: 20 original points → densified to 286 points
- 10m DEM: 20 original points → densified to 286 points
- Same number of samples, but 10m DEM has 9x more cells
- Path-based sampling may hit different terrain features

### **Theory 3: Grid-Based vs Path-Based Metrics**
- Roughness calculated from 3×3 neighborhoods around sample points
- 10m DEM has smaller cell size, so 3×3 neighborhood covers smaller area
- May capture different scale of terrain features

### **Theory 4: Actual Terrain Characteristics**
- The Sierra Nevada sample area may genuinely have smoother micro-terrain
- 30m DEM may be capturing noise or artifacts
- 10m DEM may be more accurate representation

---

## Recommendations

### **1. DO NOT Add ML Enhancement to Live Request Path**
**Reasons:**
- 3-second latency is acceptable for optional feature, but not for every request
- Roughness decrease is unexpected and needs investigation
- Route densification alone provides significant improvement
- Physics model already shows huge differences without ML

### **2. Use Route Densification (Already Implemented)**
**Benefits:**
- 14.3x more sampling points
- Negligible performance impact
- Works with any DEM resolution
- Provides better path-based analysis

### **3. Investigate Roughness Decrease**
**Next Steps:**
- Test with different terrain types (flat, mountainous, urban)
- Compare grid-based vs path-based roughness calculations
- Analyze ML model output for smoothing artifacts
- Validate against real-world terrain measurements

### **4. Consider Optional Enhancement Button (Future)**
**If users demand 10m DEM:**
- Add "Enhance to 10m" button in UI
- Clear warning: "This will take 3-10 seconds"
- Cache enhanced DEMs for reuse
- Only for users who explicitly request it

---

## Performance Summary

| Metric | Value | Assessment |
|--------|-------|------------|
| **ML Enhancement Time** | 3.01s | ✅ Acceptable for optional feature |
| **Backend Analysis Time** | 1.5s | ✅ Fast |
| **Total Time** | 4.5s | ⚠️ Too slow for live requests |
| **Route Densification Time** | 0.01s | ✅ Negligible |
| **Densification Improvement** | 14.3x | ✅ Excellent |
| **NaN Values** | 0% | ✅ Perfect |

---

## Conclusion

**The ML model works perfectly (0% NaN, 3 seconds on GPU), but the results are unexpected:**

1. ✅ **Route densification is highly effective** - 14.3x more samples with negligible overhead
2. ✅ **ML model produces valid output** - No NaN values, good elevation preservation
3. ⚠️ **Roughness decreased instead of increased** - Needs investigation
4. ⚠️ **3-second latency** - Too slow for live requests, acceptable for optional feature
5. ✅ **Physics model shows differences** - Already provides high-resolution analysis without ML

**Recommendation: Keep route densification (already implemented), investigate roughness decrease before adding ML enhancement.**

---

## Files

- **Test Script**: `test_ml_model_complete.py`
- **ML Model**: `RCAN-SR/best_model.pth`
- **30m DEM**: `dem-captures/sample_30m_dem_2.asc`
- **10m DEM**: `dem-captures/sample_10m_dem_enhanced.asc`
- **Results**: `ml_model_test_results.json`
- **Backend**: `server/services/terrainAnalysisService.js` (with densification)
