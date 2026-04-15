# Vehicle Naming Migration - Military Standard Format

**Date:** February 3, 2026  
**Status:** ✅ Complete

## Overview

Successfully migrated all vehicle IDs from timestamp-based format to military standard naming convention.

## Migration Details

### Old Format
- Pattern: `v{timestamp}` or `v{number}`
- Examples: `v1086`, `v1763949469100`, `v42`
- Issues: Not human-readable, no location/type information

### New Format (Military Standard)
- Pattern: `{BASE_CODE}-{TYPE}-{NUMBER}`
- Examples: `BAG-MRAP-001`, `FBG-HMMWV-006`, `KAN-MRAP-001`
- Benefits:
  - Human-readable
  - Sortable by base and type
  - Scalable (999 vehicles per type per base)
  - Military-appropriate
  - URL-friendly

## Base Code Mapping

| Base Name | Code |
|-----------|------|
| Bagram Airfield | BAG |
| Kandahar Airfield | KAN |
| Kabul | KAB |
| Baghdad | BGD |
| Mosul | MOS |
| Basra | BAS |
| Erbil | ERB |
| Fort Bragg | FBG |
| Fort Hood | FHD |
| Fort Campbell | FCB |
| Camp Pendleton | CPD |
| Camp Lejeune | CLJ |

## Migration Results

- **Vehicles Renamed:** 25
- **Components Updated:** 26
- **Maintenance Records Updated:** 0
- **Missions Updated:** 0
- **Backup Created:** `fleet.db.backup-2026-02-03T19-03-22`

## Sample Renamed Vehicles

```
BAG-MRAP-001    - Bagram MRAP #1
FBG-HMMWV-001   - Fort Bragg HMMWV #1
FBG-HMMWV-006   - Fort Bragg HMMWV #6
KAN-MRAP-001    - Kandahar MRAP #1
CLJ-HMMWV-002   - Camp Lejeune HMMWV #2
```

## Files Modified

### Migration Scripts
- `scripts/database/rename-vehicles-military-standard.js` - Main migration script
- `scripts/database/verify-vehicle-names.js` - Verification script

### Application Code
- `server/routes/fleet.js` - Updated vehicle creation logic (lines 357-390)
  - New vehicles now automatically use military standard format
  - Sequential numbering per base-type combination

## Technical Implementation

### Migration Process
1. Created database backup
2. Disabled foreign key constraints (SQLite)
3. Generated ID mapping (old → new)
4. Updated in order:
   - Missions table (selectedVehicle field)
   - Vehicles table (primary keys)
   - Components table (vehicleId foreign key)
   - Maintenance records table (vehicleId foreign key)
5. Re-enabled foreign key constraints
6. Verified all references

### Transaction Safety
- Full transaction with rollback on error
- Database backup created before migration
- Foreign key constraints temporarily disabled
- All updates atomic

## Future Vehicle Creation

New vehicles added via the API will automatically use the military standard format:

```javascript
// Example: Adding a new MRAP to Fort Bragg
// System finds existing: FBG-MRAP-001
// New vehicle gets: FBG-MRAP-002
```

The system:
1. Looks up base code from mapping
2. Queries existing vehicles for that base-type
3. Finds the highest number
4. Assigns next sequential number

## Verification

All checks passed:
- ✅ All 25 vehicles have correct format
- ✅ All 26 components have valid vehicle references
- ✅ All maintenance records have valid vehicle references
- ✅ All missions have valid vehicle references
- ✅ No orphaned records

## Rollback Instructions

If needed, restore from backup:

```bash
# Stop the server first
# Then restore:
cp server/database/fleet.db.backup-2026-02-03T19-03-22 server/database/fleet.db
```

## Notes

- Migration completed without errors
- All foreign key relationships maintained
- No data loss
- System ready for production use with new naming convention
