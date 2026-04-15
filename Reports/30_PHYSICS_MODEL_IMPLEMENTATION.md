# Physics-Based Component Model Implementation Report

**Date:** January 29, 2026  
**Status:** Implemented (Suspension + Brake + Engine + Transmission)  
**Related Reports:** 
- `02_PAPER_FORMULAS_EXTRACTION_REPORT.md`
- `03_SUSPENSION_MODEL_VALIDATION.md`
- `04_BRAKE_MODEL_VALIDATION.md`
- `05_ENGINE_MODEL_VALIDATION.md`
- `06_TRANSMISSION_MODEL_VALIDATION.md`
- `08_VEHICLE_PHYSICS_PARAMETERS_REFERENCE.md`

---

## 1. Executive Summary

This report documents the implementation of physics-based **suspension**, **brake**, **engine**, and **transmission** stress models alongside the existing calibrated linear models. Both calibrated and physics models are available: calibrated for production display, physics for comparison/research validation.

### Key Changes

1. **Backend:** Added `calculateSuspensionStressPhysics()`, `calculateBrakeStressPhysics()`, `calculateEngineStressPhysics()`, and `calculateTransmissionStressPhysics()` (shift frequency + torque loading + clutch wear)
2. **Backend:** Modified `calculateRealComponentStress()` to return all four physics outputs (`suspensionPhysics`, `brakePhysics`, `enginePhysics`, `transmissionPhysics`)
3. **Frontend:** "Physics-Based Model Comparison" section in RouteAnalysisCard shows suspension, brake, engine, and transmission physics
4. **Frontend:** `realTerrainAnalysisAPI.js` transforms all four physics model payloads

---

## 2. Model Comparison

### 2.1 Calibrated Linear Model (Production)

**Location:** `server/services/terrainAnalysisService.js` → `calculateSuspensionStress()`

```javascript
// Formula: empirically calibrated wear rate
baseWearRate = (0.5 + roughnessFactor * 2.5) * distanceFactor * cargoWeightFactor * √massFactor
wearRate = baseWearRate * obstacleFactor * surfaceTypeFactor
```

**Inputs:**
- Roughness/traction index (0-100)
- Distance (km)
- Cargo weight factor
- Vehicle mass factor
- Obstacle density (surface-type derived)
- Surface type factor (1.0-2.0)

**Outputs:**
- Wear rate: 0.01% - 5.0% per 100km (bounded)
- Realistic for mission planning

### 2.2 Physics-Based Model (Quarter-Car)

**Location:** `server/services/terrainAnalysisService.js` → `calculateSuspensionStressPhysics()`

**Scientific References:**
- Thomson (1993): Theory of Vibration with Applications
- Wong (2008): Theory of Ground Vehicles, Chapter 7
- Gillespie (1992): Fundamentals of Vehicle Dynamics
- Miner (1945): Cumulative Damage in Fatigue

**Formulas:**

| Step | Formula | Description |
|------|---------|-------------|
| 1 | ω_n = √(k_s / m_s) | Natural frequency (rad/s) |
| 2 | ζ = c_s / (2√(k_s × m_s)) | Damping ratio |
| 3 | r = ω / ω_n | Frequency ratio |
| 4 | **T = √(1+(2ζr)²) / √((1-r²)²+(2ζr)²)** | Transmissibility (CORRECTED) |
| 5 | a_body = (A_road × ω²) / g × T | Body acceleration (g's) |
| 6 | σ = a_body × g × k_s | Stress amplitude (N) |
| 7 | n = (distance × 1000) / λ | Stress cycles |
| 8 | N = (σ_ref / σ)^m | Cycles to failure |
| 9 | D = n / N | Fatigue damage (Miner's Rule) |

**Inputs:**
- Vehicle physics parameters (k_s, c_s, m_s)
- Surface roughness → road amplitude (A_road)
- Vehicle speed → excitation frequency (ω)
- Distance → stress cycles (n)
- Weather data → damping corrections

**Outputs:**
- Wear rate based on cumulative fatigue damage
- All physics parameters for display

### 2.3 Physics-Based Brake Model (Thermal)

**Location:** `server/services/terrainAnalysisService.js` → `calculateBrakeStressPhysics()`

**Scientific Reference:** Limpert (2011) "Brake Design and Safety", 3rd Ed.  
**Validation:** `Reports/04_BRAKE_MODEL_VALIDATION.md` (formulas confirmed; convection simplified; wear empirical)

**Formulas:**

| Step | Formula | Description |
|------|---------|-------------|
| 1 | P_braking = m_total × g × \|sin(θ)\| × v | Power dissipation (Limpert Ch. 3 Eq. 3.12) |
| 2 | E_braking = m_total × g × descent | Total braking energy (J) |
| 3 | ΔT_rise = E_braking / (4 × m_disc × c_p) | Temperature rise (Limpert Ch. 4; ÷4 for 4 discs) |
| 4 | N_cycles = descent / 50 | Thermal cycles (~1 per 50m descent) |
| 5 | W_thermal = k_wear × N_cycles × (ΔT / T_ref)^n | Thermal wear (Limpert Ch. 8; k=0.1, n=1.5, T_ref=100°C) |

**Inputs:**
- slopeMetrics (avgSlopeDegrees, maxSlopeDegrees)
- elevationProfile (descent, min, max for altitude)
- totalMassKg (base + cargo), vehicleParams (brake_disc_mass_kg)
- vehicleSpeed (m/s), cargoWeightFactor, weatherData (optional altitude)

**Outputs:**
- Wear rate (%), postMissionHealth
- physicsParams: powerDissipation_W, brakingEnergy_J, temperatureRise_C, thermalCycles, slopeAngle_deg

### 2.4 Physics-Based Engine Model (Power Demand)

**Location:** `server/services/terrainAnalysisService.js` → `calculateEngineStressPhysics()`

**Scientific References:** Heywood (2018) "Internal Combustion Engine Fundamentals", 2nd Ed. Ch. 2, 15, 16; Wong (2008) Ch. 3 (rolling resistance).  
**Validation:** `Reports/05_ENGINE_MODEL_VALIDATION.md` (altitude derating corrected to h/12,000; C_rr terrain-dependent)

**Formulas:**

| Step | Formula | Description |
|------|---------|-------------|
| 1 | P_rolling = C_rr × m_total × g × cos(θ) × v | Wong Ch. 3 Eq. 3.8 |
| 2 | P_grade = m_total × g × sin(θ) × v | Heywood Ch. 2 |
| 3 | P_drag = ½ × ρ_air × C_d × A × v³ | Heywood Ch. 2 Eq. 2.18 |
| 4 | P_required = P_rolling + P_grade + P_drag | Steady cruise |
| 5 | P_available(h) = P_rated × (1 − h/12,000) | **CORRECTED** (Report 05/08; paper used h/20,000) |
| 6 | P_available(T) = P_rated × (1 − 0.001×(T−15)) | Temperature derating |
| 7 | Load% = (P_required / P_available) × 100 | Heywood Ch. 15 |
| 8 | W_engine = k_load × (Load%/100)^n × duration_h | Heywood Ch. 16; k=0.001 h⁻¹, n=2 |

**Inputs:** elevationProfile, slopeMetrics, distanceKm, totalMassKg, vehicleParams (engine_power_kw, drag_coefficient, frontal_area_m2), **v = 60 km/h** (16.67 m/s per user spec), weatherData (temperature, dustFactor), terrainClassification (surfaceType → C_rr).

**C_rr by surface (Report 05/08):** Paved 0.015, Gravel 0.025, Dirt 0.04, Rocky 0.06, Mixed 0.035.

**Outputs:** Wear rate (%), postMissionHealth; physicsParams: P_rolling_W, P_grade_W, P_drag_W, P_required_W, P_available_W, Load_pct, Load_corrected_pct, C_rr, altitude_m, duration_h, speed_kmh (60).

### 2.5 Physics-Based Transmission Model (Shift Frequency)

**Location:** `server/services/terrainAnalysisService.js` → `calculateTransmissionStressPhysics()`

**Scientific References:** Gillespie (1992) "Fundamentals of Vehicle Dynamics" Chapter 2; Report 06 (Transmission Model Validation); Report 02 (Paper formulas).

**Formulas:**

| Step | Formula | Description |
|------|---------|-------------|
| 1 | f_shift = k_terrain × D_fractal × v_avg | Shift frequency (shifts/hour); Gillespie 1992 + fractal terrain |
| 2 | N_shifts = f_shift × duration_hours | Total number of shifts |
| 3 | T_engine = P_required / ω_engine | Engine torque (N·m) |
| 4 | T_transmission = T_engine × G_ratio × η_trans | Transmission torque (N·m) |
| 5 | W_clutch = k_clutch × N_shifts × (T_transmission / T_rated)^1.5 | Clutch wear (energy-based model) |

**Inputs:** fractalDimension (2.0-3.0), slopeMetrics (avgSlopeDegrees for torque), distanceKm, cargoWeightFactor, currentHealth, vehicleParams (transmission_torque_nm, engine_power_kw), totalMassKg, vehicleSpeedKmh (default 60), weatherData (optional).

**Key Parameters:**
- k_terrain = 0.5 (empirical coefficient from Report 06)
- D_fractal = terrain fractal dimension (2.0-3.0)
- G_ratio = 1.5 (average gear ratio; 4L80E: 0.75-2.48)
- η_trans = 0.92 (transmission efficiency)
- k_clutch = 0.0001 (clutch wear coefficient, calibrated for realistic wear rates)
- Exponent 1.5 from energy-based wear models (Report 06)

**Torque Calculation:**
- Estimates engine power requirement from slope: P_required ≈ m × g × sin(θ) × v + rolling resistance + drag
- Converts to engine torque: T_engine = P_required / ω_engine (assuming 2000 RPM at 60 km/h)
- Transmission torque: T_transmission = T_engine × G_ratio × η_trans
- Uses vehicle-specific T_rated from `vehiclePhysicsParameters.json` (HMMWV: 597 N·m, MRAP: 1695 N·m)

**Outputs:** Wear rate (%), postMissionHealth; physicsParams: fractalDimension, shiftFrequency_perHour, totalShifts, T_engine_Nm, T_transmission_Nm, T_rated_Nm, torqueRatio, gearRatio, efficiency, duration_h, speed_kmh.

**Validation:** Report 06 confirms shift frequency concept is valid (research supports terrain-shift correlation), but formula is empirical and requires calibration. Gear ratio range corrected to 0.75-2.48 for 4L80E; T_rated vehicle-specific (not 400 N·m from paper).

---

## 3. Critical Corrections from Paper

### 3.1 Transmissibility Formula (Suspension)

**Paper Formula (INCORRECT):**
```
T = 1 / √((1 - r²)² + (2ζr)²)
```
This is the **Magnification Factor** for force excitation.

**Corrected Formula (IMPLEMENTED):**
```
T = √(1 + (2ζr)²) / √((1 - r²)² + (2ζr)²)
```
This is the correct **Transmissibility** for base excitation (road input).

Reference: Thomson (1993), p. 473

### 3.2 Fatigue Exponent (Suspension)

**Paper Value:** m = 2.5  
**Corrected Value:** m = 8

Reason: Paper's value is too low for steel components. Typical range per Basquin's Law is 7-20. Using m = 8 as middle ground.

Reference: `Reports/08_VEHICLE_PHYSICS_PARAMETERS_REFERENCE.md`

### 3.3 Transmission Parameters (Transmission)

**Paper Values:**
- G_ratio = 1.0-4.5
- T_rated = 400 N·m

**Corrected Values (IMPLEMENTED):**
- G_ratio = 0.75-2.48 (4L80E actual range; using avg 1.5 in implementation)
- T_rated = vehicle-specific (HMMWV: 597 N·m, MRAP: 1695 N·m, JLTV: 900 N·m)

Reason: Paper's gear ratio range doesn't match actual 4L80E transmission specs. T_rated should be vehicle-specific, not a fixed 400 N·m.

Reference: `Reports/06_TRANSMISSION_MODEL_VALIDATION.md`, `Reports/08_VEHICLE_PHYSICS_PARAMETERS_REFERENCE.md`

---

## 4. Implementation Details

### 4.1 Backend Changes

**File:** `server/services/terrainAnalysisService.js`

#### New Function: `calculateSuspensionStressPhysics()`

```javascript
calculateSuspensionStressPhysics(
    surfaceMetrics,      // Surface metrics with roughnessIndex
    distanceKm,          // Mission distance in km
    cargoWeightFactor,   // Cargo weight multiplier
    currentHealth,       // Current suspension health (0-100)
    vehicleParams,       // Vehicle physics parameters
    vehicleSpeed,        // Average speed in m/s (default 13.89 = 50 km/h)
    weatherData          // Weather for environmental corrections
)
```

Returns:
```javascript
{
    currentHealth: 90,
    wearRate: 0.015,           // 3 decimal precision
    postMissionHealth: 89.985,
    physicsParams: {
        naturalFrequency_Hz: 1.04,
        dampingRatio: 0.22,
        frequencyRatio: 1.34,
        transmissibility: 1.52,
        bodyAcceleration_g: 0.123,
        stressAmplitude_N: 4500,
        stressCycles: 15000,
        cyclesToFailure: 1.2e12,
        fatigueDamage: 1.25e-8,
        roadAmplitude_mm: 45.2
    },
    modelType: 'Physics-Based (Quarter-Car)',
    references: ['Thomson (1993)', 'Wong (2008)', ...]
}
```

#### Modified Function: `calculateRealComponentStress()`

Now returns both models for all four components:
```javascript
return {
    // Calibrated model (main display)
    suspension: suspensionStress,
    brakes: brakeStress,
    engine: engineStress,
    transmission: transmissionStress,
    
    // Physics models (comparison display)
    suspensionPhysics: suspensionStressPhysics,
    brakePhysics: brakeStressPhysics,
    enginePhysics: engineStressPhysics,
    transmissionPhysics: transmissionStressPhysics,
};
```

#### New Function: `calculateTransmissionStressPhysics()`

```javascript
calculateTransmissionStressPhysics(
    fractalDimension,    // Terrain fractal dimension (2.0-3.0)
    slopeMetrics,        // Slope metrics for torque calculation
    distanceKm,          // Mission distance in km
    cargoWeightFactor,   // Cargo weight multiplier
    currentHealth,       // Current transmission health (0-100)
    vehicleParams,       // Vehicle physics parameters
    totalMassKg,         // Total vehicle mass (base + cargo)
    vehicleSpeedKmh,     // Average vehicle speed (default 60 km/h)
    weatherData          // Weather data (optional)
)
```

Returns:
```javascript
{
    currentHealth: 90,
    wearRate: 0.125,           // 3 decimal precision
    postMissionHealth: 89.875,
    physicsParams: {
        fractalDimension: 2.300,
        shiftFrequency_perHour: 69.0,
        totalShifts: 146,
        T_engine_Nm: 150,
        T_transmission_Nm: 207,
        T_rated_Nm: 597,
        torqueRatio: 0.347,
        gearRatio: 1.5,
        efficiency: 0.92,
        duration_h: 2.12,
        speed_kmh: 60
    },
    modelType: 'Physics-Based (Shift Frequency)',
    references: ['Gillespie (1992) - Vehicle Dynamics', 'Report 06 - Transmission Model Validation']
}
```

### 4.2 Frontend Changes

**File:** `client/src/utils/realTerrainAnalysisAPI.js`

Added physics model transformations for all four components:
```javascript
suspensionPhysics: componentStress.suspensionPhysics ? { currentHealth, wearRate, postMissionHealth, modelType, physicsParams, references } : null,
brakePhysics: componentStress.brakePhysics ? { currentHealth, wearRate, postMissionHealth, modelType, physicsParams, references } : null,
enginePhysics: componentStress.enginePhysics ? { currentHealth, wearRate, postMissionHealth, modelType, physicsParams, references } : null,
transmissionPhysics: componentStress.transmissionPhysics ? { currentHealth, wearRate, postMissionHealth, modelType, physicsParams, references } : null,
```

**File:** `client/src/components/RouteAnalysisCard.jsx`

Individual component sections with collapsible physics models:
- **Suspension (Calibrated):** Current Health, Mission Wear, Post-Mission, Service Status
  - **Suspension (Physics - Collapsible):** Current Health, Fatigue Wear, Post-Mission, Model Type; **Suspension Physics Parameters:** f_n, ζ, r, T, body accel, road amplitude, stress cycles
- **Brake (Calibrated):** Current Health, Mission Wear, Post-Mission, Service Status
  - **Brake (Physics - Collapsible):** Current Health, Thermal Wear, Post-Mission, Model Type; **Brake Physics Parameters:** P_braking (W), E_braking (J), ΔT rise (°C), thermal cycles, slope (θ)
- **Engine (Calibrated):** Current Health, Mission Wear, Post-Mission, Service Status
  - **Engine (Physics - Collapsible):** Current Health, Load Wear, Post-Mission, Model Type; **Engine Physics Parameters:** P_required, P_available (W), Load%, P_rolling/P_grade/P_drag, speed (60 km/h), duration (h)
- **Transmission (Calibrated):** Current Health, Mission Wear, Post-Mission, Service Status
  - **Transmission (Physics - Collapsible):** Current Health, Clutch Wear, Post-Mission, Model Type; **Transmission Physics Parameters:** fractal dimension, shift frequency (shifts/hour), total shifts, T_engine, T_transmission, T_rated, torque ratio, gear ratio, efficiency, duration (h), speed (60 km/h)
- Scientific references included in each physics model section

**Note:** The "Model Comparison Summary" section (side-by-side calibrated vs physics) was removed on Feb 4, 2026 to reduce user confusion. Physics models remain fully accessible in collapsible detail sections. See `docs/MODEL_COMPARISON_REMOVAL_FEB_2026.md` for details.

---

## 5. Vehicle Physics Parameters

**File:** `server/config/vehiclePhysicsParameters.json`

| Parameter | HMMWV | MRAP | JLTV | M113 |
|-----------|-------|------|------|------|
| mass_kg | 3,402 | 17,170 | 6,700 | 12,329 |
| spring_stiffness_nm | 36,300 | 108,000 | 66,000 | N/A |
| damping_coefficient | 2,446 | 12,000 | 5,500 | N/A |
| natural_freq_hz | 1.04 | 0.9 | 1.1 | 0.8 |
| damping_ratio | 0.22 | 0.25 | 0.23 | 0.2 |
| brake_disc_mass_kg | 8 | 15 | 10 | 12 |
| transmission_torque_nm | 597 | 1,695 | 900 | 0 |

---

## 6. Testing and Validation

### Expected Behavior

1. **Calibrated Model:** Produces realistic 0.5-3% wear rates for typical missions
2. **Physics Model (Suspension):** Produces very small wear rates (< 0.1%) due to high cycles-to-failure
3. **Physics Model (Transmission):** Produces wear rates in the 0.01-0.5% range depending on terrain complexity and shift frequency

### Why Physics Models Show Different Wear Rates

- **Suspension:** The physics model with m = 8 fatigue exponent produces extremely high cycles-to-failure values (>10^10), resulting in very small damage fractions. This is scientifically accurate but may seem counterintuitive compared to the empirically calibrated model.
- **Transmission:** The shift frequency model produces wear rates that scale with terrain complexity (fractal dimension) and torque loading. Wear rates are more aligned with real-world expectations but still require empirical calibration of k_clutch coefficient.

### Validation Notes

- Physics models are theoretically correct but require empirical calibration
- Calibrated models reflect real-world maintenance data
- All models respond appropriately to terrain conditions
- Transmission physics model uses vehicle-specific torque ratings from config

---

## 7. UI Display

### Current Layout

```
┌─────────────────────────────────────────────────────────────┐
│ Enhanced Predictive Component Analysis                       │
│ ┌───────────────┬───────────────┬───────────────┬──────────┐│
│ │ Suspension    │ Brake System  │ Engine System │ Trans.   ││
│ │ (Calibrated)  │ (Calibrated)  │ (Calibrated)  │(Calibr.) ││
│ └───────────────┴───────────────┴───────────────┴──────────┘│
├─────────────────────────────────────────────────────────────┤
│ Physics-Based Model Comparison                               │
│ ┌─────────────────────────┬─────────────────────────────────┐│
│ │ Suspension (Physics)    │ Suspension Physics Parameters   ││
│ │ - Fatigue Wear, Post-Mission │ f_n, ζ, T, body accel, ... ││
│ ├─────────────────────────┼─────────────────────────────────┤│
│ │ Brake (Physics)         │ Brake Physics Parameters        ││
│ │ - Thermal Wear, Post-Mission │ P_braking, E_braking, ΔT,  ││
│ │                         │ N_cycles, slope θ                ││
│ ├─────────────────────────┼─────────────────────────────────┤│
│ │ Engine (Physics)        │ Engine Physics Parameters       ││
│ │ - Load Wear, Post-Mission │ P_required, P_available, Load%,││
│ │                         │ P_rolling/grade/drag, speed, ... ││
│ ├─────────────────────────┼─────────────────────────────────┤│
│ │ Transmission (Physics)  │ Transmission Physics Parameters ││
│ │ - Clutch Wear, Post-Mission │ D_fractal, f_shift, N_shifts,││
│ │                         │ T_engine, T_transmission, ...    ││
│ └─────────────────────────┴─────────────────────────────────┘│
│ Comparison: Suspension/Brake/Engine/Transmission Calibrated vs Physics │
│ References: Thomson, Wong, Miner, Gillespie | Limpert (2011) | Heywood (2018) │
└─────────────────────────────────────────────────────────────┘
```

---

## 8. Future Enhancements

### Phase 2 Candidates

1. **Advanced Transmission Physics:** 
   - Multi-gear shift schedule optimization
   - Clutch temperature modeling
   - Torque converter slip analysis
   - Gear-specific wear rates

2. **Environmental Corrections:**
   - Temperature effects on transmission fluid viscosity
   - Altitude effects on engine power (already in engine model)
   - Dust/contamination effects on clutch wear

### Configuration Options

Consider adding:
- Model selection in settings (calibrated vs physics vs hybrid)
- Custom fatigue exponent input (suspension)
- Custom clutch wear coefficient input (transmission)
- Speed profile input for more accurate frequency ratio
- Gear-specific analysis for multi-speed transmissions

---

## 9. Code Locations

| Component | File | Function/Section |
|-----------|------|------------------|
| Suspension Physics | `server/services/terrainAnalysisService.js` | `calculateSuspensionStressPhysics()` |
| Brake Physics | `server/services/terrainAnalysisService.js` | `calculateBrakeStressPhysics()` |
| Engine Physics | `server/services/terrainAnalysisService.js` | `calculateEngineStressPhysics()` (v=60 km/h) |
| Transmission Physics | `server/services/terrainAnalysisService.js` | `calculateTransmissionStressPhysics()` (NEW) |
| Model Orchestration | `server/services/terrainAnalysisService.js` | `calculateRealComponentStress()` |
| Data Transformation | `client/src/utils/realTerrainAnalysisAPI.js` | `transformRealDataForDisplay()` (all 4 physics models) |
| UI Display | `client/src/components/RouteAnalysisCard.jsx` | Physics-Based Model Comparison section |
| Vehicle Parameters | `server/config/vehiclePhysicsParameters.json` | All vehicle types (incl. transmission_torque_nm) |

---

## 10. Summary

Physics-based **suspension**, **brake**, **engine**, and **transmission** models are now fully implemented alongside the calibrated linear models:

- **Suspension:** Quarter-car dynamics (Thomson, Wong, Miner); transmissibility corrected; fatigue exponent m=8
- **Brake:** Thermal model (Limpert 2011): P_braking, E_braking, ΔT_rise, N_cycles, W_thermal; vehicle-specific brake_disc_mass_kg; optional altitude factor
- **Engine:** Power demand (Heywood 2018, Wong 2008): P_rolling + P_grade + P_drag; Load% = P_required/P_available; altitude derating h/12,000 (Report 05); terrain-dependent C_rr; **v = 60 km/h**; W_engine ∝ (Load%)² × duration_h
- **Transmission:** Shift frequency model (Gillespie 1992): f_shift = k_terrain × D_fractal × v_avg; torque loading T_transmission = T_engine × G_ratio × η_trans; clutch wear W_clutch = k_clutch × N_shifts × (T_transmission/T_rated)^1.5; vehicle-specific T_rated from config (HMMWV: 597 N·m, MRAP: 1695 N·m); gear ratio corrected to 0.75-2.48 range
- **Calibrated models:** Used for main display; **physics models:** Shown in comparison section for research validation
- **UI:** Side-by-side comparison with tooltips; combined references (suspension + brake + engine + transmission)

This dual-model approach supports both practical mission planning (calibrated) and scientific validation (physics-based) across all four major vehicle components.

**Key Innovation:** The transmission physics model uniquely leverages fractal terrain analysis (D_fractal) to predict shift frequency, demonstrating FracAdapt's core strength of fusing terrain complexity metrics with component wear prediction.
