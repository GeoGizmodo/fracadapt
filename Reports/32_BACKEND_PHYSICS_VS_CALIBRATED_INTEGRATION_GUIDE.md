# Physics-Based vs Calibrated Models - Integration Guide

**Created:** February 2, 2026  
**Purpose:** Explain the relationship between "Enhanced Predictive Component Analysis" (calibrated) and "Physics-Based Model Comparison" sections, and how to integrate service due calculations

---

## Overview: Two Parallel Systems

Your system currently has **TWO separate component wear calculation systems** running in parallel:

### 1. **Calibrated Linear Model** (Production)
- **Section:** "Enhanced Predictive Component Analysis"
- **Purpose:** Realistic, production-ready wear predictions
- **Method:** Simplified linear formulas calibrated to match real-world data
- **Wear Rates:** 0.1-5% per 100km (realistic)
- **Service Due:** Currently uses heuristic formulas (231-539 mi)

### 2. **Physics-Based Model** (Research/Comparison)
- **Section:** "Physics-Based Model Comparison"
- **Purpose:** Scientific validation and research comparison
- **Method:** Complex physics equations (quarter-car dynamics, thermal models, power demand)
- **Wear Rates:** Can be 10-100× higher (uncalibrated)
- **Service Due:** Not currently calculated

---

## Current Data Flow

```
Backend Terrain Analysis
  ↓
calculateRealComponentStress()
  ↓
  ├─ Calibrated Model (Production)
  │   ├─ calculateSuspensionStress() → wearRate: 0.6%
  │   ├─ calculateBrakeStress() → wearRate: 0.2%
  │   ├─ calculateEngineStress() → wearRate: 0.2%
  │   └─ calculateTransmissionStress() → wearRate: 0%
  │
  └─ Physics Model (Research)
      ├─ calculateSuspensionStressPhysics() → wearRate: 10%
      ├─ calculateBrakeStressPhysics() → wearRate: 10%
      ├─ calculateEngineStressPhysics() → wearRate: 0.025%
      └─ calculateTransmissionStressPhysics() → wearRate: 0.41%
  ↓
Frontend Display
  ├─ "Enhanced Predictive Component Analysis" (Calibrated)
  │   └─ Service Due: 231 mi (heuristic formula)
  │
  └─ "Physics-Based Model Comparison" (Physics)
      └─ No service due calculation
```

---

## Why Two Systems?

### Calibrated Model (What Users See)
**Advantages:**
- ✅ Realistic wear rates (0.1-5% per 100km)
- ✅ Fast computation
- ✅ Calibrated to match technical manual intervals
- ✅ Production-ready

**Disadvantages:**
- ❌ Simplified physics (linear multipliers)
- ❌ Less scientifically rigorous
- ❌ Requires manual calibration

### Physics Model (Research Validation)
**Advantages:**
- ✅ Scientifically rigorous (quarter-car dynamics, thermal models)
- ✅ Based on peer-reviewed literature
- ✅ Provides detailed parameters (transmissibility, body acceleration, thermal cycles)
- ✅ Useful for research and validation

**Disadvantages:**
- ❌ Uncalibrated (wear rates 10-100× too high)
- ❌ Computationally expensive
- ❌ Requires extensive vehicle-specific parameters
- ❌ Not suitable for production use without calibration

---

## Integration Options for Service Due

### **Option A: Use Calibrated Model Only (Recommended)**

**Approach:** Keep physics model separate for research, use calibrated model for service due

**Implementation:**
```javascript
// Backend: terrainAnalysisService.js
// Calibrated model already has terrain factors
const suspensionStress = this.calculateSuspensionStress(...);

// Calculate service due using calibrated wear + terrain adjustment
const baseInterval = TM_INTERVALS[vehicleType].suspension; // 10,000 km
const terrainAdjustment = suspensionStress.stressIndex / 100 * 0.80; // 0-80%
const adjustedInterval = baseInterval * (1 - terrainAdjustment);

return {
    // Calibrated model (production)
    suspension: {
        wearRate: suspensionStress.wearRate,
        postMissionHealth: suspensionStress.postMissionHealth,
        nextService: adjustedInterval,
        baseInterval: baseInterval,
        terrainAdjustment: Math.round(terrainAdjustment * 100)
    },
    
    // Physics model (research - separate)
    suspensionPhysics: {
        wearRate: suspensionPhysicsStress.wearRate,
        postMissionHealth: suspensionPhysicsStress.postMissionHealth,
        // No service due calculation for physics model
    }
};
```

**Frontend Display:**
```
┌─────────────────────────────────────────────────────────────┐
│  Enhanced Predictive Component Analysis (Calibrated)        │
└─────────────────────────────────────────────────────────────┘

🔧 Suspension System
   Current Health:        100%
   Mission Wear:          -0.6%
   Post-Mission:          99%
   
   Service Schedule:
   • Standard Interval:   6,214 mi (10,000 km)
   • Terrain Adjustment:  -15% (moderate roughness)
   • Adjusted Interval:   5,282 mi (8,500 km)
   Status:                ✅ Normal

┌─────────────────────────────────────────────────────────────┐
│  Physics-Based Model Comparison (Research)                  │
└─────────────────────────────────────────────────────────────┘

🔧 Suspension (Physics Model)
   Current Health:        100%
   Mission Wear:          -10%
   Post-Mission:          90%
   
   Physics Parameters:
   • Natural Frequency:   1.04 Hz
   • Damping Ratio:       0.22
   • Transmissibility:    1.18
   • Body Acceleration:   0.32 g
   • Stress Cycles:       2,775
   
   Note: Physics model for research validation only
```

**Pros:**
- ✅ Clear separation of concerns
- ✅ Production model uses realistic intervals
- ✅ Physics model remains pure for research
- ✅ No confusion about which model to trust

**Cons:**
- ❌ Physics model doesn't provide service due estimates

---

### **Option B: Dual Service Due (Calibrated + Physics)**

**Approach:** Calculate service due for BOTH models, show comparison

**Implementation:**
```javascript
// Backend: Calculate service due for both models

// Calibrated model service due
const calibratedInterval = calculateServiceDue(
    TM_INTERVALS[vehicleType].suspension,
    suspensionStress.stressIndex / 100 * 0.80
);

// Physics model service due (using physics wear rate)
// Need to calibrate physics wear to interval reduction
const physicsWearRate = suspensionPhysicsStress.wearRate; // 10%
const physicsAdjustment = Math.min(0.90, physicsWearRate / 100 * 8); // Scale down
const physicsInterval = TM_INTERVALS[vehicleType].suspension * (1 - physicsAdjustment);

return {
    suspension: {
        // Calibrated
        nextService: calibratedInterval,
        baseInterval: TM_INTERVALS[vehicleType].suspension,
        terrainAdjustment: Math.round(terrainAdjustment * 100)
    },
    suspensionPhysics: {
        // Physics
        nextService: physicsInterval,
        baseInterval: TM_INTERVALS[vehicleType].suspension,
        physicsAdjustment: Math.round(physicsAdjustment * 100)
    }
};
```

**Frontend Display:**
```
┌─────────────────────────────────────────────────────────────┐
│  Enhanced Predictive Component Analysis (Calibrated)        │
└─────────────────────────────────────────────────────────────┘

🔧 Suspension System
   Service Schedule (Calibrated Model):
   • Standard Interval:   6,214 mi (10,000 km)
   • Terrain Adjustment:  -15%
   • Adjusted Interval:   5,282 mi (8,500 km)

┌─────────────────────────────────────────────────────────────┐
│  Physics-Based Model Comparison (Research)                  │
└─────────────────────────────────────────────────────────────┘

🔧 Suspension (Physics Model)
   Service Schedule (Physics Model):
   • Standard Interval:   6,214 mi (10,000 km)
   • Physics Adjustment:  -72% (high fatigue damage)
   • Adjusted Interval:   1,740 mi (2,800 km)
   
   ⚠️ Note: Physics model is uncalibrated and may overestimate wear
```

**Pros:**
- ✅ Shows both perspectives
- ✅ Educational for users
- ✅ Highlights calibration differences

**Cons:**
- ❌ Confusing - which interval to trust?
- ❌ Physics intervals will be unrealistically short
- ❌ Requires calibration factor for physics model

---

### **Option C: Unified Model (Long-term Goal)**

**Approach:** Calibrate physics model to match realistic wear rates, use single unified model

**Implementation:**
```javascript
// Backend: Calibrate physics model with scaling factors

// Physics model with calibration
const rawPhysicsWear = calculateSuspensionStressPhysics(...);
const calibrationFactor = 0.06; // Scale 10% → 0.6%
const calibratedPhysicsWear = rawPhysicsWear.wearRate * calibrationFactor;

// Use calibrated physics for service due
const terrainAdjustment = calibratedPhysicsWear / 5.0 * 0.80; // 0-80% based on 5% max
const adjustedInterval = TM_INTERVALS[vehicleType].suspension * (1 - terrainAdjustment);

return {
    suspension: {
        wearRate: calibratedPhysicsWear,
        postMissionHealth: 100 - calibratedPhysicsWear,
        nextService: adjustedInterval,
        baseInterval: TM_INTERVALS[vehicleType].suspension,
        terrainAdjustment: Math.round(terrainAdjustment * 100),
        
        // Physics parameters for transparency
        physicsParams: {
            naturalFrequency: rawPhysicsWear.naturalFrequency,
            dampingRatio: rawPhysicsWear.dampingRatio,
            transmissibility: rawPhysicsWear.transmissibility,
            bodyAcceleration: rawPhysicsWear.bodyAcceleration
        }
    }
};
```

**Frontend Display:**
```
┌─────────────────────────────────────────────────────────────┐
│  Enhanced Predictive Component Analysis                     │
│  (Physics-Based, Calibrated)                                │
└─────────────────────────────────────────────────────────────┘

🔧 Suspension System
   Current Health:        100%
   Mission Wear:          -0.6%
   Post-Mission:          99%
   
   Service Schedule:
   • Standard Interval:   6,214 mi (10,000 km)
   • Terrain Adjustment:  -15% (moderate roughness)
   • Adjusted Interval:   5,282 mi (8,500 km)
   
   Physics Parameters:
   • Natural Frequency:   1.04 Hz
   • Damping Ratio:       0.22
   • Transmissibility:    1.18
   • Body Acceleration:   0.32 g
   
   Status:                ✅ Normal
```

**Pros:**
- ✅ Single unified model
- ✅ Scientifically rigorous + realistic
- ✅ Transparent (shows physics parameters)
- ✅ No confusion

**Cons:**
- ❌ Requires extensive calibration work
- ❌ More complex to maintain
- ❌ Computationally expensive

---

## Recommended Approach: **Option A**

### Why Option A is Best (For Now)

1. **Clear Separation:** Production (calibrated) vs Research (physics)
2. **Realistic Service Due:** Based on calibrated model that matches TM intervals
3. **Physics Model Preserved:** Remains pure for scientific validation
4. **User-Friendly:** No confusion about which model to trust
5. **Maintainable:** Each model has clear purpose

### Implementation Steps

**Phase 1: Update Calibrated Model Service Due (Current Plan)**
- ✅ Already documented in `Reports/BACKEND_SERVICE_DUE_TERRAIN_ADJUSTMENT_PLAN.md`
- Add TM interval constants
- Recalibrate formulas with terrain adjustment
- Update frontend display

**Phase 2: Keep Physics Model Separate**
- ✅ No changes needed to physics calculations
- ✅ Keep "Physics-Based Model Comparison" section as-is
- ✅ Add note: "For research validation only"

**Phase 3: Future Enhancement (Optional)**
- Calibrate physics model scaling factors
- Gradually transition to unified model (Option C)
- Requires extensive testing and validation

---

## Data Structure Comparison

### Current Backend Response:
```json
{
  "componentStress": {
    "suspension": {
      "currentHealth": 100,
      "wearRate": 0.6,
      "postMissionHealth": 99,
      "stressIndex": 43,
      "nextService": 372  // ← HEURISTIC (wrong)
    },
    "suspensionPhysics": {
      "currentHealth": 100,
      "wearRate": 10,
      "postMissionHealth": 90,
      "naturalFrequency": 1.04,
      "dampingRatio": 0.22,
      "transmissibility": 1.18,
      "bodyAcceleration": 0.32,
      "stressCycles": 2775
      // No nextService
    }
  }
}
```

### Proposed Backend Response (Option A):
```json
{
  "componentStress": {
    "suspension": {
      "currentHealth": 100,
      "wearRate": 0.6,
      "postMissionHealth": 99,
      "stressIndex": 43,
      
      // NEW: Terrain-adjusted service due
      "nextService": 8500,  // ← CALIBRATED (correct)
      "baseInterval": 10000,
      "terrainAdjustment": 15,  // %
      "adjustedInterval": 8500
    },
    "suspensionPhysics": {
      "currentHealth": 100,
      "wearRate": 10,
      "postMissionHealth": 90,
      "naturalFrequency": 1.04,
      "dampingRatio": 0.22,
      "transmissibility": 1.18,
      "bodyAcceleration": 0.32,
      "stressCycles": 2775
      // Still no nextService (research only)
    }
  }
}
```

---

## Summary

### Current State:
- **Calibrated Model:** Realistic wear (0.6%), heuristic service due (372 km) ❌
- **Physics Model:** Uncalibrated wear (10%), no service due ❌

### Recommended Future State (Option A):
- **Calibrated Model:** Realistic wear (0.6%), TM-based service due (8,500 km) ✅
- **Physics Model:** Uncalibrated wear (10%), no service due (research only) ✅

### Key Insight:
**Don't try to integrate physics model into service due calculations yet.** The physics model is uncalibrated and produces unrealistic wear rates (10-100× too high). Use the calibrated model for production service due, keep physics model for research validation.

---

**Next Steps:**
1. Implement Option A (calibrated model service due) per existing plan
2. Add note to physics section: "For research validation only"
3. Future: Calibrate physics model and transition to Option C (unified model)

