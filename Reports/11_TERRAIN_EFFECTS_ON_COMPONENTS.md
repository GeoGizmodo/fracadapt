# Terrain Effects on Vehicle Components
## Research-Based Impact Analysis for FracAdapt

**Date:** January 26, 2026  
**Purpose:** Document quantified terrain effects on vehicle component wear for physics-based maintenance prediction.

---

## 1. SUSPENSION FATIGUE BY TERRAIN

### Quantified Life Reduction (Research Data)

| Component | Smooth Road Life | Rough Road Life | Reduction Factor |
|-----------|------------------|-----------------|------------------|
| Coil Springs | 19,060 cycles | 1,248 cycles | **14x shorter** |
| Lower Arms | 11,914,000 cycles | 3,580 cycles | **3,328x shorter** |

**Source:** PMC Article - Automotive suspension component behaviors [1]

### Key Finding
Rough terrain reduces suspension component life by **10x to 3,000x** compared to smooth pavement, depending on the component.

---

## 2. TERRAIN TYPE IMPACTS

### Desert/Sand Terrain

| Effect | Impact | Source |
|--------|--------|--------|
| Air Filter Clogging | Frequent replacement needed | TM 9-2320-280 [2] |
| Engine Sand Ingestion | Accelerated cylinder/ring wear | DTIC/GlobalSecurity [3] |
| Cooling Stress | 70°F+ day/night swing | FM 90-3 [4] |
| Traction Loss | Deep sand reduces mobility | Terramechanics [5] |

**HMMWV-Specific:** Sand/dust during Iraq operations required intensive air filter maintenance and caused performance issues in deep sand conditions.

### Mountain/Steep Grades

| Effect | Impact | Source |
|--------|--------|--------|
| Brake Fade | Overheating on descent | Wikipedia/NRS Brakes [6] |
| Transmission Stress | Continuous high-load shifting | DTIC Gradeability [7] |
| Engine Load | 25-30% power loss at 10,000 ft | DTIC AD0718051 [8] |
| Cooling Demand | Reduced radiator efficiency | Altitude studies [8] |

**Brake Fade Types:**
- Mechanical: Pad resin outgassing (firm pedal, no response)
- Hydraulic: Fluid boiling (spongy pedal)

### Rocky Terrain

| Effect | Impact | Source |
|--------|--------|--------|
| Shock Absorber Overload | Impact forces exceed design | RFY Shock [9] |
| Bushing Fatigue | Cracks at 500-750 miles | DTIC ADA508723 [10] |
| Seal Failure | Fluid leaks from impacts | Industry data [9] |

**M1 Abrams Data:** Rubber bushing cracks visible at 500-750 miles on rough terrain.

### Mud/Soft Soil

| Effect | Impact | Source |
|--------|--------|--------|
| Drivetrain Stress | Wheel slip management | Bekker Model [5] |
| Sinkage | Increased rolling resistance | Terramechanics [5] |
| Traction Loss | Reduced max torque delivery | HowStuffWorks [11] |

**Tracked vs Wheeled:** Tracked vehicles (M113) have lower ground pressure and superior soft-soil mobility.

---

## 3. ALTITUDE EFFECTS ON ENGINES

### Power Loss by Elevation

| Altitude | Air Density Loss | Power Loss |
|----------|------------------|------------|
| Sea Level | 0% | 0% |
| 5,000 ft (1,524m) | ~15% | ~15% |
| 10,000 ft (3,048m) | ~30% | 25-30% |
| 15,000 ft (4,572m) | ~40% | 35-40% |

**Source:** DTIC AD0718051 [8]

### Atmospheric Changes per 1,000 ft

| Parameter | Change |
|-----------|--------|
| Temperature | -3.5°F |
| Pressure | -0.93 inHg |
| Air Density | -3-4% |

### Engine Type Comparison

| Type | Altitude Sensitivity |
|------|---------------------|
| Naturally Aspirated | High (full power loss) |
| Turbocharged | Moderate (partial compensation) |
| Supercharged | Moderate (partial compensation) |

---

## 4. BRAKE THERMAL LOADING BY GRADE

### Descent Grade Effects

| Grade | Brake Load | Risk Level |
|-------|------------|------------|
| 0-5% | Normal | Low |
| 5-10% | Elevated | Moderate |
| 10-15% | High | High (fade risk) |
| >15% | Severe | Critical |

### Prevention Strategies
1. Engine braking (lower gears)
2. Intermittent braking (allow cooling)
3. Reduced descent speed
4. Regular fluid/pad inspection

---

## 5. COMBAT OPERATIONS LESSONS (Iraq/Afghanistan)

### HMMWV Issues

| Problem | Cause | Impact |
|---------|-------|--------|
| Power Loss | Armor weight + terrain | Mobility reduction |
| Air Filter Clogging | Dust/sand | Engine damage |
| Suspension Wear | Rough terrain + load | Accelerated failure |

**Source:** Diesel Page Iraq Report [3]

### JLTV Operational Testing

| Finding | Status |
|---------|--------|
| Reliability | Not operationally suitable |
| Maintainability | Deficient |
| CCWC vs HMMWV | Performed worse |

**Source:** DOT&E FY2018 Report [12]

### Army Reset Program
Iraq/Afghanistan operations required major vehicle reset programs due to extensive terrain-induced damage.

**Source:** CBO Report [13]

---

## 6. TERRAIN WEAR MULTIPLIERS (Recommended)

Based on research, suggested wear multipliers for FracAdapt:

### Suspension Wear Multiplier

| Terrain | Multiplier | Rationale |
|---------|------------|-----------|
| Paved Road | 1.0x | Baseline |
| Gravel Road | 2-3x | Moderate roughness |
| Dirt Road | 3-5x | Variable surface |
| Rocky Terrain | 5-10x | Impact loading |
| Off-Road (rough) | 10-15x | PMC research data |

### Brake Wear Multiplier

| Grade Class (AASHTO) | Slope | Multiplier | Rationale |
|---------------------|-------|------------|-----------|
| Level (0-8%) | 0-4.6° | 1.0x | Baseline, minimal braking |
| Rolling (8-15%) | 4.6-8.5° | 2-3x | Moderate braking on descents |
| Hilly (15-30%) | 8.5-17° | 4-6x | Heavy braking required |
| Mountainous (30-50%) | 17-27° | 8-12x | Continuous brake loading |
| Extreme (>50%) | >27° | 15-20x | Severe thermal stress |

**Note:** Grade classification now uses AASHTO percentage-based standards with average slope (not max slope). See Report 27 for scientific basis.

### Engine Stress Multiplier

| Condition | Multiplier | Rationale |
|-----------|------------|-----------|
| Sea Level | 1.0x | Baseline |
| 5,000 ft | 1.2x | Power compensation |
| 10,000 ft | 1.4x | Significant stress |
| Desert Heat | 1.3x | Cooling stress |
| Dust/Sand | 1.5x | Filter restriction |

### Transmission Stress Multiplier

| Terrain | Multiplier | Rationale |
|---------|------------|-----------|
| Highway | 1.0x | Baseline |
| Mixed | 1.5x | Moderate shifting |
| Hilly | 2-3x | Frequent shifts |
| Off-Road | 3-5x | Constant load changes |
| Mud/Soft | 4-6x | Slip management |

---

## 7. TRACKED VEHICLE (M113) SPECIFICS

### Track Pad Wear Factors

| Condition | Effect |
|-----------|--------|
| Hard Surface | Lower wear, higher vibration |
| Soft Surface | Higher wear, better ride |
| Sharp Turns | Accelerated pad wear |
| Cross-Country | Variable wear pattern |

### Torsion Bar Suspension

| Characteristic | Value |
|----------------|-------|
| Transmissibility | ~0.6 (road wheel to hull) |
| Wheel Travel | 229 mm (9.0 in) |
| Shock Absorbers | 3 per side |

---

## 8. REFERENCES

1. PMC - Automotive suspension component behaviors on rough roads
   https://pmc.ncbi.nlm.nih.gov/articles/PMC8287242/

2. TM 9-2320-280-20-1 - HMMWV Maintenance Manual
   https://tfsweb.tamu.edu/uploadedFiles/FRP/New_-_Local_Capacity_Building/TM-9-2320-280-20-1

3. The Diesel Page - HMMWV in Iraq
   https://www.thedieselpage.com/features/iraqc.htm

4. FM 90-3 - Desert Operations
   https://www.globalsecurity.org/military/library/policy/army/fm/90-3/

5. DTIC - Bekker's Terramechanics Model
   https://apps.dtic.mil/sti/tr/pdf/ADA457955.pdf

6. Wikipedia - Brake Fade
   https://en.wikipedia.org/wiki/Brake_fade

7. DTIC - Gradeability and Side-Slope Performance
   https://apps.dtic.mil/sti/tr/pdf/ADA086958.pdf

8. DTIC AD0718051 - Effects of Altitude on Automotive Engines
   https://apps.dtic.mil/sti/tr/pdf/AD0718051.pdf

9. RFY Shock - Shock Absorber Overload
   https://www.rfyshock.com/what-is-shock-absorber-overload

10. DTIC ADA508723 - Abrams Suspension Track Performance
    https://apps.dtic.mil/sti/tr/pdf/ADA508723.pdf

11. HowStuffWorks - Four-Wheel Drive
    https://auto.howstuffworks.com/four-wheel-drive.htm

12. DOT&E FY2018 - JLTV Operational Test Report
    https://www.dote.osd.mil/Portals/97/pub/reports/FY2018/army/2018jltv.pdf

13. CBO - Army Reset Program
    https://www.cbo.gov/sites/default/files/cbofiles/ftpdocs/86xx/doc8629/09-13-armyreset.pdf

---

## 9. IMPLEMENTATION RECOMMENDATION

### Current Backend Gap
The current stress calculations use simplified linear multipliers that don't account for terrain-specific effects.

### Recommended Enhancement

```javascript
const terrainMultipliers = {
  suspension: {
    paved: 1.0,
    gravel: 2.5,
    dirt: 4.0,
    rocky: 7.5,
    offroad_rough: 12.0
  },
  brakes: {
    flat: 1.0,
    rolling: 2.5,
    hilly: 5.0,
    mountain: 10.0
  },
  engine: {
    sea_level: 1.0,
    altitude_1500m: 1.2,
    altitude_3000m: 1.4,
    desert_heat: 1.3,
    dusty: 1.5
  },
  transmission: {
    highway: 1.0,
    mixed: 1.5,
    hilly: 2.5,
    offroad: 4.0,
    mud: 5.0
  }
};
```

These multipliers are based on the research findings documented above and should be applied to base wear calculations.
