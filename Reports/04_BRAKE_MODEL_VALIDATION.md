# Brake Thermal Model Validation Report

**Date:** January 26, 2026

---

## 1. POWER DISSIPATION FORMULA

### Paper:
```
P_braking = m × g × |sin(θ)| × v
```

### Validation:
| Source | Status |
|--------|--------|
| Scientific.net AMM.459.283 | ✅ Confirmed |
| Physics Forums | ✅ Standard energy balance |
| SCIRP Gradient Surfaces Study | ✅ Used in FEA models |

**FINDING: CORRECT** - Standard gravitational power formula for downhill braking.

---

## 2. TEMPERATURE RISE FORMULA

### Paper:
```
ΔT_rise = (P_braking × Δt) / (4 × m_disc × c_p)
```

### Industry Standard:
```
ΔT = (E_b × p) / (m_disc × c_p)
```
Where: E_b = P × Δt, p ≈ 0.98 (heat partition coefficient)

### Comparison:
| Paper | Industry |
|-------|----------|
| Divides by 4 discs | Uses partition coefficient p |
| Assumes 100% to disc | Accounts for ~98% to disc |

**FINDING: ACCEPTABLE** - Paper's "÷4" accounts for 4 brake discs. Could add heat partition coefficient (p ≈ 0.98) for precision.

---

## 3. CONVECTIVE COOLING

### Paper:
```
ΔT_cool = (h × A_cooling × (T - T_ambient) × Δt) / (m_disc × c_p)
```

### Validation:
Newton's Law of Cooling: Q = h × A × ΔT

**FINDING: CORRECT** - Standard convective heat transfer formula.

---

## 4. CONVECTION COEFFICIENT

### Paper:
```
h = 0.0239 × ρ_air × c_p,air × ((ω × R²) / ν_air)^0.8
```

### Industry (Latour-Bouvier-Harmand):
```
h = √[(0.036×Re_U^0.8)² + (0.556×Re_ω^0.5)²] × k_air / (2r)
```

### Analysis:
Paper uses a **simplified correlation**. Industry uses more complex correlations combining rotational and crossflow Reynolds numbers.

**FINDING: SIMPLIFIED** - Paper's formula is reasonable for estimates but oversimplified. For implementation, consider using tabulated h values based on vehicle speed.

| Speed (km/h) | Typical h (W/m²·K) |
|--------------|-------------------|
| 0 (stationary) | 5-10 |
| 50 | 50-80 |
| 100 | 100-150 |

---

## 5. ALTITUDE AIR DENSITY

### Paper:
```
ρ_air(h) = ρ₀ × (1 - h/44,300)^4.26
```

### Standard Atmosphere:
```
ρ = ρ₀ × (1 - L×h/T₀)^(g/(R×L) - 1)
```
Where: L = 0.0065 K/m, T₀ = 288.15 K

### Comparison at 3000m altitude:
| Formula | ρ/ρ₀ |
|---------|------|
| Paper | 0.74 |
| ISA Standard | 0.74 |

**FINDING: CORRECT** - Paper's simplified formula matches ISA within ~1%.

---

## 6. BRAKE DISC PARAMETERS

### Paper Values:
| Parameter | Value |
|-----------|-------|
| m_disc | 8 kg |
| c_p | 450 J/(kg·K) |
| A_cooling | 0.15 m² |

### Validation:
| Parameter | Industry Range | Status |
|-----------|---------------|--------|
| Disc mass | 6-12 kg | ✅ Reasonable |
| c_p (cast iron) | 420-500 J/(kg·K) | ✅ Correct |
| Cooling area | 0.10-0.20 m² | ✅ Reasonable |

**FINDING: CORRECT** - All values within expected ranges for military vehicle brakes.

---

## 7. THERMAL WEAR FORMULA

### Paper:
```
W_thermal = k_wear × N_cycles × (ΔT / T_ref)^n
```
Where: k_wear = 0.1, T_ref = 100°C, n = 1.5

### Validation:
This is an **empirical wear model**. The general form follows Archard-type wear equations where wear increases with:
- Number of cycles (N)
- Temperature severity (ΔT/T_ref)

**FINDING: REASONABLE** - Empirical model appropriate for predictive maintenance. Coefficients (k=0.1, n=1.5) require calibration against actual HMMWV brake data.

---

## SUMMARY

| Formula | Status | Notes |
|---------|--------|-------|
| Power dissipation | ✅ CORRECT | Standard physics |
| Temperature rise | ✅ CORRECT | Could add partition coeff |
| Convective cooling | ✅ CORRECT | Newton's law |
| Convection coefficient | ⚠️ SIMPLIFIED | Use speed-based h table |
| Altitude density | ✅ CORRECT | Matches ISA |
| Material properties | ✅ CORRECT | Within ranges |
| Thermal wear | ⚠️ EMPIRICAL | Needs calibration |

---

## RECOMMENDATIONS

1. **Convection coefficient**: Replace complex formula with lookup table based on vehicle speed
2. **Heat partition**: Optionally add p = 0.98 multiplier for precision
3. **Wear coefficients**: Document as "calibration required" for Phase II

**Overall Assessment: FORMULAS ARE SOUND** - Ready for implementation with minor simplifications.
