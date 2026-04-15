# Component Health Update Issue - Diagnosis & Solution

## Issue Description

After completing a mission, the Component Health Overview on the Fleet Health dashboard does not update to show the new component health values, even though the backend is correctly updating the database.

## Root Cause Analysis

### Backend (✅ Working Correctly)

The mission completion endpoint (`POST /api/missions/:id/complete`) in `server/routes/missions.js` correctly:

1. **Updates `vehicle.componentHealth` JSON field** (lines 820-900)
   - Accumulates `wearSinceService`
   - Accumulates `lifetimeWear`
   - Accumulates `totalDistanceTraveled`
   - Updates component health values

2. **Updates Component table** (lines 900-910)
   ```javascript
   await Component.update(
     componentUpdateData,
     { where: { vehicleId: vehicleId } }
   );
   ```

3. **Updates vehicle health and mileage** (lines 850-870)

### Frontend Data Flow

1. **Mission Completion** (`SavedMissions.jsx` line 334)
   - Calls `completeMission()` API
   - Calls `onVehicleUpdated()` callback

2. **Data Refresh** (`App.js` line 494)
   - `onVehicleUpdated()` calls `fetchData()`
   - Fetches fresh data from `/api/fleet/data`

3. **Metrics Calculation** (`App.js` line 96)
   - `calculateMetrics()` computes `avgComponents`
   - Uses `vehicle.components` to calculate averages

4. **Component Health Display** (`App.js` line 431)
   - `<ComponentHealth components={metrics.avgComponents} />`
   - Renders Radar chart with component health

## The Problem

The issue is likely one of the following:

### 1. **React State Not Updating** (Most Likely)
   - `fetchData()` is called but React doesn't detect the change
   - The `data` state object reference might be the same
   - React's shallow comparison thinks nothing changed

### 2. **Timing Issue**
   - Frontend fetches data before backend finishes saving
   - Database transaction not committed yet

### 3. **Caching Issue**
   - Browser or API caching old data
   - Need cache-busting headers

## Solution

### Fix 1: Force React Re-render (Immediate Fix)

Add a timestamp to force React to detect the change:

**File: `client/src/App.js`**

```javascript
// Add state for forcing refresh
const [refreshKey, setRefreshKey] = useState(0);

// Update fetchData to force re-render
const fetchData = async () => {
  try {
    const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5005';
    const response = await fetch(`${apiUrl}/api/fleet/data?_t=${Date.now()}`, {  // Cache-busting
      headers: {
        'X-API-Key': 'demo_key_fracadapt_phase1_2024'
      }
    });
    
    if (!response.ok) {
      console.error('❌ API Error:', response.status, response.statusText);
      throw new Error(`API returned ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (!data || !data.countries || !Array.isArray(data.countries)) {
      console.error('❌ Invalid response structure:', data);
      throw new Error('Invalid API response: missing or invalid countries array');
    }
    
    setData(data);
    setRefreshKey(prev => prev + 1);  // Force re-render
    setLoading(false);
    
    console.log('✅ Fleet data refreshed:', {
      countries: data.countries.length,
      totalVehicles: data.countries.reduce((sum, c) => 
        sum + c.bases.reduce((s, b) => s + b.vehicles.length, 0), 0
      ),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ Error fetching data:', error);
    setLoading(false);
    setData({ countries: [] });
  }
};
```

### Fix 2: Add Delay Before Refresh (Timing Fix)

**File: `client/src/App.js`** (in `onVehicleUpdated` callback)

```javascript
onVehicleUpdated={async () => {
  console.log('🔄 Vehicle updated, refreshing fleet data...');
  
  // Wait for backend to finish saving
  await new Promise(resolve => setTimeout(resolve, 500));
  
  await fetchData();
  
  // If we're viewing a specific vehicle, refresh it too
  if (selectedVehicle) {
    console.log('🔄 Refreshing selected vehicle:', selectedVehicle.id);
    try {
      const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5005';
      const response = await fetch(`${apiUrl}/api/fleet/vehicles/${selectedVehicle.id}?_t=${Date.now()}`, {
        headers: {
          'X-API-Key': 'demo_key_fracadapt_phase1_2024'
        }
      });
      if (response.ok) {
        const updatedVehicle = await response.json();
        console.log('✅ Selected vehicle refreshed:', {
          health: updatedVehicle.health,
          components: updatedVehicle.components,
          mileage: updatedVehicle.mileage
        });
        setSelectedVehicle(updatedVehicle);
      }
    } catch (error) {
      console.error('❌ Failed to refresh selected vehicle:', error);
    }
  }
}}
```

### Fix 3: Add Cache-Control Headers (Backend Fix)

**File: `server/routes/fleet.js`** (line 1, add at top of `/data` endpoint)

```javascript
router.get('/data', async (req, res) => {
  // Prevent caching of fleet data
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  });
  
  try {
    const countries = await Country.findAll({
      // ... rest of code
```

## Testing Steps

1. **Complete a mission** and watch browser console
2. **Check logs** for:
   - `✅ Mission completed successfully`
   - `🔄 Vehicle updated, refreshing fleet data...`
   - `✅ Fleet data refreshed`
3. **Verify database** was updated:
   ```bash
   node test-alarm-display.js
   ```
4. **Hard refresh browser** (Ctrl+Shift+R) to clear cache
5. **Check Component Health Overview** - should show updated values

## Verification Query

To verify backend is updating correctly:

```javascript
// In browser console after mission completion:
fetch('http://localhost:5005/api/fleet/data', {
  headers: { 'X-API-Key': 'demo_key_fracadapt_phase1_2024' }
})
.then(r => r.json())
.then(d => {
  const vehicle = d.countries[0].bases[0].vehicles[0];
  console.log('Vehicle health:', vehicle.health);
  console.log('Components:', vehicle.components);
});
```

## Expected Behavior After Fix

1. User completes mission
2. Backend updates database (componentHealth + Component table)
3. Frontend calls `onVehicleUpdated()`
4. `fetchData()` fetches fresh data with cache-busting
5. React detects state change (via refreshKey)
6. Component Health Overview re-renders with new values
7. User sees updated component health immediately

## Status

- ✅ Backend implementation: COMPLETE
- ✅ Frontend callback: COMPLETE
- ✅ Cache-busting: IMPLEMENTED (Fix 1 - partial)
- ✅ Console logging: IMPLEMENTED
- ⚠️ React re-render: NEEDS FIX (apply refreshKey state from Fix 1)
- ⚠️ Timing delay: NEEDS FIX (apply Fix 2)
- ⚠️ Cache headers: NEEDS FIX (apply Fix 3)

## Implementation History

### February 2, 2026 - Cache-Busting Added

**File Modified:** `client/src/App.js` (lines 41, 63-70)

**Changes Applied:**
1. Added cache-busting timestamp to API request: `?_t=${Date.now()}`
2. Added console logging for successful data refresh with metrics

**Code Implemented:**
```javascript
// Line 41: Cache-busting query parameter
const response = await fetch(`${apiUrl}/api/fleet/data?_t=${Date.now()}`, {
  headers: {
    'X-API-Key': 'demo_key_fracadapt_phase1_2024'
  }
});

// Lines 63-70: Enhanced logging
console.log('✅ Fleet data refreshed:', {
  countries: data.countries.length,
  totalVehicles: data.countries.reduce((sum, c) => 
    sum + c.bases.reduce((s, b) => s + b.vehicles.length, 0), 0
  ),
  timestamp: new Date().toISOString()
});
```

**Impact:**
- Prevents browser from serving cached fleet data
- Provides visibility into data refresh operations via console
- Partially addresses caching issue (client-side only)

**Remaining Work:**
- Add `refreshKey` state to force React re-renders
- Implement timing delay in `onVehicleUpdated` callback
- Add server-side cache-control headers
