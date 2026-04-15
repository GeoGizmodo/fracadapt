# System Architecture Proposal: Wear Rate Calibration & Service Due Tracking

**Created:** January 26, 2026  
**Purpose:** Propose comprehensive system architecture for implementing wear rate calibration (Report 19) and service due points tracking (Report 20) with component life tracking (health + distance).  
**Status:** 📋 **PROPOSAL** - Awaiting review before implementation

---

## 1. Overview

This proposal addresses two critical improvements:
1. **Wear Rate Calibration** (Report 19): Reduce base multipliers by 10-30× to match realistic maintenance intervals
2. **Service Due Points Tracking** (Report 20): Implement health + distance-based service due/required/failure risk system

---

## 2. Current System Analysis

### 2.1 Current Component Health Storage

**Database Schema:**
- `Vehicle.componentHealth` (JSON): `{engine: 100, suspension: 100, brakes: 100, transmission: 100}`
- `Vehicle.mileage` (INTEGER): Total vehicle mileage
- `MaintenanceRecord`: Stores component health at time of maintenance, but no per-component distance tracking

**Current Issues:**
- ❌ No tracking of distance since last service per component
- ❌ No service due/required/failure risk calculation
- ❌ Wear rate multipliers are 10-30× too high (225% wear for 500km route)
- ❌ Service intervals are hardcoded in stress calculations (`nextService` field)

### 2.2 Current Wear Rate Formulas

**Suspension:** `baseWearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor`  
**Brakes:** `wearRate = (slopeFactor × 20 + descentFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor`  
**Engine:** `wearRate = (ascentFactor × 15 + slopeFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor`  
**Transmission:** `wearRate = (slopeFactor × 12 + steepFactor × 8) × distanceFactor × cargoWeightFactor × combinedFactor`

**Problem:** Base multipliers (15, 20, 10, 12, 8) are too high → components "destroyed" after single 500km mission.

---

## 3. Proposed System Architecture

### 3.1 Database Schema Changes

#### 3.1.1 Enhanced Component Health Structure

**Current:**
```javascript
componentHealth: {
  engine: 100,
  suspension: 100,
  brakes: 100,
  transmission: 100
}
```

**Proposed:**
```javascript
componentHealth: {
  engine: {
    health: 100,                    // Current health percentage
    distanceSinceLastService: 0,    // Kilometers since last service
    lastServiceDate: null,          // Date of last service
    lastServiceMileage: 0,          // Vehicle mileage at last service
    serviceStatus: 'normal',        // 'normal' | 'serviceDue' | 'serviceRequired' | 'failureRisk'
    serviceLevel: null              // 'Recommended' | 'Critical' | 'Failure Risk'
  },
  suspension: { /* same structure */ },
  brakes: { /* same structure */ },
  transmission: { /* same structure */ }
}
```

**Migration Strategy:**
- Convert existing `componentHealth` from simple numbers to objects
- Initialize `distanceSinceLastService: 0` and `lastServiceMileage: vehicle.mileage` for existing vehicles
- Backward compatibility: If `componentHealth.engine` is a number, treat as `componentHealth.engine.health`

#### 3.1.2 Service Thresholds Configuration

**New Table: `ComponentServiceThresholds` (or JSON config file)**

```javascript
const SERVICE_THRESHOLDS = {
  'HMMWV': {
    suspension: {
      serviceDueHealth: 80,
      serviceDueDistance: 10000,      // km
      serviceRequiredHealth: 60,
      serviceRequiredDistance: 15000,  // km
      failureRiskHealth: 40
    },
    brakes: {
      serviceDueHealth: 75,
      serviceDueDistance: 20000,
      serviceRequiredHealth: 55,
      serviceRequiredDistance: 30000,
      failureRiskHealth: 35
    },
    engine: {
      serviceDueHealth: 85,
      serviceDueDistance: 12000,
      serviceRequiredHealth: 65,
      serviceRequiredDistance: 18000,
      failureRiskHealth: 45
    },
    transmission: {
      serviceDueHealth: 80,
      serviceDueDistance: 19300,
      serviceRequiredHealth: 60,
      serviceRequiredDistance: 25000,
      failureRiskHealth: 40
    }
  },
  'MRAP': { /* ... */ },
  'JLTV': { /* ... */ },
  'M113': { /* ... */ }
};
```

**Storage Options:**
1. **JSON config file** (`server/config/serviceThresholds.json`) - Simple, no migration needed
2. **Database table** - More flexible, allows per-vehicle customization
3. **Hardcoded in service** - Fastest, but less flexible

**Recommendation:** Start with JSON config file, can migrate to database later if needed.

---

### 3.2 Wear Rate Calibration Implementation

#### 3.2.1 Calibrated Formulas

**Suspension (Current → Proposed):**
```javascript
// CURRENT (TOO HIGH):
baseWearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor;

// PROPOSED (CALIBRATED):
// Base: 0.5% per 100km (paved) to 3.0% per 100km (rough)
baseWearRate = (0.5 + roughnessFactor × 2.5) × distanceFactor × cargoWeightFactor;
wearRate = baseWearRate × obstacleFactor × surfaceTypeFactor;
```

**Brakes (Current → Proposed):**
```javascript
// CURRENT (TOO HIGH):
wearRate = (slopeFactor × 20 + descentFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor;

// PROPOSED (CALIBRATED):
// Base: 0.25% per 100km (flat) to 1.5% per 100km (steep descents)
baseWearRate = (slopeFactor × 0.5 + descentFactor × 1.0) × distanceFactor × cargoWeightFactor;
wearRate = baseWearRate × combinedFactor;
```

**Engine (Current → Proposed):**
```javascript
// CURRENT (TOO HIGH):
wearRate = (ascentFactor × 15 + slopeFactor × 10) × distanceFactor × cargoWeightFactor × combinedFactor;

// PROPOSED (CALIBRATED):
// Base: 0.5% per 100km (flat) to 2.0% per 100km (steep climbs)
baseWearRate = (ascentFactor × 1.5 + slopeFactor × 0.5) × distanceFactor × cargoWeightFactor;
wearRate = baseWearRate × combinedFactor;
```

**Transmission (Current → Proposed):**
```javascript
// CURRENT (CLOSER TO REALISTIC):
wearRate = (slopeFactor × 12 + steepFactor × 8) × distanceFactor × cargoWeightFactor × combinedFactor;

// PROPOSED (CALIBRATED):
// Base: 0.17% per 100km (flat) to 1.0% per 100km (steep, frequent gear changes)
baseWearRate = (slopeFactor × 0.5 + steepFactor × 0.5) × distanceFactor × cargoWeightFactor;
wearRate = baseWearRate × combinedFactor;
```

#### 3.2.2 Wear Rate Bounds

**Add minimum/maximum bounds:**
```javascript
// Minimum wear: 0.01% per 100km (even on perfect conditions)
// Maximum wear: 5.0% per 100km (extreme conditions)
const MIN_WEAR_RATE = 0.01;  // per 100km
const MAX_WEAR_RATE = 5.0;   // per 100km

wearRate = Math.max(MIN_WEAR_RATE * distanceFactor, 
            Math.min(MAX_WEAR_RATE * distanceFactor, calculatedWearRate));
```

---

### 3.3 Service Due Calculation System

#### 3.3.1 Service Status Calculation

**New Function: `calculateServiceStatus(vehicleType, component, currentHealth, distanceSinceLastService)`**

```javascript
function calculateServiceStatus(vehicleType, component, currentHealth, distanceSinceLastService) {
  const thresholds = SERVICE_THRESHOLDS[vehicleType][component];
  
  let serviceDue = false;
  let serviceLevel = null;
  let serviceStatus = 'normal';
  
  // Check failure risk (highest priority)
  if (currentHealth < thresholds.failureRiskHealth) {
    serviceDue = true;
    serviceLevel = 'Failure Risk';
    serviceStatus = 'failureRisk';
  }
  // Check service required (critical)
  else if (currentHealth < thresholds.serviceRequiredHealth || 
           distanceSinceLastService > thresholds.serviceRequiredDistance) {
    serviceDue = true;
    serviceLevel = 'Critical';
    serviceStatus = 'serviceRequired';
  }
  // Check service due (recommended)
  else if (currentHealth < thresholds.serviceDueHealth || 
           distanceSinceLastService > thresholds.serviceDueDistance) {
    serviceDue = true;
    serviceLevel = 'Recommended';
    serviceStatus = 'serviceDue';
  }
  
  return {
    serviceDue,
    serviceLevel,
    serviceStatus,
    thresholds
  };
}
```

#### 3.3.2 Component Health Update Flow

**After Mission Completion:**

```javascript
// 1. Calculate component stress (with calibrated wear rates)
const componentStress = terrainAnalysisService.calculateRealComponentStress(...);

// 2. Update component health
const updatedComponentHealth = {
  engine: {
    health: componentStress.engine.postMissionHealth,
    distanceSinceLastService: componentHealth.engine.distanceSinceLastService + missionDistance,
    lastServiceDate: componentHealth.engine.lastServiceDate,
    lastServiceMileage: componentHealth.engine.lastServiceMileage
  },
  // ... same for suspension, brakes, transmission
};

// 3. Calculate service status for each component
const vehicleType = vehicle.type; // 'HMMWV', 'MRAP', 'JLTV', 'M113'
for (const [componentName, componentData] of Object.entries(updatedComponentHealth)) {
  const serviceStatus = calculateServiceStatus(
    vehicleType,
    componentName,
    componentData.health,
    componentData.distanceSinceLastService
  );
  
  updatedComponentHealth[componentName].serviceStatus = serviceStatus.serviceStatus;
  updatedComponentHealth[componentName].serviceLevel = serviceStatus.serviceLevel;
}

// 4. Save to database
vehicle.componentHealth = updatedComponentHealth;
await vehicle.save();
```

#### 3.3.3 Maintenance Record Update

**When Maintenance is Performed:**

```javascript
// When maintenance is performed on a component:
const componentName = 'engine'; // or 'suspension', 'brakes', 'transmission'
const newHealth = 100; // After service

// Update component health
vehicle.componentHealth[componentName] = {
  health: newHealth,
  distanceSinceLastService: 0,  // Reset distance
  lastServiceDate: new Date(),
  lastServiceMileage: vehicle.mileage,
  serviceStatus: 'normal',
  serviceLevel: null
};

// Save to database
await vehicle.save();

// Create maintenance record
await MaintenanceRecord.create({
  vehicleId: vehicle.id,
  date: new Date(),
  details: `Service performed on ${componentName}`,
  technicianName: technicianName,
  mileageAtMaintenance: vehicle.mileage,
  [componentName + 'Health']: newHealth,
  componentDetails: {
    component: componentName,
    healthBefore: oldHealth,
    healthAfter: newHealth,
    distanceSinceLastService: oldDistance,
    serviceLevel: oldServiceLevel
  }
});
```

---

### 3.4 Integration Points

#### 3.4.1 Mission Completion Flow

**File: `server/routes/missions.js`**

**Current Flow:**
1. Calculate component stress
2. Update `vehicle.componentHealth` (simple numbers)
3. Update `vehicle.mileage`
4. Save vehicle

**Proposed Flow:**
1. Calculate component stress (with calibrated wear rates)
2. Update `vehicle.componentHealth` (enhanced structure with distance tracking)
3. Calculate service status for each component
4. Update `vehicle.mileage`
5. Save vehicle
6. Return service due warnings in API response

#### 3.4.2 Component Stress Calculation

**File: `server/services/terrainAnalysisService.js`**

**Changes:**
1. Apply calibrated multipliers (reduce by 10-30×)
2. Add wear rate bounds (min 0.01%, max 5.0% per 100km)
3. Return wear rate (not just post-mission health) for distance tracking

#### 3.4.3 Frontend Display

**Files: `client/src/components/VehicleDetail.jsx`, `client/src/components/ComponentHealth.jsx`**

**New Features:**
1. Display service status badges (Service Due, Service Required, Failure Risk)
2. Display distance since last service per component
3. Display next service due (based on thresholds)
4. Color coding: Green (normal), Yellow (service due), Orange (service required), Red (failure risk)

---

## 4. Implementation Plan

### 4.1 Phase 1: Database Schema & Data Migration

**Tasks:**
1. Create `server/config/serviceThresholds.json` with vehicle-specific thresholds
2. Create migration script to convert existing `componentHealth` from numbers to objects
3. Initialize `distanceSinceLastService` and `lastServiceMileage` for existing vehicles
4. Test migration on development database

**Files to Modify:**
- `server/database/models/Vehicle.js` (add getters/setters for backward compatibility)
- `server/database/migrations/migrate-component-health-structure.js` (new file)

### 4.2 Phase 2: Wear Rate Calibration

**Tasks:**
1. Update `calculateSuspensionStress()` with calibrated multipliers
2. Update `calculateBrakeStress()` with calibrated multipliers
3. Update `calculateEngineStress()` with calibrated multipliers
4. Update `calculateTransmissionStress()` with calibrated multipliers
5. Add wear rate bounds (min/max)
6. Test with multiple scenarios (normal, moderate, severe, extreme)

**Files to Modify:**
- `server/services/terrainAnalysisService.js`

### 4.3 Phase 3: Service Due Calculation

**Tasks:**
1. Create `calculateServiceStatus()` function
2. Create service thresholds configuration loader
3. Integrate service status calculation into mission completion flow
4. Update component health structure after missions
5. Test service due/required/failure risk triggers

**Files to Modify:**
- `server/services/terrainAnalysisService.js` (add `calculateServiceStatus()`)
- `server/routes/missions.js` (integrate service status calculation)
- `server/config/serviceThresholds.json` (new file)

### 4.4 Phase 4: Maintenance Integration

**Tasks:**
1. Update maintenance record creation to reset `distanceSinceLastService`
2. Update maintenance record creation to store service level and distance
3. Update maintenance modal to show service status
4. Test maintenance flow

**Files to Modify:**
- `server/routes/fleet.js` (maintenance record creation)
- `client/src/components/AddMaintenanceModal.jsx` (display service status)

### 4.5 Phase 5: Frontend Display

**Tasks:**
1. Update `ComponentHealth.jsx` to display service status badges
2. Update `VehicleDetail.jsx` to show distance since last service
3. Add color coding for service status
4. Add service due warnings/alerts

**Files to Modify:**
- `client/src/components/ComponentHealth.jsx`
- `client/src/components/VehicleDetail.jsx`
- `client/src/components/VehicleCard.jsx` (service due badges)

---

## 5. Testing Strategy

### 5.1 Wear Rate Calibration Tests

**Test Scenarios:**
1. **Normal conditions (paved, dry):** 500km route → 2-5% total wear
2. **Moderate conditions (gravel, moderate weather):** 500km route → 5-15% total wear
3. **Severe conditions (dirt track, wet, rough):** 500km route → 15-40% total wear
4. **Extreme conditions (rocky path, heavy rain):** 500km route → 40-60% total wear

**Expected Results:**
- Components should require maintenance (70% health) after:
  - Normal: 5,000-10,000 km
  - Moderate: 3,000-6,000 km
  - Severe: 1,500-3,000 km
  - Extreme: 1,000-2,000 km

### 5.2 Service Due Tests

**Test Scenarios:**
1. **Health-based trigger:** Component at 79% health (below 80% threshold) → Service Due
2. **Distance-based trigger:** Component at 10,001 km since last service (above 10,000 km threshold) → Service Due
3. **Combined trigger:** Component at 59% health AND 15,001 km → Service Required
4. **Failure risk:** Component at 39% health → Failure Risk

### 5.3 Maintenance Flow Tests

**Test Scenarios:**
1. Perform maintenance on component → `distanceSinceLastService` resets to 0
2. Perform maintenance on component → `lastServiceDate` and `lastServiceMileage` updated
3. Perform maintenance on component → `serviceStatus` resets to 'normal'
4. Mission after maintenance → `distanceSinceLastService` increments correctly

---

## 6. Backward Compatibility

### 6.1 Component Health Structure

**Backward Compatibility Layer:**
```javascript
// In Vehicle model getter/setter
get componentHealth() {
  const data = this.getDataValue('componentHealth');
  
  // If old format (numbers), convert to new format
  if (data && typeof data.engine === 'number') {
    return {
      engine: {
        health: data.engine,
        distanceSinceLastService: 0,
        lastServiceDate: null,
        lastServiceMileage: this.mileage || 0,
        serviceStatus: 'normal',
        serviceLevel: null
      },
      // ... same for other components
    };
  }
  
  return data;
}
```

### 6.2 API Response Compatibility

**Maintain existing API response format:**
```javascript
// Old format (still supported):
{
  componentHealth: {
    engine: 100,
    suspension: 100,
    brakes: 100,
    transmission: 100
  }
}

// New format (enhanced):
{
  componentHealth: {
    engine: {
      health: 100,
      distanceSinceLastService: 0,
      serviceStatus: 'normal',
      serviceLevel: null
    },
    // ...
  }
}
```

---

## 7. Configuration Files

### 7.1 Service Thresholds Configuration

**File: `server/config/serviceThresholds.json`**

```json
{
  "HMMWV": {
    "suspension": {
      "serviceDueHealth": 80,
      "serviceDueDistance": 10000,
      "serviceRequiredHealth": 60,
      "serviceRequiredDistance": 15000,
      "failureRiskHealth": 40
    },
    "brakes": {
      "serviceDueHealth": 75,
      "serviceDueDistance": 20000,
      "serviceRequiredHealth": 55,
      "serviceRequiredDistance": 30000,
      "failureRiskHealth": 35
    },
    "engine": {
      "serviceDueHealth": 85,
      "serviceDueDistance": 12000,
      "serviceRequiredHealth": 65,
      "serviceRequiredDistance": 18000,
      "failureRiskHealth": 45
    },
    "transmission": {
      "serviceDueHealth": 80,
      "serviceDueDistance": 19300,
      "serviceRequiredHealth": 60,
      "serviceRequiredDistance": 25000,
      "failureRiskHealth": 40
    }
  },
  "MRAP": { /* ... */ },
  "JLTV": { /* ... */ },
  "M113": { /* ... */ }
}
```

---

## 8. Summary

### 8.1 Key Changes

1. **Database Schema:**
   - Enhanced `componentHealth` structure (health + distance + service status)
   - Service thresholds configuration (JSON file)

2. **Wear Rate Calibration:**
   - Reduce base multipliers by 10-30×
   - Add wear rate bounds (min 0.01%, max 5.0% per 100km)
   - Keep environmental and surface type multipliers (scientifically valid)

3. **Service Due System:**
   - Health-based thresholds (70-80% service due, 50-60% service required, 30-40% failure risk)
   - Distance-based thresholds (8,000-20,000 km depending on vehicle/component)
   - Combined logic (health OR distance triggers service)

4. **Component Life Tracking:**
   - Track distance since last service per component
   - Track last service date and mileage
   - Calculate service status after each mission

### 8.2 Benefits

- ✅ Realistic wear rates (components don't get "destroyed" after single mission)
- ✅ Accurate service due predictions (based on health + distance)
- ✅ Vehicle-specific service intervals (HMMWV, MRAP, JLTV, M113)
- ✅ Preventive maintenance system (service before failure)
- ✅ Backward compatible (existing data migrates automatically)

---

## 9. Questions for Review

1. **Database Schema:** Should we use JSON config file or database table for service thresholds?
2. **Migration Strategy:** Should we migrate existing data automatically or require manual migration?
3. **Service Thresholds:** Are the proposed thresholds (from Report 20) acceptable, or need adjustment?
4. **Wear Rate Bounds:** Are min 0.01% and max 5.0% per 100km acceptable?
5. **Frontend Display:** Should service due warnings be displayed as badges, alerts, or both?
6. **Maintenance Flow:** Should maintenance reset health to 100% or allow partial repairs?

---

**Status:** 📋 **AWAITING REVIEW** - Please review and provide feedback before implementation
