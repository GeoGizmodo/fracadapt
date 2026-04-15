# Vehicle Health Auto-Sync System

## Overview

The FracAdapt system automatically synchronizes the overall vehicle health with component health values. Whenever component health changes (through missions, maintenance, or manual updates), the vehicle's overall health and alert level are automatically recalculated.

## How It Works

### Architecture

```
Component Health Update
    ↓
Vehicle Model beforeUpdate Hook (Automatic)
    ↓
Calculate Average Health from Components
    ↓
Update vehicle.health
    ↓
Calculate Alert Level
    ↓
Update vehicle.alertLevel
    ↓
Save to Database
```

### Calculation Logic

**Overall Health:**
```javascript
avgHealth = Math.round((engine + suspension + brakes + transmission) / 4)
```

**Alert Level:**
```javascript
minComponent = Math.min(engine, suspension, brakes, transmission)

if (minComponent < 50 || avgHealth < 60) {
  alertLevel = 'high'
} else if (minComponent < 70 || avgHealth < 75) {
  alertLevel = 'medium'
} else {
  alertLevel = 'low'
}
```

## Implementation Details

### Vehicle Model Hook

Location: `server/database/models/Vehicle.js`

The `beforeUpdate` hook automatically triggers when `componentHealth` changes:

```javascript
beforeUpdate: (vehicle, options) => {
  if (vehicle.changed('componentHealth')) {
    // Parse componentHealth if string
    let componentHealth = vehicle.componentHealth;
    if (typeof componentHealth === 'string') {
      componentHealth = JSON.parse(componentHealth);
    }
    
    // Calculate average from components
    const healthValues = [
      componentHealth.engine.health,
      componentHealth.suspension.health,
      componentHealth.brakes.health,
      componentHealth.transmission.health
    ];
    
    const avgHealth = Math.round(healthValues.reduce((sum, val) => sum + val, 0) / 4);
    const minComponent = Math.min(...healthValues);
    
    // Update overall health
    vehicle.health = avgHealth;
    
    // Update alert level
    if (minComponent < 50 || avgHealth < 60) {
      vehicle.alertLevel = 'high';
    } else if (minComponent < 70 || avgHealth < 75) {
      vehicle.alertLevel = 'medium';
    } else {
      vehicle.alertLevel = 'low';
    }
  }
}
```

## When Auto-Sync Triggers

The auto-sync triggers automatically in these scenarios:

### 1. Mission Completion
When a mission is completed, component health is updated with predicted wear:
```javascript
// missions.js - Complete mission endpoint
await vehicle.update({
  componentHealth: updatedComponentHealth,
  mileage: newMileage
});
// ✅ Auto-sync triggers here
```

### 2. Maintenance Records
When maintenance is performed and component health is restored:
```javascript
// fleet.js - Maintenance endpoint
await vehicle.update({
  componentHealth: updatedComponentHealth,
  lastMaintenance: new Date()
});
// ✅ Auto-sync triggers here
```

### 3. Manual Updates
When component health is manually updated via API:
```javascript
// Any endpoint that updates componentHealth
await vehicle.update({
  componentHealth: newComponentHealth
});
// ✅ Auto-sync triggers here
```

## Benefits

1. **Consistency**: Overall health always matches component average
2. **Automatic**: No manual calculation needed in endpoints
3. **Real-time**: Updates happen immediately on any component change
4. **Reliable**: Single source of truth in the model hook
5. **Maintainable**: Logic centralized in one place

## Testing

### Manual Sync Script
If you need to manually sync all vehicles (e.g., after data migration):

```bash
node sync-all-vehicle-health.js
```

### Test Auto-Sync
To verify auto-sync is working:

```bash
node test-auto-sync.js
```

### Check Sync Status
To check if any vehicles are out of sync:

```bash
node check-health-sync.js
```

## Component Health Structure

Each component in `componentHealth` has this structure:

```javascript
{
  engine: {
    health: 99,                      // 0-100%
    distanceSinceLastService: 0,     // km
    lastServiceDate: null,           // Date or null
    lastServiceMileage: 0,           // miles
    serviceStatus: 'normal',         // 'normal', 'due', 'overdue'
    serviceLevel: null,              // null, 'A', 'B', 'C'
    wearSinceService: 0,             // % wear since last service
    lifetimeWear: 0,                 // % cumulative wear
    totalDistanceTraveled: 0         // km total distance
  },
  suspension: { ... },
  brakes: { ... },
  transmission: { ... }
}
```

## Alert Level Thresholds

| Alert Level | Condition |
|-------------|-----------|
| **High** | Any component < 50% OR average < 60% |
| **Medium** | Any component < 70% OR average < 75% |
| **Low** | All components ≥ 70% AND average ≥ 75% |

## Backward Compatibility

The system maintains backward compatibility with the old `components` field:

```javascript
// Old format (deprecated but still supported)
vehicle.components = {
  engine: 99,
  suspension: 99,
  brakes: 100,
  transmission: 100
}

// New format (current)
vehicle.componentHealth = {
  engine: { health: 99, ... },
  suspension: { health: 99, ... },
  brakes: { health: 100, ... },
  transmission: { health: 100, ... }
}
```

The `afterFind` hook automatically creates the `components` field from `componentHealth` for backward compatibility.

## Troubleshooting

### Vehicle health not updating?

1. Check if `componentHealth` is being updated (not just `components`)
2. Verify the update is using `vehicle.update()` not direct SQL
3. Check server logs for "Auto-synced" messages
4. Run `node check-health-sync.js` to identify out-of-sync vehicles

### Double-stringified JSON error?

If you see character-by-character JSON in logs:
```bash
node fix-double-stringified-componentHealth.js
```

### All vehicles out of sync?

Run the manual sync script:
```bash
node sync-all-vehicle-health.js
```

## Related Files

- `server/database/models/Vehicle.js` - Model with auto-sync hooks
- `server/routes/missions.js` - Mission completion updates
- `server/routes/fleet.js` - Maintenance updates
- `sync-all-vehicle-health.js` - Manual sync script
- `check-health-sync.js` - Verification script
- `test-auto-sync.js` - Test script

## Change Log

| Date | Change |
|------|--------|
| 2026-02-03 | Implemented auto-sync with beforeUpdate hook |
| 2026-02-03 | Fixed afterFind hook to properly parse JSON |
| 2026-02-03 | Synced all 25 vehicles to correct health values |
