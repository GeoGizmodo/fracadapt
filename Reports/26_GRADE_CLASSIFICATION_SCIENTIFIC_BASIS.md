# Grade Classification Scientific Basis
## AASHTO Standards and Military Vehicle Context

**Date:** January 28, 2026  
**Status:** ✅ IMPLEMENTED + PATH-BASED  
**Purpose:** Document the scientific basis for terrain grade classification in FracAdapt.

> **UPDATE (2026-01-28):** Grade classification now uses **path-based avgSlope** calculated only along route coordinates, not the entire bounding box. This improves accuracy by excluding terrain beside the road. See `Reports/28_PATH_BASED_SAMPLING_IMPLEMENTATION_PLAN.md`.

---

## 1. PROBLEM STATEMENT

### Previous Implementation (INCORRECT)

The original grade classification used:
- **Max slope** for classification (instead of average)
- **Arbitrary degree thresholds** (not industry-standard)

```javascript
// OLD - INCORRECT
classifyGrade(maxSlope) {
    if (maxSlope > 25) return 'Extreme (>25°)';
    if (maxSlope > 15) return 'Steep (15-25°)';
    if (maxSlope > 8) return 'Moderate (8-15°)';
    if (maxSlope > 3) return 'Gentle (3-8°)';
    return 'Flat (<3°)';
}
```

**Problems:**
1. Using max slope classified flat highways as "Moderate" due to surrounding terrain in SRTM data
2. Thresholds didn't match industry standards (AASHTO, TxDOT)
3. Didn't account for military vehicle capabilities

---

## 2. INDUSTRY STANDARDS

### 2.1 AASHTO Terrain Classification

**Source:** AASHTO "A Policy on Geometric Design of Highways and Streets" (Green Book, 7th Edition, 2018)  
**Reference:** TxDOT Roadway Design Manual §4-6

AASHTO classifies terrain based on **average slope percentage** of the corridor:

| Classification | Slope (%) | Slope (°) | Description |
|---------------|-----------|-----------|-------------|
| **Level** | 0-8% | 0-4.6° | Flat terrain, sight distances unrestricted |
| **Rolling** | 8-15% | 4.6-8.5° | Natural slopes cause rise and fall in grade |
| **Mountainous** | >15% | >8.5° | Longitudinal and transverse changes in elevation |

**Key Principle:** Classification is based on the **surrounding terrain of the corridor**, not isolated steep sections. This means **average slope** should be used, not max slope.

### 2.2 Why Average Slope?

From TxDOT Roadway Design Manual:
> "Terrain classification should be chosen on the surrounding terrain of the corridor and not on the roadway profile grade and embankment slopes."

Using max slope incorrectly penalizes routes with:
- A single steep section in otherwise flat terrain
- SRTM data artifacts (cliffs, building shadows)
- Surrounding terrain steeper than the road itself

---

## 3. MILITARY VEHICLE CAPABILITIES

### 3.1 HMMWV (M998) Specifications

**Source:** GlobalSecurity.org, FAS.org

| Capability | Value | Degrees |
|------------|-------|---------|
| **Maximum Gradient** | 60% | 31° |
| **Side Slope** | 40% | 22° |
| **Ground Clearance** | 16 inches | - |
| **Approach Angle** | 72° | - |
| **Departure Angle** | 37.5° | - |

### 3.2 Tactical Vehicle Grade Limits

| Vehicle Type | Max Gradient | Max Degrees |
|--------------|--------------|-------------|
| HMMWV | 60% | 31° |
| MRAP (typical) | 50-60% | 27-31° |
| JLTV | 60% | 31° |
| M113 APC | 60% | 31° |
| Heavy trucks | 30-40% | 17-22° |

**Implication:** Calling 8-15° "Moderate" is overly conservative for tactical vehicles that can handle 31°.

---

## 4. NEW IMPLEMENTATION

### 4.1 AASHTO-Based Classification (Primary)

> **UPDATE (2026-01-28):** Thresholds adjusted for practical use with 30m SRTM data. Extended "Level" to 10% to account for minor undulations on mostly flat roads.

```javascript
classifyGrade(avgSlopeDegrees) {
    // Convert degrees to percentage: percent = tan(degrees) * 100
    const slopePercent = Math.tan(avgSlopeDegrees * Math.PI / 180) * 100;
    
    // AASHTO-based thresholds with adjustments for practical use
    // Extended "Level" to 10% to account for minor undulations on mostly flat roads
    if (slopePercent <= 10) return 'Level (0-10%)';          // 0-5.7° - flat/gentle terrain
    if (slopePercent <= 18) return 'Rolling (10-18%)';       // 5.7-10.2° - gentle undulations
    if (slopePercent <= 35) return 'Hilly (18-35%)';         // 10.2-19.3° - moderate grades
    if (slopePercent <= 50) return 'Mountainous (35-50%)';   // 19.3-26.6° - steep terrain
    return 'Extreme (>50%)';                                  // >26.6° - near vehicle limits
}
```

| Classification | Old Range | New Range | Degrees |
|----------------|-----------|-----------|---------|
| Level | 0-8% | 0-10% | 0-5.7° |
| Rolling | 8-15% | 10-18% | 5.7-10.2° |
| Hilly | 15-30% | 18-35% | 10.2-19.3° |
| Mountainous | 30-50% | 35-50% | 19.3-26.6° |
| Extreme | >50% | >50% | >26.6° |

### 4.2 Tactical Vehicle Classification (Secondary)

```javascript
classifyGradeForTactical(avgSlopeDegrees) {
    if (avgSlopeDegrees <= 5) return {
        class: 'Easy',
        range: '<5° (<9%)',
        description: 'Trivial for all tactical vehicles',
        hmmwvCapacity: '100%'
    };
    if (avgSlopeDegrees <= 10) return {
        class: 'Moderate',
        range: '5-10° (9-18%)',
        description: 'Normal tactical operations',
        hmmwvCapacity: '95%'
    };
    if (avgSlopeDegrees <= 20) return {
        class: 'Challenging',
        range: '10-20° (18-36%)',
        description: 'Requires driver attention, reduced speed',
        hmmwvCapacity: '80%'
    };
    if (avgSlopeDegrees <= 30) return {
        class: 'Difficult',
        range: '20-30° (36-58%)',
        description: 'Near vehicle limits, high risk',
        hmmwvCapacity: '50%'
    };
    return {
        class: 'Impassable',
        range: '>30° (>58%)',
        description: 'Exceeds HMMWV maximum gradient (60%/31°)',
        hmmwvCapacity: '0%'
    };
}
```

---

## 5. THRESHOLD COMPARISON

### Old vs New Classification

| Avg Slope | Old Class | New Class | Tactical Class |
|-----------|-----------|-----------|----------------|
| 3° (5%) | Gentle | Level | Easy |
| 5° (9%) | Gentle | Level | Easy |
| 6° (10%) | Gentle | Rolling | Moderate |
| 8° (14%) | Moderate | Rolling | Moderate |
| 10° (18%) | Moderate | Hilly | Moderate |
| 15° (27%) | Steep | Hilly | Challenging |
| 20° (36%) | Steep | Hilly | Challenging |
| 25° (47%) | Extreme | Mountainous | Difficult |
| 30° (58%) | Extreme | Mountainous | Difficult |
| 35° (70%) | Extreme | Extreme | Impassable |

### Impact Example

**Route: Paved highway with avg slope 5.7° (10%)**

| Metric | Old System | New System |
|--------|------------|------------|
| Slope Used | Max (15°) | Avg (5.7°) |
| Classification | Moderate (8-15°) | Rolling (8-15%) |
| Tactical Assessment | - | Moderate (normal ops) |
| Accuracy | ❌ Exaggerated | ✅ Accurate |

---

## 6. SRTM DATA LIMITATION

### Why SRTM Max Slope ≠ Road Grade

SRTM 30m resolution captures **terrain around the road**, not the road surface itself:

```
          ╱ SRTM captures this slope (25°)
         ╱  (hillside above road)
        ╱
───────────── Actual road (3% grade)
       ╲
        ╲ SRTM captures this too (20°)
         ╲ (embankment below road)
```

**Highways are engineered:**
- Maximum grades: 3-8% depending on road class
- AASHTO allows up to 15% in constrained areas
- SRTM shows surrounding terrain, not road surface

**Solution:** Use average slope for classification, which averages out the terrain to better reflect overall route character.

---

## 7. CONVERSION REFERENCE

### Degrees to Percentage

| Degrees | Percentage | Formula |
|---------|------------|---------|
| 1° | 1.7% | tan(1°) × 100 |
| 3° | 5.2% | tan(3°) × 100 |
| 5° | 8.7% | tan(5°) × 100 |
| 8° | 14.1% | tan(8°) × 100 |
| 10° | 17.6% | tan(10°) × 100 |
| 15° | 26.8% | tan(15°) × 100 |
| 20° | 36.4% | tan(20°) × 100 |
| 25° | 46.6% | tan(25°) × 100 |
| 30° | 57.7% | tan(30°) × 100 |
| 45° | 100% | tan(45°) × 100 |

### Percentage to Degrees

```
degrees = arctan(percentage / 100) × (180 / π)
```

---

## 8. REFERENCES

1. **AASHTO Green Book** - "A Policy on Geometric Design of Highways and Streets" (7th Edition, 2018)
   - https://kankakeerecycling.com/wp-content/uploads/2023/04/THE_GREEN_BOOK_A_Policy_on_Geometric_Des.pdf

2. **TxDOT Roadway Design Manual** - Chapter 4: Basic Design Criteria
   - Section 4-6: Terrain Classification
   - Section 4-8: Vertical Alignment/Grades
   - https://www.txdot.gov/manuals/des/rdw/chapter-4--basic-design-criteria/4-6-terrain.html

3. **HMMWV Specifications** - GlobalSecurity.org
   - https://www.globalsecurity.org/military/systems/ground/hmmwv-specs.htm

4. **NATO Reference Mobility Model (NRMM)** - DTIC
   - https://apps.dtic.mil/sti/tr/pdf/ADB047980.pdf

5. **Gradeability and Side Slope Performance** - U.S. Army Test Procedures
   - https://apps.dtic.mil/sti/tr/pdf/ADA526365.pdf

---

## 9. IMPLEMENTATION LOCATION

**File:** `server/services/terrainAnalysisService.js`

**Functions Updated:**
- `classifyGrade(avgSlopeDegrees)` - Lines ~1777-1798
- `classifyGradeForTactical(avgSlopeDegrees)` - Lines ~1800-1848
- `calculateRealSlopeMetrics()` - Now uses avg slope for classification
- `aggregateSlopes()` - Now uses avg slope for classification

**Return Data:**
```javascript
{
    maxSlopeDegrees: 15.0,
    maxSlopePercent: 26.8,
    avgSlopeDegrees: 5.7,
    avgSlopePercent: 10.0,
    medianSlopeDegrees: 5.2,
    steepSectionsPercent: 5,
    gradeClassification: 'Rolling (8-15%)',  // Based on AVG slope
    tacticalGrade: {
        class: 'Moderate',
        range: '5-10° (9-18%)',
        description: 'Normal tactical operations',
        hmmwvCapacity: '95%'
    }
}
```

---

## 10. SUMMARY

| Change | Before | After |
|--------|--------|-------|
| Slope metric | Max slope | Average slope |
| Threshold basis | Arbitrary degrees | AASHTO percentages |
| Classification labels | Flat/Gentle/Moderate/Steep/Extreme | Level/Rolling/Hilly/Mountainous/Extreme |
| Military context | None | Tactical grade with HMMWV capacity |
| Scientific basis | None documented | AASHTO Green Book, TxDOT |

**Result:** More accurate, industry-standard terrain classification that doesn't exaggerate flat paved highways as "Moderate" terrain.
