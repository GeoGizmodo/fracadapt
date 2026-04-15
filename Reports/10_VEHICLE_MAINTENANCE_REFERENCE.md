# Vehicle Maintenance & Service Reference Guide
## Maintenance Intervals for FracAdapt Vehicle Types

**Date:** January 26, 2026  
**Purpose:** Consolidate maintenance schedules and service intervals for predictive maintenance calculations.

---

## 1. HMMWV (M998/M1151 Series)

### 1.1 PMCS Schedule

| Interval | Description |
|----------|-------------|
| Before/During/After | Operator daily checks |
| Weekly | Fluid levels, tire pressure |
| Monthly | Belt tension, battery |
| Semiannual | Road test, brake response |
| Annual | Full inspection, cooling system |
| Biennial | Major service items |

**Source:** TM 9-2320-280-20-1 [1]

### 1.2 Component Service Intervals

| Component | Interval | Condition |
|-----------|----------|-----------|
| **Engine Oil** | 6,000 miles OR 6 months | Whichever first |
| **Transmission Fluid** | 12,000 miles OR 12 months | With filter change |
| **Brake Inspection** | Annual | Part of road test |
| **Suspension Check** | Annual | Visual + road test |
| **Coolant** | 24 months | Or as needed |

**Source:** LO 9-2320-280-12 [2]

### 1.3 Design Life

| Metric | Value |
|--------|-------|
| Design Service Life | 45,000 miles |
| Expected Calendar Life | 15 years |
| Annual Mileage (peacetime) | ~3,000 miles |

**Source:** GlobalSecurity HMMWV Recap [3]

### 1.4 Transmission Specifics (4L80E)

| Service | Interval |
|---------|----------|
| Fluid Change | 12,000 miles |
| Filter Replacement | With each fluid change |
| Fluid Capacity | 7.7 quarts (Dexron III) |

**Source:** TM 9-2320-280-20-1 [1]

---

## 2. MRAP (MaxxPro M1224)

### 2.1 Documentation

| Manual | Coverage |
|--------|----------|
| TM 9-2355-106-23-1 | Maintenance Volume 1 |
| TM 9-2355-106-23-2 | Maintenance Volume 2 |
| TM 9-2355-444-10 | Operator's Manual |

**Source:** ArmyProperty.com [4]

### 2.2 Estimated Service Intervals

| Component | Interval | Notes |
|-----------|----------|-------|
| **Engine Oil** | 6,000-10,000 miles | Heavy-duty diesel |
| **Transmission (Allison 3000)** | Per Allison schedule | TES 295 fluid |
| **Brake Inspection** | 6 months | High gross weight |
| **Suspension** | Annual | Heavy-duty system |

*Note: Specific intervals not publicly available - estimates based on similar heavy tactical vehicles.*

### 2.3 Allison 3000 Series Service

| Service | Standard Interval | Extended (TES 295) |
|---------|-------------------|-------------------|
| Fluid & Filter | 25,000 miles | 50,000 miles |
| Prognostics Equipped | Monitor-based | Variable |

**Source:** Allison Transmission Service Bulletin [5]

---

## 3. JLTV (Oshkosh L-ATV)

### 3.1 Documentation

| Manual | Coverage |
|--------|----------|
| TM 9-2320-452-23&P | Technical Manual |
| PS Magazine Updates | Current service bulletins |

**Source:** ASCRAD Army [6]

### 3.2 Key Service Items

| Component | Requirement |
|-----------|-------------|
| **Brake Fluid** | Replace if aged 2+ years |
| **Transmission Fluid** | TES-295 ONLY (no mixing) |
| **Battery Disconnect** | Per updated TM procedures |
| **Suspension (TAK-4i)** | Per manufacturer schedule |

**Source:** PS Magazine JLTV Archive [6]

### 3.3 TAK-4i Suspension

| Feature | Maintenance Impact |
|---------|-------------------|
| HPG Springs | Self-leveling, minimal service |
| 20" Wheel Travel | Absorbs terrain stress |
| Adaptive System | Electronic diagnostics |

**Source:** Oshkosh Defense [7]

---

## 4. M113 APC (Tracked Vehicle)

### 4.1 Documentation

| Manual | Coverage |
|--------|----------|
| TM 9-2350-261-20-1 | Unit Maintenance (M113A2) |
| TM 9-2350-277-20 | Unit Maintenance (M113A3) |
| TM 9-2350-261-PMC | Crew Daily PMCS |

**Source:** GovInfo [8]

### 4.2 Tracked Vehicle Specifics

| Component | Service Requirement |
|-----------|-------------------|
| **Track Tension** | Daily check |
| **Track Pads** | Replace when worn |
| **Road Wheels** | Inspect for damage |
| **Torsion Bars** | Inspect annually |
| **Shock Absorbers** | Replace as needed |

### 4.3 Powerplant (Detroit Diesel 6V-53)

| Service | Interval |
|---------|----------|
| Engine Oil | Per LO schedule |
| Fuel System | Regular inspection |
| Air Filters | Clean/replace as needed |

**Source:** TM 9-2350-261-20-1 [8]

---

## 5. COMPONENT LIFE EXPECTANCY

### 5.1 General Military Vehicle Guidelines

| Component | Typical Life | Variables |
|-----------|--------------|-----------|
| Engine | 100,000-300,000 miles | Maintenance, terrain |
| Transmission | 150,000-250,000 miles | Load, shifting frequency |
| Brakes (pads) | 30,000-100,000 miles | Terrain, weight |
| Suspension | Vehicle lifetime | Replace as needed |
| Shock Absorbers | 50,000-100,000 miles | Terrain dependent |

### 5.2 Brake Pad Life Factors

| Condition | Expected Life |
|-----------|---------------|
| Highway (light duty) | 300,000-400,000 miles |
| Mixed use | 150,000-250,000 miles |
| Severe duty (stop-go) | 100,000-150,000 miles |
| Off-road/tactical | 50,000-100,000 miles |

**Source:** Bendix Tech Tips [9]

### 5.3 Usage-Based Life Limiters

Military vehicles track multiple metrics:
- **Mileage** (primary for wheeled)
- **Engine Hours** (primary for tracked)
- **Operational Tempo** (OPTEMPO)

**Source:** RAND DB648 [10]

---

## 6. SERVICE INTERVAL SUMMARY TABLE

### Wheeled Vehicles (HMMWV, MRAP, JLTV)

| Service | HMMWV | MRAP | JLTV |
|---------|-------|------|------|
| Engine Oil | 6,000 mi | 6,000-10,000 mi | Per TM |
| Trans Fluid | 12,000 mi | 25,000-50,000 mi | Per TM |
| Brake Inspect | Annual | 6 months | Per TM |
| Suspension | Annual | Annual | Per TM |
| Full PMCS | Semiannual | Per TM | Per TM |

### Tracked Vehicle (M113)

| Service | Interval |
|---------|----------|
| Track Tension | Daily |
| Engine Oil | Per LO |
| Full PMCS | Per TM schedule |

---

## 7. MAINTENANCE TRIGGERS FOR FRACADAPT

### Recommended Service Thresholds

| Component | Health % Trigger | Action |
|-----------|------------------|--------|
| Suspension | < 70% | Schedule inspection |
| Suspension | < 50% | Immediate service |
| Brakes | < 70% | Schedule inspection |
| Brakes | < 40% | Immediate service |
| Engine | < 75% | Schedule service |
| Engine | < 50% | Immediate attention |
| Transmission | < 70% | Schedule service |
| Transmission | < 50% | Immediate attention |

### Distance-Based Service Recommendations

| Component | Light Terrain | Moderate | Severe |
|-----------|---------------|----------|--------|
| Suspension | 1,000 km | 500 km | 200 km |
| Brakes | 800 km | 400 km | 150 km |
| Engine | 2,000 km | 1,000 km | 500 km |
| Transmission | 1,500 km | 750 km | 300 km |

---

## 8. REFERENCES

1. TM 9-2320-280-20-1 - HMMWV Maintenance Manual
   - https://hummer-hmmwv.tpub.com/TM-9-2320-280-20-1/

2. LO 9-2320-280-12 - HMMWV Lubrication Order
   - https://gear-report.com/wp-content/uploads/2017/03/HMMWV_lubrication_order_LO_9-2320-280-12.pdf

3. GlobalSecurity - HMMWV Recapitalization
   - https://www.globalsecurity.org/military/systems/ground/hmmwv-recap.htm

4. ArmyProperty.com - MaxxPro Technical Manuals
   - https://www.armyproperty.com/tm/9-2355-106-23-1

5. Allison Transmission Fluid & Filter Recommendations
   - https://www.mctrux.com/fckimages/PDFs/ALLISON%20FLUID%20AND%20FILTER%20CHANGE%20INTERVALS.pdf

6. ASCRAD Army - JLTV PS Magazine Archive
   - https://www.ascrad.army.mil/PS-Mag-Archive/Fleets/JLTV/

7. Oshkosh Defense - TAK-4 Technology
   - https://oshkoshdefense.com/technology/tak-4/

8. GovInfo - M113 Technical Manual
   - https://www.govinfo.gov/content/pkg/GOVPUB-D101-PURL-LPS45188/pdf/GOVPUB-D101-PURL-LPS45188.pdf

9. Bendix Tech Tips - Air Disc Brake Maintenance
   - https://www.bendix.com/media/2021/bendix_tech_tips_extending_the_life_of_air_disc_brake_pads_and_rotors.pdf

10. RAND - Military Vehicle Service Life Study
    - https://rand.org/pubs/documented_briefings/DB648.html

---

## 9. NOTES FOR IMPLEMENTATION

### Current Backend Gap
The current `nextService` calculation uses simplified formulas:
```javascript
nextService = max(baseKm, maxKm - (stressFactor × reduction))
```

### Recommended Enhancement
Incorporate actual service intervals:
```javascript
// Example for HMMWV
const serviceIntervals = {
  HMMWV: {
    engineOil: { miles: 6000, months: 6 },
    transmission: { miles: 12000, months: 12 },
    brakeInspect: { months: 12 },
    fullPMCS: { months: 6 }
  }
};
```

This would allow mission planning to warn when a vehicle is approaching scheduled service based on both mileage accumulation and time since last maintenance.
