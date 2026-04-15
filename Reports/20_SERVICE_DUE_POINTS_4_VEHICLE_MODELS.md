# Service Due Points: Realistic and Scientific Metrics for 4 Vehicle Models

**Created:** January 26, 2026  
**Purpose:** Provide realistic and scientific service due points (maintenance intervals, health thresholds, component replacement schedules) for the 4 vehicle models in the app: **HMMWV, MRAP, JLTV, M113**.  
**Status:** 📋 **RESEARCH COMPLETE** - Ready for implementation

---

## 1. Vehicle Models in App

Based on codebase analysis:
- **HMMWV** (High Mobility Multipurpose Wheeled Vehicle) - M998 Series
- **MRAP** (Mine-Resistant Ambush-Protected) - Multiple variants (M-ATV, MaxxPro, Caiman, etc.)
- **JLTV** (Joint Light Tactical Vehicle) - A1 variant
- **M113** (Armored Personnel Carrier) - A2/A3 variants

---

## 2. HMMWV Service Due Points

### 2.1 Technical Manual References

**Primary Manual:** TM 9-2320-280-20-1 (Truck Utility Cargo/Troop 1-1/4 Ton 4x4 HMMWV)  
**Lubrication Order:** LO 9-2320-280-12

### 2.2 Component Service Intervals

| Component | Service Interval | Service Due Point | Notes |
|-----------|-----------------|-------------------|-------|
| **Transmission Fluid** | **12,000 miles (19,300 km)** or **biennially** | Health < 70% or interval reached | 3L80: 6 qts Dexron II/III; 4L80-E: 7.7 qts Dexron III only |
| **Transmission Filter** | Every transmission fluid change | Replace with fluid | Inspect drain plug for metal particles |
| **Engine Oil** | Not specified in available docs | Standard military intervals apply | Check TM for specific engine variant |
| **Brake System** | **Annual inspection** | Annual PMCS | Test brake response, check for pulling/jerking |
| **Suspension** | **Semi-annual inspection** | Semi-annual PMCS | Check steering response, binding, freeplay |
| **Cooling System** | **Semi-annual inspection** | Semi-annual PMCS | Check coolant condition, radiator, hoses, leaks |
| **Electrical System** | **Annual inspection** | Annual PMCS | Wiring inspection, electrical tests |
| **Transfer Case** | **Annual inspection** | Annual PMCS | Check lever operability, engagement |

### 2.3 PMCS Schedule

**Intervals:**
- **Before operations:** Pre-service checks
- **During operations:** Operational checks
- **After operations:** Post-operation checks
- **Weekly:** Weekly inspections
- **Monthly:** Monthly component inspections
- **Semi-annual:** 6-month checks (cooling system, suspension)
- **Annual:** Yearly checks (engine, transmission, brakes, electrical)
- **Biennial:** Every 2 years (transmission fluid)

### 2.4 Service Due Health Thresholds (Proposed)

Based on maintenance intervals and realistic component life:

| Component | Service Due (Recommended) | Service Required (Critical) | Failure Risk |
|-----------|---------------------------|----------------------------|--------------|
| **Suspension** | < 80% health or 10,000 km | < 60% health or 15,000 km | < 40% health |
| **Brakes** | < 75% health or 20,000 km | < 55% health or 30,000 km | < 35% health |
| **Engine** | < 85% health or 12,000 km | < 65% health or 18,000 km | < 45% health |
| **Transmission** | < 80% health or 19,300 km | < 60% health or 25,000 km | < 40% health |

**Rationale:** 
- Transmission: Based on 19,300 km fluid change interval
- Brakes: Annual inspection suggests ~20,000 km service interval
- Engine: Standard oil change intervals (12,000-15,000 km)
- Suspension: Semi-annual inspection suggests ~10,000 km service interval

---

## 3. MRAP Service Due Points

### 3.1 Technical Manual References

**Primary Manual:** TM 9-2355-335-23-2 (M-ATV Maintenance Manual)  
**Variants:** M1240, M1240A1, M1245, ATV2318  
**Note:** MRAPs have 50+ variants; intervals may vary by manufacturer/model

### 3.2 Component Service Intervals

| Component | Service Interval | Service Due Point | Notes |
|-----------|-----------------|-------------------|-------|
| **Annual Service Kit** | **Annually** | Annual PMCS | Comprehensive service package available |
| **Brake System** | **Regular PMCS** | Monthly/weekly PMCS | Emphasis on preventive maintenance |
| **Engine** | **Regular PMCS** | Monthly/weekly PMCS | Under-the-hood PM procedures |
| **Suspension** | **Regular PMCS** | Monthly/weekly PMCS | Heavy component handling (380 lb tires) |
| **Transmission** | Not specified in available docs | Check specific variant TM | Varies by MRAP variant |

### 3.3 PMCS Schedule

**Intervals:**
- **Before operations:** Pre-service checks
- **During operations:** Operational checks
- **After operations:** Post-operation checks
- **Weekly:** Weekly inspections
- **Monthly:** Monthly component inspections
- **Annual:** Annual service kit application

### 3.4 Service Due Health Thresholds (Proposed)

Based on MRAP operational requirements (heavy-duty, mine-resistant):

| Component | Service Due (Recommended) | Service Required (Critical) | Failure Risk |
|-----------|---------------------------|----------------------------|--------------|
| **Suspension** | < 75% health or 8,000 km | < 55% health or 12,000 km | < 35% health |
| **Brakes** | < 70% health or 15,000 km | < 50% health or 22,000 km | < 30% health |
| **Engine** | < 80% health or 10,000 km | < 60% health or 15,000 km | < 40% health |
| **Transmission** | < 75% health or 15,000 km | < 55% health or 22,000 km | < 35% health |

**Rationale:**
- MRAPs are heavier and more complex than HMMWV
- Annual service kits suggest ~10,000-15,000 km service intervals
- More frequent maintenance due to heavy-duty operations
- Safety-critical (mine-resistant) → more conservative thresholds

---

## 4. JLTV Service Due Points

### 4.1 Technical Manual References

**Primary Manual:** TM 9-2320-452-23&P (Feb 19)  
**Variants:** General Purpose (GP), Heavy Guns Carrier (HGC), Utility (UTL), Command and Control Wheeled Carrier (CCWC)

### 4.2 Component Service Intervals

| Component | Service Interval | Service Due Point | Notes |
|-----------|-----------------|-------------------|-------|
| **Brake Fluid** | **Every 2 years** | 2-year interval | DOT4 polyglycol fluid (absorbs water); regardless of appearance |
| **Transmission Fluid** | Not specified | Check TM | Use TES-295 fluid only (do not mix) |
| **Battery** | Regular inspection | PMCS schedule | Battery disconnect procedures (TACOM MIM 23-010) |
| **Front Tow Eyes** | Regular inspection | PMCS schedule | Inspect for cracks (TACOM SOUM 23-002) |
| **Air Systems/Brakes/CTIS** | Regular PMCS | PMCS schedule | Part of maintainer training program |
| **Suspension/Hydraulics/Steering** | Regular PMCS | PMCS schedule | Part of maintainer training program |

### 4.3 PMCS Schedule

**Intervals:**
- **Before operations:** Pre-service checks
- **During operations:** Operational checks
- **After operations:** Post-operation checks
- **Weekly:** Weekly inspections
- **Monthly:** Monthly component inspections
- **Biennial:** Every 2 years (brake fluid)

### 4.4 Service Due Health Thresholds (Proposed)

Based on JLTV being newer, more advanced vehicle with modern maintenance systems:

| Component | Service Due (Recommended) | Service Required (Critical) | Failure Risk |
|-----------|---------------------------|----------------------------|--------------|
| **Suspension** | < 80% health or 12,000 km | < 60% health or 18,000 km | < 40% health |
| **Brakes** | < 75% health or 20,000 km | < 55% health or 30,000 km | < 35% health |
| **Engine** | < 85% health or 15,000 km | < 65% health or 22,000 km | < 45% health |
| **Transmission** | < 80% health or 20,000 km | < 60% health or 30,000 km | < 40% health |

**Rationale:**
- JLTV is newer design with improved reliability
- Brake fluid: 2-year interval suggests ~20,000-30,000 km service life
- Modern maintenance systems allow longer intervals
- More advanced than HMMWV but similar to MRAP in complexity

---

## 5. M113 Service Due Points

### 5.1 Technical Manual References

**Primary Manual:** TM 9-2350-261-20-1 (M113A2 Unit Maintenance)  
**Updated Manual:** TM 9-2350-277-20-1 (M113A3 Unit Maintenance)  
**Transport Manual:** TM 55-2350-224-14

### 5.2 Component Service Intervals

| Component | Service Interval | Service Due Point | Notes |
|-----------|-----------------|-------------------|-------|
| **Engine Tune-up** | **100,000 miles (160,000 km)** or **5 years** | Interval reached | Spark plugs, wires, coil packs |
| **Engine Oil Filter** | Regular PMCS | PMCS schedule | Specific NSNs for heater box and glow plug engines |
| **Transmission** | Regular PMCS | PMCS schedule | Neutral positioning required for certain procedures |
| **Final Drives** | Regular PMCS | PMCS schedule | Chock blocks required during disconnection |
| **Hull Drainage** | Regular PMCS | PMCS schedule | Three drainage plugs to prevent rust |
| **Fire Prevention** | Regular PMCS | PMCS schedule | Engine compartment maintenance critical |

### 5.3 PMCS Schedule

**Intervals:**
- **Before operations:** Pre-service checks
- **During operations:** Operational checks
- **After operations:** Post-operation checks
- **Weekly:** Weekly inspections
- **Monthly:** Monthly component inspections
- **Annual:** Yearly checks
- **5-year:** Engine tune-up interval

### 5.4 Service Due Health Thresholds (Proposed)

Based on M113 being tracked vehicle (different from wheeled vehicles):

| Component | Service Due (Recommended) | Service Required (Critical) | Failure Risk |
|-----------|---------------------------|----------------------------|--------------|
| **Suspension** | < 75% health or 8,000 km | < 55% health or 12,000 km | < 35% health |
| **Brakes** | < 70% health or 12,000 km | < 50% health or 18,000 km | < 30% health |
| **Engine** | < 80% health or 15,000 km | < 60% health or 22,000 km | < 40% health |
| **Transmission** | < 75% health or 12,000 km | < 55% health or 18,000 km | < 35% health |

**Rationale:**
- Tracked vehicles have different wear patterns than wheeled
- Engine tune-up at 160,000 km suggests long service life
- More frequent maintenance due to tracked system complexity
- Fire prevention emphasis suggests critical engine maintenance

---

## 6. Comparison: Service Due Points Across Vehicle Types

### 6.1 Service Due Health Thresholds Summary

| Vehicle | Component | Service Due | Service Required | Failure Risk |
|---------|-----------|------------|-----------------|--------------|
| **HMMWV** | Suspension | < 80% or 10,000 km | < 60% or 15,000 km | < 40% |
| **HMMWV** | Brakes | < 75% or 20,000 km | < 55% or 30,000 km | < 35% |
| **HMMWV** | Engine | < 85% or 12,000 km | < 65% or 18,000 km | < 45% |
| **HMMWV** | Transmission | < 80% or 19,300 km | < 60% or 25,000 km | < 40% |
| **MRAP** | Suspension | < 75% or 8,000 km | < 55% or 12,000 km | < 35% |
| **MRAP** | Brakes | < 70% or 15,000 km | < 50% or 22,000 km | < 30% |
| **MRAP** | Engine | < 80% or 10,000 km | < 60% or 15,000 km | < 40% |
| **MRAP** | Transmission | < 75% or 15,000 km | < 55% or 22,000 km | < 35% |
| **JLTV** | Suspension | < 80% or 12,000 km | < 60% or 18,000 km | < 40% |
| **JLTV** | Brakes | < 75% or 20,000 km | < 55% or 30,000 km | < 35% |
| **JLTV** | Engine | < 85% or 15,000 km | < 65% or 22,000 km | < 45% |
| **JLTV** | Transmission | < 80% or 20,000 km | < 60% or 30,000 km | < 40% |
| **M113** | Suspension | < 75% or 8,000 km | < 55% or 12,000 km | < 35% |
| **M113** | Brakes | < 70% or 12,000 km | < 50% or 18,000 km | < 30% |
| **M113** | Engine | < 80% or 15,000 km | < 60% or 22,000 km | < 40% |
| **M113** | Transmission | < 75% or 12,000 km | < 55% or 18,000 km | < 35% |

### 6.2 Key Observations

**HMMWV:**
- Standard intervals for light tactical vehicle
- Transmission: 19,300 km (specific from TM)
- Moderate service intervals

**MRAP:**
- More frequent service (heavier, more complex)
- Shorter intervals due to heavy-duty operations
- Safety-critical (mine-resistant) → conservative thresholds

**JLTV:**
- Longer intervals (newer, more advanced)
- Brake fluid: 2-year interval (specific from TM)
- Modern maintenance systems

**M113:**
- Tracked vehicle (different wear patterns)
- Engine: 160,000 km tune-up (very long service life)
- More frequent maintenance for tracked systems

---

## 7. Service Due Point Implementation

### 7.1 Health Percentage Thresholds

**Service Due (Recommended Maintenance):**
- **Suspension:** 70-80% health (varies by vehicle)
- **Brakes:** 70-75% health (varies by vehicle)
- **Engine:** 80-85% health (varies by vehicle)
- **Transmission:** 75-80% health (varies by vehicle)

**Service Required (Critical Maintenance):**
- **Suspension:** 55-60% health
- **Brakes:** 50-55% health
- **Engine:** 60-65% health
- **Transmission:** 55-60% health

**Failure Risk (Component Failure Likely):**
- **Suspension:** 35-40% health
- **Brakes:** 30-35% health
- **Engine:** 40-45% health
- **Transmission:** 35-40% health

### 7.2 Distance-Based Thresholds

**Service Due (Recommended Maintenance):**
- **Suspension:** 8,000-12,000 km (varies by vehicle)
- **Brakes:** 15,000-20,000 km (varies by vehicle)
- **Engine:** 10,000-15,000 km (varies by vehicle)
- **Transmission:** 12,000-20,000 km (varies by vehicle)

**Service Required (Critical Maintenance):**
- **Suspension:** 12,000-18,000 km
- **Brakes:** 18,000-30,000 km
- **Engine:** 15,000-22,000 km
- **Transmission:** 18,000-30,000 km

### 7.3 Combined Threshold Logic

**Service Due = Health threshold OR Distance threshold (whichever comes first)**

```javascript
// Example: HMMWV Suspension
if (componentHealth < 80 || distanceSinceLastService > 10000) {
    serviceDue = true;
    serviceLevel = 'Recommended';
}

if (componentHealth < 60 || distanceSinceLastService > 15000) {
    serviceRequired = true;
    serviceLevel = 'Critical';
}

if (componentHealth < 40) {
    failureRisk = true;
    serviceLevel = 'Failure Risk';
}
```

---

## 8. Scientific Basis

### 8.1 Sources

1. **HMMWV:** TM 9-2320-280-20-1, LO 9-2320-280-12
   - Transmission: 19,300 km (specific from TM)
   - PMCS: Semi-annual, annual, biennial intervals

2. **MRAP:** TM 9-2355-335-23-2
   - Annual service kits
   - Emphasis on preventive maintenance

3. **JLTV:** TM 9-2320-452-23&P
   - Brake fluid: 2-year interval (specific from TACOM)
   - Modern maintenance systems

4. **M113:** TM 9-2350-261-20-1, TM 9-2350-277-20-1
   - Engine tune-up: 160,000 km (specific from TM)
   - Tracked vehicle maintenance procedures

### 8.2 Health Threshold Rationale

**70-80% Service Due:**
- Components typically require service when 20-30% degraded
- Matches preventive maintenance philosophy (service before failure)
- Aligns with industry standards (BMW CBS, etc.)

**50-60% Service Required:**
- Critical maintenance threshold
- Components significantly degraded but still functional
- Prevents catastrophic failure

**30-40% Failure Risk:**
- Component failure likely
- Safety risk if not serviced immediately
- Emergency maintenance required

---

## 9. Implementation Recommendations

### 9.1 Service Due Calculation

```javascript
function calculateServiceDue(vehicleType, component, currentHealth, distanceSinceLastService) {
    const thresholds = getServiceThresholds(vehicleType, component);
    
    let serviceDue = false;
    let serviceLevel = null;
    
    // Check health threshold
    if (currentHealth < thresholds.serviceDueHealth) {
        serviceDue = true;
        serviceLevel = 'Recommended';
    }
    
    // Check distance threshold
    if (distanceSinceLastService > thresholds.serviceDueDistance) {
        serviceDue = true;
        serviceLevel = 'Recommended';
    }
    
    // Check critical thresholds
    if (currentHealth < thresholds.serviceRequiredHealth || 
        distanceSinceLastService > thresholds.serviceRequiredDistance) {
        serviceLevel = 'Critical';
    }
    
    // Check failure risk
    if (currentHealth < thresholds.failureRiskHealth) {
        serviceLevel = 'Failure Risk';
    }
    
    return { serviceDue, serviceLevel, thresholds };
}
```

### 9.2 Vehicle-Specific Thresholds

```javascript
const SERVICE_THRESHOLDS = {
    'HMMWV': {
        suspension: { serviceDueHealth: 80, serviceDueDistance: 10000, serviceRequiredHealth: 60, serviceRequiredDistance: 15000, failureRiskHealth: 40 },
        brakes: { serviceDueHealth: 75, serviceDueDistance: 20000, serviceRequiredHealth: 55, serviceRequiredDistance: 30000, failureRiskHealth: 35 },
        engine: { serviceDueHealth: 85, serviceDueDistance: 12000, serviceRequiredHealth: 65, serviceRequiredDistance: 18000, failureRiskHealth: 45 },
        transmission: { serviceDueHealth: 80, serviceDueDistance: 19300, serviceRequiredHealth: 60, serviceRequiredDistance: 25000, failureRiskHealth: 40 }
    },
    'MRAP': {
        suspension: { serviceDueHealth: 75, serviceDueDistance: 8000, serviceRequiredHealth: 55, serviceRequiredDistance: 12000, failureRiskHealth: 35 },
        brakes: { serviceDueHealth: 70, serviceDueDistance: 15000, serviceRequiredHealth: 50, serviceRequiredDistance: 22000, failureRiskHealth: 30 },
        engine: { serviceDueHealth: 80, serviceDueDistance: 10000, serviceRequiredHealth: 60, serviceRequiredDistance: 15000, failureRiskHealth: 40 },
        transmission: { serviceDueHealth: 75, serviceDueDistance: 15000, serviceRequiredHealth: 55, serviceRequiredDistance: 22000, failureRiskHealth: 35 }
    },
    'JLTV': {
        suspension: { serviceDueHealth: 80, serviceDueDistance: 12000, serviceRequiredHealth: 60, serviceRequiredDistance: 18000, failureRiskHealth: 40 },
        brakes: { serviceDueHealth: 75, serviceDueDistance: 20000, serviceRequiredHealth: 55, serviceRequiredDistance: 30000, failureRiskHealth: 35 },
        engine: { serviceDueHealth: 85, serviceDueDistance: 15000, serviceRequiredHealth: 65, serviceRequiredDistance: 22000, failureRiskHealth: 45 },
        transmission: { serviceDueHealth: 80, serviceDueDistance: 20000, serviceRequiredHealth: 60, serviceRequiredDistance: 30000, failureRiskHealth: 40 }
    },
    'M113': {
        suspension: { serviceDueHealth: 75, serviceDueDistance: 8000, serviceRequiredHealth: 55, serviceRequiredDistance: 12000, failureRiskHealth: 35 },
        brakes: { serviceDueHealth: 70, serviceDueDistance: 12000, serviceRequiredHealth: 50, serviceRequiredDistance: 18000, failureRiskHealth: 30 },
        engine: { serviceDueHealth: 80, serviceDueDistance: 15000, serviceRequiredHealth: 60, serviceRequiredDistance: 22000, failureRiskHealth: 40 },
        transmission: { serviceDueHealth: 75, serviceDueDistance: 12000, serviceRequiredHealth: 55, serviceRequiredDistance: 18000, failureRiskHealth: 35 }
    }
};
```

---

## 10. Related Reports

- **`Reports/19_COMPONENT_WEAR_RATE_CALIBRATION_AND_REALISTIC_METRICS.md`** - Wear rate calibration (needed to match these service intervals)
- **`Reports/01_COMPONENT_STRESS_FORMULAS_REPORT.md`** - Current stress formulas (need calibration)
- **`Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md`** - Surface type impact (affects wear rates)

---

## 11. Notes

- **Service intervals vary by vehicle type** due to design differences (wheeled vs. tracked, light vs. heavy)
- **Health thresholds are proposed** based on maintenance philosophy and industry standards (70-80% for service due)
- **Distance thresholds are based on** technical manual intervals where available, or estimated from PMCS schedules
- **Combined logic** (health OR distance) ensures service is triggered by either condition
- **Implementation needed:** Service due calculation function and vehicle-specific threshold configuration

---

**Status:** ✅ **RESEARCH COMPLETE** - Ready for implementation after wear rate calibration
