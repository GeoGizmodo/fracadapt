# API Changes - Phase 4: Service Due & Lifespan Alarms

**Date:** February 2, 2026  
**Endpoint Modified:** `GET /api/fleet/data`  
**Breaking Changes:** None (additive only)

---

## Summary

Phase 4 adds service due and lifespan alarm calculations to the fleet data endpoint. These alarms enable predictive maintenance tracking by monitoring:
1. **Service Due**: Wear accumulation since last service (maintenance cycle tracking)
2. **Component Lifespan**: Cumulative wear and distance traveled (replacement tracking)

---

## New Response Fields

### Added to Each Vehicle Object

```typescript
interface Vehicle {
  // ... existing fields ...
  
  // NEW in Phase 4
  serviceDueAlarms: {
    [componentName: string]: ServiceDueAlarm
  };
  worstServiceDueAlarm: number; // 0-3
  lifespanAlarms: {
    [componentName: string]: LifespanAlarm
  };
  worstLifespanAlarm: number; // 0-3
}

interface ServiceDueAlarm {
  alarmStatus: 'normal' | 'service_recommended' | 'service_required' | 'critical';
  alarmLevel: 0 | 1 | 2 | 3;
  wearPercentage: number;
  threshold: number;
  message: string;
}

interface LifespanAlarm {
  alarmStatus: 'normal' | 'caution' | 'warning' | 'critical';
  alarmLevel: 0 | 1 | 2 | 3;
  wearPercentage: number;
  distancePercentage: number;
  triggeredBy: 'wear' | 'distance';
  wearThreshold: number;
  distanceThreshold: number;
  message: string;
}
```

---

## Example Response

```json
{
  "countries": [
    {
      "id": "us",
      "name": "United States",
      "bases": [
        {
          "id": "b1",
          "name": "Fort Bragg",
          "vehicles": [
            {
              "id": "v1053",
              "brand": "Prime Mover",
              "type": "HMMWV",
              "model": "M1151A1",
              "health": 85,
              
              "serviceDueAlarms": {
                "suspension": {
                  "alarmStatus": "service_recommended",
                  "alarmLevel": 1,
                  "wearPercentage": 68.3,
                  "threshold": 10.0,
                  "message": "Service recommended: 68.3% of threshold"
                },
                "engine": {
                  "alarmStatus": "normal",
                  "alarmLevel": 0,
                  "wearPercentage": 42.1,
                  "threshold": 8.0,
                  "message": "Normal: 42.1% of threshold"
                },
                "brakes": { ... },
                "transmission": { ... }
              },
              "worstServiceDueAlarm": 1,
              
              "lifespanAlarms": {
                "suspension": {
                  "alarmStatus": "warning",
                  "alarmLevel": 2,
                  "wearPercentage": 70.8,
                  "distancePercentage": 93.3,
                  "triggeredBy": "distance",
                  "wearThreshold": 60.0,
                  "distanceThreshold": 150000,
                  "message": "Warning: 93.3% of distance threshold (limiting factor)"
                },
                "engine": {
                  "alarmStatus": "caution",
                  "alarmLevel": 1,
                  "wearPercentage": 54.2,
                  "distancePercentage": 48.7,
                  "triggeredBy": "wear",
                  "wearThreshold": 80.0,
                  "distanceThreshold": 200000,
                  "message": "Caution: 54.2% of wear threshold (limiting factor)"
                },
                "brakes": { ... },
                "transmission": { ... }
              },
              "worstLifespanAlarm": 2
            }
          ]
        }
      ]
    }
  ]
}
```

---

## Alarm Level Definitions

| Level | Status | Color | Threshold Range | Action Required |
|-------|--------|-------|-----------------|-----------------|
| 0 | Normal | Green | < 50% | None |
| 1 | Caution/Recommended | Yellow | 50-83% | Schedule maintenance |
| 2 | Warning/Required | Orange | 83-95% | Maintenance required soon |
| 3 | Critical | Red (pulsing) | > 95% | Immediate action required |

---

## Dual-Threshold Logic (Lifespan Alarms)

Lifespan alarms use **dual-threshold logic** to track component end-of-life:

1. **Wear Percentage**: `lifetimeWear / wearThreshold * 100`
2. **Distance Percentage**: `totalDistanceTraveled / distanceThreshold * 100`
3. **Alarm Level**: Based on **whichever percentage is higher**
4. **Triggered By**: Indicates which threshold is the limiting factor

### Example Calculation

```javascript
// HMMWV Suspension
lifetimeWear = 42.5%
totalDistance = 140,000 km

wearThreshold = 60%
distanceThreshold = 150,000 km

wearPercentage = 42.5 / 60 * 100 = 70.8%
distancePercentage = 140000 / 150000 * 100 = 93.3%

// Distance is higher (93.3% > 70.8%)
alarmLevel = 2 (Warning, 83-95% range)
triggeredBy = "distance"
message = "Warning: 93.3% of distance threshold (limiting factor)"
```

---

## Frontend Integration

### Fetching Alarm Data

```javascript
// Fetch fleet data with alarms
const response = await fetch('http://localhost:5005/api/fleet/data', {
  headers: {
    'X-API-Key': 'demo_key_fracadapt_phase1_2024'
  }
});

const data = await response.json();
const vehicle = data.countries[0].bases[0].vehicles[0];

// Access service due alarms
console.log('Service Due:', vehicle.serviceDueAlarms);
console.log('Worst Service Due Level:', vehicle.worstServiceDueAlarm);

// Access lifespan alarms
console.log('Lifespan:', vehicle.lifespanAlarms);
console.log('Worst Lifespan Level:', vehicle.worstLifespanAlarm);
console.log('Limiting Factor:', vehicle.lifespanAlarms.suspension.triggeredBy);
```

### Display Example

```jsx
// Service Due Alarm Display
<div className={`alarm-badge alarm-level-${vehicle.worstServiceDueAlarm}`}>
  {vehicle.serviceDueAlarms.suspension.alarmStatus}
</div>

// Lifespan Alarm with Triggered By Indicator
<div className="lifespan-alarm">
  <span className={`alarm-level-${vehicle.worstLifespanAlarm}`}>
    {vehicle.lifespanAlarms.suspension.alarmStatus}
  </span>
  {vehicle.lifespanAlarms.suspension.triggeredBy === 'distance' && (
    <span className="triggered-by">⚠️ Distance</span>
  )}
  {vehicle.lifespanAlarms.suspension.triggeredBy === 'wear' && (
    <span className="triggered-by">⚠️ Wear</span>
  )}
</div>
```

---

## Performance Considerations

- **Response Size Increase**: ~200-300 bytes per vehicle
- **Calculation Overhead**: Minimal (simple arithmetic operations)
- **Database Impact**: None (calculations use existing `componentHealth` data)
- **Caching**: No caching needed (calculations are fast)

---

## Backward Compatibility

✅ **Fully Backward Compatible**
- All changes are additive (new fields only)
- Existing fields unchanged
- Frontend can safely ignore new fields if not ready
- No breaking changes to existing API contracts

---

## Related Documentation

- **Implementation Spec**: `Reports/BACKEND_SERVICE_DUE_IMPLEMENTATION_SPEC.md`
- **Phase 4 Completion**: `docs/PHASE_4_COMPLETION.md`
- **Testing Guide**: `docs/TESTING_GUIDE.md`
- **Service Thresholds**: `server/config/serviceThresholds.json`

---

## Next Phase

**Phase 5: Maintenance Endpoint**
- Reset `wearSinceService` when maintenance performed
- Preserve `lifetimeWear` and `totalDistanceTraveled`
- See implementation spec for details


---

## Phase 7 Frontend Integration - Implementation Update

**Date:** February 2, 2026  
**Component Modified:** `client/src/components/VehicleCard.jsx`  
**Status:** Partial implementation complete

### Frontend Changes

#### VehicleCard.jsx Updates

**New Helper Functions:**

```javascript
// Alarm color mapping (0-3 levels)
const getAlarmColor = (alarmLevel) => {
  switch (alarmLevel) {
    case 3: return 'text-red-500 border-red-500 bg-red-500/10'; // Critical
    case 2: return 'text-orange-500 border-orange-500 bg-orange-500/10'; // Warning
    case 1: return 'text-amber-500 border-amber-500 bg-amber-500/10'; // Caution
    default: return 'text-green-500 border-green-500 bg-green-500/10'; // Normal
  }
};

// Calculate worst service due alarm across components
const getWorstServiceDueAlarm = () => {
  if (!vehicle.serviceDueAlarms) return { level: 0, status: 'normal', components: [] };
  
  const alarms = Object.entries(vehicle.serviceDueAlarms).map(([name, alarm]) => ({
    name,
    ...alarm
  }));
  
  const worstLevel = Math.max(...alarms.map(a => a.alarmLevel));
  const worstAlarms = alarms.filter(a => a.alarmLevel === worstLevel);
  
  return {
    level: worstLevel,
    status: worstAlarms[0]?.alarmStatus || 'normal',
    components: worstAlarms
  };
};

// Calculate worst lifespan alarm across components
const getWorstLifespanAlarm = () => {
  if (!vehicle.lifespanAlarms) return { level: 0, status: 'normal', components: [] };
  
  const alarms = Object.entries(vehicle.lifespanAlarms).map(([name, alarm]) => ({
    name,
    ...alarm
  }));
  
  const worstLevel = Math.max(...alarms.map(a => a.alarmLevel));
  const worstAlarms = alarms.filter(a => a.alarmLevel === worstLevel);
  
  return {
    level: worstLevel,
    status: worstAlarms[0]?.alarmStatus || 'normal',
    components: worstAlarms
  };
};
```

**UI Implementation:**

**Grid View (Vehicle Cards):**
```jsx
{/* Service Due and Cumulative Wear Alarms */}
{(vehicle.serviceDueAlarms || vehicle.lifespanAlarms) && (
  <div className="grid grid-cols-2 gap-2">
    {/* Service Due Alarm */}
    {vehicle.serviceDueAlarms && (
      <div className={`rounded-lg p-2 border ${getAlarmColor(serviceDueAlarm.level)}`}>
        <div className="flex items-center gap-1 mb-1">
          <Clock size={12} />
          <p className="text-xs font-medium">Service Due</p>
        </div>
        <p className="text-xs font-semibold capitalize">
          {serviceDueAlarm.status.replace('_', ' ')}
        </p>
        {serviceDueAlarm.components.length > 0 && (
          <p className="text-xs mt-1 opacity-80">
            {serviceDueAlarm.components.map(c => c.name).join(', ')}
          </p>
        )}
      </div>
    )}

    {/* Cumulative Wear Alarm */}
    {vehicle.lifespanAlarms && (
      <div className={`rounded-lg p-2 border ${getAlarmColor(lifespanAlarm.level)}`}>
        <div className="flex items-center gap-1 mb-1">
          <AlertCircle size={12} />
          <p className="text-xs font-medium">Lifespan</p>
        </div>
        <p className="text-xs font-semibold capitalize">{lifespanAlarm.status}</p>
        {lifespanAlarm.components.length > 0 && lifespanAlarm.components[0].triggeredBy && (
          <p className="text-xs mt-1 opacity-80">
            ⚠️ {lifespanAlarm.components[0].triggeredBy}
          </p>
        )}
      </div>
    )}
  </div>
)}
```

**List View (Vehicle Rows):**
```jsx
{/* Service Due Alarm */}
{vehicle.serviceDueAlarms && serviceDueAlarm.level > 0 && (
  <div className={`px-3 py-2 rounded-lg border ${getAlarmColor(serviceDueAlarm.level)}`}>
    <div className="flex items-center gap-2">
      <Clock size={14} />
      <div>
        <p className="text-xs font-medium">Service Due</p>
        <p className="text-xs font-semibold capitalize">
          {serviceDueAlarm.status.replace('_', ' ')}
        </p>
      </div>
    </div>
  </div>
)}

{/* Lifespan Alarm */}
{vehicle.lifespanAlarms && lifespanAlarm.level > 0 && (
  <div className={`px-3 py-2 rounded-lg border ${getAlarmColor(lifespanAlarm.level)}`}>
    <div className="flex items-center gap-2">
      <AlertCircle size={14} />
      <div>
        <p className="text-xs font-medium">Lifespan</p>
        <p className="text-xs font-semibold capitalize">
          {lifespanAlarm.status}
          {lifespanAlarm.components[0]?.triggeredBy && 
            ` (${lifespanAlarm.components[0].triggeredBy})`}
        </p>
      </div>
    </div>
  </div>
)}
```

### Visual Design

**Color Scheme:**
- **Critical (Level 3)**: Red (`text-red-500`, `border-red-500`, `bg-red-500/10`)
- **Warning (Level 2)**: Orange (`text-orange-500`, `border-orange-500`, `bg-orange-500/10`)
- **Caution (Level 1)**: Amber (`text-amber-500`, `border-amber-500`, `bg-amber-500/10`)
- **Normal (Level 0)**: Green (`text-green-500`, `border-green-500`, `bg-green-500/10`)

**Icons:**
- Service Due: Clock icon (from lucide-react)
- Lifespan: AlertCircle icon (from lucide-react)

**Layout:**
- Grid view: 2-column grid at bottom of card
- List view: Inline badges in metrics section
- Only displays when alarm data exists
- Graceful degradation if API data missing

### Remaining Frontend Work

**FleetHealth.jsx** (not yet implemented):
- Add "Service Due" column to fleet table
- Add "Cumulative Wear" column to fleet table
- Component-level breakdown in tooltips/expandable rows
- Dual-threshold display (wear % and distance)
- Sortable and filterable by alarm level

### Testing Recommendations

1. **Visual Testing:**
   - Verify alarm badges display correctly in grid view
   - Verify alarm badges display correctly in list view
   - Test all 4 alarm levels (0-3) with different colors
   - Verify triggeredBy indicator shows correctly

2. **Data Testing:**
   - Test with vehicles that have alarm data
   - Test with vehicles missing alarm data (graceful degradation)
   - Test with mixed alarm levels across components
   - Verify component names display correctly

3. **Theme Testing:**
   - Test in light mode
   - Test in dark mode
   - Verify color contrast meets accessibility standards

4. **Responsive Testing:**
   - Test on desktop (grid and list views)
   - Test on tablet
   - Test on mobile

### Browser Compatibility

- Modern browsers with CSS Grid support
- Tailwind CSS 3.4.0 utilities
- React 19.2.0 functional components
- Lucide React icons

