# Enhanced Predictive Component Analysis - Formula Report

## Overview

The component stress calculations are in `server/services/terrainAnalysisService.js` (lines 1081-1188). All calculations use a **basic linear wear model** without physics simulation.

**✅ Updated (January 26, 2026):** Suspension now uses **scientific traction index** (combines roughness, moisture, surface type, dust, vegetation, temperature). Brake, engine, and transmission now include **environmental factors** (moisture, dust, traction). See **`Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`** for implementation details.

**When fixing or calibrating formulas that use roughness:** See **`Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`** for how `roughnessIndex` / `surfaceRoughness` are defined (Riley TRI vs std-dev), scientific sources (Riley et al., IRI, SAE), and how to use **route-level roughness** (path-aware `getRoughnessAtPoint`, `calculateRouteRoughnessProfile`) so stress reflects the traversed path instead of grid-wide averages.

---

## Input Parameters

| Parameter | Source | Description |
|-----------|--------|-------------|
| `distanceKm` | Route | Total route distance in km |
| `cargoWeightFactor` | Vehicle | `1 + (cargoKg / 5000)` — +10% stress per 5,000 kg |
| `tractionIndex` | **Scientific calculation** | **Route-level traction index (0–100)** using roughness, surface type, moisture, dust, vegetation, temperature. **✅ Now used in suspension stress.** See `Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`. |
| `roughnessIndex` | SRTM / terrain | Surface roughness (0–100 scale). **Definition and route-level usage:** see `Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`. **Note:** Still used in traction index calculation; suspension now uses traction index instead. |
| `obstacleDensity` | SRTM / terrain | Obstacle density (0–100 scale) from step-height analysis. **✅ Now used in suspension stress.** **Definition:** see `Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md`. |
| `surfaceType` | SRTM / terrain | Surface type (Paved Road, Gravel Road, Dirt Track, Rocky Path, Mixed Terrain). **✅ Now used in all component stress calculations.** **Definition:** see `Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`. |
| `maxSlopeDegrees` | SRTM | Maximum slope on route |
| `avgSlopeDegrees` | SRTM | Average slope on route |
| `steepSectionsPercent` | SRTM | % of route > 15° slope |
| `ascent` | Elevation | Total climb in meters |
| `descent` | Elevation | Total descent in meters |
| `moisture` | Weather | Moisture level (Wet/Moist/Moderate/Dry/Arid). **✅ Now used in brake stress.** |
| `dustFactor` | Weather | Dust factor (0–100). **✅ Now used in engine stress.** |

---

## Formula Breakdown

### 1. Suspension Stress

**Inputs:** **Traction index** (scientific, env-aware), **obstacle density** (step-height-based), **surface type** (with environmental interactions), distance, cargo weight  

**✅ Updated (January 26, 2026):** Now uses **scientific traction index** instead of roughness alone. Traction index combines roughness, surface type, moisture, dust, vegetation, and temperature. Lower traction → more suspension stress.

**✅ Updated (January 26, 2026):** Now includes **obstacle density** (step-height-based) to account for impact loading from terrain obstacles. Scientific evidence: obstacles cause 14× to 3,328× faster fatigue failure in suspension components.

**✅ Updated (January 26, 2026):** Now includes **surface type** impact factor (scientific: 2× tire wear on gravel, 14× to 3,328× faster fatigue on rough). Environmental interactions: moisture + surface type (wet dirt = mud, ×1.5), temperature + surface type (high temp + gravel/dirt = more dust, ×1.1).

*(Traction index implementation: **`Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`**. Roughness definition: **`Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`**. Obstacle density: **`Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md`**. Surface type: **`Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`**.)*

```
effectiveRoughnessForSuspension = 100 - tractionIndex   (tractionIndex from calculateRouteTractionIndex)
roughnessFactor = effectiveRoughnessForSuspension / 100   (0.0 - 1.0)
distanceFactor  = distanceKm / 100                        (per 100km)

obstacleDensity = surfaceMetrics.obstacleDensity          (0-100, from step-height analysis)
obstacleFactor = 1 + (obstacleDensity / 100) × 0.2        (1.0 - 1.2, up to 20% additional stress)

surfaceType = terrainClassification.surfaceType          (Paved Road, Gravel Road, Dirt Track, Rocky Path, Mixed Terrain)
surfaceTypeFactor = calculateSurfaceTypeImpact(surfaceType, weatherData)  (1.0 - 2.0+, with env interactions)

baseWearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor
wearRate = baseWearRate × obstacleFactor × surfaceTypeFactor  (obstacle + surface type multipliers)

postMissionHealth = currentHealth - wearRate
nextService = max(150, 500 - roughnessFactor × 300) km
```

**Example:** Traction index 40 (low traction), Obstacle density 60, Surface type: Dirt Track (wet), Distance 200km, No cargo
- `effectiveRoughness = 100 - 40 = 60`
- `roughnessFactor = 0.6`
- `obstacleFactor = 1 + (60/100) × 0.2 = 1.12` (12% additional stress from obstacles)
- `surfaceTypeFactor = 1.6 (base) × 1.5 (wet) = 2.4` (Dirt Track + Wet = mud formation)
- `baseWearRate = 0.6 × 15 × 2.0 × 1.0 = 18%`
- `wearRate = 18% × 1.12 × 2.4 = 48.38%`

**Note:** If traction index is not provided, falls back to `roughnessIndex` for backward compatibility. Obstacle density uses step-height analysis (elevation changes > vehicle clearance threshold, default 0.3m). Surface type factor includes environmental interactions (moisture, temperature).

---

### 2. Brake Stress

**Inputs:** Max slope, total descent, distance, cargo weight, **moisture** (environmental), **surface type** (with environmental interactions)

**✅ Updated (January 26, 2026):** Now includes **surface type** factor for dust contamination (gravel/dirt roads) and variable friction (rocky paths). Combined with moisture environmental factor.

**✅ Updated (January 26, 2026):** Now includes **moisture-based environmental factor**. Wet/moist conditions increase brake wear (longer stopping, more heat).

```
slopeFactor   = maxSlopeDegrees / 45            (normalized to 0-1)
descentFactor = descent / 1000                  (per 1000m descent)
distanceFactor = distanceKm / 100

// Environmental factor: moisture
envFactor = 1.0
if (moisture === 'Wet') envFactor = 1.2      // +20% wear
else if (moisture === 'Moist') envFactor = 1.1  // +10% wear

// Surface type factor: dust contamination, variable friction
surfaceTypeFactor = 1.0
if (surfaceType === 'Gravel Road' || surfaceType === 'Dirt Track') surfaceTypeFactor = 1.1  // Dust contamination
else if (surfaceType === 'Rocky Path') surfaceTypeFactor = 1.15  // Frequent speed changes

combinedFactor = envFactor × surfaceTypeFactor

wearRate = (slopeFactor × 20 + descentFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor

postMissionHealth = currentHealth - wearRate
nextService = max(200, 800 - slopeFactor × 400) km
```

**Example:** Max slope 30°, Descent 1500m, Distance 200km, Moisture: Wet, Surface: Gravel Road
- `envFactor = 1.2` (wet)
- `surfaceTypeFactor = 1.1` (gravel road dust contamination)
- `combinedFactor = 1.2 × 1.1 = 1.32`
- `wearRate = (0.67 × 20 + 1.5 × 10) × 2.0 × 1.32 = (13.4 + 15) × 2 × 1.32 = 75.0%`

---

### 3. Engine Stress

**Inputs:** Total ascent, average slope, distance, cargo weight, **dust factor** (environmental), **surface type** (with environmental interactions)

**✅ Updated (January 26, 2026):** Now includes **surface type** factor for power demand variation (2× oil consumption on gravel, 20-40% higher fuel on unpaved). Combined with dust environmental factor.

**✅ Updated (January 26, 2026):** Now includes **dust-based environmental factor**. High dust increases engine wear (air filter, contaminants).

```
ascentFactor  = ascent / 1000                   (per 1000m climb)
slopeFactor   = avgSlopeDegrees / 30            (normalized)
distanceFactor = distanceKm / 100

// Environmental factor: dust
envFactor = 1.0
if (dustFactor > 70) envFactor = 1.1      // High dust: +10% wear
else if (dustFactor > 40) envFactor = 1.05  // Moderate dust: +5% wear

// Surface type factor: power demand variation
surfaceTypeFactor = 1.0
if (surfaceType === 'Gravel Road') surfaceTypeFactor = 1.2   // 2× oil consumption
else if (surfaceType === 'Dirt Track') surfaceTypeFactor = 1.4  // High power demand
else if (surfaceType === 'Rocky Path') surfaceTypeFactor = 1.6   // Extreme power spikes

combinedFactor = envFactor × surfaceTypeFactor

wearRate = (ascentFactor × 15 + slopeFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor

postMissionHealth = currentHealth - wearRate
heatLoad = (ascentFactor + slopeFactor) × 50
nextService = max(300, 1000 - ascentFactor × 500) km
```

**Example:** Ascent 2000m, Avg slope 10°, Distance 200km, Dust factor: 80, Surface: Gravel Road
- `envFactor = 1.1` (high dust)
- `surfaceTypeFactor = 1.2` (gravel road: 2× oil consumption)
- `combinedFactor = 1.1 × 1.2 = 1.32`
- `wearRate = (2.0 × 15 + 0.33 × 10) × 2.0 × 1.32 = (30 + 3.3) × 2 × 1.32 = 87.9%`

---

### 4. Transmission Stress

**Inputs:** Average slope, steep sections %, distance, cargo weight, **traction index** (environmental)

**Validation:** Paper physics formulas (shift frequency, torque loading, clutch wear) and parameter corrections (G_ratio 0.75–2.48, T_rated vehicle-specific) are in **`Reports/06_TRANSMISSION_MODEL_VALIDATION.md`**. Cross-reference: Reports 02 (formulas), 07–08 (vehicle specs).

**✅ Updated (January 26, 2026):** Now includes **traction-based environmental factor**. Low traction increases transmission wear (more slip, more gear/throttle cycling).

```
slopeFactor  = avgSlopeDegrees / 30             (normalized)
steepFactor  = steepSectionsPercent / 100       (0.0 - 1.0)
distanceFactor = distanceKm / 100

// Environmental factor: traction
envFactor = 1.0
if (tractionIndex < 40) envFactor = 1.10      // Very low traction: +10% wear
else if (tractionIndex < 50) envFactor = 1.05  // Low traction: +5% wear

// Surface type factor: gear change frequency and torque demand
surfaceTypeFactor = 1.0
if (surfaceType === 'Rocky Path') surfaceTypeFactor = 1.3   // Frequent gear changes, high torque
else if (surfaceType === 'Dirt Track') surfaceTypeFactor = 1.2  // Wheel slip increases load
else if (surfaceType === 'Gravel Road') surfaceTypeFactor = 1.1  // Moderate gear changes

combinedFactor = envFactor × surfaceTypeFactor

wearRate = (slopeFactor × 12 + steepFactor × 8) × distanceFactor × cargoWeightFactor × combinedFactor

postMissionHealth = currentHealth - wearRate
strain = (slopeFactor + steepFactor) × 50
nextService = max(250, 900 - slopeFactor × 400) km
```

**Example:** Avg slope 10°, 25% steep sections, Distance 200km, Traction index: 35
- `wearRate = (0.33 × 12 + 0.25 × 8) × 2.0 × 1.1 = (4.0 + 2.0) × 2 × 1.1 = 13.2%`

---

## Current Limitations

| Issue | Description |
|-------|-------------|
| **No speed factor** | Wear doesn't consider vehicle speed |
| **Linear model** | Doesn't account for non-linear wear patterns |
| **No thermal modeling** | Brake heat buildup not calculated |
| **No acceleration** | Stop-start cycles not factored |
| **Static coefficients** | Fixed multipliers (15, 20, 10, etc.) not calibrated to real data |
| **No component age** | Doesn't consider existing wear/fatigue |
| **No weather impact** | ~~Rain, temperature not factored into wear~~ **✅ FIXED:** Moisture (brake), dust (engine), traction (suspension, transmission) now included |
| **No vehicle type** | Same formula for all vehicles |

---

## Enhancement Opportunities

### High Impact
1. **Add speed/velocity factor** — Higher speeds = more stress
2. **Add brake thermal model** — Heat accumulation on descents
3. **Add vehicle-specific coefficients** — Different formulas per vehicle type
4. **Add cumulative fatigue** — Historical mission stress accumulation

### Medium Impact
5. ~~**Add weather multipliers** — Wet conditions increase brake wear~~ **✅ DONE:** Moisture factor in brake stress
6. **Add stop-start cycle counting** — Transmission stress from terrain
7. **Add acceleration/deceleration events** — From route geometry
8. **Calibrate coefficients** — Use real maintenance data

### Advanced (Phase II)
9. **Machine learning model** — Train on historical failure data
10. **Real-time sensor integration** — OBD-II / CAN bus data
11. **Predictive failure curves** — Weibull distribution modeling

---

## Output Structure

Each component returns:

```javascript
{
    currentHealth: number,      // Starting health (0-100)
    wearRate: number,          // Predicted wear % for this mission
    postMissionHealth: number, // Health after mission (0-100)
    stressIndex/loadFactor/heatLoad/strain: number,  // Component-specific metric
    nextService: number        // Recommended km until maintenance
}
```

---

## File Location

**Main calculation:** `server/services/terrainAnalysisService.js`
- Lines 1216-1239: Main `calculateRealComponentStress()` function
- Lines 1241-1290: `calculateSurfaceTypeImpact()` function (surface type + environmental interactions)
- Lines 1252-1374: Suspension calculation (now includes obstacle density + surface type)
- Lines 1378-1423: Brake calculation (now includes surface type)
- Lines 1425-1471: Engine calculation (now includes surface type)
- Lines 1473-1502: Transmission calculation (now includes surface type)
- Lines 1057-1163: `calculateStepHeightObstacleDensity()` function (scientific obstacle detection)

---

## Related Reports

| Report | Purpose |
|--------|---------|
| **`Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md`** | Obstacle density definitions, step-height analysis, impact on component stress (14× to 3,328× faster fatigue), implementation details |
| **`Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`** | Surface type definitions (ISTVS standards), impact on component stress by surface type (paved/gravel/dirt/rocky), environmental interactions (moisture + surface, temperature + surface), implementation details |
| **`Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`** | Roughness definitions (TRI, std-dev), scientific sources, and **route-level roughness** so suspension (and other) stress formulas use path-aware roughness. Use when fixing/calibrating inputs that depend on `roughnessIndex` or `surfaceRoughness`. |
| **`Reports/15_TRACTION_INDEX_DATA_AND_STRESS_INTEGRATION.md`** | **Data needed for route-level traction:** Temperature, Moisture, Vegetation Cover, Dust Factor — where they come from in the backend (formulas/methods). **Scientific traction index** using those four plus roughness and surface type. **How to use traction in the 4 component stress formulas** (suspension driven by traction; optional brake/engine/transmission env factors). **✅ IMPLEMENTED** — See §8 for code locations. |
| **`Reports/06_TRANSMISSION_MODEL_VALIDATION.md`** | **Transmission:** Validation of paper formulas (f_shift = k×D×v, T_transmission, W_clutch). Corrections: G_ratio 0.75–2.48 (4L80E), T_rated vehicle-specific (597 N·m HMMWV; config has transmission_torque_nm). Cross-references Reports 01, 02, 07, 08. |
