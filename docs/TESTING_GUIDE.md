# FracAdapt Testing Guide

**Created:** February 2, 2026  
**Purpose:** Documentation for automated test scripts and testing procedures

---

## Overview

FracAdapt includes automated test scripts for validating backend functionality, particularly for the Service Due & Cumulative Wear implementation. These scripts provide non-destructive testing with clear output and automatic state restoration.

---

## Test Scripts

### Phase 1: Threshold Constants Test

**File:** `test-phase1.js`

**Purpose:** Validates the service due and lifespan alarm calculation methods in `terrainAnalysisService.js`

**What It Tests:**
- TM service wear threshold constants
- Component lifespan threshold constants (dual-threshold)
- `calculateServiceDueAlarm()` method
- `calculateLifespanAlarm()` method with triggeredBy logic

**How to Run:**
```bash
node test-phase1.js
```

**Expected Output:**
- 10 comprehensive test cases
- All tests should pass with ✅ indicators
- Validates alarm levels (0-3) and status messages
- Tests dual-threshold logic (wear % vs distance)

**Test Coverage:**
- Normal status (below thresholds)
- Caution/Recommended status (50-83% of threshold)
- Warning/Required status (83-95% of threshold)
- Critical status (above 95% of threshold)
- Dual-threshold triggeredBy logic

---

### Phase 3: Mission Completion Test

**File:** `test-phase3.js`

**Purpose:** Validates that mission completion correctly accumulates wear and distance in vehicle component health

**What It Tests:**
- Mission wear calculation (health decrease)
- `wearSinceService` accumulation
- `lifetimeWear` accumulation
- `totalDistanceTraveled` accumulation
- Database persistence of accumulated values

**How to Run:**
```bash
# Ensure server is stopped first
node test-phase3.js
```

**Test Flow:**
1. **Step 1:** Checks initial state of vehicle v1053
2. **Step 2:** Simulates mission completion (2% wear, 50 km distance)
3. **Step 3:** Verifies all accumulators increased correctly
4. **Step 4:** Restores initial state (non-destructive)

**Expected Output:**
```
🚀 Starting Phase 3 test...

========================================
PHASE 3 TEST: Mission Completion
========================================

Step 1: Checking initial state of vehicle v1053...

Initial State:
  Vehicle Health: 85
  Vehicle Mileage: 45000
  
  Engine Component:
    Health: 85
    wearSinceService: 5.2
    lifetimeWear: 32.8
    totalDistanceTraveled: 72420.50 km

========================================
Step 2: Simulating mission completion...
========================================

Mission Parameters:
  Mission Wear: 2 %
  Mission Distance: 50 km
  New Health: 83 %

✅ Mission completion simulated and saved

========================================
Step 3: Verifying changes...
========================================

After Mission:
  Engine Component:
    Health: 83 (expected: 83 )
    wearSinceService: 7.2 (expected: 7.2 )
    lifetimeWear: 34.8 (expected: 34.8 )
    totalDistanceTraveled: 72470.50 km (expected: 72470.50 km)

========================================
VERIFICATION RESULTS
========================================
Health updated: ✅
wearSinceService accumulated: ✅
lifetimeWear accumulated: ✅
totalDistanceTraveled accumulated: ✅

🎉 PHASE 3 TEST PASSED!

Mission completion correctly accumulates:
  ✅ Health decrease
  ✅ Wear since service
  ✅ Lifetime wear
  ✅ Total distance traveled

========================================
Step 4: Restoring initial state...
========================================

✅ Initial state restored
```

**Success Criteria:**
- All 4 verification checks pass (✅)
- Health decreases by mission wear amount
- wearSinceService increases by mission wear
- lifetimeWear increases by mission wear
- totalDistanceTraveled increases by mission distance
- Initial state successfully restored

**Non-Destructive Testing:**
- Test uses vehicle v1053 as test subject
- Records initial state before making changes
- Restores initial state after verification
- Safe to run multiple times without side effects

---

## Test Script Features

### Common Features Across All Test Scripts

1. **Clear Output:** Step-by-step progress with emoji indicators
2. **Comprehensive Verification:** Multiple assertion checks per test
3. **Error Handling:** Detailed error messages with stack traces
4. **Database Validation:** Fetches fresh data to verify persistence
5. **Exit Codes:** Returns 0 on success, 1 on failure (CI/CD friendly)

### Best Practices

- **Stop Server First:** Always stop the backend server before running database tests
- **Check Output:** Review console output for any warnings or errors
- **Run Sequentially:** Don't run multiple test scripts simultaneously
- **Verify Success:** Ensure all ✅ indicators appear before proceeding

---

## Integration with Implementation Phases

These test scripts are part of the incremental implementation strategy for Service Due & Cumulative Wear:

| Phase | Test Script | Purpose |
|-------|-------------|---------|
| Phase 1 | `test-phase1.js` | Validate threshold constants and alarm methods |
| Phase 2 | Manual verification | Check migration added new fields correctly |
| Phase 3 | `test-phase3.js` | Validate mission completion accumulation |
| Phase 4 | Manual API testing | Verify fleet endpoint returns alarms |
| Phase 5 | Manual API testing | Verify maintenance resets wearSinceService |
| Phase 6 | Manual API testing | Verify component replacement resets all |
| Phase 7 | `test-alarm-display.js` | Visual testing of frontend alarm displays |

---

## Troubleshooting

### Test Fails with "Vehicle not found"

**Problem:** Test script cannot find vehicle v1053 in database

**Solution:**
- Ensure database has been initialized: `node server/database/init.js`
- Check that vehicle v1053 exists in the database
- Verify database file exists at `server/database/fleet.db`

### Test Fails with "Cannot find module"

**Problem:** Node.js cannot locate required modules

**Solution:**
- Ensure you're in the project root directory
- Run `npm install` to install dependencies
- Check that `server/database/models/index.js` exists

### Database Locked Error

**Problem:** "Error: SQLITE_BUSY: database is locked"

**Solution:**
- Stop the backend server (Ctrl+C)
- Close any database browser tools
- Wait a few seconds and try again

### Test Passes But Changes Persist

**Problem:** Test script doesn't restore initial state

**Solution:**
- Check console output for "Step 4: Restoring initial state"
- If restoration failed, manually restore from backup:
  ```bash
  copy server\database\fleet.backup.db server\database\fleet.db
  ```

---

### Alarm Display Test

**File:** `test-alarm-display.js`

**Purpose:** Adds wear to a vehicle's components to trigger alarm displays in the frontend UI for visual testing

**What It Tests:**
- Service Due alarm display in VehicleCard.jsx
- Lifespan alarm display in VehicleCard.jsx
- Color-coded alarm badges (green, amber, orange, red)
- Alarm visibility in both grid and list views

**How to Run:**
```bash
# Ensure server is stopped first
node test-alarm-display.js
```

**What It Does:**
1. Finds the first vehicle in the database
2. Displays current component state
3. Adds wear to trigger various alarm levels:
   - **Suspension:** 12% wear → Level 1 (Caution)
   - **Brakes:** 22% wear → Level 2 (Required)
   - **Engine:** 14% wear → Level 1 (Recommended)
   - **Transmission:** 20% wear → Level 1 (Recommended)
4. Updates vehicle health and alert level
5. Saves changes to database

**Expected Output:**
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

**Manual Verification Steps:**
1. Run the test script
2. Start the backend server: `npm run server`
3. Start the frontend: `cd client && npm start`
4. Navigate to Fleet Health page
5. Find the modified vehicle (first in list)
6. Verify alarm badges appear in both grid and list views
7. Check color coding matches alarm levels:
   - Level 0 (Normal): Green
   - Level 1 (Caution/Recommended): Amber
   - Level 2 (Warning/Required): Orange
   - Level 3 (Critical): Red

**Important Notes:**
- **Destructive Test:** This script modifies database state and does NOT restore it
- Use this script only for visual testing of alarm displays
- To reset the vehicle, run database initialization: `node server/database/init.js`
- The script targets the first vehicle in the database (typically v1053)

**Use Cases:**
- Visual testing of Phase 7 frontend implementation
- Verifying alarm badge styling and color coding
- Testing responsive design in grid and list views
- Demonstrating alarm functionality to stakeholders

---

## Suspension Physics Model Test Suite

### Comprehensive Suspension Physics Test

**File:** `test-suspension-comprehensive.js`

**Purpose:** Validates the suspension physics model across the full spectrum of terrain conditions, distances, cargo weights, and component health states

**What It Tests:**
- **Terrain Roughness Spectrum:** 11 scenarios from smooth highways (roughness 5) to combat zones (roughness 90)
- **Distance Variation:** 3 scenarios testing 25km, 50km, 100km, and 200km missions
- **Cargo Weight Impact:** 3 scenarios testing empty (0.8x), full (1.2x), and overloaded (1.5x) vehicles
- **Component Health Degradation:** 3 scenarios testing new (100%), worn (70%), and critical (50%) components

**How to Run:**
```bash
node test-suspension-comprehensive.js
```

**Test Coverage:**

#### Test Suite 1: Terrain Roughness Spectrum (11 scenarios)
- **SMOOTH (0-20):** Perfect highways and well-maintained roads
  - Expected wear: 0.01-0.1% per 100km
  - Tests adaptive wavelength (λ=40m) and high-cycle fatigue
- **MODERATE (20-45):** Gravel roads with varying maintenance
  - Expected wear: 0.8-3.0% per 100km
  - Tests mixed stress patterns (λ=20m)
- **ROUGH (45-70):** Off-road trails and rocky paths
  - Expected wear: 2.5-4.5% per 100km
  - Tests low-cycle fatigue (λ=10m)
- **EXTREME (70+):** Boulder fields and combat zones
  - Expected wear: 4.0-5.0% per 100km
  - Tests severe impact loading (λ=5m)

#### Test Suite 2: Distance Variation (3 scenarios)
- 25km mission: 0.4-0.7% wear (moderate terrain)
- 50km mission: 0.8-1.3% wear (moderate terrain)
- 200km mission: 3.0-5.0% wear (moderate terrain)

#### Test Suite 3: Cargo Weight Variation (3 scenarios)
- Empty vehicle (0.8x): 1.3-2.0% wear
- Full load (1.2x): 1.8-3.0% wear
- Overloaded (1.5x): 2.2-3.8% wear

#### Test Suite 4: Component Health Variation (3 scenarios)
- New component (100%): 1.5-2.5% wear
- Worn component (70%): 1.5-2.5% wear
- Critical component (50%): 1.5-2.5% wear

**Expected Output:**
```
================================================================================
COMPREHENSIVE SUSPENSION PHYSICS MODEL TEST SUITE
================================================================================

═══════════════════════════════════════════════════════════════════════════════
TEST SUITE 1: TERRAIN ROUGHNESS SPECTRUM (11 scenarios)
═══════════════════════════════════════════════════════════════════════════════

✅ PASS SMOOTH 1: Perfect Paved Highway
   Roughness: 5 | Wear: 0.01% | Post-Health: 99.99%
   Brand new interstate, minimal roughness

✅ PASS MODERATE 2: Standard Gravel Road
   Roughness: 35 | Wear: 1.724% | Post-Health: 98.28%
   Typical gravel road, moderate roughness

✅ PASS EXTREME 2: Mountain Trail
   Roughness: 80 | Wear: 5.0% | Post-Health: 95.0%
   Extreme mountain trail, maximum roughness

═══════════════════════════════════════════════════════════════════════════════
TEST SUMMARY
═══════════════════════════════════════════════════════════════════════════════

Total Tests: 20
✅ Passed: 20
❌ Failed: 0
Success Rate: 100.0%

═══════════════════════════════════════════════════════════════════════════════
ANALYSIS BY TERRAIN TYPE
═══════════════════════════════════════════════════════════════════════════════

SMOOTH (0-20):
   Tests: 2 | Pass Rate: 100%
   Wear Range: 0.01% - 0.03%
   Average Wear: 0.02%

MODERATE (20-45):
   Tests: 3 | Pass Rate: 100%
   Wear Range: 0.85% - 2.45%
   Average Wear: 1.68%

ROUGH (45-70):
   Tests: 3 | Pass Rate: 100%
   Wear Range: 2.78% - 4.12%
   Average Wear: 3.35%

EXTREME (70+):
   Tests: 3 | Pass Rate: 100%
   Wear Range: 4.50% - 5.00%
   Average Wear: 4.83%
```

**Physics Parameters Validated:**
- **Adaptive Terrain Wavelength (λ):** 5m-40m based on roughness
- **Reference Stress (σ_ref):** 400,000-500,000 N based on terrain type
- **Fatigue Exponent (m):** 5-8 based on failure mode
- **Calibration Factors:** Terrain-specific tuning (0.08-13.0)
- **Stress Cycles:** Calculated from distance/wavelength
- **Stress Amplitude:** Derived from road amplitude and spring stiffness

**Success Criteria:**
- All 20 tests pass (100% success rate)
- Wear rates fall within expected ranges for each terrain type
- Smooth terrain shows minimal wear (0.01-0.1%)
- Moderate terrain shows realistic wear (1.0-2.5%)
- Rough terrain shows elevated wear (2.5-4.5%)
- Extreme terrain appropriately hits 5% cap
- Distance scaling is linear
- Cargo weight impact is proportional
- Component health doesn't affect wear rate calculation

**Scientific Validation:**
- Tests confirm adaptive wavelength implementation
- Validates terrain-specific calibration factors
- Verifies high-cycle vs low-cycle fatigue differentiation
- Confirms physics model properly differentiates terrain conditions

**Related Documentation:**
- `docs/SUSPENSION_TERRAIN_SPECIFIC_CALIBRATION.md` - Implementation details
- `Reports/33_PHYSICS_MODEL_CALIBRATION_ANALYSIS.md` - Analysis
- `Reports/34_PHYSICS_CALIBRATION_IMPLEMENTATION_PLAN.md` - Implementation plan

---

## Future Test Scripts

Additional test scripts planned for future phases:

- `test-phase4.js` - Fleet data endpoint alarm calculations
- `test-phase5.js` - Maintenance endpoint reset logic
- `test-phase6.js` - Component replacement endpoint
- `test-integration.js` - End-to-end integration tests
- `test-brake-physics.js` - Brake component physics validation
- `test-engine-physics.js` - Engine component physics validation
- `test-transmission-physics.js` - Transmission component physics validation

---

## Related Documentation

- **Implementation Spec:** `Reports/BACKEND_SERVICE_DUE_IMPLEMENTATION_SPEC.md`
- **Migration Guide:** `docs/MIGRATION_WEAR_ACCUMULATORS.md`
- **Database Reset Guide:** `docs/DATABASE_RESET_GUIDE.md`
- **Service Thresholds Config:** `server/config/serviceThresholds.json`

---

**Last Updated:** February 2, 2026  
**Status:** Active - Phase 1 and Phase 3 test scripts available
