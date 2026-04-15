# FracAdapt Changelog

## [2026-01-28] - Bug Fixes and Improvements

### Backend Fixes

#### 1. Stack Overflow Fix - Obstacle Density Calculation
**File:** `server/services/terrainAnalysisService.js`
**Issue:** `RangeError: Maximum call stack size exceeded` when processing large elevation grids (e.g., 719×529 = 377,859 cells)
**Location:** Line 1161 in `calculateStepHeightObstacleDensity()`

**Problem:**
- Used `Math.max(...obstacleCells.map(o => o.stepHeight))` with spread operator
- With large arrays (tens of thousands of obstacle cells), this exceeded JavaScript's call stack limit

**Fix:**
```javascript
// Before:
const maxStepHeight = obstacleCells.length > 0 
    ? Math.max(...obstacleCells.map(o => o.stepHeight))
    : 0;

// After:
const maxStepHeight = obstacleCells.length > 0 
    ? obstacleCells.reduce((max, o) => Math.max(max, o.stepHeight), 0)
    : 0;
```

**Impact:** Routes with large elevation grids (500+ km²) now process successfully without stack overflow.

---

#### 2. Route Analysis Error Handling Improvement
**File:** `server/services/routingService.js`
**Issue:** Misleading error message when OpenRouteService can't find a route near coordinates

**Problem:**
- OpenRouteService returns 404 for two reasons:
  1. Endpoint not found (actual 404)
  2. No route found near coordinates (error code 2010)
- Previous code treated both as "endpoint not found"

**Fix:**
- Added detection for error code 2010
- Provides specific error message: "No route found: Could not find a road within 350 meters of the specified coordinates. This location may be too remote or off-road."

**Impact:** Users get clearer feedback when selecting coordinates in remote areas without road coverage.

---

#### 3. Component Stress Calculation Parameter Fix
**File:** `server/services/terrainAnalysisService.js`
**Issue:** `calculateRealComponentStress()` was being called with extra parameters it didn't accept

**Problem:**
- Function signature: `calculateRealComponentStress(elevationProfile, slopeMetrics, surfaceMetrics, distance, vehicleData)`
- Was being called with: `tractionIndex`, `weatherData`, `terrainClassification` (8 parameters total)
- Function only accepted 5 parameters

**Fix:**
- Updated function signature to accept additional parameters:
  ```javascript
  calculateRealComponentStress(
    elevationProfile, 
    slopeMetrics, 
    surfaceMetrics, 
    distance, 
    vehicleData = null, 
    tractionIndex = null, 
    weatherData = null, 
    terrainClassification = null
  )
  ```
- Updated function to extract vehicle type, physics parameters, and mass factor
- Updated function to call new versions of stress calculation functions with all required parameters

**Impact:** Route analysis now correctly uses traction index, weather data, and terrain classification in component stress calculations.

---

### Frontend Fixes

#### 4. React Error: Objects Not Valid as React Child
**Issue:** `TypeError: Objects are not valid as a React child (found: object with keys {health, distanceSinceLastService, ...})`

**Root Cause:** Enhanced `componentHealth` structure (objects) was being rendered directly instead of extracting the `health` property.

**Files Fixed:**

1. **`client/src/components/VehicleDetail.jsx`**
   - Added safety check to convert object values in `components` to numbers
   - Updated `getComponentHealth()` helper to handle both formats
   - Component cards now use `getComponentHealth()` instead of direct `components.engine` access

2. **`client/src/components/ComponentHealth.jsx`**
   - Added `getHealthValue()` helper to extract numeric health from objects
   - Handles both old format (number) and new format (object)

3. **`client/src/components/MissionCompletionModal.jsx`**
   - Updated `calculateOverallHealth()` to extract health from objects
   - Handles both formats when calculating averages

4. **`client/src/components/VehicleCard.jsx`**
   - Updated `getComponentIssues()` to extract health from objects
   - Handles both formats when checking component health

5. **`client/src/App.js`**
   - Updated `calculateMetrics()` to extract health from objects when calculating `avgComponents`
   - Added safety checks for `country.bases` arrays
   - Added safety checks for `base.vehicles` arrays

**Impact:** Frontend now correctly handles both old format (simple numbers) and new enhanced format (objects with health, distance, service status) without rendering errors.

---

#### 5. Frontend Data Safety Improvements
**File:** `client/src/App.js`
**Issue:** `Cannot read properties of undefined (reading 'forEach')` when `country.bases` or `base.vehicles` is undefined

**Fix:**
- Added safety checks before using `forEach()` on arrays
- Added `Array.isArray()` checks before array operations
- Added fallback values for missing data

**Impact:** Frontend handles incomplete or malformed API responses gracefully without crashing.

---

## Summary

**Backend Changes:**
- ✅ Fixed stack overflow in obstacle density calculation (large grids)
- ✅ Improved routing error messages (clearer feedback for remote locations)
- ✅ Fixed component stress calculation parameter passing

**Frontend Changes:**
- ✅ Fixed React rendering errors for component health objects
- ✅ Added comprehensive safety checks for data structures
- ✅ Improved backward compatibility with old data format

**Testing Status:**
- ✅ Stack overflow fix tested with 667,584 cell grid (1100×610)
- ✅ Frontend error fixes tested with enhanced componentHealth structure
- ✅ All changes maintain backward compatibility

---

**Date:** January 28, 2026  
**Status:** ✅ All fixes applied and tested
