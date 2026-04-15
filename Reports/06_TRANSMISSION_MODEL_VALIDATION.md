# Transmission Wear Model Validation Report

**Date:** January 26, 2026  
**Related Reports:**
- **01** `Reports/01_COMPONENT_STRESS_FORMULAS_REPORT.md` — Current calibrated transmission formula (slope + steep + distance + traction/surface factors)
- **02** `Reports/02_PAPER_FORMULAS_EXTRACTION_REPORT.md` — Paper transmission formulas: f_shift, T_transmission, W_clutch (source of formulas validated here)
- **07** `Reports/07_VEHICLE_MODELS_REPORT.md` — Vehicle specs (HMMWV 4L80E 597 N·m, MRAP Allison 3000, JLTV, M113)
- **08** `Reports/08_VEHICLE_PHYSICS_PARAMETERS_REFERENCE.md` — Verified transmission torque and gear ratios (4L80E: 0.75–2.48, 597 N·m)

---

## 1. SHIFT FREQUENCY FORMULA

### Paper:
```
f_shift = k_terrain × D_fractal × v_avg
```
Where: k_terrain = 0.5, D_fractal = fractal dimension, v_avg = speed (km/h)

### Validation:

| Aspect | Finding |
|--------|---------|
| Concept | ✅ Terrain complexity increases shift frequency |
| Fractal correlation | ✅ Research confirms D_fractal affects vehicle dynamics |
| Formula form | ⚠️ Novel/empirical - no standard industry formula exists |

**Research Support:**
- Fractal dimension 2.3→2.6 reduces vehicle success rate by 22-25% (arXiv:2501.02172)
- Rough terrain causes "loop shifting" - rapid gear hunting (MATEC Conf. 2017)
- Terrain recognition systems adjust shift schedules based on roughness

**FINDING: REASONABLE CONCEPT, EMPIRICAL COEFFICIENTS**

The relationship between terrain complexity (fractal dimension) and shift frequency is supported by research, but the specific formula `f = k × D × v` is a **novel approximation**. The coefficient k_terrain = 0.5 requires calibration.

---

## 2. TORQUE LOADING

### Paper:
```
T_transmission = T_engine × G_ratio × η_trans
T_engine = P_required / ω_engine
```
Where: G_ratio = 1.0-4.5, η_trans = 0.95

### Validation (HMMWV 4L80E Specs):

| Parameter | Paper | Actual 4L80E |
|-----------|-------|--------------|
| Gear ratios | 1.0-4.5 | 0.75-2.48 |
| Max torque | - | 440 lb-ft (597 N·m) input |
| Efficiency | 0.95 | 0.85-0.95 typical |

**Gear Ratio Comparison:**
| Gear | 4L80E Actual | Paper Range |
|------|--------------|-------------|
| 1st | 2.48:1 | ✅ Within 1.0-4.5 |
| 2nd | 1.48:1 | ✅ Within range |
| 3rd | 1.00:1 | ✅ Within range |
| 4th | 0.75:1 | ❌ Below 1.0 |

**FINDING: MOSTLY CORRECT**

Paper's G_ratio range of 1.0-4.5 should be **0.75-2.48** to match actual 4L80E. The torque calculation method is standard.

---

## 3. CLUTCH WEAR MODEL

### Paper:
```
W_clutch = k_clutch × N_shifts × (T_transmission / T_rated)^1.5
```
Where: T_rated = 400 N·m

### Validation:

| Aspect | Finding |
|--------|---------|
| Wear ∝ N_shifts | ✅ Confirmed - SAE 2019-01-0335 |
| Wear ∝ Torque^n | ✅ Confirmed - energy-based wear models |
| Exponent 1.5 | ⚠️ Plausible but empirical |
| T_rated = 400 N·m | ❌ Low - 4L80E rated 597 N·m |

**Industry Wear Models:**
- Volumetric wear based on friction plate thickness (SAE 2014-01-1773)
- Energy dissipation: W ∝ ∫(T × Δω) dt (ScienceDirect automotive drivetrain)
- Linear damage accumulation for fatigue prediction

**FINDING: REASONABLE FORM, PARAMETER CORRECTION NEEDED**

T_rated should be **~600 N·m** to match 4L80E input torque capacity (440 lb-ft ≈ 597 N·m).

---

## 4. FRACTAL DIMENSION USE

### Paper Approach:
Uses D_fractal from terrain analysis to predict shift frequency and transmission stress.

### Research Validation:

| Study | Finding |
|-------|---------|
| arXiv:2501.02172 | D = 2.3→2.6 reduces traversal success 22-25% |
| ScienceDirect (2012) | Exponential relationship: RMS elevation ∝ fractal parameters |
| IJVD (2014) | Fractal models predict ride quality and max safe speed |

**FINDING: VALID AND INNOVATIVE**

Using fractal dimension to characterize terrain complexity is well-supported by academic research. This is a **strength** of the FracAdapt approach.

---

## 5. HMMWV TRANSMISSION SPECS

### Paper vs Actual:

| Parameter | Paper | 4L80E Actual |
|-----------|-------|--------------|
| Type | - | 4-speed automatic |
| Gear range | 1.0-4.5 | 0.75-2.48 |
| T_rated | 400 N·m | 597 N·m (440 lb-ft) |
| Efficiency | 0.95 | 0.85-0.95 |

---

## SUMMARY

| Formula | Status | Notes |
|---------|--------|-------|
| Shift frequency concept | ✅ VALID | Research supports terrain-shift correlation |
| f_shift = k × D × v | ⚠️ EMPIRICAL | Novel formula, needs calibration |
| Torque calculation | ✅ CORRECT | Standard approach |
| **Gear ratio range** | ❌ **INCORRECT** | Should be 0.75-2.48, not 1.0-4.5 |
| Clutch wear form | ✅ REASONABLE | Standard wear model structure |
| **T_rated = 400 N·m** | ❌ **LOW** | Should be ~600 N·m for 4L80E |
| Fractal dimension use | ✅ INNOVATIVE | Well-supported by research |
| Transmission efficiency | ✅ CORRECT | η = 0.95 is reasonable |

---

## CORRECTIONS REQUIRED

### 1. Gear Ratio Range
**Current:** G_ratio = 1.0-4.5
**Corrected:** G_ratio = 0.75-2.48 (4L80E actual)

### 2. Rated Torque
**Current:** T_rated = 400 N·m
**Corrected:** T_rated = 597 N·m (~600 N·m)

### 3. Shift Frequency Coefficient
**Current:** k_terrain = 0.5
**Status:** Requires calibration against real shift data

---

## RECOMMENDATION

**Overall Assessment: CONCEPTUALLY SOUND** - The transmission model uses innovative fractal-based terrain analysis. Two parameter corrections needed:
1. Update gear ratios to actual 4L80E values (0.75–2.48) when implementing physics-based transmission model
2. Use vehicle-specific T_rated (already in config — see Implementation Status below)

The fractal dimension approach to predicting terrain-induced transmission stress is a **unique strength** of the FracAdapt system.

---

## CROSS-REFERENCE: REPORTS 01, 02, 07, 08

### From Report 01 (Component Stress Formulas)
- **Calibrated transmission formula (current code):**  
  `wearRate = (slopeFactor × 12 + steepFactor × 8) × distanceFactor × cargoWeightFactor × combinedFactor`  
  with traction env factor and surface type factor (Report 01 documents these; backend `calculateTransmissionStress` currently uses slope + steep + distance + cargo only — no traction/surface multipliers in code).
- Inputs: avgSlopeDegrees, steepSectionsPercent, distanceKm, cargoWeightFactor; Report 01 adds tractionIndex and surfaceType for env/surface factors.

### From Report 02 (Paper Formula Extraction)
- **Shift frequency:** `f_shift = k_terrain × D_fractal × v_avg` (shifts per km); k_terrain = 0.5.
- **Torque:** `T_transmission = T_engine × G_ratio × η_trans`, `T_engine = P_required / ω_engine`; G_ratio 1.0–4.5, η_trans = 0.95.
- **Clutch wear:** `W_clutch = k_clutch × N_shifts × (T_transmission / T_rated)^1.5`; T_rated = 400 N·m (paper).
- **Corrections from Report 06:** G_ratio = 0.75–2.48, T_rated = 597 N·m for HMMWV.

### From Report 07 (Vehicle Models)
- HMMWV: 4L80E, 597 N·m (440 lb-ft).
- MRAP: Allison 3000, 1,559 N·m.
- JLTV: 900+ N·m.
- M113: Allison X200-4B (tracked).
- Recommends vehicleSpecs with `transmission_torque_nm` per vehicle.

### From Report 08 (Vehicle Physics Parameters Reference)
- **4L80E (HMMWV):** Trans. torque capacity 597 N·m (440 lb-ft); gear ratios 1st 2.48, 2nd 1.48, 3rd 1.00, 4th 0.75 (DieselHub).
- **MRAP:** Allison 3000, 1,695 N·m (1,250 lb-ft).
- **JLTV:** 6-speed, 900+ N·m.
- **M113:** X200-4B, tracked.

**Validated data for physics-based transmission model:** Use G_ratio range **0.75–2.48** (or vehicle-specific ratios when available) and **vehicle-specific T_rated** from Report 08 / `vehiclePhysicsParameters.json`.

---

## IMPLEMENTATION STATUS

| Item | Status | Location |
|------|--------|----------|
| **Calibrated transmission stress** | ✅ Implemented | `terrainAnalysisService.js` → `calculateTransmissionStress()` |
| **Physics-based transmission model** | ❌ Not implemented | — (suspension, brake, engine physics are implemented; see Report 30) |
| **T_rated (vehicle-specific)** | ✅ In config | `server/config/vehiclePhysicsParameters.json` → `transmission_torque_nm` (HMMWV 597, MRAP 1695, JLTV 900, M113 0) |
| **Gear ratio range** | ⚠️ Paper only | Use 0.75–2.48 when implementing physics model (no gear ratio in config yet) |
| **Traction/surface factors in transmission** | ⚠️ Documented in Report 01 | Not present in current `calculateTransmissionStress()` — optional enhancement |

When implementing a physics-based transmission model (same process as suspension/brake/engine): use **f_shift = k_terrain × D_fractal × v_avg**, **T_transmission = T_engine × G_ratio × η_trans** with G_ratio ∈ [0.75, 2.48] (or vehicle-specific), **W_clutch = k_clutch × N_shifts × (T_transmission / T_rated)^1.5** with **T_rated** from `vehiclePhysicsParameters.json` (already corrected; do not use 400 N·m).
