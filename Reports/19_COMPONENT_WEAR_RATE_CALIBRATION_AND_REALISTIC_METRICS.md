# Component Wear Rate Calibration: Realistic Metrics and Formula Adjustments

**Created:** January 26, 2026  
**Purpose:** Provide realistic wear rate metrics from scientific sources and propose calibration adjustments to the component stress formulas to match real-world vehicle behavior.  
**Status:** ⚠️ **CALIBRATION NEEDED** - Current formulas produce inflated wear rates (e.g., 225% wear for 500km route).

---

## 1. Problem Statement

**Current Issue:** Test results show unrealistic wear rates:
- 500km route on rainy day: **225.9% suspension wear**, **197.5% brake wear**, **323.9% engine wear**
- Components would be "destroyed" (0% health) after a single 500km mission
- **Reality:** Vehicles can drive thousands of kilometers between maintenance intervals

**Root Cause:** Base wear rate multipliers (e.g., `15` for suspension, `20` for brakes) are too high and don't account for realistic maintenance intervals.

---

## 2. Scientific Metrics: Realistic Wear Rates and Maintenance Intervals

### 2.1 Maintenance Intervals (Scientific Sources)

**Sources:**
- SAE J753_202501: Maintenance interval chart for off-road vehicles
- Military vehicle maintenance manuals (HMMWV, MRAP, JLTV)
- Brake pad wear studies (10,200 km validation tests)

**Key Findings:**

| Component | Normal Maintenance Interval | Severe Conditions Interval | Service Life |
|-----------|----------------------------|---------------------------|--------------|
| **Suspension** | 10,000-20,000 km | 5,000-10,000 km | 250,000+ km (30% off-road) |
| **Brakes** | 30,000-60,000 km (pads) | 15,000-30,000 km | Varies by driving style |
| **Engine Oil** | 12,000-15,000 km | 6,000-8,000 km | 250,000+ km |
| **Transmission** | 50,000-100,000 km | 25,000-50,000 km | 250,000+ km |

**Note:** Severe conditions = dusty roads, frequent mud/water, heavy loads, mountainous terrain → **50% of normal intervals**.

### 2.2 Realistic Wear Rate Per 100km

**Based on maintenance intervals, realistic wear rates:**

| Component | Normal Conditions | Severe Conditions | Per 100km (Normal) | Per 100km (Severe) |
|-----------|-------------------|-------------------|-------------------|-------------------|
| **Suspension** | 20,000 km service | 10,000 km service | **0.5% per 100km** | **1.0% per 100km** |
| **Brakes** | 40,000 km service | 20,000 km service | **0.25% per 100km** | **0.5% per 100km** |
| **Engine** | 12,000 km service | 6,000 km service | **0.83% per 100km** | **1.67% per 100km** |
| **Transmission** | 60,000 km service | 30,000 km service | **0.17% per 100km** | **0.33% per 100km** |

**Calculation:** If maintenance is required at 20,000 km (component at ~70% health), then wear rate = 30% / 200 = **0.15% per 100km** (conservative estimate).

### 2.3 Component Health Thresholds

**Maintenance triggers (from literature):**
- **70-80% health:** Service recommended (preventive maintenance)
- **50-60% health:** Service required (component degradation)
- **30-40% health:** Critical (component failure risk)
- **<20% health:** Failure likely

**Realistic degradation:** Components should degrade **0.1-1.0% per 100km** under normal conditions, **1.0-3.0% per 100km** under severe conditions.

---

## 3. Current Formula Analysis

### 3.1 Suspension Stress (Current)

```javascript
baseWearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor
wearRate = baseWearRate × obstacleFactor × surfaceTypeFactor
```

**Example (500km, roughness=85, dirt track, wet):**
- `roughnessFactor = 0.94`
- `distanceFactor = 5.0` (500km / 100)
- `baseWearRate = 0.94 × 15 × 5.0 × 1.18 = 83.3%`
- `wearRate = 83.3% × 1.13 × 2.4 = 225.9%` ❌ **TOO HIGH**

**Problem:** Base multiplier `15` is too high. Should be **0.5-1.5** for normal conditions.

### 3.2 Brake Stress (Current)

```javascript
wearRate = (slopeFactor × 20 + descentFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor
```

**Example (500km, max slope=12°, descent=2000m, wet, gravel):**
- `slopeFactor = 0.27`, `descentFactor = 2.0`
- `distanceFactor = 5.0`
- `combinedFactor = 1.2 × 1.1 = 1.32`
- `wearRate = (0.27 × 20 + 2.0 × 10) × 5.0 × 1.32 = 197.5%` ❌ **TOO HIGH**

**Problem:** Multipliers `20` and `10` are too high. Should be **0.5-2.0** for normal conditions.

### 3.3 Engine Stress (Current)

```javascript
wearRate = (ascentFactor × 15 + slopeFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor
```

**Example (500km, ascent=2500m, slope=5°, dirt track):**
- `ascentFactor = 2.5`, `slopeFactor = 0.17`
- `distanceFactor = 5.0`
- `combinedFactor = 1.0 × 1.4 = 1.4`
- `wearRate = (2.5 × 15 + 0.17 × 10) × 5.0 × 1.4 = 323.9%` ❌ **TOO HIGH**

**Problem:** Multipliers `15` and `10` are too high. Should be **0.5-2.0** for normal conditions.

### 3.4 Transmission Stress (Current)

```javascript
wearRate = (slopeFactor × 12 + steepFactor × 8) × distanceFactor × cargoWeightFactor × combinedFactor
```

**Example (500km, slope=5°, steep=15%, rocky path):**
- `slopeFactor = 0.17`, `steepFactor = 0.15`
- `distanceFactor = 5.0`
- `combinedFactor = 1.1 × 1.3 = 1.43`
- `wearRate = (0.17 × 12 + 0.15 × 8) × 5.0 × 1.43 = 25.0%` ✅ **More reasonable**

**Note:** Transmission formula is closer to realistic, but still could be calibrated.

---

## 4. Proposed Calibration Adjustments

### 4.1 Calibration Strategy

**Goal:** Achieve realistic wear rates:
- **Normal conditions (paved road, dry):** 0.1-0.5% per 100km
- **Moderate conditions (gravel, moderate weather):** 0.5-1.5% per 100km
- **Severe conditions (dirt track, wet, rough):** 1.5-3.0% per 100km
- **Extreme conditions (rocky path, heavy rain, high obstacles):** 3.0-5.0% per 100km

**Approach:** Reduce base multipliers by **10-20×** to match realistic maintenance intervals.

### 4.2 Suspension Stress Calibration

**Current:**
```javascript
baseWearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor
```

**Proposed:**
```javascript
// Base wear rate: 0.5% per 100km on smooth paved road (roughnessFactor=0.1)
// Scale up to 3.0% per 100km on very rough terrain (roughnessFactor=1.0)
baseWearRate = roughnessFactor × 0.5 + (roughnessFactor * roughnessFactor) × 2.5
baseWearRate = baseWearRate × distanceFactor × cargoWeightFactor

// Then apply multipliers
wearRate = baseWearRate × obstacleFactor × surfaceTypeFactor
```

**Or simpler linear approach:**
```javascript
// Base: 0.5% per 100km (paved) to 3.0% per 100km (rough)
baseWearRate = (0.5 + roughnessFactor × 2.5) × distanceFactor × cargoWeightFactor
wearRate = baseWearRate × obstacleFactor × surfaceTypeFactor
```

**Expected result (500km, roughness=85, dirt track, wet):**
- `roughnessFactor = 0.94`
- `baseWearRate = (0.5 + 0.94 × 2.5) × 5.0 × 1.18 = 16.5%`
- `wearRate = 16.5% × 1.13 × 2.4 = 44.7%` ✅ **More realistic**

### 4.3 Brake Stress Calibration

**Current:**
```javascript
wearRate = (slopeFactor × 20 + descentFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor
```

**Proposed:**
```javascript
// Base: 0.25% per 100km (flat) to 1.5% per 100km (steep descents)
// Slope contributes 0.1-0.5% per 100km, descent contributes 0.15-1.0% per 100km
baseWearRate = (slopeFactor × 0.5 + descentFactor × 1.0) × distanceFactor × cargoWeightFactor
wearRate = baseWearRate × combinedFactor
```

**Expected result (500km, max slope=12°, descent=2000m, wet, gravel):**
- `slopeFactor = 0.27`, `descentFactor = 2.0`
- `baseWearRate = (0.27 × 0.5 + 2.0 × 1.0) × 5.0 × 1.18 = 12.6%`
- `wearRate = 12.6% × 1.32 = 16.6%` ✅ **More realistic**

### 4.4 Engine Stress Calibration

**Current:**
```javascript
wearRate = (ascentFactor × 15 + slopeFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor
```

**Proposed:**
```javascript
// Base: 0.5% per 100km (flat) to 2.0% per 100km (steep climbs)
// Ascent contributes 0.3-1.5% per 100km, slope contributes 0.2-0.5% per 100km
baseWearRate = (ascentFactor × 1.5 + slopeFactor × 0.5) × distanceFactor × cargoWeightFactor
wearRate = baseWearRate × combinedFactor
```

**Expected result (500km, ascent=2500m, slope=5°, dirt track):**
- `ascentFactor = 2.5`, `slopeFactor = 0.17`
- `baseWearRate = (2.5 × 1.5 + 0.17 × 0.5) × 5.0 × 1.18 = 22.4%`
- `wearRate = 22.4% × 1.4 = 31.4%` ✅ **More realistic**

### 4.5 Transmission Stress Calibration

**Current:**
```javascript
wearRate = (slopeFactor × 12 + steepFactor × 8) × distanceFactor × cargoWeightFactor × combinedFactor
```

**Proposed:**
```javascript
// Base: 0.17% per 100km (flat) to 1.0% per 100km (steep, frequent gear changes)
baseWearRate = (slopeFactor × 0.5 + steepFactor × 0.5) × distanceFactor × cargoWeightFactor
wearRate = baseWearRate × combinedFactor
```

**Expected result (500km, slope=5°, steep=15%, rocky path):**
- `slopeFactor = 0.17`, `steepFactor = 0.15`
- `baseWearRate = (0.17 × 0.5 + 0.15 × 0.5) × 5.0 × 1.18 = 0.94%`
- `wearRate = 0.94% × 1.43 = 1.3%` ✅ **More realistic**

---

## 5. Calibration Summary

### 5.1 Multiplier Reduction Factors

| Component | Current Base Multiplier | Proposed Base Multiplier | Reduction Factor |
|-----------|------------------------|-------------------------|------------------|
| **Suspension** | 15 | 0.5-3.0 (scaled) | **5-30×** |
| **Brake** | 20 (slope), 10 (descent) | 0.5 (slope), 1.0 (descent) | **20-40×** |
| **Engine** | 15 (ascent), 10 (slope) | 1.5 (ascent), 0.5 (slope) | **10×** |
| **Transmission** | 12 (slope), 8 (steep) | 0.5 (slope), 0.5 (steep) | **16-24×** |

### 5.2 Expected Results After Calibration

**500km route on rainy day (dirt track, rough terrain):**

| Component | Current Wear | Proposed Wear | Realistic Range |
|-----------|--------------|---------------|-----------------|
| **Suspension** | 225.9% | **~45%** | 30-60% (severe) |
| **Brakes** | 197.5% | **~17%** | 10-25% (severe) |
| **Engine** | 323.9% | **~31%** | 20-40% (severe) |
| **Transmission** | 25.0% | **~1.3%** | 1-3% (moderate) |

**Result:** Components would require maintenance (health drops to 40-60%) but not be destroyed.

---

## 6. Implementation Recommendations

### 6.1 Calibration Approach

1. **Reduce base multipliers** by 10-30× (as proposed above)
2. **Keep environmental and surface type multipliers** (they're scientifically valid)
3. **Add minimum/maximum bounds:**
   - Minimum wear: 0.01% per 100km (even on perfect conditions)
   - Maximum wear: 5.0% per 100km (extreme conditions)
4. **Scale with distance more gradually:**
   - Current: `distanceFactor = distanceKm / 100` (linear)
   - Consider: `distanceFactor = Math.sqrt(distanceKm / 100)` (sub-linear for very long routes)

### 6.2 Validation Targets

After calibration, a 500km route should result in:
- **Normal conditions (paved, dry):** 2-5% total wear across all components
- **Moderate conditions (gravel, moderate weather):** 5-15% total wear
- **Severe conditions (dirt track, wet, rough):** 15-40% total wear
- **Extreme conditions (rocky path, heavy rain):** 40-60% total wear

**Maintenance threshold:** Components should trigger maintenance (70% health) after:
- Normal: 5,000-10,000 km
- Moderate: 3,000-6,000 km
- Severe: 1,500-3,000 km
- Extreme: 1,000-2,000 km

---

## 7. Scientific References

1. **Brake pad wear:** "Prediction of brake pad wear and remaining useful life" (2024) - Validated over 10,200 km, shows wear is highly variable (0.1-0.12 mm per 1,000 km for tires, brake pads vary by driving style).

2. **Maintenance intervals:** SAE J753_202501 - Off-road vehicle maintenance intervals (500-1,000 miles for initial service, 50-hour intervals thereafter).

3. **Component service life:** Heavy-duty vehicles - 250,000+ km service life for major components under 30%+ off-road use.

4. **HUMS systems:** Heine & Barker (2007) - Terrain identification and fatigue damage estimation, shows components degrade gradually over thousands of kilometers, not destroyed in single missions.

---

## 8. Next Steps

1. **Apply calibration multipliers** to all component stress formulas
2. **Test with multiple scenarios** (normal, moderate, severe, extreme)
3. **Validate against realistic maintenance intervals** (components should require service after 1,000-10,000 km depending on conditions)
4. **Add bounds** to prevent unrealistic wear rates (< 0.01%, > 5.0% per 100km)

---

## 9. Related Reports

- **`Reports/01_COMPONENT_STRESS_FORMULAS_REPORT.md`** - Current formulas (need calibration)
- **`Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`** - Surface type impact factors (keep as-is)
- **`Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`** - Traction index (keep as-is)
- **`Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md`** - Obstacle density (keep as-is)

**Note:** Environmental and surface type multipliers are scientifically valid. The issue is the **base wear rate multipliers** are too high.
