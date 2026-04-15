# Physics Model Formulas - Component Wear Calculation

**Date:** February 8, 2026  
**Purpose:** Concise reference for physics-based component wear calculations

---

## Overview

FracAdapt uses physics-based models to calculate component wear rates for 4 vehicle systems: Suspension, Brakes, Engine, and Transmission. Each model takes terrain and vehicle parameters as inputs and outputs wear percentage per mission.

### Important Note on Calibration Factors

⚠️ **Physics vs Empirical Calibration:**
- **Physics formulas (steps 1-16)** are scientifically validated (Wong 2008, Thomson 1993, Miner 1945, Basquin 1910)
- **Calibration factor (step 17)** is empirically tuned to convert theoretical damage to realistic wear percentages
- The calibration factor is **NOT scientifically validated** - it requires field data validation against actual maintenance records
- See `Reports/PHYSICS_CALIBRATION_FACTOR_ANALYSIS.md` for detailed analysis

**What this means:**
- The physics correctly models suspension dynamics, stress, and fatigue
- The calibration factor scales the output to match real-world wear rates
- This is standard engineering practice (physics provides structure, calibration provides accuracy)
- Validation against military vehicle maintenance data is recommended

---

## 1. SUSPENSION (Quarter-Car Dynamics + Miner's Fatigue)

### Inputs
- **Terrain:** roughnessIndex (0-100), distance (km)
- **Vehicle:** mass (kg), spring stiffness (N/m), damping coefficient (N·s/m)
- **Mission:** vehicle speed (m/s), cargo weight factor

### Default HMMWV Parameters
- `mass_kg = 3402` kg (total vehicle mass)
- `spring_stiffness_nm = 36,300` N/m (per wheel)
- `damping_coefficient = 2500` N·s/m (per wheel)
- `natural_freq_hz = 1.04` Hz (typical for military vehicles)
- `damping_ratio = 0.22` (underdamped system - calculated from ζ = c_s / (2√(k_s × m_s)) formula, not a direct input)
- `g = 9.81` m/s² (gravity)

### Key Formulas with Values

1. **Sprung Mass (Quarter-Car):**
   - Formula: `m_s = mass_kg / 4`
   - Parameters: `mass_kg = 3402` kg
   - Calculation: `m_s = 3402 / 4 = 850.5` kg per wheel

2. **Natural Frequency:**
   - Formula: `ω_n = √(k_s / m_s)`
   - Parameters: `k_s = 36,300` N/m, `m_s = 850.5` kg
   - Calculation: `ω_n = √(36,300 / 850.5) = √42.68 = 6.53` rad/s
   - Convert to Hz: `f_n = ω_n / (2π) = 6.53 / 6.28 = 1.04` Hz

3. **Damping Ratio:**
   - Formula: `ζ = c_s / (2√(k_s × m_s))`
   - Parameters: `c_s = 2500` N·s/m, `k_s = 36,300` N/m, `m_s = 850.5` kg
   - Calculation: `ζ = 2500 / (2√(36,300 × 850.5)) = 2500 / (2 × 5,556) = 2500 / 11,112 = 0.225`

3a. **Temperature Correction (Environmental Effects):**
   - Formula: Temperature factor applied to damping coefficient
   - Parameters: `temperature = 20°C` (normal conditions)
   - Temperature Factor:
     - Cold (T < 0°C): `temperatureFactor = 1.1` (+10% damping, stiffer hydraulic fluid)
     - Normal (0°C ≤ T ≤ 35°C): `temperatureFactor = 1.0` (no correction)
     - Hot (T > 35°C): `temperatureFactor = 0.9` (-10% damping, thinner hydraulic fluid)
   - Effective damping coefficient: `c_s_effective = c_s × temperatureFactor`
   - For 20°C: `c_s_effective = 2500 × 1.0 = 2500` N·s/m (no change)
   - Effective damping ratio: `ζ_effective = c_s_effective / (2√(k_s × m_s))`
   - For 20°C: `ζ_effective = 2500 / 11,112 = 0.225` (no change)
   - **Cold weather example (-10°C):**
     - `c_s_effective = 2500 × 1.1 = 2750` N·s/m
     - `ζ_effective = 2750 / 11,112 = 0.247` (+10% damping)
     - Higher damping → Lower transmissibility → Less wear
   - **Hot weather example (40°C):**
     - `c_s_effective = 2500 × 0.9 = 2250` N·s/m
     - `ζ_effective = 2250 / 11,112 = 0.202` (-10% damping)
     - Lower damping → Higher transmissibility → More wear
   - **Physical basis:** Hydraulic fluid viscosity changes with temperature (Wong 2008, Ch. 7)

3b. **Humidity Effects (Future Enhancement):**
   - Currently tracked but not applied to calculations
   - Potential future use: Corrosion modeling, brake performance in wet conditions
   - Parameters: `humidity = 50%` (moderate)

4. **Road Amplitude (from roughness):**
   - Formula: `A_road = 0.01 + (roughnessIndex/100) × 0.14`
   - Parameters: `roughnessIndex = 35` (moderate terrain)
   - Calculation: `A_road = 0.01 + (35/100) × 0.14 = 0.01 + 0.049 = 0.059` m (59 mm)
   - **Coefficient derivation:** The 0.14 value is the amplitude range (A_max - A_min):
     - Minimum: 0.01 m (10 mm) for smooth roads (roughness=0)
     - Maximum: 0.15 m (150 mm) for extreme terrain (roughness=100)
     - Range: 0.15 - 0.01 = 0.14 m
     - This empirically maps roughnessIndex (0-100) to realistic road amplitudes (10-150mm)
   - Range examples:
     - Smooth (roughness=10): `A_road = 0.01 + 0.014 = 0.024` m (24 mm)
     - Rough (roughness=60): `A_road = 0.01 + 0.084 = 0.094` m (94 mm)

5. **Terrain Wavelength (scientifically-based exponential):**
   - Formula: `λ = 50 × e^(-0.035 × roughnessIndex)`
   - Based on: ISO 8608 road classification, Wong 2008, SAE J6a
   - Parameters: `roughnessIndex = 35` (moderate terrain)
   - Value: `λ = 14.4` m (gravel road)
   - Range:
     - Smooth (roughness=0): `λ = 50` m (highway undulations)
     - Good (roughness=20): `λ = 25` m (maintained road)
     - Moderate (roughness=40): `λ = 12.6` m (gravel)
     - Rough (roughness=60): `λ = 6.3` m (rocky off-road)
     - Extreme (roughness=100): `λ = 1.6` m (boulder field)
   - **Scientific validation:** All values fall within ISO 8608 documented ranges
   - **Continuous:** Every roughness value produces unique wavelength

6. **Excitation Frequency:**
   - Formula: `ω = 2πv / λ`
   - Parameters: `v = 13.89` m/s (50 km/h), `λ = 20` m, `π = 3.14159`
   - Calculation: `ω = (2 × 3.14159 × 13.89) / 20 = 87.27 / 20 = 4.36` rad/s

7. **Frequency Ratio:**
   - Formula: `r = ω / ω_n`
   - Parameters: `ω = 4.36` rad/s, `ω_n = 6.53` rad/s
   - Calculation: `r = 4.36 / 6.53 = 0.668`

8. **Transmissibility (base excitation formula):**
   - Formula: `T = √(1 + (2ζr)²) / √((1 - r²)² + (2ζr)²)`
   - Parameters: `ζ = 0.225`, `r = 0.668`
   - Numerator: `√(1 + (2 × 0.225 × 0.668)²) = √(1 + (0.3006)²) = √(1 + 0.0904) = √1.0904 = 1.044`
   - Denominator: `√((1 - 0.668²)² + (2 × 0.225 × 0.668)²) = √((1 - 0.446)² + 0.0904) = √(0.307 + 0.090) = √0.397 = 0.630`
   - Calculation: `T = 1.044 / 0.630 = 1.657`

9. **Body Acceleration:**
   - Formula: `a_body = (A_road × ω²) / g × T`
   - Parameters: `A_road = 0.059` m, `ω = 4.36` rad/s, `g = 9.81` m/s², `T = 1.657`
   - Calculation: `a_body = (0.059 × 4.36²) / 9.81 × 1.657 = (0.059 × 19.01) / 9.81 × 1.657 = 1.121 / 9.81 × 1.657 = 0.114 × 1.657 = 0.189` g's

10. **Stress Amplitude:**
    - Formula: `σ = a_body × g × k_s`
    - Parameters: `a_body = 0.189` g's, `g = 9.81` m/s², `k_s = 36,300` N/m
    - Calculation: `σ = 0.189 × 9.81 × 36,300 = 67,300` N

11. **Stress Cycles:**
    - Formula: `n = (distance × 1000) / λ`
    - Parameters: `distance = 100` km, `λ = 20` m
    - **Unit conversion:** The 1000 converts distance from kilometers to meters (1 km = 1000 m)
      - Distance in meters: `100 km × 1000 = 100,000` m
      - Number of wavelengths: `100,000 m / 20 m = 5,000` wavelengths
      - Each wavelength = 1 stress cycle, so `n = 5,000` cycles
    - Calculation: `n = (100 × 1000) / 20 = 100,000 / 20 = 5,000` cycles

12. **Reference Stress (adaptive by roughness):**
    - Formula: Lookup table based on `roughnessIndex`
    - Parameters: `roughnessIndex = 35` (moderate terrain)
    - Value: `σ_ref = 450,000` N (mixed fatigue)
    - **Derivation:** These values represent the endurance limit (fatigue strength) of military suspension springs under different failure modes:
      - **Smooth (< 20):** `σ_ref = 500,000` N - High-cycle fatigue mode (millions of small cycles). Springs designed for long-term durability on highways. Upper end of realistic range for military suspension springs (200,000-500,000 N).
      - **Moderate (20-45):** `σ_ref = 450,000` N - Mixed fatigue mode (combination of cyclic fatigue and occasional impacts). Slightly reduced from smooth due to mixed stress patterns.
      - **Rough (45-70):** `σ_ref = 400,000` N - Impact damage mode (frequent large shocks). Lower endurance stress because components fail from impact damage rather than pure fatigue.
      - **Extreme (≥ 70):** `σ_ref = 500,000` N - Shock absorption mode (constant severe impacts). Same as smooth but different failure mechanism - must handle very high stress amplitudes (up to 400,000 N) from boulder impacts.
    - **Scientific basis:** 
      - Original paper used 50,000 N which was too low (predicted failure in < 1 cycle)
      - Adjusted to 400,000-500,000 N range based on:
        - SAE 9254 spring steel properties: Yield strength ~2,257 MPa, typical operating stress 1,479-1,706 MPa ([source](https://www.researchgate.net/figure/Monotonic-and-cyclic-properties-of-SAE-9254-spring-steel_tbl1_277965238))
        - General steel endurance limit: ~50% of tensile strength ([source](http://www.engineeringtoolbox.com/steel-endurance-limit-d_1781.html))
        - Heavy vehicle suspension springs: Designed for 4×10⁵ to 5×10⁷ cycles ([sources](https://www.researchgate.net/publication/277965238_Finite_element-based_fatigue_behaviour_of_springs_in_automobile_suspension), [source](https://www.researchgate.net/publication/343334485_SOME_STUDY_ON_FATIGUE_LIFE_OF_OPEN_COIL_SUSPENSION_SPRINGS))
        - Calibrated from Report 33 (Physics Model Calibration Analysis) to match field maintenance intervals
    - **Note:** Content rephrased for compliance with licensing restrictions. Different terrain types cause different failure mechanisms, so the reference stress changes based on how the component is being stressed.
    - Range:
      - Smooth (roughness < 20): `σ_ref = 500,000` N (high-cycle fatigue)
      - Moderate (roughness 20-45): `σ_ref = 450,000` N (mixed fatigue)
      - Rough (roughness 45-70): `σ_ref = 400,000` N (impact damage)
      - Extreme (roughness ≥ 70): `σ_ref = 500,000` N (shock absorption)

13. **Fatigue Exponent (adaptive by roughness):**
    - Formula: Lookup table based on `roughnessIndex`
    - Parameters: `roughnessIndex = 35` (moderate terrain)
    - Value: `m = 8` (high-cycle fatigue)
    - **Derivation and validation:**
      - **Original paper:** Used m = 2.5 (Report 03 identified this as questionable - too low for steel)
      - **Basquin's Law relationship:** `N = (σ_ref/σ)^m` where m = 1/b
      - **Scientific validation for b (fatigue strength exponent):**
        - **Steel:** b = -0.085 (typical value from engineering calculators and S-N curve analysis, [source](https://best-calculators.com/education-academic/fatigue-life-calculator/))
        - **Aluminum:** b = -0.12 (more negative = steeper S-N curve)
        - **Titanium:** b = -0.10
        - **Typical range for steel:** b = -0.085 to -0.15 (Basquin's equation standard)
      - **Calculated m from b:**
        - If b = -0.085, then m = 1/0.085 = **11.8**
        - If b = -0.10, then m = 1/0.10 = **10**
        - If b = -0.15, then m = 1/0.15 = **6.7**
        - **Typical steel m range: 6.7 to 11.8**
      - **Your calibrated values:**
        - **High-cycle fatigue (m=8):** Within typical range (6.7-11.8). Conservative mid-range value for smooth/moderate terrain (roughness < 48). Represents elastic deformation with millions of small cycles.
        - **Low-cycle fatigue (m=5):** Below typical range but justified for rough/extreme terrain (roughness ≥ 48). Lower exponent reflects plastic deformation and impact damage where stress ratio is less sensitive.
      - **Scientific basis:** High-cycle fatigue (>10,000 cycles) has steeper S-N curve slope (higher m) because small stress changes significantly affect life. Low-cycle fatigue (<10,000 cycles) has shallower slope (lower m) because failure is dominated by plastic deformation rather than stress amplitude ([source](https://fatigue-life.com/high-cycle-fatigue/)).
      - **Calibration note:** Values adjusted from paper's m=2.5 to m=5-8 range based on Report 33 calibration analysis. The m=8 value aligns well with typical steel (b=-0.085 to -0.10 gives m=10-11.8). The m=5 value is conservative for low-cycle/impact conditions.
    - **Validation summary:** ✅ m=8 is scientifically validated (within typical steel range of 6.7-11.8). ⚠️ m=5 is below typical range but defensible for impact-dominated failure modes in extreme terrain.
    - Range:
      - Smooth/Moderate (roughness < 48): `m = 8` (high-cycle fatigue)
      - Rough/Extreme (roughness ≥ 48): `m = 5` (low-cycle fatigue)

14. **Cycles to Failure:**
    - Formula: `N = (σ_ref / σ)^m`
    - Parameters: `σ_ref = 450,000` N, `σ = 67,300` N, `m = 8`
    - Calculation: `N = (450,000 / 67,300)^8 = 6.687^8 = 1.52 × 10^7` cycles

15. **Fatigue Damage:**
    - Formula: `D = n / N`
    - Parameters: `n = 5,000` cycles, `N = 1.52 × 10^7` cycles
    - Calculation: `D = 5,000 / 1.52 × 10^7 = 3.29 × 10^-4`

16. **Calibration Factor (adaptive by roughness):**
    - Formula: `calibrationFactor = 65 × 0.08^t` where `t = (roughnessIndex - 20) / 28`
    - Parameters: `roughnessIndex = 35`
    - Calculation: `t = (35 - 20) / 28 = 15 / 28 = 0.536`
    - `calibrationFactor = 65 × 0.08^0.536 = 65 × 0.285 = 18.5`
    - Range:
      - Smooth (roughness < 20): `calibrationFactor = 0.08`
      - Moderate (roughness 20-48): `calibrationFactor = 65 × 0.08^t` (exponential decay)
      - Rough (roughness 48-70): `calibrationFactor = 0.0015`
      - Extreme (roughness ≥ 70): `calibrationFactor = 0.02`

17. **Wear Rate:**
    - Formula: `wearRate = D × 100 × calibrationFactor × cargoWeightFactor`
    - Parameters: `D = 3.29 × 10^-4`, `calibrationFactor = 18.5`, `cargoWeightFactor = 1.0` (no cargo)
    - **cargoWeightFactor derivation:**
      - Formula: `cargoWeightFactor = cargoWeightKg > 0 ? 1 + (cargoWeightKg / 5000) : 1`
      - Logic: +10% stress per 5,000 kg (11,000 lbs) of cargo
      - Example scenario: No cargo, so `cargoWeightKg = 0`, therefore `cargoWeightFactor = 1.0`
      - Examples with cargo:
        - 2,500 kg cargo: `cargoWeightFactor = 1 + (2500/5000) = 1.5` (+50% stress)
        - 5,000 kg cargo: `cargoWeightFactor = 1 + (5000/5000) = 2.0` (+100% stress)
        - 10,000 kg cargo: `cargoWeightFactor = 1 + (10000/5000) = 3.0` (+200% stress)
      - **Rationale:** Heavier cargo increases stress on all components (suspension, brakes, engine, transmission). The 5,000 kg threshold represents a significant cargo load (~11,000 lbs, roughly the HMMWV payload capacity of 1,814 kg × 2.75).
    - Calculation: `wearRate = 3.29 × 10^-4 × 100 × 18.5 × 1.0 = 0.0329 × 18.5 = 0.61%`

18. **Post-Mission Health:**
    - Formula: `postMissionHealth = currentHealth - wearRate`
    - Parameters: `currentHealth = 90%`, `wearRate = 0.61%`
    - Calculation: `postMissionHealth = 90 - 0.61 = 89.39%`

### Example Calculation

**Scenario:** HMMWV traveling 100 km on moderate terrain (roughness=35) at 50 km/h, no cargo

**Given Parameters:**
- Vehicle: `mass = 3402` kg, `k_s = 36,300` N/m, `c_s = 2500` N·s/m
- Terrain: `roughnessIndex = 35`, `distance = 100` km
- Mission: `speed = 13.89` m/s (50 km/h), `cargoWeightFactor = 1.0`
- Current health: `90%`

**Step-by-step Calculation:**

1. **Sprung Mass:** `m_s = 3402 / 4 = 850.5` kg
2. **Natural Frequency:** `ω_n = √(36,300 / 850.5) = 6.53` rad/s, `f_n = 1.04` Hz
3. **Damping Ratio:** `ζ = 2500 / (2 × 5,556) = 0.225`
4. **Road Amplitude:** `A_road = 0.01 + (35/100) × 0.14 = 0.059` m
5. **Terrain Wavelength:** `λ = 20` m (moderate terrain lookup)
6. **Excitation Frequency:** `ω = (2π × 13.89) / 20 = 4.36` rad/s
7. **Frequency Ratio:** `r = 4.36 / 6.53 = 0.668`
8. **Transmissibility:** `T = 1.044 / 0.630 = 1.657`
9. **Body Acceleration:** `a_body = (0.059 × 19.01) / 9.81 × 1.657 = 0.189` g's
10. **Stress Amplitude:** `σ = 0.189 × 9.81 × 36,300 = 67,300` N
11. **Stress Cycles:** `n = (100 × 1000) / 20 = 5,000` cycles
12. **Reference Stress:** `σ_ref = 450,000` N (moderate terrain lookup)
13. **Fatigue Exponent:** `m = 8` (high-cycle fatigue)
14. **Cycles to Failure:** `N = (450,000 / 67,300)^8 = 1.52 × 10^7` cycles
15. **Fatigue Damage:** `D = 5,000 / 1.52 × 10^7 = 3.29 × 10^-4`
16. **Calibration Factor:** `t = (35-20)/28 = 0.536`, `calibrationFactor = 65 × 0.08^0.536 = 18.5`
17. **Wear Rate:** `wearRate = 3.29 × 10^-4 × 100 × 18.5 × 1.0 = 0.61%`
18. **Post-Mission Health:** `postMissionHealth = 90 - 0.61 = 89.39%`

**Result:** Suspension experiences **0.61% wear** over 100 km on moderate terrain, reducing health from 90% to 89.39%.

### Outputs
- **wearRate:** 0.01-5.0% per mission
  - **Minimum (0.01%):** Even on perfect conditions (smooth highway, no cargo, short distance), components experience minimal wear from normal operation
  - **Maximum (5.0%):** Extreme conditions cap (very rough terrain, heavy cargo, long distance). Prevents unrealistic wear predictions
  - **Source:** Report 23 (Wear Rate Calibration). User-requested bounds to ensure realistic values. Applied to all components (suspension, brakes, engine, transmission)
  - **Rationale:** Real-world military vehicle components don't wear more than ~5% per 100km mission even in extreme conditions. The 0.01% minimum ensures even perfect conditions show some wear (nothing is truly wear-free)
- **postMissionHealth:** currentHealth - wearRate
- **physicsParams:** f_n, ζ, T, a_body, σ, n, N, D

### References
- Thomson (1993) - Theory of Vibration
- Wong (2008) - Ground Vehicles Ch.7
- Miner (1945) - Cumulative Fatigue

---

## 2. BRAKES (Thermal Wear Model)

### Inputs
- **Terrain:** avgSlopeDegrees, descent (m), distance (km)
- **Vehicle:** mass (kg), brake disc mass (kg)
- **Mission:** vehicle speed (m/s), cargo weight factor
- **Environment:** altitude (m)

### Default HMMWV Parameters
- `mass_kg = 3402` kg (total vehicle mass, includes cargo if provided)
- `brake_disc_mass_kg = 8` kg per disc (4 discs total = 32 kg)
- `c_p = 450` J/(kg·K) (specific heat capacity of cast iron)
- `T_ref = 100` °C (reference temperature for wear calculation)
- `k_wear = 0.1` (thermal wear coefficient for military brake pads)
- `n = 1.5` (thermal wear exponent)
- `g = 9.81` m/s² (gravity)

### Key Formulas with Values

1. **Slope Angle Conversion:**
   - Formula: `θ_rad = (θ_deg × π) / 180`
   - Parameters: `θ_deg = 5` degrees (average slope)
   - Calculation: `θ_rad = (5 × 3.14159) / 180 = 0.0873` radians

2. **Power Dissipation (Limpert Ch. 3 Eq. 3.12):**
   - Formula: `P_braking = m_total × g × |sin(θ)| × v`
   - Parameters: `m_total = 3402` kg, `g = 9.81` m/s², `θ = 0.0873` rad, `v = 13.89` m/s (50 km/h)
   - Calculation: `P_braking = 3402 × 9.81 × |sin(0.0873)| × 13.89`
     - `sin(0.0873) = 0.0872`
     - `P_braking = 3402 × 9.81 × 0.0872 × 13.89 = 40,400` W (40.4 kW)
   - **Physical meaning:** Power dissipated as heat when braking on downhill slope

3. **Total Braking Energy:**
   - Formula: `E_braking = m_total × g × descent`
   - Parameters: `m_total = 3402` kg, `g = 9.81` m/s², `descent = 500` m
   - Calculation: `E_braking = 3402 × 9.81 × 500 = 16,680,000` J (16.68 MJ)
   - **Physical meaning:** Total gravitational potential energy converted to heat during descent

4. **Temperature Rise (Limpert Ch. 4 Eq. 4.8):**
   - Formula: `ΔT = E_braking / (4 × m_disc × c_p)`
   - **UPDATED (Feb 2026):** Now includes cooling efficiency based on route type
   - **Cooling Efficiency Formula:**
     - `descentRate = descent / distanceKm` (m/km)
     - `coolingEfficiency = descentRate > 50 ? 0.3 : 0.7`
     - Route types:
       - **Rolling terrain** (≤50 m/km): 70% cooling - intermittent braking with long cooling periods
       - **Continuous descent** (>50 m/km): 30% cooling - heavy continuous braking
   - **Temperature Calculation:**
     - `ΔT_raw = E_braking / (4 × m_disc × c_p)` (temperature without cooling)
     - `ΔT = ΔT_raw × (1 - coolingEfficiency)` (temperature with air cooling)
   - Parameters: `E_braking = 16,680,000` J, `m_disc = 8` kg, `c_p = 450` J/(kg·K)
   - **Example (500m descent over 100km):**
     - Descent rate: `500 / 100 = 5` m/km → Rolling terrain
     - Cooling efficiency: 70%
     - `ΔT_raw = 16,680,000 / (4 × 8 × 450) = 1,158` °C
     - `ΔT = 1,158 × (1 - 0.7) = 1,158 × 0.3 = 347` °C
   - **Example (500m descent over 10km):**
     - Descent rate: `500 / 10 = 50` m/km → Continuous descent
     - Cooling efficiency: 30%
     - `ΔT_raw = 16,680,000 / (4 × 8 × 450) = 1,158` °C
     - `ΔT = 1,158 × (1 - 0.3) = 1,158 × 0.7 = 811` °C
   - **Capped at:** `ΔT_eff = min(ΔT, 400)` °C (for numerical stability)
   - **Physical meaning:** Temperature rise accounting for air cooling during descent
   - **Rationale:** Real-world brakes dissipate 60-80% of heat through air cooling. Rolling terrain allows more cooling time between brake applications than continuous descent.
   - **Scientific basis:** Automotive engineering studies show convective cooling (air flow) accounts for 60-80% of brake heat dissipation. Military vehicles have ventilated disc brakes designed for efficient cooling.
   - See: `Reports/BACKEND_BRAKE_COOLING_UPDATE_FEB_2026.md` for detailed analysis

5. **Thermal Cycles:**
   - Formula: `N_cycles = max(1, floor(descent / 50))`
   - Parameters: `descent = 500` m
   - Calculation: `N_cycles = max(1, floor(500 / 50)) = max(1, 10) = 10` cycles
   - **Physical meaning:** Number of significant brake applications (one per 50m descent)
   - **Rationale:** Drivers typically brake intermittently, not continuously

6. **Thermal Wear (Limpert Ch. 8 p. 156):**
   - Formula: `W_thermal = k_wear × N_cycles × (ΔT / T_ref)^n`
   - Parameters: `k_wear = 0.1`, `N_cycles = 10`, `ΔT_eff = 400` °C, `T_ref = 100` °C, `n = 1.5`
   - Calculation: `W_thermal = 0.1 × 10 × (400 / 100)^1.5`
     - `(400 / 100) = 4`
     - `4^1.5 = 4^(3/2) = (√4)³ = 2³ = 8`
     - `W_thermal = 0.1 × 10 × 8 = 8.0`
   - **Physical meaning:** Dimensionless thermal wear factor

7. **Cargo Weight Factor:**
   - Formula: `cargoWeightFactor = cargoWeightKg > 0 ? 1 + (cargoWeightKg / 5000) : 1`
   - Parameters: `cargoWeightKg = 0` (no cargo)
   - Calculation: `cargoWeightFactor = 1.0`
   - **With cargo example:** 2000 kg cargo → `cargoWeightFactor = 1 + (2000/5000) = 1.4` (+40% wear)

8. **Calibration Factor:**
   - Value: `BRAKE_PHYSICS_CALIBRATION = 0.02`
   - **Rationale:** Physics model overestimates because:
     - Assumes all energy stays in discs (no heat dissipation)
     - Uncalibrated k_wear from lab tests (field conditions have lower wear)
   - **Status:** ❌ Empirically tuned, not scientifically validated
   - See `Reports/PHYSICS_CALIBRATION_FACTOR_ANALYSIS.md`

9. **Wear Rate:**
   - Formula: `wearRate = W_thermal × 100 × cargoWeightFactor × BRAKE_PHYSICS_CALIBRATION`
   - Parameters: `W_thermal = 8.0`, `cargoWeightFactor = 1.0`, `BRAKE_PHYSICS_CALIBRATION = 0.02`
   - Calculation: `wearRate = 8.0 × 100 × 1.0 × 0.02 = 16.0%`
   - **Bounded:** `wearRate = max(0.01, min(5.0, 16.0)) = 5.0%` (hits max cap)

10. **Altitude Effect (Optional):**
    - Formula: `ρ_air(h) = ρ₀ × (1 - h/44,300)^4.26`
    - Parameters: `h = 2000` m (mean elevation)
    - Calculation: `ρ_ratio = (1 - 2000/44,300)^4.26 = (0.9548)^4.26 = 0.819`
    - Altitude factor: `altitudeFactor = 1 + (1 - 0.819) × 0.2 = 1 + 0.036 = 1.036`
    - **Physical meaning:** Reduced air density at altitude → less cooling → +3.6% wear
    - **Applied:** `wearRate = 5.0 × 1.036 = 5.18%` → bounded to 5.0%

11. **Post-Mission Health:**
    - Formula: `postMissionHealth = max(0, currentHealth - wearRate)`
    - Parameters: `currentHealth = 85%`, `wearRate = 5.0%`
    - Calculation: `postMissionHealth = max(0, 85 - 5.0) = 80.0%`

### Example Calculation

**Scenario:** HMMWV descending 500m on 5° slope at 50 km/h, no cargo, at 2000m altitude, over 100km distance

**Given Parameters:**
- Vehicle: `mass = 3402` kg, `m_disc = 8` kg per disc
- Terrain: `avgSlope = 5` degrees, `descent = 500` m, `distance = 100` km
- Mission: `speed = 13.89` m/s (50 km/h), `cargoWeightFactor = 1.0`
- Environment: `altitude = 2000` m
- Current health: `85%`

**Step-by-step Calculation:**

1. **Slope Angle:** `θ_rad = (5 × π) / 180 = 0.0873` rad
2. **Power Dissipation:** `P_braking = 3402 × 9.81 × 0.0872 × 13.89 = 40,400` W
3. **Braking Energy:** `E_braking = 3402 × 9.81 × 500 = 16,680,000` J
4. **Cooling Efficiency:**
   - Descent rate: `500 / 100 = 5` m/km
   - Route type: Rolling terrain (≤50 m/km)
   - Cooling efficiency: 70%
5. **Temperature Rise:**
   - Raw: `ΔT_raw = 16,680,000 / (4 × 8 × 450) = 1,158` °C
   - With cooling: `ΔT = 1,158 × (1 - 0.7) = 347` °C
   - Capped: `ΔT_eff = min(347, 400) = 347` °C (no cap needed)
6. **Thermal Cycles:** `N_cycles = floor(500 / 50) = 10` cycles
7. **Thermal Wear:** `W_thermal = 0.1 × 10 × (347/100)^1.5 = 0.1 × 10 × 6.46 = 6.46`
8. **Cargo Factor:** `cargoWeightFactor = 1.0` (no cargo)
9. **Calibration:** `BRAKE_PHYSICS_CALIBRATION = 0.02`
10. **Wear Rate (before altitude):** `wearRate = 6.46 × 100 × 1.0 × 0.02 = 12.9%` → bounded to 5.0%
11. **Altitude Effect:** `altitudeFactor = 1.036` → `wearRate = 5.0 × 1.036 = 5.18%` → bounded to 5.0%
12. **Post-Mission Health:** `postMissionHealth = 85 - 5.0 = 80.0%`

**Result:** Brakes experience **5.0% wear** during 500m descent over 100km (rolling terrain), reducing health from 85% to 80%.

**Comparison - Continuous Descent (500m over 10km):**
- Descent rate: `500 / 10 = 50` m/km → Continuous descent
- Cooling efficiency: 30%
- Temperature: `1,158 × 0.7 = 811` °C → capped at 400 °C
- Thermal wear: `0.1 × 10 × (400/100)^1.5 = 8.0`
- Wear rate: `8.0 × 100 × 1.0 × 0.02 = 16.0%` → bounded to 5.0%
- **Result:** Same 5.0% wear (hits cap), but correctly models continuous heavy braking

### Outputs
- **wearRate:** 0.01-5.0% per mission (bounded)
- **postMissionHealth:** currentHealth - wearRate
- **physicsParams:** P_braking, E_braking, ΔT_raw, ΔT (with cooling), coolingEfficiency, descentRate, routeType, N_cycles, W_thermal, slopeAngle, altitudeFactor

### Important Notes

**Cooling Efficiency Update (Feb 2026):**
- Model now accounts for air cooling based on route profile
- **Rolling terrain** (typical routes): 70% cooling efficiency → realistic wear rates
- **Continuous descent** (mountain passes): 30% cooling efficiency → higher wear rates
- This addresses the issue where accumulated descent from rolling terrain was treated as continuous descent
- See: `Reports/BACKEND_BRAKE_COOLING_UPDATE_FEB_2026.md` and `Reports/BACKEND_BRAKE_DESCENT_ANALYSIS.md`

**Descent Calculation:**
- Backend calculates **accumulated descent** (sum of all downhill segments)
- 100km rolling terrain route may have 300-500m accumulated descent
- This is spread across many small segments with cooling between applications
- Cooling efficiency factor accounts for this intermittent braking pattern

### References
- Limpert (2011) - Brake Design and Safety, Chapters 3, 4, 8
- Automotive Engineering - Brake cooling studies (60-80% convective cooling)
- Reports/BACKEND_BRAKE_COOLING_UPDATE_FEB_2026.md - Cooling efficiency implementation
- Reports/BACKEND_BRAKE_DESCENT_ANALYSIS.md - Accumulated vs continuous descent analysis
- Reports/PHYSICS_BRAKE_POWER_VALIDATION.md - Power dissipation formula validation

---

## 3. ENGINE (Power Demand Model)

### Inputs
- **Terrain:** avgSlopeDegrees, elevation profile, distance (km), surface type
- **Vehicle:** mass (kg), rated power (kW), drag coefficient, frontal area (m²)
- **Mission:** vehicle speed (m/s = 16.67 for 60 km/h), cargo weight factor
- **Environment:** temperature (°C), dust factor, altitude (m)

### Key Formulas
1. **Rolling Resistance:** `P_rolling = C_rr × m × g × cos(θ) × v` where C_rr = 0.015-0.06 by surface
2. **Grade Resistance:** `P_grade = m × g × sin(θ) × v`
3. **Aerodynamic Drag:** `P_drag = 0.5 × ρ_air × C_d × A × v³`
4. **Total Power Required:** `P_required = P_rolling + P_grade + P_drag`
5. **Air Density at Altitude:** `ρ_air = ρ₀ × (1 - h/44,300)^4.26`
6. **Available Power:** `P_available = P_rated × altitudeFactor × tempFactor`
7. **Engine Load:** `Load% = (P_required / P_available) × 100`
8. **Engine Wear:** `W_engine = k_load × (Load/100)^n × t` where k_load = 0.001 h⁻¹, n = 2.0
9. **Wear Rate:** `wearRate = W_engine × 100 × cargoWeightFactor × calibrationFactor` (%)

### Outputs
- **wearRate:** 0.01-5.0% per mission
- **postMissionHealth:** currentHealth - wearRate
- **physicsParams:** P_rolling, P_grade, P_drag, P_required, P_available, Load%, C_rr, altitude

### References
- Heywood (2018) - Engine Fundamentals
- Wong (2008) - Ground Vehicles Ch.3

---

## 4. TRANSMISSION (Shift Frequency + Torque Loading)

### Inputs
- **Terrain:** fractal dimension (2.0-3.0), avgSlopeDegrees, distance (km)
- **Vehicle:** mass (kg), transmission torque capacity (N·m), engine power (kW)
- **Mission:** vehicle speed (km/h = 60), cargo weight factor

### Key Formulas
1. **Shift Frequency:** `f_shift = k_terrain × D_fractal × v_avg` where k_terrain = 0.5
2. **Total Shifts:** `N_shifts = f_shift × (distance / speed)`
3. **Power Required:** `P_required = P_grade + P_rolling + P_drag`
4. **Engine Torque:** `T_engine = P_required / ω_engine` at 2000 RPM
5. **Transmission Torque:** `T_transmission = T_engine × G_ratio × η` where G_ratio = 1.5, η = 0.92
6. **Torque Ratio:** `torque_ratio = T_transmission / T_rated`
7. **Clutch Wear:** `W_clutch = k_clutch × N_shifts × (torque_ratio)^1.5` where k_clutch = 0.0001
8. **Wear Rate:** `wearRate = W_clutch × 100 × cargoWeightFactor × calibrationFactor` (%)

### Outputs
- **wearRate:** 0.01-5.0% per mission
- **postMissionHealth:** currentHealth - wearRate
- **physicsParams:** D_fractal, f_shift, N_shifts, T_engine, T_transmission, torque_ratio

### References
- Gillespie (1992) - Vehicle Dynamics
- Report 06 - Transmission Model Validation

---

## Calibration Factors

Physics models are calibrated to match realistic field wear rates:

| Component | Raw Physics Output | Calibration Factor | Calibrated Output |
|-----------|-------------------|-------------------|-------------------|
| Suspension | 0.01-250% | 0.08-65 (terrain-adaptive) | 0.01-5.0% |
| Brakes | 0.5-500% | 0.02 | 0.01-5.0% |
| Engine | 0.003-0.5% | 8.0 | 0.01-5.0% |
| Transmission | 0.01-10% | 0.5 | 0.01-5.0% |

**Note:** All wear rates are bounded to 0.01-5.0% per mission for realistic values.

---

## Implementation Location

**File:** `server/services/terrainAnalysisService.js`

**Functions:**
- `calculateSuspensionStressPhysics()` - Line 2494
- `calculateBrakeStressPhysics()` - Line 2807
- `calculateEngineStressPhysics()` - Line 2994
- `calculateTransmissionStressPhysics()` - Line 3131
- `calculateRealComponentStress()` - Line 2175 (orchestrates all models)

---

## Usage

Physics models run alongside calibrated linear models for comparison. Frontend displays both in "Physics-Based Model Comparison" section of RouteAnalysisCard.

**API Response Structure:**
```javascript
{
  suspension: { wearRate, currentHealth, postMissionHealth },
  suspensionPhysics: { wearRate, physicsParams, modelType, references },
  brakes: { ... },
  brakePhysics: { ... },
  engine: { ... },
  enginePhysics: { ... },
  transmission: { ... },
  transmissionPhysics: { ... }
}
```
