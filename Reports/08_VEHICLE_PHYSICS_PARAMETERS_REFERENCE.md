# Vehicle Physics Parameters Reference Guide
## Comprehensive Technical Specifications for FracAdapt Implementation

**Date:** January 26, 2026  
**Purpose:** Consolidate verified physics parameters with citations for all supported vehicle types.

---

## 1. HMMWV (High Mobility Multipurpose Wheeled Vehicle)

### 1.1 Mass & Weight

| Parameter | Value | Source |
|-----------|-------|--------|
| Curb Weight (M1151) | 3,402 kg (7,500 lbs) | TM 9-2320-387-10, Table 1-12 |
| GVWR | 5,489 kg (12,100 lbs) | GlobalSecurity [1] |
| Payload Capacity | 1,814 kg (4,000 lbs) | GlobalSecurity [1] |

**Source:** [1] https://www.globalsecurity.org/military/systems/ground/m1151-specs.htm

### 1.2 Suspension Parameters

| Parameter | Value | Variant | Source |
|-----------|-------|---------|--------|
| Front Spring Rate | 1,750 lbs/in (306 N/mm) | M1113 | GlobalSecurity [2] |
| Rear Spring Rate | 3,000 lbs/in (525 N/mm) | M1113 | GlobalSecurity [2] |
| Front Spring Rate | 954 lbs/in (167 N/mm) | M1025A2 | GlobalSecurity [3] |
| Rear Spring | Variable Rate | M1151/M1152 | AM General [4] |
| Natural Frequency | ~1.0-1.5 Hz | Design target | SAE 911921 [5] |
| Damping Ratio | 0.2-0.3 | Design target | Industry standard |

**Sources:**
- [2] https://www.globalsecurity.org/military/systems/ground/m1113-specs.htm
- [3] https://www.globalsecurity.org/military/systems/ground/m1025-specs.htm
- [4] AM General M1152A1 Specification Sheet
- [5] SAE 911921 "Magic Numbers in Design of Suspensions"

### 1.3 Engine & Powertrain

| Parameter | Value | Source |
|-----------|-------|--------|
| Engine | 6.5L V8 Turbodiesel | TM 9-2320-387-10 |
| Power | 140 kW (190 hp) @ 3,400 rpm | GlobalSecurity [1] |
| Torque | 583 N·m (430 lb-ft) @ 1,700 rpm | GlobalSecurity [1] |
| Transmission | GM 4L80E 4-speed auto | DieselHub [6] |
| Trans. Torque Capacity | 597 N·m (440 lb-ft) | DieselHub [6] |
| Gear Ratios | 1st: 2.48, 2nd: 1.48, 3rd: 1.00, 4th: 0.75 | DieselHub [6] |

**Source:** [6] https://www.dieselhub.com/transmission/4l80e.html

### 1.4 Braking System

| Parameter | Value | Source |
|-----------|-------|--------|
| Brake Type | Disc brakes, 4-wheel | TM 9-2320-387-10 |
| Brake Adequacy | Validated for 3,400 lb trailer | NTIS ADA231649 [7] |

**Source:** [7] NTIS ADA231649 - HMMWV/HMT Brake Analysis (1990)

### 1.5 Aerodynamics (Estimated)

| Parameter | Value | Notes |
|-----------|-------|-------|
| Frontal Area | ~3.5 m² | Calculated: 2.16m × 1.83m × 0.88 |
| Drag Coefficient | 0.7-0.9 | Estimated for boxy military vehicle |

*Note: No official aerodynamic data found. Values estimated from dimensions.*

---

## 2. MRAP (MaxxPro M1224)

### 2.1 Mass & Weight

| Parameter | Value | Source |
|-----------|-------|--------|
| Curb Weight | 17,170 kg (37,850 lbs) | GlobalSecurity [8] |
| GVWR | 19,730 kg (43,500 lbs) | GlobalSecurity [8] |
| Payload Capacity | 1,656 kg (3,650 lbs) | GlobalSecurity [8] |

**Source:** [8] https://www.globalsecurity.org/military/systems/ground/maxxpro-specs.htm

### 2.2 Engine & Powertrain

| Parameter | Value | Source |
|-----------|-------|--------|
| Engine | MaxxForce D 9.3L I6 Turbodiesel | MilitaryVehiclesData [9] |
| Power | 280 kW (375 hp) | MilitaryVehiclesData [9] |
| Torque | 1,559 N·m (1,150 lb-ft) | GlobalSecurity [8] |
| Transmission | Allison 3000 6-speed auto | GlobalSecurity [8] |
| Trans. Torque Capacity | 1,695 N·m (1,250 lb-ft) | Allison [10] |

**Sources:**
- [9] https://militaryvehiclesdata.com/specsheets/land-vehicles/wheeled-armored/4-wheel-armored-vehicles/navistar-maxxpro-family/
- [10] https://www.allisontransmission.com/applications--products/products/3000-series

### 2.3 Suspension (Estimated)

| Parameter | Value | Notes |
|-----------|-------|-------|
| Type | Independent, heavy-duty | From specs |
| Natural Frequency | ~0.8-1.2 Hz | Estimated for heavy vehicle |
| Damping Ratio | 0.2-0.35 | Standard heavy vehicle range |

*Note: Specific spring rates not publicly available.*

### 2.4 Aerodynamics (Estimated)

| Parameter | Value | Notes |
|-----------|-------|-------|
| Frontal Area | ~6.7 m² | Calculated: 2.59m × 3.05m × 0.85 |
| Drag Coefficient | 0.8-1.0 | High due to boxy armored shape |

---

## 3. JLTV (Joint Light Tactical Vehicle)

### 3.1 Mass & Weight

| Parameter | Value | Source |
|-----------|-------|--------|
| Curb Weight | 6,350-7,090 kg (14,000-15,639 lbs) | Wikipedia [11] |
| Payload (Utility) | 2,313 kg (5,100 lbs) | GlobalSecurity [12] |
| Payload (GP/CCWC) | 1,588 kg (3,500 lbs) | GlobalSecurity [12] |

**Sources:**
- [11] https://en.wikipedia.org/wiki/Joint_Light_Tactical_Vehicle
- [12] https://www.globalsecurity.org/military/systems/ground/jltv.htm

### 3.2 Engine & Powertrain

| Parameter | Value | Source |
|-----------|-------|--------|
| Engine | 6.6L I8 Turbodiesel | Army-Technology [13] |
| Power | 254-272 kW (340-365 hp) | MilitaryVehiclesData [14] |
| Torque | 900+ N·m (660+ lb-ft) | MilitaryVehiclesData [14] |
| Transmission | 6-speed automatic | Oshkosh [15] |

**Sources:**
- [13] https://www.army-technology.com/projects/oshkosh-jltv/
- [14] https://militaryvehiclesdata.com/specsheets/land-vehicles/wheeled-armored/4-wheel-armored-vehicles/oshkosh-jltv-a1-family/
- [15] https://oshkoshdefense.com/technology/tak-4/

### 3.3 Suspension

| Parameter | Value | Source |
|-----------|-------|--------|
| Type | TAK-4i Independent | Oshkosh [15] |
| Wheel Travel | 508 mm (20 inches) | Oshkosh [15] |
| Spring Type | High-pressure gas (HPG) | Oshkosh [15] |
| Features | Self-leveling, adaptive | Oshkosh [15] |

### 3.4 Braking

| Parameter | Value | Source |
|-----------|-------|--------|
| Type | Ventilated disc, 4-wheel | MilitaryVehiclesData [14] |
| System | Dual-circuit air-over-hydraulic | MilitaryVehiclesData [14] |
| Features | ABS equipped | MilitaryVehiclesData [14] |

---

## 4. M113 APC (Armored Personnel Carrier)

### 4.1 Mass & Weight

| Parameter | Value | Source |
|-----------|-------|--------|
| Curb Weight | 9,426 kg (20,776 lbs) | GlobalSecurity [16] |
| Combat Weight | 12,329 kg (27,180 lbs) | GlobalSecurity [16] |
| Max Weight | 14,061 kg (31,000 lbs) | GlobalSecurity [16] |

**Source:** [16] https://www.globalsecurity.org/military/systems/ground/m113-specs.htm

### 4.2 Engine & Powertrain

| Parameter | Value | Source |
|-----------|-------|--------|
| Engine | Detroit Diesel 6V-53 | GlobalSecurity [16] |
| Power | 205 kW (275 hp) | GlobalSecurity [16] |
| Transmission | Allison X200-4B | GlobalSecurity [16] |
| Type | Tracked vehicle | - |

### 4.3 Suspension

| Parameter | Value | Source |
|-----------|-------|--------|
| Type | Torsion bar | GlobalSecurity [16] |
| Road Wheels | 5 per side, 610 mm (24 in) dia | GlobalSecurity [16] |
| Wheel Travel | 229 mm (9.0 inches) | GlobalSecurity [16] |
| Shock Absorbers | 3 per side | GlobalSecurity [16] |
| Transmissibility | ~0.6 (road wheel to hull) | Springer [17] |

**Source:** [17] https://link.springer.com/article/10.1007/s40032-018-0460-8

*Note: M113 uses tracked vehicle dynamics - different model from wheeled vehicles.*

---

## 5. COMMON MATERIAL PROPERTIES

### 5.1 Brake Disc Material (Gray Cast Iron)

| Parameter | Value | Source |
|-----------|-------|--------|
| Density | 7,200 kg/m³ | EngineerEdge [18] |
| Specific Heat (c_p) | 450-500 J/(kg·K) | Industry standard |
| Thermal Conductivity | ~50 W/(m·K) | Springer [19] |
| Max Operating Temp | 650°C | IntechOpen [20] |

**Sources:**
- [18] https://engineersedge.com/materials/density_of_common_engineering_materials__15896.htm
- [19] https://link.springer.com/article/10.1007/s40962-023-01157-9
- [20] https://cdn.intechopen.com/pdfs/13351

### 5.2 Rolling Resistance Coefficients (C_rr)

| Surface | C_rr | Source |
|---------|------|--------|
| Concrete/Asphalt | 0.01-0.02 | Engineering Toolbox [21] |
| Rolled Gravel | 0.02 | Engineering Toolbox [21] |
| Packed Dirt | 0.04-0.08 | Engineering Toolbox [21] |
| Loose Sand | 0.20-0.40 | Engineering Toolbox [21] |
| Soft Soil/Field | 0.10-0.35 | HPWizard [22] |

**Sources:**
- [21] https://www.engineeringtoolbox.com/rolling-friction-resistance-d_1303.html
- [22] https://www.hpwizard.com/tire-friction-coefficient.html

### 5.3 Air Properties (for Altitude Calculations)

| Parameter | Sea Level Value | Formula |
|-----------|-----------------|---------|
| Air Density (ρ₀) | 1.225 kg/m³ | - |
| Altitude Density | ρ(h) = ρ₀(1-h/44,300)^4.26 | Barometric formula |
| Temperature Lapse | -3.5°F per 1,000 ft | DTIC AD0718051 [23] |
| Pressure Lapse | -0.93 inHg per 1,000 ft | DTIC AD0718051 [23] |

**Source:** [23] https://apps.dtic.mil/sti/tr/pdf/AD0718051.pdf

---

## 6. ENGINE ALTITUDE DERATING

| Source | Derating Rate | Notes |
|--------|---------------|-------|
| Industry Rule of Thumb | 3% per 1,000 ft | Naturally aspirated |
| Turbocharged (partial) | 1-2% per 1,000 ft | Turbo compensates partially |
| SAE 2016-01-0742 | 8.7% fuel increase at high load | Above 3,048m (10,000 ft) |

**Recommended Formula:**
```
P_available(h) = P_rated × (1 - h/12,000)  // for turbodiesel
```

---

## 7. SUSPENSION DESIGN PARAMETERS

### 7.1 Natural Frequency Guidelines

| Vehicle Type | Target f_n | Source |
|--------------|------------|--------|
| Passenger Car | ~1.0 Hz | SAE 911921 [5] |
| Military Tactical | 0.8-1.5 Hz | Industry standard |
| Heavy Truck | 0.6-1.0 Hz | Industry standard |

### 7.2 Damping Ratio Guidelines

| Application | ζ Range | Source |
|-------------|---------|--------|
| Comfort Priority | 0.2-0.3 | Eng-Tips [24] |
| Handling Priority | 0.3-0.45 | Eng-Tips [24] |
| Off-Road/Military | 0.15-0.30 | Lower for compliance |

**Source:** [24] https://www.eng-tips.com/threads/a-survey-of-guidelines-for-specifying-dampers.471668/

### 7.3 Derived Parameters (HMMWV Example)

Given: m_s = 851 kg, f_n = 1.04 Hz, ζ = 0.22

```
ω_n = 2πf_n = 6.53 rad/s
k_s = m_s × ω_n² = 851 × 42.67 = 36,300 N/m
c_s = 2ζ√(k_s × m_s) = 2 × 0.22 × 5,558 = 2,446 N·s/m
```

---

## 8. FATIGUE PARAMETERS

### 8.1 Miner's Rule

```
D = Σ(n_i / N_i)
```
Where failure occurs at D ≥ 1.0

**Source:** Wikipedia - Palmgren-Miner rule

### 8.2 Basquin's Law (S-N Curve)

```
N × S^b = C
```

| Material | b (exponent) | Notes |
|----------|--------------|-------|
| Steel (general) | 0.05-0.15 | Lower = more fatigue resistant |
| Equivalent m | 7-20 | Where N = (σ_ref/σ)^m |

**Source:** Wikipedia - Basquin's Law [25]

**Source:** [25] https://en.wikipedia.org/wiki/Basquin%27s_law

---

## 9. SUMMARY TABLES

### 9.1 Vehicle Mass Comparison

| Vehicle | Curb (kg) | GVWR (kg) | Payload (kg) |
|---------|-----------|-----------|--------------|
| HMMWV | 3,402 | 5,489 | 1,814 |
| JLTV | 6,700 | 9,100 | 2,313 |
| M113 | 9,426 | 14,061 | 4,635 |
| MRAP | 17,170 | 19,730 | 1,656 |

### 9.2 Engine Power Comparison

| Vehicle | Power (kW) | Torque (N·m) | Power/Weight |
|---------|------------|--------------|--------------|
| HMMWV | 140 | 583 | 41 W/kg |
| JLTV | 254 | 900 | 38 W/kg |
| M113 | 205 | N/A | 22 W/kg |
| MRAP | 280 | 1,559 | 16 W/kg |

### 9.3 Suspension Type Comparison

| Vehicle | Type | Spring | Damping |
|---------|------|--------|---------|
| HMMWV | Independent A-frame | Coil (variable) | Telescopic |
| JLTV | TAK-4i Independent | HPG self-leveling | Adaptive |
| M113 | Torsion bar | Torsion bar | Shock absorber |
| MRAP | Independent | Heavy-duty coil | Telescopic |

---

## 10. GAPS & RECOMMENDATIONS

### Parameters Still Needed

| Parameter | Status | Recommendation |
|-----------|--------|----------------|
| MRAP spring rates | Not found | Estimate from natural freq |
| JLTV spring rates | Not found | Estimate from natural freq |
| Exact drag coefficients | Not found | Use estimates (0.7-1.0) |
| Brake disc dimensions | Not found | Use typical heavy vehicle values |
| M113 torsion bar rates | Not found | Use different model for tracked |

### Estimation Approach

For missing suspension parameters, calculate from:
```
Given: Vehicle mass (m), Target f_n (1.0 Hz), Target ζ (0.25)

k_s = m × (2π × f_n)²
c_s = 2ζ × √(k_s × m)
```

---

## 11. REFERENCES (Complete List)

1. GlobalSecurity - M1151 HMMWV Specs: https://www.globalsecurity.org/military/systems/ground/m1151-specs.htm
2. GlobalSecurity - M1113 Specs: https://www.globalsecurity.org/military/systems/ground/m1113-specs.htm
3. GlobalSecurity - M1025 Specs: https://www.globalsecurity.org/military/systems/ground/m1025-specs.htm
4. AM General M1152A1 Specification Sheet (PDF)
5. SAE 911921 - Magic Numbers in Design of Suspensions for Passenger Cars
6. DieselHub - 4L80E Transmission: https://www.dieselhub.com/transmission/4l80e.html
7. NTIS ADA231649 - HMMWV/HMT Brake Analysis
8. GlobalSecurity - MaxxPro Specs: https://www.globalsecurity.org/military/systems/ground/maxxpro-specs.htm
9. MilitaryVehiclesData - MaxxPro: https://militaryvehiclesdata.com/specsheets/land-vehicles/wheeled-armored/4-wheel-armored-vehicles/navistar-maxxpro-family/
10. Allison 3000 Series: https://www.allisontransmission.com/applications--products/products/3000-series
11. Wikipedia - JLTV: https://en.wikipedia.org/wiki/Joint_Light_Tactical_Vehicle
12. GlobalSecurity - JLTV: https://www.globalsecurity.org/military/systems/ground/jltv.htm
13. Army-Technology - JLTV: https://www.army-technology.com/projects/oshkosh-jltv/
14. MilitaryVehiclesData - JLTV: https://militaryvehiclesdata.com/specsheets/land-vehicles/wheeled-armored/4-wheel-armored-vehicles/oshkosh-jltv-a1-family/
15. Oshkosh TAK-4: https://oshkoshdefense.com/technology/tak-4/
16. GlobalSecurity - M113 Specs: https://www.globalsecurity.org/military/systems/ground/m113-specs.htm
17. Springer - Torsion Bar Transmissibility: https://link.springer.com/article/10.1007/s40032-018-0460-8
18. EngineerEdge - Material Density: https://engineersedge.com/materials/density_of_common_engineering_materials__15896.htm
19. Springer - Cast Iron Thermal Conductivity: https://link.springer.com/article/10.1007/s40962-023-01157-9
20. IntechOpen - Brake Disc Fatigue: https://cdn.intechopen.com/pdfs/13351
21. Engineering Toolbox - Rolling Resistance: https://www.engineeringtoolbox.com/rolling-friction-resistance-d_1303.html
22. HPWizard - Tire Friction: https://www.hpwizard.com/tire-friction-coefficient.html
23. DTIC AD0718051 - Effects of Altitude on Automotive Engines
24. Eng-Tips - Damper Specifications: https://www.eng-tips.com/threads/a-survey-of-guidelines-for-specifying-dampers.471668/
25. Wikipedia - Basquin's Law: https://en.wikipedia.org/wiki/Basquin%27s_law

### Academic Papers Referenced

- SAE 2011-01-0726: Reliability Prediction for HMMWV Suspension
- SAE 2016-01-0742: Altitude Effects on Diesel Combustion
- SPIE 10.1117/12.483487: Quarter Model HMMWV Suspension with MR Damper
- ScienceDirect: Torsion-bar spring systems of tracked vehicles

### Military Technical Manuals

- TM 9-2320-387-10: HMMWV Operator's Manual
- TM 9-2320-387-24: HMMWV Maintenance Manual
- TM 9-2350-261-20: M113 Maintenance Manual
