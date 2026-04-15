# Utility Scripts Reference

**Last Updated:** 2026-02-02

This document provides a comprehensive reference for all utility scripts in the FracAdapt project.

---

## Physics Testing Scripts

### `test-suspension-physics.js` ⭐

**Purpose:** Test and validate the suspension physics model across different terrain scenarios.

**Location:** Root directory (`./test-suspension-physics.js`)

**Usage:**
```bash
node test-suspension-physics.js
```

**What It Does:**
1. Loads the TerrainAnalysisService with suspension physics calculations
2. Runs 3 predefined terrain scenarios:
   - **Scenario 1**: Smooth paved highway (roughness: 10, slopes: 2-5°)
   - **Scenario 2**: Moderate gravel road (roughness: 35, slopes: 8-15°)
   - **Scenario 3**: Extreme off-road rocky terrain (roughness: 80, slopes: 20-35°)
3. Calculates suspension wear using physics-based model
4. Displays detailed physics parameters for each scenario
5. Analyzes results against expected wear ranges

**Output Example:**
```
================================================================================
SCENARIO 1: Smooth Paved Highway
Description: Interstate highway, minimal roughness, gentle slopes
================================================================================

INPUT PARAMETERS:
  Roughness Index: 10
  Average Slope: 2°
  Max Slope: 5°
  Distance: 100 km

PHYSICS MODEL OUTPUT:
  Current Health: 100%
  Wear Rate: 0.3%
  Post-Mission Health: 99.7%

DETAILED PHYSICS PARAMETERS:
  Natural Frequency: 1.2 Hz
  Damping Ratio: 0.35
  Frequency Ratio: 0.8
  Transmissibility: 1.15
  Body Acceleration: 0.25 g
  Road Amplitude: 15 mm
  Stress Amplitude: 2500 N
  Stress Cycles: 120,000
  Cycles to Failure: 5.00e+08
  Fatigue Damage: 2.40e-04

ANALYSIS:
  ✓  LOW WEAR - Good road conditions
```

**Physics Parameters Explained:**
- **Natural Frequency**: Suspension system's resonant frequency (Hz)
- **Damping Ratio**: How quickly oscillations decay (0-1 scale)
- **Frequency Ratio**: Road excitation frequency / natural frequency
- **Transmissibility**: Vibration amplification factor
- **Body Acceleration**: Vehicle body acceleration in g-forces
- **Road Amplitude**: Road surface roughness amplitude (mm)
- **Stress Amplitude**: Force applied to suspension components (N)
- **Stress Cycles**: Number of load cycles over the distance
- **Cycles to Failure**: Estimated cycles until component failure
- **Fatigue Damage**: Cumulative fatigue damage (Miner's rule)

**Expected Results:**
- Scenario 1 (Smooth): 0.1-0.3% wear
- Scenario 2 (Moderate): 0.4-0.6% wear
- Scenario 3 (Extreme): 2.0-4.0% wear

**Note:** After February 2026 calibration update (σ_ref=500,000 N, factor=0.05), the physics model produces more realistic wear rates that better differentiate between terrain types.

**Calibration Validation:**
After the February 2026 calibration update:
- σ_ref increased from 50,000 N to 500,000 N (10× more physically accurate)
- Calibration factor reduced from 0.06 to 0.05 (fine-tuning)
- Physics model now produces realistic wear rates without hitting the 5% cap
- Better differentiation between smooth, moderate, and extreme terrain

If scenarios show unexpected results, check:
1. σ_ref value in terrainAnalysisService.js (should be 500,000 N)
2. SUSPENSION_PHYSICS_CALIBRATION constant (should be 0.05)
3. Wear rate bounds (should be 0.01-5.0%)

**Use Cases:**
- Validating suspension physics model accuracy
- Testing calibration factor adjustments
- Verifying wear rate calculations across terrain types
- Debugging physics parameter calculations
- Comparing physics-based vs. empirical wear models

**Related Components:**
- `server/services/terrainAnalysisService.js` - Contains `calculateSuspensionStressPhysics()` method
- `server/config/vehiclePhysicsParameters.json` - Vehicle-specific physics parameters
- `Reports/30_PHYSICS_MODEL_IMPLEMENTATION.md` - Physics model documentation
- `Reports/33_PHYSICS_MODEL_CALIBRATION_ANALYSIS.md` - Calibration analysis

**Technical Details:**
- Uses HMMWV default parameters (mass: 2400 kg, spring rate: 35000 N/m)
- Fixed vehicle speed: 50 km/h (13.89 m/s)
- Distance: 100 km per scenario
- Cargo weight factor: 1.0 (no additional load)
- Initial health: 100%

---

## Database Utility Scripts

### `check-mission-sync.js` ⭐ NEW

**Purpose:** Verify mission history synchronization for a specific vehicle in the database.

**Location:** Root directory (`./check-mission-sync.js`)

**Usage:**
```bash
node check-mission-sync.js
```

**What It Does:**
1. Connects to the SQLite database (`./server/database/fleet.db`)
2. Queries vehicle `v1036` for its mission history
3. Parses the JSON mission history data
4. Displays detailed information about each mission:
   - Mission name
   - Mission ID
   - Status (planned, in-progress, completed)
   - Start timestamp
   - Completion timestamp (if applicable)

**Output Example:**
```
Checking vehicle v1036 mission history...

Total missions in vehicle history: 3

1. Operation Desert Storm
   Mission ID: m_1738512345678
   Status: completed
   Started: 2026-02-01T14:30:00.000Z
   Completed: 2026-02-01T16:45:00.000Z

2. Supply Route Alpha
   Mission ID: m_1738523456789
   Status: in-progress
   Started: 2026-02-02T08:15:00.000Z
   Completed: N/A

3. Recon Mission Bravo
   Mission ID: m_1738534567890
   Status: planned
   Started: N/A
   Completed: N/A
```

**Error Handling:**
- Database connection errors
- Missing mission history (displays "No mission history found")
- JSON parse errors (shows raw value substring for debugging)

**Use Cases:**
- Debugging mission completion flow
- Verifying mission history is properly stored after mission completion
- Troubleshooting mission synchronization issues between frontend and backend
- Validating mission status transitions (planned → in-progress → completed)

**Related Components:**
- `SavedMissions.jsx` - Manages mission completion and status updates
- `server/routes/missions.js` - Backend mission API endpoints
- `VehicleMissionHistory.jsx` - Displays mission history in vehicle detail page

**Database Schema:**
```sql
-- vehicles table
CREATE TABLE vehicles (
  id TEXT PRIMARY KEY,
  -- ... other fields
  missionHistory TEXT  -- JSON array of mission objects
);
```

**Mission History JSON Structure:**
```json
[
  {
    "missionId": "m_1738512345678",
    "missionName": "Operation Desert Storm",
    "status": "completed",
    "startedAt": "2026-02-01T14:30:00.000Z",
    "completedAt": "2026-02-01T16:45:00.000Z",
    "appliedAt": "2026-02-01T14:30:00.000Z"
  }
]
```

---

### `check-database.js`

**Purpose:** Verify database structure and display summary statistics.

**Location:** Root directory (`./check-database.js`)

**Usage:**
```bash
node check-database.js
```

**What It Does:**
- Connects to the fleet database
- Displays table counts (vehicles, missions, maintenance records, etc.)
- Shows database schema information
- Validates database integrity

---

### `check-mission.js`

**Purpose:** Check specific mission details and associated vehicle data.

**Location:** Root directory (`./check-mission.js`)

**Usage:**
```bash
node check-mission.js
```

**What It Does:**
- Queries mission table for specific mission IDs
- Displays mission metadata (route, terrain analysis, vehicle assignment)
- Shows mission status and timestamps

---

### `clear-mission-maintenance-only.js`

**Purpose:** Clear mission and maintenance data while preserving vehicle fleet data.

**Location:** Root directory (`./clear-mission-maintenance-only.js`)

**Usage:**
```bash
node clear-mission-maintenance-only.js
```

**What It Does:**
- Deletes all records from missions table
- Deletes all records from maintenance records table
- Preserves vehicle, base, and country data
- Useful for testing mission workflows without resetting entire database

---

## Database Initialization Scripts

### `server/database/init.js`

**Purpose:** Initialize or reset the entire database with seed data.

**Location:** `server/database/init.js`

**Usage:**
```bash
node server/database/init.js
```

**What It Does:**
- Drops all existing tables
- Creates fresh database schema
- Seeds initial data (382 vehicles across 12 bases in 3 countries)
- Runs all pending migrations

---

## Script Organization

### Root Directory Scripts
- `test-suspension-physics.js` - Suspension physics model validation ⭐
- `check-mission-sync.js` - Mission history verification ⭐ NEW
- `check-database.js` - Database status check
- `check-mission.js` - Mission detail inspection
- `clear-mission-maintenance-only.js` - Selective data clearing

### Database Scripts (`server/database/`)
- `init.js` - Database initialization
- `reset-database.js` - Complete database reset
- `add-mission-history-column.js` - Migration for mission history
- `check-mission-history.js` - Mission history validation
- `clear-mission-history.js` - Clear mission history data
- `clear-saved-missions.js` - Clear saved missions
- `fix-double-stringified-history.js` - Fix JSON parsing issues
- `force-sync-missions.js` - Force mission synchronization

### Migration Scripts (`server/database/migrations/`)
- `add-mission-history.js` - Add missionHistory column to vehicles
- `add-vehicle-notes.js` - Add notes field to vehicles
- `add-wear-accumulators.js` - Add wear accumulator fields
- `migrate-component-health-structure.js` - Update component health schema

---

## Best Practices

### When to Use Each Script

**Physics Testing:**
- Use `test-suspension-physics.js` to validate suspension wear calculations
- Run after modifying terrainAnalysisService physics formulas
- Use to verify calibration factor adjustments

**Development:**
- Use `check-mission-sync.js` to verify mission completion flow
- Use `check-database.js` to validate database state
- Use `clear-mission-maintenance-only.js` to reset test data

**Debugging:**
- Use `check-mission-sync.js` when mission history isn't displaying correctly
- Use `check-mission.js` to inspect specific mission data
- Use `check-database.js` to verify table structure

**Testing:**
- Run `clear-mission-maintenance-only.js` before mission workflow tests
- Use `init.js` for complete database reset between test suites

### Script Execution Order

For a clean database reset:
```bash
# 1. Reset entire database
node server/database/init.js

# 2. Verify database structure
node check-database.js

# 3. Test mission workflows
# ... perform mission operations ...

# 4. Verify mission history
node check-mission-sync.js
```

---

## Related Documentation

- `docs/DATABASE_RESET_GUIDE.md` - Comprehensive database maintenance guide
- `docs/COMPONENT_HEALTH_UPDATE_FIX.md` - Mission completion and data refresh flow
- `server/database/models/` - Sequelize model definitions
- `server/routes/missions.js` - Mission API endpoints

---

## Troubleshooting

### Mission History Not Showing

**Symptoms:**
- Vehicle mission history is empty
- Mission completion doesn't update vehicle page

**Solution:**
```bash
# 1. Check if mission history exists in database
node check-mission-sync.js

# 2. If empty, verify mission completion flow in SavedMissions.jsx
# 3. Check backend logs for mission update errors
# 4. Verify API authentication headers are present
```

### Database Connection Errors

**Symptoms:**
- "Error: SQLITE_CANTOPEN" or similar database errors

**Solution:**
```bash
# 1. Verify database file exists
ls -la server/database/fleet.db

# 2. If missing, initialize database
node server/database/init.js

# 3. Check file permissions
chmod 644 server/database/fleet.db
```

### JSON Parse Errors

**Symptoms:**
- "Parse error: Unexpected token" when running check-mission-sync.js

**Solution:**
```bash
# 1. Run the fix script
node server/database/fix-double-stringified-history.js

# 2. Verify fix worked
node check-mission-sync.js
```

---

## Future Enhancements

Potential improvements for utility scripts:

1. **Parameterized Vehicle ID**: Allow `check-mission-sync.js` to accept vehicle ID as command-line argument
2. **Batch Mission Verification**: Check mission history for all vehicles at once
3. **Mission History Export**: Export mission history to CSV or JSON file
4. **Database Health Check**: Comprehensive validation of all database constraints
5. **Performance Metrics**: Add timing information to script output

---

**Status:** ✅ Active - All scripts tested and working as of 2026-02-02
