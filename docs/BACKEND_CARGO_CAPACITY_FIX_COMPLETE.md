# Cargo Capacity Fix - Complete

## Summary

Successfully updated all vehicle cargo capacity values to match physics parameters for accurate stress calculations.

## Changes Made

### Database Updates (25 vehicles)

| Vehicle Type | Old Value | New Value | Change | Vehicles Updated |
|--------------|-----------|-----------|--------|------------------|
| HMMWV | 2,500 lbs | **3,999 lbs** | +1,499 lbs (+60%) | 12 |
| MRAP | 2,500 lbs | **3,651 lbs** | +1,151 lbs (+46%) | 9 |
| JLTV | 5,100 lbs | **5,099 lbs** | -1 lb (-0.02%) | 1 |
| M113 | 3,000 lbs | **3,818 lbs** | +818 lbs (+27.3%) | 3 |

**Total**: 25 vehicles updated

### Code Updates

1. **server/database/init.js** (lines 97-104)
   - Updated cargoWeights object to match physics parameters
   - Added technical manual references

2. **server/routes/fleet.js** (lines 417-424)
   - Updated cargoWeights object to match physics parameters
   - Added technical manual references

### Backup Created

📦 `fleet.db.backup-cargo-fix-2026-02-03T23-38-11`

---

## Impact on Stress Calculations

The corrected cargo weights increase stress calculations to more accurate levels:

### HMMWV (12 vehicles)
- **Old cargoWeightFactor**: 1.227
- **New cargoWeightFactor**: 1.363
- **Stress increase**: +11.1%

### MRAP (9 vehicles)
- **Old cargoWeightFactor**: 1.227
- **New cargoWeightFactor**: 1.331
- **Stress increase**: +8.5%

### JLTV (1 vehicle)
- **Old cargoWeightFactor**: 1.463
- **New cargoWeightFactor**: 1.463
- **Stress increase**: 0% (already correct)

### M113 (3 vehicles)
- **Old cargoWeightFactor**: 1.272
- **New cargoWeightFactor**: 1.346
- **Stress increase**: +5.8%

---

## What This Means

### Before Fix
- Component stress was **underestimated** by 5.8-11.1%
- Vehicles appeared healthier than they actually were
- Maintenance predictions were delayed
- Wear rates were unrealistically low

### After Fix
- Component stress calculations are now **accurate**
- Based on official military specifications
- Realistic wear rates and maintenance predictions
- Consistent with physics parameters

---

## Technical Details

### Cargo Weight Factor Formula

```javascript
const cargoWeightKg = vehicleData.cargoWeight * 0.453592; // Convert lbs to kg
const cargoWeightFactor = cargoWeightKg > 0 ? 1 + (cargoWeightKg / 5000) : 1;
```

This factor is applied to all component stress calculations:
- Suspension stress
- Brake stress
- Engine stress
- Transmission stress

### Example: HMMWV Mission

**Before Fix**:
- Cargo: 2,500 lbs = 1,134 kg
- Factor: 1.227
- 100 km mission → 1.5% suspension wear

**After Fix**:
- Cargo: 3,999 lbs = 1,814 kg
- Factor: 1.363
- 100 km mission → 1.67% suspension wear (+11.1%)

---

## Source References

All values are based on official military technical manuals:

| Vehicle | Payload | Source |
|---------|---------|--------|
| HMMWV | 1,814 kg (3,999 lbs) | TM 9-2320-280-10 |
| MRAP | 1,656 kg (3,651 lbs) | TM 9-2355-335-23-2 |
| JLTV | 2,313 kg (5,099 lbs) | TM 9-2320-452-23&P |
| M113 | 1,732 kg (3,818 lbs) | TM 9-2350-261-20-1 |

These values are stored in `server/config/vehiclePhysicsParameters.json` as `payload_kg`.

---

## Verification

### Database Verification
```sql
SELECT type, cargoWeight, COUNT(*) as count 
FROM Vehicles 
GROUP BY type, cargoWeight 
ORDER BY type;
```

**Results**:
```
HMMWV: 3999 lbs (12 vehicles) ✅
JLTV:  5099 lbs (1 vehicle)   ✅
M113:  3818 lbs (3 vehicles)  ✅
MRAP:  3651 lbs (9 vehicles)  ✅
```

### UI Verification

Check VehicleDetail page for any vehicle:
- HMMWV should show: **3,999 lbs** or **1,814 kg**
- MRAP should show: **3,651 lbs** or **1,656 kg**
- JLTV should show: **5,099 lbs** or **2,313 kg**
- M113 should show: **3,818 lbs** or **1,732 kg**

---

## Files Modified

### Database
- All 25 vehicle records updated

### Code Files
1. `server/database/init.js` - Updated cargoWeights initialization
2. `server/routes/fleet.js` - Updated cargoWeights for vehicle creation
3. `fix-cargo-capacity.js` - Migration script (can be deleted)

### Documentation
1. `docs/BACKEND_CARGO_CAPACITY_ANALYSIS.md` - Problem analysis
2. `docs/BACKEND_CARGO_CAPACITY_FIX_COMPLETE.md` - This document
3. `.cursor/MEMORY.md` - Updated with fix entry

---

## Testing Recommendations

1. **Run a test mission**:
   - Select a HMMWV vehicle
   - Plan a 100 km mission
   - Check predicted component wear
   - Verify wear rates are ~11% higher than before

2. **Check UI display**:
   - Open any vehicle detail page
   - Verify cargo capacity shows new values
   - Test metric/imperial conversion

3. **Complete a mission**:
   - Run mission end-to-end
   - Verify health updates correctly
   - Check component wear accumulation

4. **Create new vehicle**:
   - Add a new HMMWV via API
   - Verify cargoWeight = 3999
   - Check it uses correct physics parameters

---

## Rollback Plan

If issues occur, restore from backup:

```bash
# Stop server first
# Then restore backup
cp server/database/fleet.db.backup-cargo-fix-2026-02-03T23-38-11 server/database/fleet.db

# Revert code changes
git checkout server/database/init.js
git checkout server/routes/fleet.js
```

---

## Conclusion

✅ All cargo capacity values now match physics parameters  
✅ Stress calculations are accurate and realistic  
✅ Based on official military specifications  
✅ Consistent across database, code, and physics engine  

The fix ensures that component wear predictions are accurate and maintenance schedules are realistic, improving the overall reliability of the FracAdapt system.
