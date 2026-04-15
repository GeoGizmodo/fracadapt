# FracAdapt Backend Issues Tracker

**Created:** January 26, 2026  
**Last Updated:** January 26, 2026  
**Status:** Active

---

## Overview

This document tracks identified issues in the FracAdapt backend data processing and calculations. Issues are categorized by severity and component.

### Status Legend

| Symbol | Meaning |
|--------|---------|
| ⬜ | Not Started |
| 🔄 | In Progress |
| ✅ | Completed |
| ❌ | Won't Fix |
| ⏸️ | On Hold |

### Severity Legend

| Level | Description |
|-------|-------------|
| 🔴 Critical | Breaks functionality or produces incorrect results |
| 🟠 High | Significant impact on accuracy or performance |
| 🟡 Medium | Moderate impact, should be fixed |
| 🟢 Low | Minor issue, nice to have |

---

## Issue Summary

| ID | Severity | Status | Component | Description |
|----|----------|--------|-----------|-------------|
| ISS-001 | 🟠 High | ⬜ | Documentation | TTI formula mismatch in docs |
| ISS-002 | 🟠 High | ✅ | Terrain Analysis | Slope calculation missing latitude correction |
| ISS-003 | 🟡 Medium | ⬜ | Documentation | Component stress formulas not documented |
| ISS-004 | 🟡 Medium | ⬜ | Documentation | Missing note about simplified vs physics-based |
| ISS-005 | 🟠 High | ⬜ | Component Stress | Using simplified linear formulas instead of physics-based |
| ISS-006 | 🟡 Medium | ⬜ | Vehicle Models | No vehicle-specific parameters in database |
| ISS-007 | 🟡 Medium | ✅ | Elevation Profile | Doc says "elevationGain = net"; no gain/loss noise filtering |
| ISS-008 | 🟢 Low | ⬜ | Slope Analysis | Method validated; 2-point vs Horn 3×3; no min slope in output |
| ISS-009 | 🟢 Low | 🔄 In Progress | Surface Conditions | Roughness = std dev (not Riley TRI); **✅ Traction index enhanced** with scientific formula; **✅ Obstacle density enhanced** with step-height analysis |

---

## Detailed Issues

---

### ISS-001: TTI Formula Documentation Mismatch ✅

**Severity:** 🟠 High  
**Status:** ✅ Completed  
**Component:** Documentation  
**File:** `Reports/00_BACKEND_DATA_PROCESSING_REPORT.md`  
**Lines:** 348-354

#### Description

The TTI (Terrain Traversability Index) formula in the documentation did not match the actual code implementation.

#### Resolved

Documentation updated to match `terrainAnalysisService.js`:
- `slopeFactor = max(0, 100 - avgSlopeDegrees × 3)` (was incorrectly documented as × 5)
- Added clamping note for all three factors

#### Completion Checklist

- [x] Update `00_BACKEND_DATA_PROCESSING_REPORT.md` line 348-354
- [x] Verify formula matches code in `terrainAnalysisService.js`

---

### ISS-002: Slope Calculation Missing Latitude Correction ✅

**Severity:** 🟠 High  
**Status:** ✅ Completed  
**Component:** Terrain Analysis  
**File:** `server/services/terrainAnalysisService.js`

#### Description

The slope calculation uses a fixed conversion factor of `111,320 m/degree` for both latitude and longitude directions. This is only accurate at the equator.

#### Actual Backend Code (terrainAnalysisService.js, ~862–883)

```javascript
const metersPerDegree = 111320;
const dx = header.cellsize * metersPerDegree;  // same value used for BOTH dz_dx and dz_dy
// ...
const dz_dx = (z_right - z) / dx;   // z_right = grid[i][j+1] → east-west (longitude)
const dz_dy = (z_bottom - z) / dx;   // z_bottom = grid[i+1][j] → north-south (latitude)
```

So the code uses **one** distance for both directions and a **1-cell** step (forward difference), not 2×cellsize.

#### Problem

For east-west (longitude) distances, meters per degree depends on latitude:
```
meters/degree (longitude) = 111,320 × cos(latitude)
meters/degree (latitude)  ≈ 111,320 (or ~110,567; 111320 is common)
```
Using 111320 for both underestimates east-west run at higher latitudes, so dz_dx is too large and slope is biased.

#### Error Magnitude

| Latitude | Longitude error if cos not used |
|----------|----------------------------------|
| 0° (Equator) | 0% |
| 30° | 13.4% |
| 40° | 23.4% |
| 50° | 35.7% |
| 60° | 50.0% |

#### Validation (Web + Code)

- **GIS / DEM practice:** Longitude length scales with cos(latitude). Esri z-factor, GDAL scale, Horn-style slope, and “meters per degree” references (e.g. Esri, GIS SE, USGS) use this.
- **ArcGIS “How Slope works”:** Planar slope uses dz/dx and dz/dy with **x_cellsize** and **y_cellsize** in meters; in lat/lon, x (longitude) must be converted with cos(lat).
- **Conclusion:** Using **cos(latitude)** on the longitude (east–west) distance is correct.

#### Corrected Resolution (matches backend’s 1-cell step)

Backend uses **forward** difference (1 cell), not central (2 cells). So distances must be **one** cell in meters:

```javascript
// Center latitude from grid: yllcorner + (nrows/2)*cellsize, or pass (north+south)/2 if bbox available
const latRadians = (centerLatDeg * Math.PI) / 180;
const dx = header.cellsize * 111320 * Math.cos(latRadians);  // east-west (longitude) – use for dz_dx
const dy = header.cellsize * 111320;                          // north-south (latitude) – use for dz_dy

const dz_dx = (z_right - z) / dx;
const dz_dy = (z_bottom - z) / dy;
```

**Do not use `2 * cellsize`** here; that would match a central-difference scheme. This code uses a 1-cell step, so the run is `cellsize * metersPerDegree` (with cos(lat) for longitude).

**Latitude source:** From the header, e.g.  
`centerLat = header.yllcorner + (header.nrows * header.cellsize) / 2`  
(or equivalent from north/south if the caller has the bbox).

#### Completion Checklist

- [x] Update slope calculation in `terrainAnalysisService.js`
- [x] Center latitude from header: `yllcorner + (nrows × cellsize) / 2`
- [x] Update documentation (`00_BACKEND_DATA_PROCESSING_REPORT.md`) with corrected formula

---

### ISS-003: Component Stress Formulas Not Documented

**Severity:** 🟡 Medium  
**Status:** ⬜ Not Started  
**Component:** Documentation  
**File:** `Reports/00_BACKEND_DATA_PROCESSING_REPORT.md`  
**Lines:** 357-369

#### Description

The documentation shows the output structure for component stress predictions but does not include the actual formulas used to calculate them.

#### Current Documentation (Incomplete):
```javascript
{
    suspension: {
        stressFactor: 0-100,
        wearRate: percent/km,
        predictedWear: percent,
        postMissionHealth: percent
    },
    // ... same structure for brakes, engine, transmission
}
```

#### Actual Formulas (Not Documented):

**Suspension:**
```javascript
const roughnessFactor = roughnessIndex / 100;
const wearRate = roughnessFactor * 15 * distanceFactor * cargoWeightFactor;
```

**Brakes:**
```javascript
const slopeFactor = maxSlopeDegrees / 45;
const descentFactor = descent / 1000;
const wearRate = (slopeFactor * 20 + descentFactor * 10) * distanceFactor * cargoWeightFactor;
```

**Engine:**
```javascript
const ascentFactor = ascent / 1000;
const slopeFactor = avgSlopeDegrees / 30;
const wearRate = (ascentFactor * 15 + slopeFactor * 10) * distanceFactor * cargoWeightFactor;
```

**Transmission:**
```javascript
const slopeFactor = avgSlopeDegrees / 30;
const steepFactor = steepSectionsPercent / 100;
const wearRate = (slopeFactor * 12 + steepFactor * 8) * distanceFactor * cargoWeightFactor;
```

#### Impact

- Incomplete documentation for system understanding
- Difficult for new developers or auditors to verify calculations

#### Resolution

Add the actual formulas to section 2.3.G of the documentation.

#### Completion Checklist

- [ ] Add suspension stress formula to documentation
- [ ] Add brake stress formula to documentation
- [ ] Add engine stress formula to documentation
- [ ] Add transmission stress formula to documentation
- [ ] Verify formulas match current code

---

### ISS-004: Missing Clarification - Simplified vs Physics-Based

**Severity:** 🟡 Medium  
**Status:** ⬜ Not Started  
**Component:** Documentation  
**File:** `Reports/00_BACKEND_DATA_PROCESSING_REPORT.md`

#### Description

The documentation does not clarify that the current component stress calculations use **simplified linear multipliers** rather than the physics-based models proposed in the technical paper.

#### Paper's Proposed Models (Not Implemented):

| Component | Physics-Based Model |
|-----------|---------------------|
| Suspension | Quarter-car transmissibility, Miner's Rule fatigue |
| Brakes | Thermal dynamics, convective cooling, altitude derating |
| Engine | Power demand (rolling + aero + grade resistance) |
| Transmission | Torque loading, shift frequency, clutch wear |

#### Current Implementation:

Simple terrain-factor multipliers without physics calculations.

#### Impact

- May create false expectations about calculation sophistication
- Important distinction for Phase I vs Phase II development

#### Resolution

Add a note to the Component Stress section clarifying:
1. Current implementation uses simplified linear approximations
2. Physics-based models are planned for Phase II
3. Reference to technical paper for detailed formulas

#### Completion Checklist

- [ ] Add clarification note to section 2.3.G
- [ ] Reference Phase II enhancement plans
- [ ] Link to technical paper formulas

---

### ISS-005: Using Simplified Linear Formulas Instead of Physics-Based

**Severity:** 🟠 High  
**Status:** ⬜ Not Started  
**Component:** Component Stress Calculations  
**File:** `server/services/terrainAnalysisService.js`

#### Description

The backend uses simplified linear terrain multipliers for component stress calculations instead of the physics-based models defined in the technical paper.

#### Current Simplified Approach:

```javascript
// Example: Suspension stress
const wearRate = roughnessFactor * 15 * distanceFactor * cargoWeightFactor;
```

#### Paper's Physics-Based Approach:

```
Suspension Transmissibility:
T = √(1 + (2ζr)²) / √((1-r²)² + (2ζr)²)

Fatigue Damage (Miner's Rule):
D = Σ(nᵢ/Nᵢ)

Stress Cycles:
N = (σₐ/σₑ)^(-m)
```

#### Missing Physics Inputs:

| Parameter | Required For | Currently Used |
|-----------|--------------|----------------|
| Vehicle mass | All models | ❌ Not used |
| Spring stiffness | Suspension | ❌ Not used |
| Damping ratio | Suspension | ❌ Not used |
| Brake rotor mass | Brakes | ❌ Not used |
| Engine power rating | Engine | ❌ Not used |
| Transmission gear ratios | Transmission | ❌ Not used |
| Altitude | Engine/Brakes | ❌ Not used |
| Temperature | Brakes | ❌ Not used |

#### Impact

- Stress predictions are rough approximations
- No vehicle-specific differentiation (HMMWV vs MRAP vs JLTV vs M113)
- Cannot accurately predict maintenance intervals

#### Resolution

Implement physics-based models with:
1. Vehicle-specific parameters in database
2. Transmissibility calculations for suspension
3. Thermal model for brakes
4. Power demand model for engine
5. Torque/shift model for transmission

#### Completion Checklist

- [ ] Add vehicle physics parameters to database schema
- [ ] Implement suspension transmissibility model
- [ ] Implement brake thermal model
- [ ] Implement engine power demand model
- [ ] Implement transmission wear model
- [ ] Create unit tests for physics calculations
- [ ] Validate against paper formulas

---

### ISS-006: No Vehicle-Specific Parameters in Database

**Severity:** 🟡 Medium  
**Status:** ⬜ Not Started  
**Component:** Database / Vehicle Models  
**File:** `server/database/models/Vehicle.js`

#### Description

The Vehicle database model only stores basic identification and health data. It lacks the physics parameters required for accurate component stress calculations.

#### Current Vehicle Model Fields:

```javascript
{
    id, name, type, status, location,
    overallHealth, componentHealth, alertLevel,
    totalMileage, fuelLevel, lastMaintenance,
    cargoWeight, notes
}
```

#### Missing Physics Parameters:

| Parameter | Unit | Purpose |
|-----------|------|---------|
| `mass` | kg | All physics calculations |
| `gvw` | kg | Gross vehicle weight |
| `enginePower` | kW | Engine load model |
| `engineTorque` | N·m | Transmission model |
| `frontAxleWeight` | kg | Brake distribution |
| `rearAxleWeight` | kg | Brake distribution |
| `springStiffness` | N/m | Suspension model |
| `dampingCoefficient` | N·s/m | Suspension model |
| `wheelbase` | m | Stability calculations |
| `trackWidth` | m | Roll calculations |
| `tireRadius` | m | Rolling resistance |
| `brakeRotorMass` | kg | Thermal model |
| `gearRatios` | array | Transmission model |

#### Impact

- All vehicles treated identically regardless of type
- Cannot differentiate between lightweight HMMWV and heavy MRAP
- Physics-based calculations cannot be implemented without this data

#### Resolution

1. Add physics parameter columns to Vehicle model
2. Populate with manufacturer specifications for each vehicle type
3. Use parameters in stress calculations

#### Completion Checklist

- [ ] Design database schema changes
- [ ] Add migration script
- [ ] Populate default values for HMMWV, MRAP, JLTV, M113
- [ ] Update stress calculations to use vehicle parameters
- [ ] Test with different vehicle types

---

### ISS-007: Elevation Profile (Gain, Loss, Max, Min) – Method Check & Doc ✅

**Severity:** 🟡 Medium  
**Status:** ✅ Completed  
**Component:** Elevation Profile / Documentation  
**File:** `server/services/terrainAnalysisService.js` → `calculateRealElevationProfile`; `Reports/00_BACKEND_DATA_PROCESSING_REPORT.md`

#### How the Backend Calculates It

**Source:** `terrainAnalysisService.js` (lines 511–567).

| Output | Backend calculation |
|--------|----------------------|
| **Min elevation** | `Math.min(...elevations)` over elevations at every route coordinate |
| **Max elevation** | `Math.max(...elevations)` over same |
| **Gain (ascent)** | Sum of positive steps: for `i = 1..n-1`, if `elevations[i] - elevations[i-1] > 0` then add that diff to `totalAscent` |
| **Loss (descent)** | Sum of absolute negative steps: if `elevations[i] - elevations[i-1] <= 0` then add `|diff|` to `totalDescent` |

**Elevation source:** For each route coordinate, elevation comes from the DEM grid via `getElevationAtPoint(coord, elevationData)` (or from `coord.elevation` in lightweight mode). So **gain/loss use DEM-based elevations**, not raw GPS altitude.

**Exposed as:** Backend returns `ascent`, `descent`, `min`, `max`, `range`, `mean`, `elevations`. The client maps `ascent` → `elevationGain` and `descent` → loss; `min`/`max` → `minElevation`/`maxElevation`.

#### Web / Standard Practice

- **GPS Visualizer** (“Calculating Elevation Gain”): gain = sum of positive elevation changes between consecutive points, loss = sum of absolute negative changes. Same idea as the backend.
- **DEM vs GPS:** Using a DEM (e.g. SRTM) at the track points is recommended over raw GPS elevation; the backend does this when not in lightweight mode.
- **Noise:** Raw sum-of-deltas with no filtering tends to **overestimate** gain/loss. GPS Visualizer cites ~33% overestimation vs manual baseline when using DEM-only, and suggests:
  1. Use DEM elevations (done).
  2. Optionally apply an **elevation threshold** (e.g. ignore gain/loss smaller than 5–10 m) to reduce noise.
  3. Optionally use a **distance threshold** (e.g. skip points closer than 5–10 m) to reduce redundant small bumps.

#### Findings

| Item | Status | Note |
|------|--------|------|
| **Formula (gain/loss)** | ✅ Correct | Gain = sum of positive deltas, loss = sum of \|negative deltas\| matches common practice. |
| **Min / max** | ✅ Correct | Min/max over sampled elevations at route coordinates is correct. |
| **Data source** | ✅ Appropriate | Using DEM at route coordinates is good; no change required for “correctness.” |
| **Doc** | ⚠️ Wrong wording | `00_BACKEND_DATA_PROCESSING_REPORT.md` says `elevationGain: meters — Net elevation change`. The backend does **total ascent**, not net (end − start). The client uses ascent as “elevation gain,” so the doc should say “total climb” or “total ascent,” not “net elevation change.” |
| **Noise filtering** | 🟢 Enhancement | No elevation or distance threshold. Raw sums can overestimate gain/loss; optional improvement is a configurable elevation threshold (e.g. 5–10 m) or similar. |

#### Resolution

1. **Documentation:** In `00_BACKEND_DATA_PROCESSING_REPORT.md`, change the Elevation Profile description so that gain/loss are clearly “total ascent” and “total descent,” and add one sentence that they are computed as the sum of positive/negative elevation steps between consecutive route points (no threshold).
2. **Optional:** Add a short “Known limitations” note that gain/loss are unfiltered and may be 10–30% higher than filtered/manual methods, and that a future enhancement could add an elevation (or distance) threshold.

#### Completion Checklist

- [x] Update Elevation Profile section in `00_BACKEND_DATA_PROCESSING_REPORT.md` (ascent/descent = total climb/descent; fix “elevationGain = net”)
- [x] Add “Known limitations” for gain/loss and possible threshold enhancement

---

### ISS-008: Slope Analysis (Max/Min Slope, Steep Sections, Grade Class) – Method Check

**Severity:** 🟢 Low  
**Status:** ⬜ Not Started  
**Component:** Slope Analysis  
**File:** `server/services/terrainAnalysisService.js` → `calculateRealSlopeMetrics`, `classifyGrade`

#### How the Backend Calculates It

**Source:** `terrainAnalysisService.js` (lines 820–948, 1251–1257).

| Output | Backend calculation |
|--------|---------------------|
| **Max slope (degrees)** | 95th percentile of all cell slopes, or absolute max if absolute max ≤ 1.5 × 95th percentile (outlier filter). |
| **Max slope (percent)** | `tan(maxSlopeDegrees × π/180) × 100`. |
| **Min slope** | Not returned. Backend returns max, avg, median only; min = `slopes[0]` after sort but is not exposed. |
| **Avg slope** | Mean of all cell slopes (degrees). |
| **Median slope** | `slopes[Math.floor(slopes.length/2)].degrees` after sorting by degrees. |
| **Steep sections %** | `(count of cells with slope > 15°) / total cells × 100`. |
| **Grade class** | `classifyGrade(maxSlopeToUse)` with thresholds: Flat &lt;3°, Gentle 3–8°, Moderate 8–15°, Steep 15–25°, Extreme &gt;25°. |

**Per-cell slope formula (latitude-corrected):**
```
dx = cellsize × 111320 × cos(centerLat)   // east-west
dy = cellsize × 111320                     // north-south
dz_dx = (grid[i][j+1] - grid[i][j]) / dx
dz_dy = (grid[i+1][j] - grid[i][j]) / dy
slope_rad = atan(sqrt(dz_dx² + dz_dy²))
slope_deg = slope_rad × 180/π
slope_percent = tan(slope_rad) × 100
```

The backend uses a **2-point forward difference** (one neighbor in x, one in y) per cell. Standard GIS (e.g. Horn 1981) often uses a **3×3 window** with weighted neighbors for dz_dx, dz_dy.

#### Web / Standard Practice

- **Slope formula:** `slope = atan(√(dz_dx² + dz_dy²))` is the usual form; ArcGIS, GDAL, xDEM all use it. The backend formula is correct.
- **Percent grade:** `% = 100 × tan(angle)` is standard (Wikipedia Grade (slope), ArcGIS). Backend uses `tan(slope_rad) * 100` ✓.
- **Horn 3×3 vs 2-point:** Horn (1981) uses an 8-neighbor weighted gradient; GDAL default is Horn. The backend’s 2-point method is simpler and can be noisier; comparative studies (e.g. Sciencedirect “comparison of algorithms”) report Horn performing better, but 2-point is still a valid gradient approximation.
- **Steep threshold 15°:** 15° (~27% grade) is widely used in land/trail/development contexts (e.g. “very steep road,” slope stability). No single universal standard, but 15° is a reasonable choice.
- **Grade classification:** Backend uses degree thresholds (3°, 8°, 15°, 25°). Common alternatives use percent (e.g. 0–3%, 4–9%, 10–15%, 16–30%, 31–60%). Converting: 3%≈1.7°, 9%≈5.1°, 15%≈8.5°, 30%≈16.7°. Backend’s bands (3°, 8°, 15°, 25°) are in a similar range and internally consistent.

#### Findings

| Item | Status | Note |
|------|--------|------|
| **Slope formula** | ✅ Correct | `atan(√(dz_dx² + dz_dy²))` matches GIS convention. |
| **Percent grade** | ✅ Correct | `tan(angle)×100` matches standard. |
| **Latitude correction** | ✅ Applied | dx uses cos(lat); see ISS-002. |
| **Max slope (95th percentile)** | ✅ Reasonable | Reduces impact of spikes/artifacts; outlier rule (1.5× 95th) is sensible. |
| **Steep sections &gt;15°** | ✅ Reasonable | 15° is a common “steep” threshold in terrain/design. |
| **Grade class thresholds** | ✅ Reasonable | Degree-based Flat/Gentle/Moderate/Steep/Extreme align with common usage. |
| **Min slope** | 🟢 Omission | Not in API; could add `minSlopeDegrees: slopes[0].degrees` if UI needs it. |
| **2-point vs Horn 3×3** | 🟢 Enhancement | Backend uses 2-point; Horn 3×3 is the GIS default and can yield smoother/richer gradients. Optional upgrade. |

#### Resolution

- **No bug:** Methods and formulas are correct and consistent with common practice.
- **Optional:** Document in `00_BACKEND_DATA_PROCESSING_REPORT.md` that (1) max slope may be 95th percentile when the absolute max is treated as an outlier, and (2) slope is computed with a 2-point gradient; Horn 3×3 could be noted as a possible future improvement.
- **Optional:** If “Min slope” is required for UI/reports, add `minSlopeDegrees` (and optionally `minSlopePercent`) to the slope metrics response.

#### Completion Checklist

- [ ] Optional: add 95th-percentile and 2-point method to Slope section in `00_BACKEND_DATA_PROCESSING_REPORT.md`
- [ ] Optional: add `minSlopeDegrees` / `minSlopePercent` to slope metrics if product needs it

---

### ISS-009: Surface Conditions (Surface Type, Roughness, Traction Index, Obstacle Density) – Method Check

**Severity:** 🟢 Low  
**Status:** 🔄 In Progress (Traction index enhanced with scientific formula)  
**Component:** Surface Conditions  
**File:** `server/services/terrainAnalysisService.js` → `calculateRealSurfaceMetrics` (949–1032), `classifyTerrainFromSRTM` (132–238), `calculateRouteTractionIndex` (1290–1341)

#### Data Used and How Each Output Is Calculated

**1. Roughness (surfaceRoughness, roughnessIndex)**

- **Data:** Elevation grid only (no slope, no latitude in the roughness loop).
- **Per cell:** For each interior cell (i,j), take a 3×3 neighborhood (center + 8 neighbors). Compute **standard deviation** of those 9 elevation values (in meters). Requires ≥5 valid values; otherwise cell is skipped.
- **Aggregate:** Collect all cell roughnesses → sort → `avgRoughness` = mean, `maxRoughness` = max.
- **Outputs:**
  - `surfaceRoughness` = `avgRoughness` (meters).
  - `roughnessIndex` = `min(100, avgRoughness * 10)` → 0–100 scale. So ~10 m average std dev → 100.

**2. Traction Index**

- **Data:** Only the aggregated surface metrics.
- **Formula:** `tractionIndex = max(0, 100 - (avgRoughness * 10))` = `100 - roughnessIndex` when `roughnessIndex = avgRoughness * 10`.
- **Meaning:** Purely inverse of the 0–100 roughness scale; higher roughness → lower “traction” score.
- **✅ Updated (January 26, 2026):** Now uses **scientific traction index** via `calculateRouteTractionIndex()` (~1290-1341). Formula: `tractionIndex = min(100, baseTraction × moistureFactor × surfaceFactor × dustPenalty × vegPenalty × tempPenalty)`. Inputs: Roughness, surface type, moisture, dust factor, vegetation (optional), temperature (optional). Based on Lyasko (2010) TPA, FM 5-430, Bekker, pavement friction. Used in component stress. See `Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`.

**3. Obstacle Density**

- **Data:** Same per-cell roughness values (std dev in 3×3) and their distribution.
- **Logic:** `roughnessForObstacles` = 95th percentile of roughness; if `maxRoughness > 2 * percentile95`, treat max as outlier and use 95th, else use max.
- **Formula:** `obstacleDensity = min(100, roughnessForObstacles * 5)`.
- **Meaning:** Scaled “high” local roughness (filtered for outliers) as a 0–100 “obstacle density” index.

**4. Surface Type**

- **Data:** Elevation profile (mean, range), slope metrics (max Slope, avgSlope), **surfaceMetrics.roughnessIndex**, latitude.
- **Source:** Set inside `classifyTerrainFromSRTM`, not in `calculateRealSurfaceMetrics`. It is a **rule-based label** from terrain branch + roughness bands.
- **Terrain branches:** High Mountain / Mountainous / Hilly / Plateau / Desert–Plains / Moderate, using elevation and slope thresholds.
- **Within each branch:** `surfaceType` is chosen from roughness ranges, e.g.:
  - `roughness > 60` → Rocky Path  
  - `roughness 40–60` → Dirt Track  
  - `roughness 20–40` → Gravel Road  
  - `roughness < 20` → Paved Road  
  (some branches use 30–30 as “Mixed Terrain”; desert/plains use &lt;70 for Dirt, etc.)
- **Output:** One of: Rocky Path, Dirt Track, Gravel Road, Paved Road, Mixed Terrain.

#### Web / Literature Check

**Roughness**

- **Riley et al. (1999) Terrain Ruggedness Index (TRI):**  
  TRI = √[Σ(center − neighbor_i)²] over 8 neighbors → uses **center as reference**.  
  GRASS r.tri uses “mean of absolute deviations” from **center**.
- **Backend:** Uses **standard deviation of the 9 values** (center + 8 neighbors) → reference is the **mean** of the window, not the center.
- **Conclusion:** Backend roughness is **not** the classic Riley TRI. It is a **valid** local elevation-variability measure (std dev in a 3×3 window is used in GIS, e.g. R `terra`, PostGIS-style “roughness” interpretations). So method is defensible but different from TRI; doc should call it “std dev in 3×3” or “local elevation variability,” not “TRI.”
- **RoughnessIndex = avgRoughness × 10, capped at 100:** No universal standard; scaling factor and cap are design choices.

**Traction index**

- No standard “traction index = 100 − roughness” formula found. Traction in off‑road/terramechanics is usually from soil/contact models (e.g. Bekker), not a simple inverse of DEM roughness.
- **Conclusion:** `tractionIndex = 100 - roughnessIndex` is a **heuristic** “smooth = better traction” proxy, reasonable for UI, not a validated traction model.
- **Scientific sources and correct method:** See **`Reports/14_TRACTION_INDEX_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`** for traction coefficient (force/normal force), Bekker/VCI/Lyasko TPA (soil moisture), pavement wet/dry, and guidance for using the app’s environmental data in a traction-like index.

**Obstacle density**

- No standard “obstacle density = k × max/95th roughness” formula found. “Obstacle density” in mobility/robotics is often from point clouds or obstacle maps, not DEM roughness.
- **Conclusion:** Current formula is a **heuristic** that maps “high local elevation variability” to a 0–100 index; the factor 5 and use of 95th percentile are design choices.
- **Scientific sources and impact on stress:** See **`Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md`** for obstacle definitions (discrete objects, step heights), detection methods (point clouds, LiDAR, step-height analysis), impact on component stress (14× to 3,328× faster fatigue failure), validation of current roughness-based proxy, and proposed improvements.

**Surface type**

- **Source:** Rule-based classification from elevation, slope, and roughnessIndex in `classifyTerrainFromSRTM`. No single standard for “Surface Type” or for the exact roughness thresholds (20, 40, 60, etc.).
- **Conclusion:** Implementation-defined but consistent internally; roughness bands drive Paved / Gravel / Dirt / Rocky / Mixed.
- **Scientific sources and component impact:** See **`Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`** for surface type definitions (ISTVS standards), impact on component stress (2× tire wear on gravel, 14× to 3,328× faster fatigue, 2× oil consumption), environmental interactions (moisture + surface type, temperature + surface type), and proposed improvements.

#### Findings

| Item | Status | Note |
|------|--------|------|
| **Roughness formula** | ⚠️ Different from TRI | Std dev of 3×3 (mean-based) vs Riley TRI (center-based). Both are valid; doc should not label it “TRI” unless switched to center-based. |
| **Roughness 0–100 scale** | ✅ Reasonable | `avgRoughness * 10` capped at 100 is a simple, consistent choice. |
| **Traction index** | ✅ **Enhanced** | **✅ IMPLEMENTED (Jan 26, 2026):** Now uses scientific formula (roughness + moisture + surface + dust + veg + temp) based on Lyasko/TPA, FM 5-430, Bekker, pavement friction. Used in component stress. See `Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`. |
| **Obstacle density** | ✅ **Enhanced** | **✅ IMPLEMENTED (Jan 26, 2026):** Now uses step-height analysis (elevation changes > vehicle clearance, default 0.3m). Integrated into suspension stress (impact loading multiplier, up to 20% additional stress). Scientific sources and stress impact: `Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md`. |
| **Surface type** | ✅ **Enhanced** | **✅ IMPLEMENTED (Jan 26, 2026):** Now uses surface type impact factor with environmental interactions (moisture + surface, temperature + surface). Integrated into all component stress calculations (suspension, brake, engine, transmission). Scientific sources and component impact: `Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`. |

#### Resolution

- **✅ Traction index (COMPLETE):** Implemented scientific traction index using environmental data (moisture, surface type, dust, vegetation, temperature) plus roughness. Based on Lyasko (2010), FM 5-430, Bekker, pavement friction literature. Now used in component stress calculations. See `Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`.
- **Documentation:** In `00_BACKEND_DATA_PROCESSING_REPORT.md` (or equivalent), for Surface Conditions:
  - State that **roughness** is the **standard deviation of elevation in a 3×3 neighborhood** (in meters), and that it is **not** the Riley et al. TRI unless the formula is changed to center-based.
  - State that **traction index** is now a **scientific calculation** using roughness, moisture, surface type, dust, vegetation, and temperature (not just inverse of roughness).
  - State that **obstacle density** is a **derived index** (scaled high roughness), not a physical obstacle model.
- **Optional:** If alignment with literature is desired, consider adding a Riley-style TRI (center-based) or documenting both “local std dev” and “TRI” if both are ever computed.

#### Completion Checklist

- [x] **Traction index:** Implemented scientific traction index using env data (moisture, surface, dust, veg, temp) + roughness. Used in component stress.
- [ ] Update Surface Conditions / Roughness description in docs (std dev 3×3, not TRI; traction is now scientific, obstacle as heuristic)
- [ ] Optionally add Riley TRI or clearly name “elevation std dev in 3×3” in code/comments

---

- **Scientific sources and component impact:** See **`Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`** for surface type definitions (ISTVS standards), impact on component stress (2× tire wear on gravel, 14× to 3,328× faster fatigue, 2× oil consumption), environmental interactions (moisture + surface type, temperature + surface type), and proposed improvements.
**Related reports:**

- **Route-level roughness:** **`Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`** (Riley TRI, IRI, SAE, geomorphometry; path-aware roughness; `getRoughnessAtPoint` / `calculateRouteRoughnessProfile`).
- **Traction index (scientific sources):** **`Reports/14_TRACTION_INDEX_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`** (traction coefficient, Bekker, cone index/VCI, Lyasko TPA soil moisture, pavement friction wet/dry; scientific definition and literature).
- **Traction index (data & implementation):** **`Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`** — **✅ IMPLEMENTED** — Backend formulas for Temp/Moisture/Veg/Dust; scientific traction formula; implementation in `terrainAnalysisService.js`; used in component stress.
- **Obstacle density (scientific sources + stress impact):** **`Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md`** — Obstacle definitions (discrete objects, step heights), detection methods (point clouds, step-height analysis), impact on component stress (14× to 3,328× faster fatigue failure), validation of current roughness-based proxy, proposed improvements.
- **Surface type (scientific sources + component impact):** **`Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`** — Surface type definitions (ISTVS standards), impact on component stress by surface type (paved/gravel/dirt/rocky), environmental interactions (moisture + surface, temperature + surface), proposed improvements.

---

## Future Issues (To Be Added)

*Add new issues here as they are discovered*

| ID | Severity | Status | Component | Description |
|----|----------|--------|-----------|-------------|
| ISS-010 | | ⬜ | | |

---

## Change Log

| Date | Issue ID | Change | Author |
|------|----------|--------|--------|
| 2026-01-26 | All | Initial documentation of 6 issues | AI Assistant |
| 2026-01-26 | ISS-007 | Added Elevation Profile (Gain, Loss, Max, Min) method check and doc findings | AI Assistant |
| 2026-01-26 | ISS-007 | Applied doc updates: ascent/descent clarified, limitation note added | AI Assistant |
| 2026-01-26 | ISS-008 | Added Slope Analysis (Max/Min, Steep Sections, Grade Class) method check and validation | AI Assistant |
| 2026-01-26 | ISS-009 | Added Surface Conditions (Surface Type, Roughness, Traction Index, Obstacle Density) method check and validation | AI Assistant |
| 2026-01-26 | ISS-009 | **Traction index enhanced:** Implemented scientific traction index using env data (moisture, surface, dust, veg, temp) + roughness. Based on Lyasko/TPA, FM 5-430, Bekker, pavement friction. Now used in component stress. | AI Assistant |

---

## Notes

- Issues ISS-001 through ISS-004 are documentation fixes
- Issues ISS-005 and ISS-006 are code/database enhancements
- Recommend fixing documentation issues first before code changes
- Physics-based implementation (ISS-005) depends on ISS-006

---

*This is a living document. Update status and add new issues as needed.*
