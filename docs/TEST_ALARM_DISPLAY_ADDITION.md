# Test Script Addition: test-alarm-display.js

**Date:** February 2, 2026  
**File Created:** `test-alarm-display.js`  
**Purpose:** Visual testing utility for Phase 7 frontend alarm display implementation

---

## Overview

A new test script has been added to facilitate visual testing of the Service Due and Lifespan alarm displays in the frontend UI. This script adds realistic wear data to a vehicle's components to trigger various alarm levels, enabling developers and stakeholders to verify the alarm badge styling, color coding, and responsive design.

---

## What Changed

### New File Created

**File:** `test-alarm-display.js` (root directory)

**Purpose:** Adds wear to vehicle components to trigger alarm displays in VehicleCard.jsx

**Key Features:**
- Finds the first vehicle in the database
- Displays current component state (health, wear, distance)
- Adds wear to trigger multiple alarm levels:
  - **Suspension:** 12% wear → Level 1 (Caution)
  - **Brakes:** 22% wear → Level 2 (Required)
  - **Engine:** 14% wear → Level 1 (Recommended)
  - **Transmission:** 20% wear → Level 1 (Recommended)
- Updates vehicle health and alert level
- Provides clear console output with expected alarm levels

---

## Architecture Impact

### Data Flow

```
test-alarm-display.js
  ↓
Modifies Vehicle.componentHealth in database
  ↓
Backend calculates alarms (Phase 4 logic)
  ↓
GET /api/fleet/data returns serviceDueAlarms & lifespanAlarms
  ↓
Frontend VehicleCard.jsx displays alarm badges
  ↓
User sees color-coded alarms in grid/list views
```

### Integration Points

1. **Database Layer:** Directly modifies `Vehicle` model via Sequelize ORM
2. **Backend API:** Relies on Phase 4 alarm calculation logic in fleet endpoint
3. **Frontend Display:** Enables testing of VehicleCard.jsx alarm badges
4. **Testing Workflow:** Part of Phase 7 manual testing procedure

---

## Documentation Updates

### Files Updated

1. **docs/TESTING_GUIDE.md**
   - Added new "Alarm Display Test" section
   - Documented script usage, expected output, and manual verification steps
   - Updated "Integration with Implementation Phases" table to include Phase 7
   - Marked as destructive test (does NOT restore initial state)

2. **docs/PHASE_7_FRONTEND_IMPLEMENTATION.md**
   - Updated "Manual Testing Steps" to include test script usage
   - Added reference to test-alarm-display.js in "Related Documentation"
   - Integrated script into Phase 7 testing workflow

3. **docs/TEST_ALARM_DISPLAY_ADDITION.md** (this file)
   - Created comprehensive documentation for the new test script
   - Explains architecture impact and integration points
   - Provides usage instructions and troubleshooting

---

## Usage Instructions

### Prerequisites

- Backend server must be stopped (script accesses database directly)
- Database must be initialized with vehicles (`node server/database/init.js`)
- Node.js dependencies must be installed (`npm install`)

### Running the Script

```bash
# Stop the backend server first (Ctrl+C)
node test-alarm-display.js
```

### Expected Output

```
🔍 Finding first vehicle...
✅ Found vehicle: M1151A1 (ID: v1053)
   Current health: 85%

📊 Current component state:
   suspension:
     health: 100%
     wearSinceService: 0%
     lifetimeWear: 0%
     totalDistanceTraveled: 0.00 km

🔧 Adding wear to trigger alarms...

✅ Wear added successfully!
   New vehicle health: 83%
   Alert level: low

📊 New component state:
   suspension:
     health: 88%
     wearSinceService: 12%
     lifetimeWear: 35%
     totalDistanceTraveled: 80000.00 km

🎯 Expected Alarm Levels:
   Service Due Alarms:
     Suspension: Level 1 (Caution) - 12% wear at 10-15% threshold
     Brakes: Level 2 (Required) - 22% wear at 20-25% threshold
     Engine: Level 1 (Recommended) - 14% wear at 12-15% threshold
     Transmission: Level 1 (Recommended) - 20% wear at 19-24% threshold

   Lifespan Alarms:
     All components: Level 0 (Normal) - below 55-65% wear threshold
     Suspension: 53% of distance threshold (80k/150k km)
     Brakes: 60% of distance threshold (120k/200k km)

✅ Now refresh your browser to see the alarm cards!
   The vehicle should show colored alarm cards in both grid and list views.
```

### Manual Verification

1. Run the test script
2. Start the backend server: `npm run server`
3. Start the frontend: `cd client && npm start`
4. Navigate to Fleet Health page
5. Find the modified vehicle (first in list)
6. Verify alarm badges appear in both grid and list views
7. Check color coding:
   - Level 0 (Normal): Green
   - Level 1 (Caution/Recommended): Amber
   - Level 2 (Warning/Required): Orange
   - Level 3 (Critical): Red

---

## Important Notes

### Destructive Test

⚠️ **This script modifies database state and does NOT restore it automatically.**

- Use this script only for visual testing of alarm displays
- To reset the vehicle, run database initialization: `node server/database/init.js`
- The script targets the first vehicle in the database (typically v1053)
- Multiple runs will overwrite the same vehicle's data

### Comparison with Other Test Scripts

| Script | Type | Restoration | Purpose |
|--------|------|-------------|---------|
| `test-phase1.js` | Unit Test | N/A (no DB changes) | Validate alarm calculation methods |
| `test-phase3.js` | Integration Test | ✅ Automatic | Validate mission wear accumulation |
| `test-alarm-display.js` | Visual Test | ❌ Manual | Trigger alarm displays for UI testing |

---

## Troubleshooting

### "No vehicles found in database"

**Problem:** Script cannot find any vehicles

**Solution:**
- Initialize database: `node server/database/init.js`
- Verify database file exists: `server/database/fleet.db`

### "Cannot find module"

**Problem:** Node.js cannot locate required modules

**Solution:**
- Ensure you're in the project root directory
- Run `npm install` to install dependencies
- Check that `server/database/models/index.js` exists

### "Database is locked"

**Problem:** SQLite database is locked by another process

**Solution:**
- Stop the backend server (Ctrl+C)
- Close any database browser tools
- Wait a few seconds and try again

### Alarms not displaying in frontend

**Problem:** Ran script but alarms don't appear in UI

**Solution:**
- Verify backend server is running: `npm run server`
- Check browser console for errors
- Refresh the page (Ctrl+R or Cmd+R)
- Verify the vehicle ID matches the one modified by the script
- Check that Phase 4 alarm calculation logic is working: `GET /api/fleet/data`

---

## Related Files

### Test Scripts
- `test-phase1.js` - Threshold constants and alarm method tests
- `test-phase3.js` - Mission completion accumulation tests
- `test-phase4.js` - Fleet data endpoint alarm tests (planned)
- `test-phase5.js` - Maintenance endpoint reset tests (planned)
- `test-phase6.js` - Component replacement endpoint tests (planned)

### Frontend Components
- `client/src/components/VehicleCard.jsx` - Displays alarm badges
- `client/src/components/FleetHealth.jsx` - Fleet management table (pending alarm columns)

### Backend Implementation
- `server/routes/fleet.js` - Fleet data endpoint with alarm calculations
- `server/services/terrainAnalysisService.js` - Alarm calculation methods

### Documentation
- `docs/TESTING_GUIDE.md` - Comprehensive testing documentation
- `docs/PHASE_7_FRONTEND_IMPLEMENTATION.md` - Phase 7 implementation details
- `Reports/BACKEND_SERVICE_DUE_IMPLEMENTATION_SPEC.md` - Backend implementation spec

---

## Future Enhancements

### Potential Improvements

1. **Restore Initial State:** Add automatic state restoration like `test-phase3.js`
2. **Multiple Vehicles:** Support testing multiple vehicles with different alarm levels
3. **Configurable Wear:** Accept command-line arguments for custom wear values
4. **Alarm Level Presets:** Predefined presets for each alarm level (0-3)
5. **Integration Test:** Combine with automated browser testing (Playwright/Cypress)

### Example Enhancement

```javascript
// Future: Command-line arguments for custom wear
// Usage: node test-alarm-display.js --vehicle v1053 --alarm-level 3
const args = process.argv.slice(2);
const vehicleId = args.find(arg => arg.startsWith('--vehicle'))?.split('=')[1];
const alarmLevel = parseInt(args.find(arg => arg.startsWith('--alarm-level'))?.split('=')[1]);
```

---

## Changelog

| Date | Change | Author | Reason |
|------|--------|--------|--------|
| Feb 2, 2026 | Created test-alarm-display.js | System | Visual testing for Phase 7 alarm displays |
| Feb 2, 2026 | Updated TESTING_GUIDE.md | System | Documented new test script |
| Feb 2, 2026 | Updated PHASE_7_FRONTEND_IMPLEMENTATION.md | System | Integrated script into testing workflow |

---

**Last Updated:** February 2, 2026  
**Status:** Active - Ready for Phase 7 visual testing
