# Engine Load Model Validation Report

**Date:** January 26, 2026

---

## 1. TOTAL POWER DEMAND

### Paper:
```
P_total = P_rolling + P_grade + P_drag + P_acceleration
```

### Validation:
| Source | Status |
|--------|--------|
| Wikipedia - Drag Equation | ✅ Standard vehicle dynamics |
| National Academies (2020) | ✅ Used in fuel economy studies |
| NASA Glenn Research | ✅ Fundamental physics |

**FINDING: CORRECT** - Standard vehicle power demand equation.

---

## 2. ROLLING RESISTANCE

### Paper:
```
F_rolling = C_rr × m × g × cos(θ)
P_rolling = F_rolling × v
```
With C_rr = 0.02 for off-road

### Validation:
| Surface Type | Typical C_rr |
|--------------|-------------|
| Asphalt | 0.01-0.015 |
| Concrete | 0.01-0.02 |
| Gravel | 0.02-0.03 |
| Packed dirt | 0.03-0.05 |
| Sand | 0.10-0.30 |
| Soft soil | 0.15-0.35 |

**FINDING: LOW FOR TRUE OFF-ROAD**

C_rr = 0.02 is appropriate for **hard-packed surfaces** but too low for soft terrain. Research shows off-road coefficients are highly terrain-dependent.

**Recommendation:** Use variable C_rr based on terrain type:
- Hard surface: 0.015-0.02
- Gravel/dirt road: 0.025-0.04
- Soft terrain: 0.05-0.15

---

## 3. GRADE RESISTANCE

### Paper:
```
F_grade = m × g × sin(θ)
P_grade = F_grade × v
```

### Validation:
This is Newton's second law applied to inclined planes.

**FINDING: CORRECT** - Fundamental physics, universally accepted.

---

## 4. AERODYNAMIC DRAG

### Paper:
```
F_drag = ½ × ρ_air × C_d × A_frontal × v²
P_drag = F_drag × v = ½ × ρ_air × C_d × A_frontal × v³
```
With C_d = 0.8, A_frontal = 3.5 m²

### Validation:
| Parameter | Paper | Typical Military Vehicle |
|-----------|-------|-------------------------|
| C_d | 0.8 | 0.7-1.0 |
| A_frontal | 3.5 m² | 3.0-4.5 m² |

HMMWV dimensions: ~2.16m wide × ~1.83m high (basic) = ~3.95 m² max

**FINDING: REASONABLE** - Values are within expected ranges for boxy military vehicles. C_d = 0.8 is typical for non-aerodynamic trucks.

---

## 5. ENGINE LOAD PERCENTAGE

### Paper:
```
Load% = (P_required / P_available) × 100
```

**FINDING: CORRECT** - Standard definition of engine load.

---

## 6. ALTITUDE DERATING

### Paper:
```
P_available(h) = P_rated × (1 - h/20,000)
```

### Industry Rules of Thumb:
| Source | Derating |
|--------|----------|
| RV Tech Library | 3.5% per 1000 ft (~3.3% per 305m) |
| MSHA Guidelines | 3% per 1000 ft above baseline |
| SAE Standards | Varies by engine type |

### Comparison at 3000m:
| Method | Power Reduction |
|--------|----------------|
| Paper: (1 - 3000/20000) | 15% |
| Industry: ~10% per 3000ft (~914m) | ~33% at 3000m |

**FINDING: CONSERVATIVE (UNDERESTIMATES LOSS)**

Paper's formula gives **15% loss at 3000m**, but industry suggests **25-35% loss**. The paper's h/20,000 factor is too gentle.

**Recommendation:** Use h/10,000 to h/12,000 for more realistic derating:
```
P_available(h) = P_rated × (1 - h/12,000)  // More accurate
```

---

## 7. TEMPERATURE CORRECTION

### Paper:
```
P_available(T) = P_rated × (1 - 0.001 × (T - 15))
```

### Analysis:
At T = 40°C: Power = P_rated × (1 - 0.025) = 97.5% (2.5% loss)
At T = 50°C: Power = P_rated × (1 - 0.035) = 96.5% (3.5% loss)

Industry guidance suggests ~1% loss per 5.5°C above standard (15°C).

**FINDING: REASONABLE** - Coefficient 0.001/°C (~1% per 10°C) is slightly conservative but acceptable.

---

## 8. ENGINE WEAR CORRELATION

### Paper:
```
W_engine = k_load × ∫(Load%/100)^n dt
```
Where k_load = 0.001 h⁻¹, n = 2.0

### Validation:
This is an **empirical wear model** following the general form that wear increases exponentially with load.

**FINDING: REASONABLE** - The quadratic relationship (n=2) with load is supported by tribology literature. Coefficients require calibration.

---

## 9. DUST EFFECTS

### Paper:
```
P_loss,filter = k_dust × DustFactor × P_required
Load_corrected = Load% × (1 + P_loss,filter / P_available)
```
Where k_dust = 0.05

### Validation:
Dust loading increases air filter restriction, reducing airflow and power. The 5% factor (k_dust = 0.05) represents maximum filter restriction impact.

**FINDING: REASONABLE** - Empirical correction, appropriate for dusty environments.

---

## SUMMARY

| Formula | Status | Notes |
|---------|--------|-------|
| Total power demand | ✅ CORRECT | Standard equation |
| Rolling resistance | ⚠️ LOW C_rr | 0.02 only for hard surfaces |
| Grade resistance | ✅ CORRECT | Fundamental physics |
| Aerodynamic drag | ✅ REASONABLE | C_d=0.8, A=3.5m² acceptable |
| Engine load % | ✅ CORRECT | Standard definition |
| **Altitude derating** | ❌ **TOO GENTLE** | Use h/12,000 not h/20,000 |
| Temperature correction | ✅ REASONABLE | Slightly conservative |
| Engine wear model | ⚠️ EMPIRICAL | Needs calibration |
| Dust effects | ✅ REASONABLE | Appropriate for military ops |

---

## CORRECTIONS REQUIRED

### 1. Altitude Derating (Critical)
**Current:** `P = P_rated × (1 - h/20,000)`
**Corrected:** `P = P_rated × (1 - h/12,000)`

| Altitude | Paper Formula | Corrected | Industry ~% |
|----------|---------------|-----------|-------------|
| 1000m | 95% | 92% | 90% |
| 2000m | 90% | 83% | 80% |
| 3000m | 85% | 75% | 70% |

### 2. Rolling Resistance (Enhancement)
Make C_rr terrain-dependent rather than fixed at 0.02.

---

## RECOMMENDATION

**Overall Assessment: MOSTLY CORRECT** - One critical fix needed for altitude derating formula.
