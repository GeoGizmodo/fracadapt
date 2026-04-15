# Traction Index: Data You Need, Backend Formulas, and Stress Integration

**Created:** January 26, 2026  
**Last Updated:** January 26, 2026  
**Status:** ✅ **IMPLEMENTED** — Scientific traction index and env-based stress factors are now in `terrainAnalysisService.js`  
**Purpose:** (1) Document where your app gets **Temperature, Moisture Content, Vegetation Cover, Dust Factor** and what formulas the backend uses; (2) State what data is needed for an **accurate route-level traction index**; (3) Propose a **scientific traction-index formula** using those four plus roughness and surface type; (4) Show how to use that traction index in the **four component stress** formulas (suspension, brake, engine, transmission).  
**Related:** `Reports/01_COMPONENT_STRESS_FORMULAS_REPORT.md`, `Reports/14_TRACTION_INDEX_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`, `server/services/terrainAnalysisService.js`.

---

## 1. Data You Need for an Accurate Route-Level Traction Index

For a traction index that aligns with literature (Lyasko/TPA, FM 5-430, pavement friction, Bekker), you need at least:

| Data | Role in traction | Your app today |
|------|------------------|-----------------|
| **Moisture / wet–dry** | First-order: Lyasko (soil moisture 2–4× effect on drawbar pull); FM 5-430 (trafficability vs moisture); pavement wet &lt; dry | ✅ **Moisture level** from humidity + condition (Wet/Moist/Moderate/Dry/Arid) |
| **Surface type** | First-order: Bekker (cohesive vs frictional); paved vs gravel vs dirt vs rocky | ✅ **surfaceType** from `classifyTerrainFromSRTM` (Paved Road, Gravel Road, Dirt Track, Rocky Path, Mixed) |
| **Roughness / texture** | One factor among others: smoother → often better traction; route-level roughness from report 13 | ✅ **roughnessIndex** (today grid-wide; route-level via `calculateRouteRoughnessProfile` from report 13) |
| **Dust / wind–dry** | Contaminants reduce friction; dust/sand reduces traction | ✅ **Dust factor** from wind + humidity + condition |
| **Vegetation** | Proxy for soil type and moisture (low veg + arid → often loose/sand); optional modifier | ✅ **vegetationCover** from SRTM-derived terrain classification |
| **Temperature** | Secondary in most traction models; tire/brake grip in some models | ✅ **Temperature** from Open-Meteo or SRTM-derived |

**Conclusion:** You already collect the right *kinds* of data. For an accurate **route-level** traction index you need those same quantities **along the route** (or representative for the mission). Right now, weather is for the **start point** and mission duration; terrain/vegetation are for the **route bounding area**. Route-level roughness should use path-aware aggregation (report 13). Below we document exactly where each of the four env outputs comes from in the backend and then give a single traction formula that uses all of them.

---

## 2. Backend Formulas and Methods for Your Four Environmental Outputs

**Source:** `server/services/terrainAnalysisService.js`.

### 2.1 Temperature

| Source | Where | Formula / method |
|--------|--------|-------------------|
| **Open-Meteo** | `fetchWeatherData()` (~664–747) | Hourly `temperature_2m` for mission period; **avg** = mean of hourly values; **min/max** = min/max over that period. |
| **SRTM fallback** | `deriveEnvironmentalFromSRTM()` (~773–784) | `seaLevelTemp = 15 - |latitude - 30| * 0.5` (°C); `temperature = seaLevelTemp - (avgElevation / 1000) * 6.5` (lapse rate 6.5°C per 1000 m). |

**Output:** `weatherData.temperature` (and `temperatureMin`, `temperatureMax` when from Open-Meteo).

---

### 2.2 Moisture Content (Moisture Level)

| Source | Where | Formula / method |
|--------|--------|-------------------|
| **Open-Meteo** | `fetchWeatherData()` → `calculateMoistureLevel(avgHumidity, condition)` (~732) | **Humidity:** mean of hourly `relative_humidity_2m` (%). **Condition:** from precipitation + cloud (Rain/Drizzle/Clouds/Partly Cloudy/Clear). **Moisture level:** categorical. |
| **SRTM fallback** | `deriveEnvironmentalFromSRTM()` → `calculateMoistureLevel(humidity, 'Clear')` (~808) | **Humidity:** `70 - (avgElevation / 100)`, clamped 20–80 %. **Moisture level:** same categorical function. |

**`calculateMoistureLevel(humidity, condition)` (~1225–1233):**

```
Rain | Drizzle     → 'Wet'
Snow              → 'Moist'
humidity > 70     → 'Moist'
humidity > 40     → 'Moderate'
humidity > 20     → 'Dry'
else              → 'Arid'
```

**Output:** `weatherData.moisture` ('Wet' | 'Moist' | 'Moderate' | 'Dry' | 'Arid').  
**Note:** This is **atmospheric + precipitation** moisture (humidity + condition), not soil moisture %. For traction, literature uses soil moisture; your “moisture” is the right *proxy* for wet/dry and trafficability (Lyasko, FM 5-430) when soil data are unavailable.

---

### 2.3 Vegetation Cover

| Source | Where | Formula / method |
|--------|--------|-------------------|
| **SRTM-derived** | `classifyTerrainFromSRTM()` (~150–253) | Rule-based **%** from elevation, slope, latitude and terrain branch. |

**Formulas by terrain branch (simplified):**

- **High Mountain:** `vegetationCover = max(5, 30 - (avgElevation - 2500) / 50)`; then × latitude factor.
- **Mountainous:** `vegetationCover = max(10, 25 - (avgElevation - 1500) / 100)`; then × latitude factor.
- **Hilly:** `vegetationCover = min(50, 30 + (1500 - avgElevation) / 50)`; then × latitude factor.
- **Plateau:** `vegetationCover = max(10, 20 - (avgElevation - 1000) / 150)`; then × latitude factor.
- **Desert/Plains:** desert `5`; alluvial `min(60, 40 + (500 - avgElevation) / 20)`; then × latitude factor.
- **Moderate:** `vegetationCover = min(60, 35 + (10 - avgSlope) * 2)`; then × latitude factor.

**Latitude factor:** `(0.5 + (1 - |latitude|/90) * 0.5)`; final `vegetationCover = round(vegetationCover * latitudeFactor)`.

**Output:** `terrainClassification.vegetationCover` (0–100 %).  
**Note:** No NDVI/satellite; SRTM-only proxy. Useful as optional modifier for traction (e.g. low veg + arid + high dust → looser surface).

---

### 2.4 Dust Factor

| Source | Where | Formula / method |
|--------|--------|-------------------|
| **Open-Meteo** | `fetchWeatherData()` → `calculateDustFactor(avgWindSpeed_m/s, avgHumidity, condition)` (~733) | **Wind:** mean of hourly `wind_speed_10m` (km/h) ÷ 3.6 → m/s. **Humidity:** as above. **Condition:** as above. |
| **SRTM fallback** | `deriveEnvironmentalFromSRTM()` → `calculateDustFactor(windSpeed/3.6, humidity, 'Clear')` (~809) | **Wind:** `10 + (avgElevation/500) + (avgSlope*0.5)` km/h, then ÷ 3.6. **Humidity:** as above. |

**`calculateDustFactor(windSpeed, humidity, condition)` (~1237–1245):**

```
Rain | Snow  → 0
Else:
  windFactor   = min(100, windSpeed * 5)     // windSpeed in m/s
  humidityFactor = max(0, 100 - humidity)
  dustFactor   = round((windFactor + humidityFactor) / 2)
```

**Output:** `weatherData.dustFactor` (0–100).  
**Note:** Higher wind + lower humidity → higher dust; rain/snow zeroes it. No PM/particulate data; proxy for “dustiness” that affects traction and wear.

---

## 3. Current Gap: Component Stress Does Not Use Environmental Data

**Source:** `terrainAnalysisService.js` (~94–100).

`calculateRealComponentStress(elevationProfile, slopeMetrics, surfaceMetrics, distance, vehicleData)` is called **without** `weatherData` or `terrainClassification`. So **Temperature, Moisture, Vegetation, Dust** are **not** used in any of the four stress formulas today.

**Suspension** uses only `surfaceMetrics.roughnessIndex` (and distance, cargo). Brake/engine/transmission use slope, elevation, distance, cargo—no env.

To use a **scientific traction index** in stress, you must:

1. Compute a **route-level traction index** that uses moisture, surface type, roughness, dust (and optionally vegetation, temperature).
2. Pass that traction index (and any extra env inputs you want) into the stress logic.
3. Define how each component uses traction (and optionally dust/temp) in its formula.

---

## 4. Proposed Scientific Traction Index for the Route

A single **route-level traction index** on a 0–100 scale, using data you already have, can be:

**Inputs (all available per route or mission):**

- **roughnessIndex** — from surface metrics (today grid-wide; ideally route-level per report 13).
- **surfaceType** — from `classifyTerrainFromSRTM` (Paved Road, Gravel Road, Dirt Track, Rocky Path, Mixed Terrain).
- **moisture** — from `weatherData.moisture` (Wet | Moist | Moderate | Dry | Arid).
- **dustFactor** — from `weatherData.dustFactor` (0–100).
- **vegetationCover** — from `terrainClassification.vegetationCover` (0–100 %), optional.
- **temperature** — from `weatherData.temperature` (°C), optional.

**Formula (science-based, tunable):**

```
// 1) Base traction from surface texture (smooth = better)
baseTraction = 100 - min(100, roughnessIndex)

// 2) Moisture factor (Lyasko, FM 5-430, pavement wet < dry)
moistureFactor =
  Wet     → 0.55
  Moist   → 0.72
  Moderate→ 0.90
  Dry     → 1.00
  Arid    → 0.88   // dry but often loose/sand; slightly lower than Dry

// 3) Surface-type factor (Bekker / mobility: better traction on firmer/structured surface)
surfaceFactor =
  Paved Road   → 1.00
  Gravel Road  → 0.88
  Dirt Track   → 0.75
  Rocky Path   → 0.65
  Mixed Terrain→ 0.80

// 4) Dust penalty (contaminants reduce friction)
dustPenalty = 1 - (dustFactor / 100) * 0.25   // up to 25% loss at dustFactor=100

// 5) Optional: low vegetation + arid + high dust → looser surface
vegPenalty = 1
if (moisture === 'Arid' && dustFactor > 50 && vegetationCover < 15)
  vegPenalty = 0.92

// 6) Optional: extreme cold (e.g. < -10°C) slight grip reduction
tempPenalty = (temperature !== null && temperature < -10) ? 0.95 : 1

// 7) Route-level traction index (0–100)
tractionIndex_route = min(100, baseTraction * moistureFactor * surfaceFactor * dustPenalty * vegPenalty * tempPenalty)
```

**Rationale:**

- **Base:** Keeps “smooth → higher traction” (current idea), but roughness is only one factor.
- **Moisture:** Wet/Moist reduce traction (Lyasko, pavement wet/dry); Arid slightly below Dry (loose surfaces).
- **Surface:** Paved &gt; gravel &gt; dirt &gt; rocky matches Bekker/mobility intuition; exact numbers are for calibration.
- **Dust:** Reduces effective friction; 0.25 cap at 100 is conservative.
- **Veg/Temp:** Optional second-order effects; set to 1 if you skip them.

You can implement this in a new helper, e.g.:

`calculateRouteTractionIndex(surfaceMetrics, terrainClassification, weatherData, options?)`

and call it in `analyzeRouteComprehensive` after you have `surfaceMetrics`, `terrainClassification`, and `weatherData`, then pass `tractionIndex_route` into stress (and/or store it on the analysis object for the client).

---

## 5. Using the Traction Index in the Four Component Stress Formulas

**Reference:** `Reports/01_COMPONENT_STRESS_FORMULAS_REPORT.md`.

Today, only **suspension** uses terrain/surface via `roughnessIndex`. The proposal is to use **traction** as the main surface/env driver for suspension and, where useful, for the others.

### 5.1 Suspension

**Current (01 report):**  
`roughnessFactor = roughnessIndex/100`,  
`wearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor`.

**Proposed:**  
Use **traction** so that **lower traction → more suspension stress** (more slip, more shock loading):

```
tractionFactor = tractionIndex_route / 100   // 0–1, higher = better traction
// Stress increases when traction is lower (inverse relationship)
roughnessFactor = 1 - tractionFactor         // or keep (1 - tractionFactor) as "effective roughness"
wearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor
```

Or, keep the same structure but drive it from traction instead of roughness:

```
effectiveRoughnessForSuspension = 100 - tractionIndex_route
roughnessFactor = effectiveRoughnessForSuspension / 100
wearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor
```

So suspension stress is **driven by traction** (which already encodes roughness, moisture, surface, dust, etc.). Optionally you can still use `roughnessIndex` in the **traction** formula and drop it from the stress call.

### 5.2 Brakes

**Current:** Slope, descent, distance, cargo; no env.

**Proposed (optional):**  
- **Moisture:** Wet/Moist can increase brake wear (longer stopping, more heat). Multiply wear by e.g. 1.0 (Dry/Moderate), 1.1 (Moist), 1.2 (Wet), or use `weatherData.moisture` in a small table.  
- **Temperature:** Very high temps can reduce cooling; you could add a small factor from `weatherData.temperature` if you want.  
Implementation: add an optional `envFactor_brake` (default 1) derived from moisture (and temp if desired), and use `wearRate = … * envFactor_brake`.

### 5.3 Engine

**Current:** Ascent, slope, distance, cargo; no env.

**Proposed (optional):**  
- **Dust:** High dust can increase air-filter/engine wear. Use `dustFactor` so that e.g. `dustFactor > 70` adds a few percent to engine wear (e.g. `1 + (dustFactor/100)*0.1`).  
- **Temperature:** Extreme heat can derate performance; you could add a small factor from `weatherData.temperature` if desired.  
Implementation: add an optional `envFactor_engine` (default 1) from dust (and temp), and use `wearRate = … * envFactor_engine`.

### 5.4 Transmission

**Current:** Slope, steep sections %, distance, cargo; no env.

**Proposed (optional):**  
- **Traction:** Low traction implies more slip and more gear/throttle cycling (stop–go, wheel spin). You could add a small term that increases transmission wear when `tractionIndex_route` is low (e.g. when &lt; 40, add 5–10% to wear).  
Implementation: add an optional `envFactor_transmission = f(tractionIndex_route)` (e.g. 1.0 when traction ≥ 50, 1.05 when 40–50, 1.10 when &lt; 40), and use `wearRate = … * envFactor_transmission`.

---

## 6. Summary: Data Needed and Wiring

| Data | Where it comes from (backend) | Used in traction? | Used in stress today? | Proposed use in stress |
|------|-------------------------------|-------------------|------------------------|------------------------|
| **Temperature** | Open-Meteo avg/min/max or SRTM lapse rate | Optional (cold penalty) | No | Optional brake/engine temp factor |
| **Moisture** | `calculateMoistureLevel(humidity, condition)` | Yes (moistureFactor) | No | Traction (via traction index); optional brake moisture factor |
| **Vegetation Cover** | `classifyTerrainFromSRTM` (elevation/slope/lat rules) | Optional (vegPenalty) | No | Only via traction (arid + dust + low veg) |
| **Dust Factor** | `calculateDustFactor(wind, humidity, condition)` | Yes (dustPenalty) | No | In traction; optional engine dust factor |
| **Roughness** | `calculateRealSurfaceMetrics` (or route-level per report 13) | Yes (baseTraction) | Yes (suspension only) | Replaced/combined into traction for suspension |
| **Surface type** | `classifyTerrainFromSRTM` | Yes (surfaceFactor) | No | Via traction |

**Implementation order:**

1. Add **`calculateRouteTractionIndex(surfaceMetrics, terrainClassification, weatherData)`** using the formula in §4.
2. In **`analyzeRouteComprehensive`**, compute `tractionIndex_route` and pass it (and optionally `weatherData` / `terrainClassification`) into **`calculateRealComponentStress`**.
3. In **`calculateSuspensionStress`**, use **`tractionIndex_route`** instead of (or as “effective roughness” from) `roughnessIndex` so suspension wear is driven by the scientific traction index.
4. (Optional) Add moisture-based brake factor, dust-based engine factor, and traction-based transmission factor as in §5.

---

## 7. Related Reports

| Report | Purpose |
|--------|---------|
| **`Reports/01_COMPONENT_STRESS_FORMULAS_REPORT.md`** | Current formulas for suspension, brake, engine, transmission; inputs and multipliers. **✅ Updated** to reflect traction-based suspension and env factors in brake/engine/transmission. |
| **`Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`** | Route-level roughness (path-aware); use its output inside the traction base term if you want route-level traction. |
| **`Reports/14_TRACTION_INDEX_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`** | Scientific definition of traction, moisture/surface/dust in literature, and why “100 − roughness” alone is heuristic. |
