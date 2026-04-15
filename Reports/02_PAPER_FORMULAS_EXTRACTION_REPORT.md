# FracAdapt Paper Formula Extraction Report
## Physics-Based Component Models from Technical Paper

**Source:** FracAdapt Phase I Technical Report (FracAdapt_COMPLETE_FINAL.pdf)  
**Location:** Appendix B - Detailed Mathematical Formulations (pp. 41-48)  
**Verified from:** LaTeX source (FracAdapt_COMPLETE_FINAL.tex)

---

## 1. SUSPENSION SYSTEM MODEL (Quarter-Car)

**Reference:** Gillespie (1992), Thomson (1993), Wong (2008)

### 1.1 Vehicle Parameters (HMMWV M1151)

From HMMWV technical manual TM 9-2320-387-10:

| Parameter | Symbol | Value | Source | Derivation |
|-----------|--------|-------|--------|------------|
| Vehicle mass | M_vehicle | 3,402 kg | TM 9-2320-387-10, Table 1-12 | Direct spec |
| Sprung mass (per wheel) | m_s | 851 kg | Calculated | M_vehicle / 4 |
| Spring stiffness | k_s | 36,300 N/m | Wong (2008) Ch.7 | k_s = m_s × ω_n² = 851 × (2π × 1.04)² |
| Damping coefficient | c_s | 2,500 N·s/m | Wong (2008) Ch.7 | c_s = 2ζ√(k_s × m_s) = 2 × 0.22 × √(36,300 × 851) |

### 1.2 Natural Frequency (Thomson 1993, pp. 30-38)

```latex
ω_n = √(k_s / m_s) = √(36,300 / 851) = 6.53 rad/s

f_n = ω_n / 2π = 1.04 Hz
```

### 1.3 Damping Ratio (Thomson 1993, Ch. 2.6)

```latex
ζ = c_s / (2 × √(k_s × m_s)) = 2,500 / (2 × √(36,300 × 851)) = 0.22
```

### 1.4 Transmissibility Function (Thomson 1993, p. 473)

```latex
r = ω / ω_n                              (frequency ratio)

T = 1 / √((1 - r²)² + (2ζr)²)            (transmissibility magnitude)
```

**Interpretation:**
- r < 1: Below resonance (good isolation)
- r = 1: At resonance (maximum amplification)
- r > √2: Isolation region (transmissibility < 1)

### 1.5 Road Input & Excitation

```latex
A_road = σ_elevation × 0.1               (road input amplitude from TRI)

ω = 2πv / λ                              (excitation frequency)
```
Where: v = vehicle speed (m/s), λ = 10m (typical terrain wavelength)

### 1.6 Body Acceleration (Thomson 1993, Ch. 2)

```latex
a_body = (A_road × ω²) / g × T           (body acceleration in g's)
```

### 1.7 Environmental Corrections

**Temperature Effects on Damping** (Elger et al., Newton's Law of Viscosity):
```latex
η(T) = η₀ × e^(-α(T - T₀))               (viscosity-temperature)

c_s(T) = c_s,0 × (η(T) / η₀)             (temperature-corrected damping)
```
Note: α = temperature coefficient (requires empirical validation)

**Moisture Effects on Traction** (Wong 2008, Ch. 4: Tire-terrain interaction):
```latex
μ(moisture) = μ₀ × (1 - β × moisture%)   where β = 0.002

A_road,eff = A_road × √(μ(moisture) / μ₀) (effective road input)
```

### 1.8 Fatigue Damage - Miner's Rule (Miner 1945)

```latex
D = Σ(n_i / N_i)                          (cumulative damage)

n_i = (distance × 1000) / λ               (stress cycles)

N_i = (σ_ref / σ_i)^m                     (cycles to failure)
```
Where:
- σ_ref = 50,000 N (reference stress)
- σ_i = a_body × k_s (stress amplitude - standard mechanics)
- m = 2.5 (fatigue exponent for suspension components)

---

## 2. BRAKE THERMAL MODEL

**Reference:** Limpert (2011) "Brake Design and Safety", 3rd Edition

### 2.1 Power Dissipation (Limpert Ch. 3, Eq. 3.12, p. 45)

```latex
P_braking = m_total × g × |sin(θ)| × v     (instantaneous power dissipation)
```
Where:
- m_total = 3,175 kg (HMMWV gross weight)
- g = 9.81 m/s²
- θ = slope angle from elevation profile
- v = vehicle velocity (m/s)

### 2.2 Brake Disc Parameters (HMMWV Specs)

| Parameter | Symbol | Value |
|-----------|--------|-------|
| Disc mass | m_disc | 8 kg per disc (4 total) |
| Specific heat | c_p | 450 J/(kg·K) (cast iron) |
| Cooling area | A_cooling | 0.15 m² per disc |

### 2.3 Temperature Rise (Limpert Ch. 4, Eq. 4.8, p. 67)

```latex
ΔT_rise = (P_braking × Δt) / (4 × m_disc × c_p)    (per time step)
```

### 2.4 Convective Cooling (Limpert Ch. 4, Eq. 4.15, p. 72)

```latex
ΔT_cool = (h × A_cooling × (T - T_ambient) × Δt) / (m_disc × c_p)
```

**Convection Coefficient for Rotating Discs:**
```latex
h = 0.0239 × ρ_air × c_p,air × ((ω × R²) / ν_air)^0.8   [W/(m²·K)]
```
Where: ω = wheel angular velocity, R = disc radius, ν_air = kinematic viscosity

### 2.5 Environmental Corrections

**Altitude Effects on Air Density:**
```latex
ρ_air(h) = ρ₀ × (1 - h/44,300)^4.26

h_eff(h) = h₀ × (ρ_air(h) / ρ₀)^0.8              (effective convection coefficient)
```

**Temperature Effects on Cooling Capacity:**
```latex
ΔT_max = T_ambient + P_max / (h_eff × A_cooling)  (max steady-state temperature)
```

### 2.6 Brake Wear Calculation (Limpert Ch. 8, p. 156)

```latex
W_thermal = k_wear × N_cycles × (ΔT / T_ref)^n    (thermal wear)
```
Where:
- k_wear = 0.1 (wear coefficient for military brake pads)
- N_cycles = number of thermal cycles
- T_ref = 100°C (reference temperature)
- n = 1.5 (thermal wear exponent)

---

## 3. ENGINE LOAD MODEL

**Reference:** Heywood (2018) "Internal Combustion Engine Fundamentals", 2nd Ed.

### 3.1 Total Power Demand (Heywood Ch. 2, Eq. 2.15, p. 38)

```latex
P_total = P_rolling + P_grade + P_drag + P_acceleration
```

### 3.2 Rolling Resistance (Wong 2008, Ch. 3, Eq. 3.8, p. 52)

```latex
F_rolling = C_rr × m_total × g × cos(θ)

P_rolling = F_rolling × v = C_rr × m_total × g × cos(θ) × v
```
Where: C_rr = 0.02 for off-road conditions (Wong 2008, Table 3.1, p. 55)

### 3.3 Grade Resistance (Heywood Ch. 2, p. 40)

```latex
F_grade = m_total × g × sin(θ)

P_grade = F_grade × v = m_total × g × sin(θ) × v
```

### 3.4 Aerodynamic Drag (Heywood Ch. 2, Eq. 2.18, p. 42)

```latex
F_drag = ½ × ρ_air × C_d × A_frontal × v²

P_drag = F_drag × v = ½ × ρ_air × C_d × A_frontal × v³
```

**HMMWV Aerodynamic Parameters:**
- C_d = 0.8 (drag coefficient for military vehicles)
- A_frontal = 3.5 m² (frontal area)
- ρ_air = 1.2 kg/m³ (air density at sea level)

### 3.5 Engine Load Percentage (Heywood Ch. 15, Eq. 15.3, p. 412)

```latex
Load% = (P_required / P_available(h, T)) × 100
```

**Altitude Derating:**
```latex
P_available(h) = P_rated × (1 - h/20,000)
```
Where: h = altitude in meters, P_rated = 130 kW for HMMWV diesel engine

**Temperature Correction:**
```latex
P_available(T) = P_rated × (1 - 0.001 × (T - 15))
```
Where: T = ambient temperature in °C

### 3.6 Engine Wear Correlation (Heywood Ch. 16, p. 445)

```latex
W_engine = k_load × ∫₀ᵗ (Load% / 100)^n dt    (cumulative engine wear)
```
Where:
- k_load = 0.001 h⁻¹ (load wear coefficient)
- n = 2.0 (load wear exponent)
- Integration performed over mission duration

### 3.7 Dust Effects (Environmental Correction)

```latex
P_loss,filter = k_dust × DustFactor × P_required

Load_corrected = Load% × (1 + P_loss,filter / P_available)
```
Where: k_dust = 0.05 for typical military air filtration systems

---

## 4. TRANSMISSION WEAR MODEL

**Reference:** Gillespie (1992) Chapter 2: Acceleration Performance

### 4.1 Shift Frequency Calculation

Terrain complexity directly correlates with transmission shift frequency:
```latex
f_shift = k_terrain × D_fractal × v_avg    (shifts per kilometer)
```
Where:
- k_terrain = 0.5 (terrain complexity coefficient)
- D_fractal = fractal dimension from terrain analysis
- v_avg = average vehicle speed (km/h)

### 4.2 Torque Loading Analysis

```latex
T_transmission = T_engine × G_ratio × η_trans

T_engine = P_required / ω_engine          (engine torque)
```
Where:
- G_ratio = gear ratio (1.0-4.5 for HMMWV in paper — **corrected in Report 06:** 0.75-2.48 for 4L80E; see Report 08)
- η_trans = 0.95 (transmission efficiency)
- ω_engine = engine angular velocity (rad/s)

### 4.3 Clutch Wear Model

```latex
W_clutch = k_clutch × N_shifts × (T_transmission / T_rated)^1.5
```
Where:
- k_clutch = clutch wear coefficient (requires empirical determination)
- N_shifts = total number of shifts during mission
- T_rated = 400 N·m (rated transmission torque) — **see Report 06:** corrected to vehicle-specific T_rated (e.g. 597 N·m for 4L80E); use `vehiclePhysicsParameters.json` → `transmission_torque_nm`

**Validation:** `Reports/06_TRANSMISSION_MODEL_VALIDATION.md` — G_ratio range corrected to 0.75–2.48 (4L80E); T_rated vehicle-specific.

---

## 5. COMPLETE CALCULATION FLOW

### Step-by-Step Suspension Calculation (from Paper):
```latex
1. A_road = terrain_amplitude                    (from TRI analysis)
2. ω = 2π × speed / wavelength                   (excitation frequency)
3. r = ω / ω_n                                   (frequency ratio)
4. T = 1 / √((1-r²)² + (2×ζ×r)²)                (transmissibility)
5. a_body = (A_road × ω²) / 9.81 × T            (body acceleration)
6. σ = a_body × 9.81 × k_s                      (stress)
7. n = distance / wavelength                     (cycle count)
8. N = (σ_ultimate / σ)^fatigue_exponent        (cycles to failure)
9. D = n / N                                     (damage fraction = wear%)
```

---

## Summary: Key Differences from Current Implementation

| Component | Paper Formula | Current Code |
|-----------|--------------|--------------|
| **Suspension** | Quarter-car dynamics: T = 1/√((1-r²)² + (2ζr)²), Miner's fatigue: D = Σ(n/N) | `roughness × 15 × distance/100 × cargo` |
| **Brakes** | Thermal: ΔT = P×Δt/(4×m×c_p), Wear: W = k×N×(ΔT/T_ref)^1.5 | `(slope/45 × 20 + descent/1000 × 10) × distance/100 × cargo` |
| **Engine** | P_total = P_rolling + P_grade + P_drag, Load% = P/P_available | `(ascent/1000 × 15 + avgSlope/30 × 10) × distance/100 × cargo` |
| **Transmission** | f_shift = k × D_fractal × v, W_clutch = k × N × (T/T_rated)^1.5 | `(avgSlope/30 × 12 + steep%/100 × 8) × distance/100 × cargo` |

---

## Key Parameters to Implement

### HMMWV M1151 Specifications (from Paper):

| Parameter | Value | Source |
|-----------|-------|--------|
| Spring stiffness (k_s) | 36,300 N/m | Wong (2008) Ch. 7 |
| Damping coefficient (c_s) | 2,500 N·s/m | Wong (2008) Ch. 7 |
| Natural frequency (f_n) | 1.04 Hz | Calculated |
| Damping ratio (ζ) | 0.22 | Calculated |
| Vehicle mass | 3,402 kg | TM 9-2320-387-10 |
| Brake disc mass | 8 kg × 4 | HMMWV specs |
| Brake specific heat | 450 J/(kg·K) | Limpert (2011) |
| Engine power (P_rated) | 130 kW | HMMWV diesel |
| Rolling resistance (C_rr) | 0.02 | Wong (2008) |
| Drag coefficient (C_d) | 0.8 | Military spec |
| Frontal area | 3.5 m² | HMMWV specs |

### Environmental Coefficients:

| Parameter | Value | Status |
|-----------|-------|--------|
| Temperature coefficient (α) | TBD | Requires validation |
| Moisture-traction coefficient (β) | 0.002 | Wong (2008) Ch. 4 |
| Dust filter coefficient (k_dust) | 0.05 | Military filtration |
| Altitude derating factor | h/20,000 | Heywood (2018) |
| Fatigue exponent (m) | 2.5 | Requires validation |
| Brake wear coefficient (k_wear) | 0.1 | Limpert (2011) |
| Clutch wear coefficient (k_clutch) | TBD | Requires validation |

---

## Implementation Priority

1. **Suspension** - Implement transmissibility function T(r,ζ) and Miner's fatigue rule
2. **Brakes** - Add thermal model with power dissipation P_braking and convective cooling
3. **Engine** - Implement full power demand calculation (rolling + grade + drag)
4. **Transmission** - Add fractal-based shift frequency f_shift and torque loading
5. **Environmental** - Add temperature, moisture, altitude, and dust corrections

---

## Required Inputs (from Terrain Analysis)

| Input | Used In | Current Source |
|-------|---------|----------------|
| σ_elevation (surface roughness) | Suspension A_road | SRTM TRI calculation |
| Slope angle θ | Brakes P_braking, Engine P_grade | SRTM slope analysis |
| Descent (m) | Brakes thermal cycles | Elevation profile |
| Ascent (m) | Engine power demand | Elevation profile |
| D_fractal (fractal dimension) | Transmission f_shift | Box-counting algorithm |
| Vehicle speed v | All components | Route duration/distance |
| Altitude h | Engine P_available, Brakes h_eff | Elevation mean |
| Temperature T | Suspension c_s(T), Engine P_available | Weather API |
| Moisture % | Suspension A_road,eff | Weather API |
| DustFactor | Engine Load_corrected | Derived from environment |
