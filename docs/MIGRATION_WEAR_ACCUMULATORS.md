# Wear Accumulators Migration Guide

**Migration Script:** `server/database/migrations/add-wear-accumulators.js`  
**Created:** February 2, 2026  
**Purpose:** Add wear tracking fields to vehicle component health for service due monitoring

---

## Overview

This migration adds five new fields to the `componentHealth` structure in the Vehicle model to enable:
- **Service Due Tracking**: Monitor wear since last maintenance
- **Component Lifespan Monitoring**: Track total wear from component birth
- **Distance-Based Alarms**: Dual-threshold system (wear % OR distance)
- **Component Replacement Tracking**: Record when components were installed

---

## New Fields Added

### 1. `wearSinceService` (Number)
- **Purpose:** Tracks wear accumulated since last maintenance
- **Initial Value:** 0
- **Resets:** When maintenance is performed
- **Never Resets:** When component is replaced (new component = 0)
- **Used For:** Service due alarms (TM-based intervals)

### 2. `lifetimeWear` (Number)
- **Purpose:** Tracks total wear from component birth
- **Initial Value:** 0
- **Never Resets:** Accumulates throughout component life
- **Resets:** Only when component is replaced (new component = 0)
- **Used For:** Component lifespan alarms (end-of-life prediction)

### 3. `totalDistanceTraveled` (Number, km)
- **Purpose:** Tracks total kilometers traveled by component
- **Initial Value:** Estimated from vehicle mileage (miles → km)
- **Never Resets:** Accumulates throughout component life
- **Resets:** Only when component is replaced (new component = 0)
- **Used For:** Distance-based lifespan alarms

### 4. `componentBirthDate` (Date)
- **Purpose:** Records when component was installed/replaced
- **Initial Value:** Vehicle createdAt date (for existing vehicles)
- **Updates:** When component is replaced
- **Used For:** Age-based analysis, maintenance history

### 5. `componentBirthMileage` (Number, miles)
- **Purpose:** Records vehicle mileage when component was installed
- **Initial Value:** 0 (unknown for existing vehicles)
- **Updates:** When component is replaced (set to current vehicle mileage)
- **Used For:** Component age calculation, maintenance intervals

---

## Migration Behavior

### Handles Old Format
If a component health value is stored as a number (old format):
```javascript
// OLD FORMAT
componentHealth: {
  suspension: 85,  // Just a number
  brakes: 92
}
```

The migration converts it to the new object structure:
```javascript
// NEW FORMAT
componentHealth: {
  suspension: {
    health: 85,
    distanceSinceLastService: 0,
    lastServiceDate: "2026-01-15T00:00:00.000Z",
    lastServiceMileage: 45000,
    serviceStatus: "normal",
    serviceLevel: null,
    wearSinceService: 0,           // NEW
    lifetimeWear: 0,                // NEW
    totalDistanceTraveled: 72420,   // NEW (estimated from mileage)
    componentBirthDate: "2025-06-01T00:00:00.000Z",  // NEW
    componentBirthMileage: 0        // NEW
  }
}
```

### Idempotent Operation
- The migration can be run multiple times safely
- Already-migrated vehicles are skipped
- No data loss or duplication

### Backward Compatibility
- Existing fields (`health`, `distanceSinceLastService`) are preserved
- Vehicle model maintains `components` alias for old code
- No breaking changes to existing API responses

---

## How to Run

### 1. Stop the Server
```bash
# Press Ctrl+C in the terminal running the server
```

### 2. Backup Database (Recommended)
```bash
# Windows
copy server\database\fleet.db server\database\fleet.backup.db

# Linux/Mac
cp server/database/fleet.db server/database/fleet.backup.db
```

### 3. Run Migration
```bash
node server/database/migrations/add-wear-accumulators.js
```

### 4. Verify Migration
```bash
node -e "
const { Vehicle } = require('./server/database/models');
(async () => {
  const v = await Vehicle.findByPk('v1053');
  console.log('Component Health:', JSON.stringify(v.componentHealth, null, 2));
})();
"
```

### 5. Restart Server
```bash
npm start
```

---

## Expected Output

### Migration Console Output
```
🚀 Starting migration...

========================================
MIGRATION: Add Wear Accumulators
========================================

📊 Found 382 vehicles to migrate

🔄 Migrating vehicle v1053 (HMMWV)...
   ✅ suspension: Added new fields
   ✅ brakes: Added new fields
   ✅ engine: Added new fields
   ✅ transmission: Added new fields
   💾 Saved vehicle v1053

... (continues for all vehicles)

========================================
MIGRATION COMPLETE
========================================
✅ Migrated: 382 vehicles
⏭️  Skipped: 0 vehicles (already migrated)
📊 Total: 382 vehicles

========================================
VERIFICATION: Sample Vehicle
========================================
Vehicle ID: v1053
Type: HMMWV

Component Health Structure:

suspension: {
  "health": 85,
  "distanceSinceLastService": 1250,
  "lastServiceDate": "2026-01-15T00:00:00.000Z",
  "lastServiceMileage": 45000,
  "serviceStatus": "normal",
  "serviceLevel": null,
  "wearSinceService": 0,
  "lifetimeWear": 0,
  "totalDistanceTraveled": 72420.5,
  "componentBirthDate": "2025-06-01T00:00:00.000Z",
  "componentBirthMileage": 0
}

✅ Verification:
   wearSinceService: ✅
   lifetimeWear: ✅
   totalDistanceTraveled: ✅
   componentBirthDate: ✅

🎉 Migration successful! All new fields present.
```

---

## Troubleshooting

### Migration Doesn't Run
**Problem:** Script exits immediately or shows "Cannot find module"

**Solution:**
```bash
# Make sure you're in the project root directory
cd C:\path\to\FracAdapt

# Then run the migration
node server/database/migrations/add-wear-accumulators.js
```

### Database Locked Error
**Problem:** "Error: SQLITE_BUSY: database is locked"

**Solution:**
- Make sure the server is stopped (Ctrl+C)
- Close any database browser tools (DB Browser for SQLite)
- Wait a few seconds and try again

### Migration Runs But Data Still Missing
**Problem:** New fields not visible in API responses

**Solution:**
- Make sure you restarted the server after running migration
- Clear browser cache (Ctrl+Shift+R)
- Check server console for errors
- Verify migration completed successfully (check console output)

### Want to Rollback
**Problem:** Need to undo the migration

**Solution:**
```bash
# Restore from backup
copy server\database\fleet.backup.db server\database\fleet.db

# Or run database reset (nuclear option)
node server/database/reset-database.js
```

---

## Impact on Existing Code

### Backend Routes
- **No changes required** - New fields are optional
- Existing code continues to work with old structure
- New code can access new fields when available

### Frontend Components
- **No changes required** - New fields are optional
- Existing components display health as before
- New components can display service due/lifespan alarms

### API Responses
- **Backward compatible** - Old clients still work
- New fields included in responses when available
- `components` alias maintains old format for compatibility

---

## Next Steps

After running this migration:

1. **Phase 3:** Update mission completion to accumulate wear
   - Test with automated script: `node test-phase3.js`
   - See Phase 3 section in implementation spec for details
2. **Phase 4:** Update fleet data endpoint to calculate alarms
3. **Phase 5:** Update maintenance endpoint to reset wearSinceService
4. **Phase 6:** Add component replacement endpoint
5. **Phase 7:** Update frontend to display service due/lifespan columns

See `Reports/BACKEND_SERVICE_DUE_IMPLEMENTATION_SPEC.md` for full implementation plan.

---

## Related Documentation

- **Implementation Spec:** `Reports/BACKEND_SERVICE_DUE_IMPLEMENTATION_SPEC.md`
- **Database Reset Guide:** `docs/DATABASE_RESET_GUIDE.md`
- **Service Thresholds Config:** `server/config/serviceThresholds.json`
- **Vehicle Physics Config:** `server/config/vehiclePhysicsParameters.json`

---

**Created:** February 2, 2026  
**Part of:** Service Due & Cumulative Wear Implementation (Phase 2)  
**Status:** ✅ Complete and ready to use
