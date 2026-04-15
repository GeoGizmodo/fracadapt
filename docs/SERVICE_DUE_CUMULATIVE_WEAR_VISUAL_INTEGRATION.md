# Service Due & Cumulative Wear - Visual Graph Integration Plan

**Created:** February 3, 2026  
**Purpose:** Add visual graphs to Vehicle Dashboard for Service Due and Cumulative Wear tracking  
**Status:** 📋 **READY FOR IMPLEMENTATION**

---

## Overview

Add **two visual progress bar graphs** to the Vehicle Detail page showing:
1. **Service Due Progress** - Tracks wear since last maintenance (resets on service)
2. **Cumulative Wear Progress** - Tracks lifetime component wear (never resets)

---

## Visual Design

### Location
**Vehicle Detail Page** (`VehicleDetail.jsx`) - Replace the removed Maintenance Schedule card

### Layout - Minimal & Compact Design
```
┌─────────────────────────────────────────────────────────────┐
│  Alert Status Card          Component Health Chart          │
│  (existing)                 (existing)                       │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│  📊 Service Due & Component Wear                             │
│                                                              │
│  🔧 Service Due (Maintenance Cycle)                          │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ Eng  [████████░░░░] 8.2/15%  ⚠️  Sus [██████░░░░] 6.1/15% ✅│
│  │ Brk  [███░░░░░░░░] 3.2/25%  ✅  Trn [█████████░] 18.5/24% 🔶│
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  📈 Cumulative Wear (Component Lifespan)                     │
│  ┌────────────────────────────────────────────────────────┐ │
│  │ Eng  [███████░░░] 42.5/55% ⚠️  128k/300k km              │
│  │ Sus  [████████░░] 48.2/60% ⚠️  140k/150k km ⚠️ (limit)   │
│  │ Brk  [█████░░░░░] 28.1/65% ✅  95k/200k km               │
│  │ Trn  [██████░░░░] 35.8/60% ✅  110k/250k km              │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘

Key Design Features:
• 2x2 grid layout for Service Due (saves vertical space)
• Single line per component for Cumulative Wear
• Abbreviated labels (Eng/Sus/Brk/Trn)
• Compact progress bars (inline with text)
• Distance shown inline (not separate line)
• Total height: ~180px (vs ~400px for expanded layout)
```

---

## Data Flow Architecture

### Backend → Frontend Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│ DATABASE (Vehicle.componentHealth JSON)                      │
├─────────────────────────────────────────────────────────────┤
│ {                                                            │
│   engine: {                                                  │
│     health: 88,                                              │
│     wearSinceService: 8.2,      ← Service Due tracking      │
│     lifetimeWear: 42.5,         ← Cumulative Wear tracking  │
│     totalDistanceTraveled: 128450  ← Distance tracking      │
│   }                                                          │
│ }                                                            │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ BACKEND API (GET /api/fleet/vehicles/:id)                   │
├─────────────────────────────────────────────────────────────┤
│ Returns vehicle with:                                        │
│ - componentHealth (raw data)                                 │
│ - serviceDueAlarms (calculated)                              │
│ - lifespanAlarms (calculated with dual-threshold)            │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ FRONTEND (VehicleDetail.jsx)                                │
├─────────────────────────────────────────────────────────────┤
│ 1. Receives vehicle data from API                           │
│ 2. Extracts componentHealth, serviceDueAlarms, lifespanAlarms│
│ 3. Renders ServiceDueGraph component                         │
│ 4. Renders CumulativeWearGraph component                     │
└─────────────────────────────────────────────────────────────┘
```

---

## Component Architecture

### New Components to Create

#### 1. `ServiceDueGraph.jsx`
**Purpose:** Display service due progress bars in minimal 2x2 grid layout

**Props:**
```javascript
{
  componentHealth: {
    engine: { wearSinceService: 8.2, ... },
    suspension: { wearSinceService: 6.1, ... },
    brakes: { wearSinceService: 3.2, ... },
    transmission: { wearSinceService: 18.5, ... }
  },
  serviceDueAlarms: {
    engine: { 
      alarmLevel: 1, 
      threshold: { min: 12, max: 15 },
      wearSinceService: 8.2,
      percentOfThreshold: 54.7
    },
    // ... other components
  },
  vehicleType: "HMMWV"
}
```

**Visual Elements (Compact Design):**
- Abbreviated component name: "Eng", "Sus", "Brk", "Trn" (3 chars)
- Inline progress bar (12-16px height)
- Compact percentage: `8.2/15%` (current/max only)
- Status icon: ✅ ⚠️ 🔶 🔴
- 2x2 grid layout (2 components per row)

**Layout:**
```jsx
<div className="grid grid-cols-2 gap-3">
  {/* Engine + Suspension (top row) */}
  {/* Brakes + Transmission (bottom row) */}
</div>
```

**Color Coding:**
- Green (0-70%): Normal operation
- Yellow (70-100%): Service recommended
- Orange (100-150%): Service required
- Red (>150%): Critical/overdue

**Space Savings:**
- Height: ~60px (vs ~120px for vertical stack)
- Width: Uses full card width efficiently

---

#### 2. `CumulativeWearGraph.jsx`
**Purpose:** Display lifetime wear in compact single-line format with dual-threshold

**Props:**
```javascript
{
  componentHealth: {
    engine: { 
      lifetimeWear: 42.5,
      totalDistanceTraveled: 128450,
      ... 
    },
    // ... other components
  },
  lifespanAlarms: {
    engine: {
      alarmLevel: 1,
      threshold: { wearThreshold: 55, distanceThreshold: 300000 },
      lifetimeWear: 42.5,
      totalDistanceTraveled: 128450,
      wearPercent: 77.3,
      distancePercent: 42.8,
      triggeredBy: 'wear'  // Which threshold is closer
    },
    // ... other components
  },
  vehicleType: "HMMWV",
  isMetric: true
}
```

**Visual Elements (Compact Design):**
- Abbreviated component name: "Eng", "Sus", "Brk", "Trn" (3 chars)
- Single inline progress bar (wear %)
- Compact display: `42.5/55%` (current/max)
- Distance inline: `128k/300k km` (abbreviated thousands)
- ⚠️ indicator only on limiting threshold
- Status icon: ✅ ⚠️ 🔶 🔴

**Layout:**
```jsx
<div className="space-y-2">
  {/* Each component: single line with bar + distance */}
  <div className="flex items-center gap-2 text-sm">
    <span>Eng</span>
    <ProgressBar />
    <span>42.5/55%</span>
    <span className="text-xs text-gray-400">128k/300k km</span>
    {triggeredBy === 'distance' && <span>⚠️</span>}
    <StatusIcon />
  </div>
</div>
```

**Color Coding:**
- Green (0-67%): Normal operation
- Yellow (67-83%): Caution
- Orange (83-100%): Warning
- Red (>100%): Critical - replacement needed

**Space Savings:**
- Height: ~100px for 4 components (vs ~240px for dual bars)
- Single line per component (no separate distance bar)

---

## Integration Points

### 1. VehicleDetail.jsx Changes

**Add after Alert Status card (where Maintenance Schedule was):**

```jsx
import ServiceDueGraph from './ServiceDueGraph';
import CumulativeWearGraph from './CumulativeWearGraph';

// In the render section (after Alert Status card):
<div className={`${themeClasses.card} border ${themeClasses.border} rounded-xl p-6`}>
  <h3 className={`text-xl font-bold ${themeClasses.textPrimary} mb-6 flex items-center gap-2`}>
    <BarChart3 size={24} className="text-blue-400" />
    Service Due & Component Wear Tracking
  </h3>
  
  {/* Service Due Graph */}
  <ServiceDueGraph
    componentHealth={vehicle.componentHealth}
    serviceDueAlarms={vehicle.serviceDueAlarms}
    vehicleType={vehicle.type}
    themeClasses={themeClasses}
  />
  
  {/* Divider */}
  <div className={`border-t ${themeClasses.border} my-6`}></div>
  
  {/* Cumulative Wear Graph */}
  <CumulativeWearGraph
    componentHealth={vehicle.componentHealth}
    lifespanAlarms={vehicle.lifespanAlarms}
    vehicleType={vehicle.type}
    isMetric={isMetric}
    themeClasses={themeClasses}
  />
</div>
```

---

### 2. Backend API (Already Implemented ✅)

**Endpoint:** `GET /api/fleet/vehicles/:id`

**Returns:**
```javascript
{
  id: "v1053",
  type: "HMMWV",
  componentHealth: {
    engine: {
      health: 88,
      wearSinceService: 8.2,
      lifetimeWear: 42.5,
      totalDistanceTraveled: 128450,
      // ... other fields
    },
    // ... other components
  },
  serviceDueAlarms: {
    engine: {
      alarmStatus: "service_recommended",
      alarmLevel: 1,
      threshold: { min: 12, max: 15 },
      wearSinceService: 8.2,
      percentOfThreshold: 54.7
    },
    // ... other components
  },
  lifespanAlarms: {
    engine: {
      alarmStatus: "caution",
      alarmLevel: 1,
      threshold: { wearThreshold: 55, distanceThreshold: 300000 },
      lifetimeWear: 42.5,
      totalDistanceTraveled: 128450,
      wearPercent: 77.3,
      distancePercent: 42.8,
      triggeredBy: "wear",
      wearRemaining: 12.5,
      distanceRemaining: 171550
    },
    // ... other components
  },
  worstServiceDueAlarm: 2,
  worstLifespanAlarm: 1
}
```

---

## Implementation Steps

### Step 1: Create ServiceDueGraph Component
**File:** `client/src/components/ServiceDueGraph.jsx`

**Features:**
- **Compact 2x2 grid layout** (2 components per row)
- Abbreviated component names (3 chars: Eng/Sus/Brk/Trn)
- Inline horizontal progress bars (12-16px height)
- Color-coded by alarm level (green/yellow/orange/red)
- Compact percentage display: `8.2/15%` (current/max only)
- Status icons (✅ ⚠️ 🔶 🔴)
- Responsive design (stacks to 1 column on mobile)
- Theme support (light/dark)
- **Total height: ~60px** (vs ~120px for vertical stack)

---

### Step 2: Create CumulativeWearGraph Component
**File:** `client/src/components/CumulativeWearGraph.jsx`

**Features:**
- **Single-line compact layout** per component
- Abbreviated component names (3 chars: Eng/Sus/Brk/Trn)
- Single inline progress bar (wear % only)
- Distance shown inline with abbreviated format: `128k/300k km`
- ⚠️ indicator only on limiting threshold
- Color-coded by alarm level
- Unit conversion support (km/mi)
- Compact percentage display: `42.5/55%`
- Status icons (✅ ⚠️ 🔶 🔴)
- Theme support (light/dark)
- **Total height: ~100px for 4 components** (vs ~240px for dual bars)

---

### Step 3: Integrate into VehicleDetail
**File:** `client/src/components/VehicleDetail.jsx`

**Changes:**
- Import new components
- Add card section after Alert Status
- Pass vehicle data as props
- Handle missing data gracefully

---

### Step 4: Add Helper Utilities (Optional)
**File:** `client/src/utils/wearGraphUtils.js`

**Functions:**
- `getAlarmColor(alarmLevel)` - Returns color classes
- `formatWearPercentage(wear, threshold)` - Formats display text
- `formatDistance(km, isMetric)` - Converts km ↔ mi
- `calculateProgressWidth(current, max)` - Calculates bar width %

---

## Data Connections

### How Data Updates

```
Mission Completed
    ↓
Backend: Accumulate wearSinceService & lifetimeWear
    ↓
Backend: Calculate alarms (service due & lifespan)
    ↓
Frontend: Fetch updated vehicle data
    ↓
Frontend: Re-render graphs with new values
    ↓
User sees updated progress bars
```

### How Maintenance Resets Service Due

```
Maintenance Performed
    ↓
Backend: Reset wearSinceService = 0
Backend: Preserve lifetimeWear (no change)
    ↓
Backend: Recalculate service due alarm (returns to normal)
    ↓
Frontend: Fetch updated vehicle data
    ↓
Frontend: Service Due graph resets to 0%
Frontend: Cumulative Wear graph unchanged
```

### How Component Replacement Resets Both

```
Component Replaced
    ↓
Backend: Reset wearSinceService = 0
Backend: Reset lifetimeWear = 0 (NEW component)
Backend: Reset totalDistanceTraveled = 0
    ↓
Backend: Recalculate both alarms (return to normal)
    ↓
Frontend: Fetch updated vehicle data
    ↓
Frontend: Both graphs reset to 0%
```

---

## Connected Code References

### Backend Files (Already Implemented)
- ✅ `server/services/terrainAnalysisService.js` - Threshold constants & alarm calculations
- ✅ `server/database/models/Vehicle.js` - componentHealth JSON structure
- ✅ `server/routes/missions.js` - Mission completion wear accumulation
- ✅ `server/routes/fleet.js` - Maintenance reset & component replacement
- ✅ `server/database/migrations/add-wear-accumulators.js` - Database migration

### Frontend Files (To Be Created/Modified)
- 🆕 `client/src/components/ServiceDueGraph.jsx` - NEW component
- 🆕 `client/src/components/CumulativeWearGraph.jsx` - NEW component
- 📝 `client/src/components/VehicleDetail.jsx` - Add graph cards
- 🆕 `client/src/utils/wearGraphUtils.js` - Helper functions (optional)

---

## Visual Examples

### Service Due Graph - Compact 2x2 Grid
```
Normal State:
┌────────────────────────────────────────────────────────┐
│ Eng [███░░░░░░░░] 8.2/15% ✅  Sus [██░░░░░░░░] 6.1/15% ✅│
│ Brk [█░░░░░░░░░] 3.2/25% ✅  Trn [████░░░░░░] 10.5/24% ✅│
└────────────────────────────────────────────────────────┘

Mixed Alarms:
┌────────────────────────────────────────────────────────┐
│ Eng [████████░░] 12.8/15% ⚠️  Sus [██████░░░░] 8.1/15% ✅│
│ Brk [█████████░] 22.3/25% 🔶  Trn [██████████] 28.5/24% 🔴│
└────────────────────────────────────────────────────────┘
```

### Cumulative Wear Graph - Compact Single Line
```
Normal State:
┌────────────────────────────────────────────────────────┐
│ Eng [███████░░░] 42.5/55% ⚠️  128k/300k km              │
│ Sus [████████░░] 48.2/60%     140k/150k km ⚠️ (limit)  │
│ Brk [█████░░░░░] 28.1/65% ✅  95k/200k km               │
│ Trn [██████░░░░] 35.8/60% ✅  110k/250k km              │
└────────────────────────────────────────────────────────┘

Critical State:
┌────────────────────────────────────────────────────────┐
│ Eng [██████████] 58.2/55% 🔴  310k/300k km ⚠️ (limit)  │
│ Sus [██████████] 62.5/60% 🔴  155k/150k km ⚠️ (limit)  │
│ Brk [████████░░] 52.1/65% 🔶  180k/200k km              │
│ Trn [█████████░] 58.8/60% 🔶  240k/250k km              │
└────────────────────────────────────────────────────────┘
```

**Space Comparison:**
- Service Due: 60px height (vs 120px for vertical stack)
- Cumulative Wear: 100px height (vs 240px for dual bars)
- **Total: ~180px** (vs ~400px for expanded layout)
- **Space savings: 55%**

---

## Testing Checklist

### Visual Testing
- [ ] Service Due graph displays correctly
- [ ] Cumulative Wear graph displays correctly
- [ ] Progress bars animate smoothly
- [ ] Colors match alarm levels
- [ ] Icons display correctly (✅ ⚠️ 🔶 🔴)
- [ ] ⚠️ indicator shows on limiting threshold
- [ ] Light theme styling correct
- [ ] Dark theme styling correct
- [ ] Responsive on mobile/tablet/desktop

### Data Testing
- [ ] Graphs update after mission completion
- [ ] Service Due resets after maintenance
- [ ] Cumulative Wear preserved after maintenance
- [ ] Both graphs reset after component replacement
- [ ] Missing data handled gracefully
- [ ] Unit conversion works (km ↔ mi)
- [ ] Threshold ranges display correctly

### Integration Testing
- [ ] Graphs integrate with existing VehicleDetail layout
- [ ] No conflicts with other components
- [ ] Theme context works correctly
- [ ] Settings (metric/imperial) respected
- [ ] API data fetching works
- [ ] Real-time updates after actions

---

## Benefits

### For Users
- **Visual Progress Tracking**: See at a glance which components need attention
- **Dual Metrics**: Understand both maintenance cycles and component lifespan
- **Clear Thresholds**: Know exactly when service is due vs when replacement is needed
- **Color-Coded Alerts**: Quickly identify critical components
- **Historical Context**: Cumulative wear shows long-term component health

### For System
- **Leverages Existing Backend**: All data already calculated and available
- **Minimal New Code**: Just 2 new components + integration
- **Consistent Design**: Matches existing FracAdapt UI patterns
- **Scalable**: Easy to add more metrics in the future
- **Maintainable**: Clear separation of concerns

---

## Summary

This integration adds **visual progress tracking** for Service Due and Cumulative Wear to the Vehicle Dashboard by:

1. **Creating 2 new graph components** that visualize existing backend data
2. **Integrating into VehicleDetail** where Maintenance Schedule card was removed
3. **Connecting to existing backend APIs** that already calculate alarms
4. **Providing clear visual feedback** on maintenance needs and component lifespan

**All backend infrastructure is already in place** - this is purely a frontend visualization task that makes existing data more accessible and actionable for users.

---

**Status:** 📋 **READY FOR IMPLEMENTATION**  
**Estimated Time:** 3-4 hours  
**Dependencies:** Backend Phases 1-6 complete ✅
