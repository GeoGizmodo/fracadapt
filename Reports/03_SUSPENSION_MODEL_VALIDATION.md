# Suspension System Model Validation Report
## Quarter-Car Model Formula Verification

**Date:** January 26, 2026  
**Purpose:** Validate the physics-based suspension formulas from the FracAdapt technical paper against authoritative sources before implementation.

---

## 1. TRANSMISSIBILITY FUNCTION

### Paper Formula:
```
T = 1 / √((1 - r²)² + (2ζr)²)
```

### Industry Standard Formula (from multiple sources):
```
T = √(1 + (2ζr)²) / √((1 - r²)² + (2ζr)²)
```

### FINDING: **DISCREPANCY DETECTED**

| Source | Formula |
|--------|---------|
| Wikipedia - Transmissibility | T = √[1 + (2ζr)²] / √[(1 - r²)² + (2ζr)²] |
| Fiveable - Vibration Systems | T = √[1 + (2ζr)²] / √[(1 - r²)² + (2ζr)²] |
| University of Washington (ME374) | T = √[1 + (2ζr)²] / √[(1 - r²)² + (2ζr)²] |
| Paper (Thomson 1993) | T = 1 / √((1 - r²)² + (2ζr)²) |

### Analysis:

The paper's formula is actually the **Magnification Factor (M)**, not the Transmissibility (T):

| Quantity | Formula | Use Case |
|----------|---------|----------|
| **Magnification Factor** | M = 1/√((1-r²)² + (2ζr)²) | Force excitation on mass |
| **Transmissibility** | T = √(1+(2ζr)²)/√((1-r²)²+(2ζr)²) | Base excitation (road input) |

**For vehicle suspension with road input, the TRANSMISSIBILITY formula should be used.**

### Correction Required:
The numerator **√(1 + (2ζr)²)** accounts for the damping force transmitted through the damper in addition to the spring force. This is critical for base excitation (road surface) scenarios.

### Impact on Results:
At low frequency ratios (r < 0.5), the difference is small (~5-10%). At higher frequency ratios near resonance, the difference becomes significant.

**Recommendation:** Update formula to correct transmissibility equation.

---

## 2. NATURAL FREQUENCY FORMULA

### Paper Formula:
```
ω_n = √(k_s / m_s)
f_n = ω_n / 2π
```

### Validation:

| Source | Confirmation |
|--------|--------------|
| Thomson (1993) "Theory of Vibration" | ✅ Confirmed - Standard SDOF formula |
| SAE 911921 "Magic Numbers in Suspension Design" | ✅ Natural frequency ~1 Hz for passenger cars |
| DTIC Automotive Suspensions Handbook | ✅ Standard vehicle dynamics formula |

### FINDING: **CORRECT**

The natural frequency formula is universally accepted and correctly stated.

---

## 3. DAMPING RATIO FORMULA

### Paper Formula:
```
ζ = c_s / (2 × √(k_s × m_s))
```

### Alternative Form:
```
ζ = c_s / (2 × m_s × ω_n)
```

### Validation:

| Source | Confirmation |
|--------|--------------|
| Thomson (1993) Ch. 2.6 | ✅ Confirmed - Standard formula |
| MathWorks Automotive Suspension | ✅ Uses identical formula |
| FSAE Technical Notes | ✅ Same definition |

### FINDING: **CORRECT**

---

## 4. DAMPING RATIO VALUE (ζ = 0.22)

### Paper Value: ζ = 0.22

### Industry References:

| Source | Typical Range | Notes |
|--------|---------------|-------|
| FSAE Technical Notes | 0.2 - 0.3 | Underdamped for automotive |
| MathWorks Automotive | 0.2 - 0.4 | Varies by application |
| SAE Literature | 0.2 - 0.35 | Passenger vehicles |
| Military Vehicles | 0.15 - 0.25 | Softer for off-road capability |

### FINDING: **REASONABLE VALUE**

ζ = 0.22 falls within the expected range for underdamped vehicle suspensions. Military/off-road vehicles typically use slightly lower damping ratios than passenger cars for better terrain compliance.

---

## 5. NATURAL FREQUENCY VALUE (f_n = 1.04 Hz)

### Paper Value: f_n = 1.04 Hz

### Industry References:

| Source | Typical Value | Notes |
|--------|---------------|-------|
| SAE 911921 "Magic Numbers" | ~1 Hz | "Magic number" for ride quality |
| DTIC Automotive Handbook | 0.8 - 1.5 Hz | Range for military vehicles |
| Academic Literature | 1.0 - 1.5 Hz | Bounce mode frequency |

### FINDING: **CORRECT**

f_n = 1.04 Hz is well within the expected range and aligns with the SAE "magic number" of approximately 1 Hz for optimal ride quality.

---

## 6. VEHICLE PARAMETERS (HMMWV M1151)

### Paper Values:
- M_vehicle = 3,402 kg
- m_s = 851 kg (sprung mass per wheel)
- k_s = 36,300 N/m
- c_s = 2,500 N·s/m

### Validation:

| Parameter | Source Verification | Status |
|-----------|---------------------|--------|
| M_vehicle = 3,402 kg | TM 9-2320-387-10 Table 1-12 | ✅ Cannot independently verify, but military TM cited |
| m_s = M/4 = 851 kg | Calculation | ✅ Reasonable approximation for quarter-car |
| k_s = 36,300 N/m | Derived from f_n = 1.04 Hz | ✅ Mathematically consistent |
| c_s = 2,500 N·s/m | Derived from ζ = 0.22 | ✅ Mathematically consistent |

### Consistency Check:
```
Given: m_s = 851 kg, f_n = 1.04 Hz, ζ = 0.22

Verify k_s:
k_s = m_s × (2πf_n)² = 851 × (2π × 1.04)² = 851 × 42.67 = 36,312 N/m ≈ 36,300 N/m ✅

Verify c_s:
c_s = 2ζ√(k_s × m_s) = 2 × 0.22 × √(36,300 × 851) = 0.44 × 5,558 = 2,446 N·s/m ≈ 2,500 N·s/m ✅
```

### FINDING: **INTERNALLY CONSISTENT**

Note: Specific HMMWV suspension specifications (spring rates, damper values) are not publicly available. The paper's values are derived from the target natural frequency and damping ratio, which is a valid engineering approach.

---

## 7. MINER'S RULE (FATIGUE)

### Paper Formula:
```
D = Σ(n_i / N_i)
n_i = (distance × 1000) / λ
N_i = (σ_ref / σ_i)^m
```

### Validation:

| Source | Confirmation |
|--------|--------------|
| Wikipedia - Palmgren-Miner | ✅ D = Σ(n_i/N_i) is the standard formula |
| EngineerFix | ✅ Failure at D ≥ 1.0 |
| SAE 2014-36-0038 | ✅ Used for automotive suspension fatigue |

### FINDING: **CORRECT FORMULA**

### Note on Fatigue Exponent (m = 2.5):

The paper uses m = 2.5 in the S-N relationship N = (σ_ref/σ)^m.

**Important Clarification:** This is related to but different from the Basquin exponent (b). The relationship is:
- Basquin: N × σ^(1/b) = C, where b typically ranges 0.05-0.15 for steels
- Paper form: N = (σ_ref/σ)^m, where m = 1/b

For typical steels: if b ≈ 0.1, then m ≈ 10. The paper's m = 2.5 seems **low**.

### FINDING: **QUESTIONABLE VALUE**

m = 2.5 is lower than typical values for steel components. This could be:
1. A simplification for computational purposes
2. Specific to rubber/elastomer suspension components
3. An error that should be investigated

**Recommendation:** Validate fatigue exponent against material-specific S-N data for HMMWV suspension components, or use a more conservative value (m = 5-10 for steel).

---

## 8. ROAD INPUT FORMULA

### Paper Formula:
```
A_road = σ_elevation × 0.1
ω = 2πv / λ
```
Where: λ = 10m (terrain wavelength)

### Validation:

The road input model is a **simplified sinusoidal approximation**:

| Aspect | Assessment |
|--------|------------|
| ω = 2πv/λ | ✅ Correct - excitation frequency from speed and wavelength |
| λ = 10m | ⚠️ Simplified - real terrain has multiple wavelengths |
| A_road = σ × 0.1 | ⚠️ Empirical - requires calibration |

### Industry Standard Approach:

Real-world road profiles are typically characterized using **Power Spectral Density (PSD)** according to ISO 8608, not a single sinusoidal input. However, the sinusoidal approximation is valid for:
- Initial estimates
- Simplified analysis
- Single-frequency dominant conditions

### FINDING: **ACCEPTABLE SIMPLIFICATION**

The formulas are physically reasonable but represent a simplification of real road conditions. For Phase I demonstration purposes, this is acceptable.

---

## 9. BODY ACCELERATION FORMULA

### Paper Formula:
```
a_body = (A_road × ω²) / g × T
```

### Analysis:

This formula calculates body acceleration in g's from road input amplitude, excitation frequency, and transmissibility.

**Dimensional Analysis:**
- A_road: meters (m)
- ω²: rad²/s² 
- A_road × ω²: m/s² (acceleration)
- Dividing by g (9.81 m/s²): dimensionless (g's)
- Multiplying by T: dimensionless

### FINDING: **CORRECT APPROACH**

The formula correctly converts road input to body acceleration. However, note that this should use the CORRECT transmissibility formula (with numerator).

---

## SUMMARY OF FINDINGS

| Formula/Parameter | Status | Action Required |
|-------------------|--------|-----------------|
| Natural Frequency ω_n | ✅ CORRECT | None |
| Damping Ratio ζ | ✅ CORRECT | None |
| **Transmissibility T** | ❌ **INCORRECT** | **Add numerator √(1+(2ζr)²)** |
| Damping Value ζ=0.22 | ✅ REASONABLE | None |
| Frequency f_n=1.04 Hz | ✅ CORRECT | None |
| Vehicle Parameters | ✅ CONSISTENT | Cannot verify against classified data |
| Miner's Rule D=Σ(n/N) | ✅ CORRECT | None |
| **Fatigue Exponent m=2.5** | ⚠️ **LOW** | Consider m=5-10 for steel |
| Road Input A_road | ⚠️ SIMPLIFIED | Acceptable for Phase I |
| Body Acceleration | ✅ CORRECT | Use corrected T formula |

---

## CORRECTED TRANSMISSIBILITY FORMULA

For implementation, use:

```javascript
// CORRECT Transmissibility for base excitation (road input)
function calculateTransmissibility(r, zeta) {
    const numerator = Math.sqrt(1 + Math.pow(2 * zeta * r, 2));
    const denominator = Math.sqrt(
        Math.pow(1 - r * r, 2) + Math.pow(2 * zeta * r, 2)
    );
    return numerator / denominator;
}
```

**NOT the paper's formula:**
```javascript
// INCORRECT - This is Magnification Factor, not Transmissibility
function calculateMagnification(r, zeta) {
    return 1 / Math.sqrt(
        Math.pow(1 - r * r, 2) + Math.pow(2 * zeta * r, 2)
    );
}
```

---

## REFERENCES CONSULTED

1. **Thomson, W.T. (1993)** "Theory of Vibration with Applications" - Primary textbook reference
2. **SAE 911921** "Magic Numbers in Design of Suspensions for Passenger Cars"
3. **Wikipedia** - Transmissibility (structural dynamics)
4. **University of Washington ME374** - Transmissibility course notes
5. **X-Engineer.org** - Quarter Car Suspension Transfer Function
6. **EngineerFix** - Miner's Rule Fatigue Calculation
7. **MathWorks** - Automotive Suspension Modeling
8. **ISO 8608** - Road Surface Profiles (PSD characterization)

---

## NEXT STEPS

1. **Confirm transmissibility formula correction** with paper author or update implementation
2. **Validate fatigue exponent** against specific material data or use conservative value
3. **Proceed to validate** Brake, Engine, and Transmission models
4. **Implement corrected formulas** in backend code
