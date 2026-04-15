# Cargo Capacity Analysis - Database vs Physics Parameters

## Executive Summary

**CRITICAL MISMATCH FOUND**: The cargo capacity values displayed in the UI and stored in the database **DO NOT match** the payload values in the physics parameters used for stress calculations.

## Current State

### Database Values (cargoWeight field in lbs)
| Vehicle Type | Database Value | Count | Models |
|--------------|----------------|-------|--------|
| HMMWV | 2,500 lbs | 13 | M1151, M1114 |
| MRAP | 2,500 lbs | 9 | M-ATV, MaxxPro |
| JLTV | 5,100 lbs | 1 | L-ATV |
| M113 | 3,000 lbs | 3 | M113A3 |

**Source**: `server/database/init.js` lines 98-104, `server/routes/fleet.js` lines 418-423

### Physics Parameters (payload_kg)
| Vehicle Type | Payload (kg) | Payload (lbs) | Source |
|--------------|--------------|---------------|--------|
| HMMWV | 1,814 kg | **3,999 lbs** | vehiclePhysicsParameters.json |
| MRAP | 1,656 kg | **3,651 lbs** | vehiclePhysicsParameters.json |
| JLTV | 2,313 kg | **5,099 lbs** | vehiclePhysicsParameters.json |
| M113 | 1,732 kg | **3,818 lbs** | vehiclePhysicsParameters.json |

**Source**: `server/config/vehiclePhysicsParameters.json`

---

## Discrepancies

### 1. HMMWV (13 vehicles)
- **Database**: 2,500 lbs
- **Physics**: 3,999 lbs (1,814 kg)
- **Difference**: -1,499 lbs (-37.5% underestimated)
- **Impact**: Stress calculations underestimate cargo load by 37.5%

### 2. MRAP (9 vehicles)
- **Database**: 2,500 lbs
- **Physics**: 3,651 lbs (1,656 kg)
- **Difference**: -1,151 lbs (-31.5% underestimated)
- **Impact**: Stress calculations underestimate cargo load by 31.5%

### 3. JLTV (1 vehicle)
- **Database**: 5,100 lbs
- **Physics**: 5,099 lbs (2,313 kg)
- **Difference**: +1 lb (0.02% - essentially correct)
- **Impact**: ✅ Negligible

### 4. M113 (3 vehicles)
- **Database**: 3,000 lbs
- **Physics**: 3,818 lbs (1,732 kg)
- **Difference**: -818 lbs (-21.4% underestimated)
- **Impact**: Stress calculations underestimate cargo load by 21.4%

---

## Impact on Physics Calculations

### How Cargo Weight is Used

The `cargoWeight` field from the database is used in `terrainAnalysisService.js` to calculate stress:

```javascript
// Line 2184-2194
const cargoWeightKg = vehicleData?.cargoWeight ? vehicleData.cargoWeight * 0.453592 : 0;
const baseMassKg = vehicleParams.mass_kg || 3402;
const totalMassKg = baseMassKg + cargoWeightKg;

// Mass factor affects all components
const massFactor = totalMassKg / baseMassKg;

// Cargo weight factor (additional stress from cargo)
// +10% per 5,000 kg cargo (~11,000 lbs)
const cargoWeightFactor = cargoWeightKg > 0 ? 1 + (cargoWeightKg / 5000) : 1;
```

### Stress Calculation Impact

All component stress calculations use `cargoWeightFactor`:

1. **Suspension Stress** (line 2215):
   ```javascript
   calculateSuspensionStress(..., cargoWeightFactor, ...)
   ```

2. **Brake Stress** (line 2216):
   ```javascript
   calculateBrakeStress(..., cargoWeightFactor, ...)
   ```

3. **Engine Stress** (line 2217):
   ```javascript
   calculateEngineStress(..., cargoWeightFactor, ...)
   ```

4. **Transmission Stress** (line 2218):
   ```javascript
   calculateTransmissionStress(..., cargoWeightFactor, ...)
   ```

### Example Impact Calculation

**HMMWV Example**:
- **Current (Database)**: 2,500 lbs = 1,134 kg
  - `cargoWeightFactor = 1 + (1134 / 5000) = 1.227`
  
- **Correct (Physics)**: 3,999 lbs = 1,814 kg
  - `cargoWeightFactor = 1 + (1814 / 5000) = 1.363`

- **Difference**: 1.363 / 1.227 = **11% higher stress** with correct values

**MRAP Example**:
- **Current (Database)**: 2,500 lbs = 1,134 kg
  - `cargoWeightFactor = 1.227`
  
- **Correct (Physics)**: 3,651 lbs = 1,656 kg
  - `cargoWeightFactor = 1 + (1656 / 5000) = 1.331`

- **Difference**: 1.331 / 1.227 = **8.5% higher stress** with correct values

---

## Root Cause

The database values were set using simplified assumptions:

```javascript
// server/database/init.js lines 98-104
const cargoWeights = {
  'MRAP': 2500,   // Simplified
  'HMMWV': 2500,  // Simplified
  'JLTV': 5100,   // Correct!
  'M113': 3000    // Simplified
};
```

The physics parameters use accurate military specifications from technical manuals:

```json
// server/config/vehiclePhysicsParameters.json
{
  "HMMWV": {
    "payload_kg": 1814,  // From TM 9-2320-280-10
    ...
  }
}
```

---

## Recommendations

### Option 1: Update Database to Match Physics (RECOMMENDED)

Update the database `cargoWeight` values to match physics parameters:

```javascript
const cargoWeights = {
  'HMMWV': 3999,  // 1,814 kg from physics params
  'MRAP': 3651,   // 1,656 kg from physics params
  'JLTV': 5099,   // 2,313 kg from physics params (already correct)
  'M113': 3818    // 1,732 kg from physics params
};
```

**Pros**:
- Consistent with physics calculations
- Based on accurate military specifications
- More realistic stress predictions

**Cons**:
- Requires database migration
- Changes displayed values in UI

### Option 2: Update Physics to Match Database

Update physics parameters to use database values.

**Pros**:
- No database changes needed

**Cons**:
- ❌ Less accurate physics calculations
- ❌ Not based on military specifications
- ❌ Underestimates component stress

### Option 3: Use Physics Parameters Directly

Remove `cargoWeight` from database and always use `payload_kg` from physics parameters.

**Pros**:
- Single source of truth
- Always accurate

**Cons**:
- Requires code refactoring
- More complex implementation

---

## Recommended Fix

### Step 1: Update Database Values

Create migration script to update all vehicles:

```javascript
// Update HMMWV vehicles
await Vehicle.update(
  { cargoWeight: 3999 },
  { where: { type: 'HMMWV' } }
);

// Update MRAP vehicles
await Vehicle.update(
  { cargoWeight: 3651 },
  { where: { type: 'MRAP' } }
);

// Update M113 vehicles
await Vehicle.update(
  { cargoWeight: 3818 },
  { where: { type: 'M113' } }
);

// JLTV already correct at 5100
```

### Step 2: Update Initialization Code

Update `server/database/init.js` and `server/routes/fleet.js`:

```javascript
const cargoWeights = {
  'HMMWV': 3999,  // 1,814 kg - TM 9-2320-280-10
  'MRAP': 3651,   // 1,656 kg - TM 9-2355-335-23-2
  'JLTV': 5099,   // 2,313 kg - TM 9-2320-452-23&P
  'M113': 3818    // 1,732 kg - TM 9-2350-261-20-1
};
```

### Step 3: Verify Calculations

After update, verify that:
1. UI displays correct cargo capacity
2. Stress calculations use correct values
3. Component wear rates are realistic

---

## Files Affected

### Database
- `server/database/models/Vehicle.js` - cargoWeight field
- All 25 vehicle records

### Code Files
- `server/database/init.js` - lines 98-104 (initialization)
- `server/routes/fleet.js` - lines 418-423 (vehicle creation)
- `server/services/terrainAnalysisService.js` - lines 2184-2194 (stress calculations)

### Display
- `client/src/components/VehicleDetail.jsx` - lines 78-83, 426-435 (UI display)

### Configuration
- `server/config/vehiclePhysicsParameters.json` - payload_kg values (reference)

---

## Testing Plan

After implementing fix:

1. **Verify Database Values**:
   ```sql
   SELECT type, cargoWeight, COUNT(*) 
   FROM Vehicles 
   GROUP BY type, cargoWeight;
   ```

2. **Test Stress Calculations**:
   - Run mission with HMMWV
   - Verify cargoWeightFactor = 1.363 (not 1.227)
   - Check component wear rates increased appropriately

3. **Verify UI Display**:
   - Check VehicleDetail page shows correct cargo capacity
   - Verify metric/imperial conversion works correctly

4. **Regression Testing**:
   - Complete mission end-to-end
   - Verify health updates correctly
   - Check maintenance records

---

## Conclusion

The current cargo capacity values in the database are **significantly underestimated** for HMMWV (-37.5%), MRAP (-31.5%), and M113 (-21.4%) vehicles. This causes stress calculations to underestimate component wear by 8-11%.

**Recommended Action**: Update database values to match physics parameters for accurate stress modeling and realistic component wear predictions.
