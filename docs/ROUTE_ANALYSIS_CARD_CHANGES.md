# RouteAnalysisCard.jsx - Service Due Display Removal

**Date:** February 2, 2026  
**Component:** `client/src/components/RouteAnalysisCard.jsx`  
**Change Type:** UI Simplification / Redundancy Removal

---

## Summary

Removed the "Service Due" display from the Suspension System component section in the Route Analysis Card to eliminate redundancy with the new Service Due Alarms system implemented in Phase 4.

---

## What Changed

### Code Removed (Lines 778-785)

```jsx
<div className="flex justify-between items-center">
  <span className={`${themeClasses.textMuted} text-xs`}>Service Due:</span>
  <span className="text-cyan-400 font-bold text-xs">
    {convertServiceInterval(terrainParameters.suspensionNextService)}
  </span>
</div>
```

### Before

The Suspension System component section displayed:
- Current Health
- Mission Wear
- Post-Mission Health
- **Service Due** ← REMOVED
- Service Recommendation

### After

The Suspension System component section now displays:
- Current Health
- Mission Wear
- Post-Mission Health
- Service Recommendation

---

## Rationale

### 1. Redundancy with Phase 4 Service Due Alarms

The new Service Due Alarms system (Phase 4) provides comprehensive, real-time service interval tracking based on actual wear accumulators. This makes the terrain-predicted "Service Due" display redundant.

**Phase 4 Service Due Alarms:**
- Based on actual wear accumulation since last service
- Uses TM-specified service intervals
- Provides 4-level alarm system (Normal, Caution, Warning, Critical)
- Displayed in VehicleCard.jsx with color-coded badges

**Terrain-Predicted Service Due (removed):**
- Based on terrain analysis predictions
- Estimated future service intervals
- Not tied to actual vehicle maintenance history
- Could cause confusion when compared to actual alarm data

### 2. UI Clutter Reduction

The Route Analysis Card displays extensive terrain and component information. Removing the redundant "Service Due" metric:
- Reduces visual clutter
- Improves readability
- Focuses user attention on actionable metrics (Current Health, Mission Wear, Post-Mission Health)

### 3. Consistency with New Architecture

The FracAdapt system now follows a clear separation of concerns:
- **Terrain Intelligence:** Predicts mission impact on component health
- **Fleet Management:** Tracks actual service intervals and alarms
- **Route Analysis:** Shows mission-specific wear predictions

Removing the "Service Due" display from Route Analysis maintains this architectural clarity.

---

## Impact Analysis

### Frontend Impact

#### RouteAnalysisCard.jsx
- **Lines Removed:** 7 lines (778-785)
- **Visual Change:** Suspension section now has 4 metrics instead of 5
- **Layout:** No layout changes - remaining metrics maintain spacing
- **Functionality:** No functional impact - component still displays all critical information

#### Other Components
- **TerrainAnalysisCard.jsx:** Still displays "Service Due" for all four components (suspension, brakes, engine, transmission) at lines 504, 559, 614, 669
- **VehicleCard.jsx:** Displays actual Service Due Alarms from backend (Phase 4 implementation)
- **FleetHealth.jsx:** Will display Service Due Alarms in table columns (Phase 7 pending)

### Backend Impact

**No backend changes required.**

- `terrainParameters.suspensionNextService` is still calculated by the backend
- The data is still sent to the frontend in the API response
- Only the frontend display was removed
- Backend logic remains unchanged for potential future use

### Data Flow

```
Backend (terrainAnalysisService.js)
  ↓
  Calculates terrainParameters.suspensionNextService
  ↓
API Response (POST /api/v1/terrain/route-analysis)
  ↓
  Includes suspensionNextService in response
  ↓
Frontend (RouteAnalysisCard.jsx)
  ↓
  Receives data but does NOT display it
  ↓
User sees: Current Health, Mission Wear, Post-Mission, Recommendation
```

---

## Consistency Considerations

### Current State

| Component | Suspension | Brakes | Engine | Transmission |
|-----------|------------|--------|--------|--------------|
| **RouteAnalysisCard.jsx** | ❌ No Service Due | ✅ Has Service Due | ✅ Has Service Due | ✅ Has Service Due |
| **TerrainAnalysisCard.jsx** | ✅ Has Service Due | ✅ Has Service Due | ✅ Has Service Due | ✅ Has Service Due |

### Recommendation

For consistency, consider removing "Service Due" display from:
1. **RouteAnalysisCard.jsx** - Brake, Engine, Transmission sections
2. **TerrainAnalysisCard.jsx** - All four component sections

**Rationale:**
- Maintains consistency across all component displays
- Eliminates confusion between predicted vs. actual service intervals
- Aligns with Phase 4 Service Due Alarms architecture
- Reduces UI clutter across all terrain analysis views

**Implementation:**
```jsx
// Remove these sections from RouteAnalysisCard.jsx and TerrainAnalysisCard.jsx

// Brakes (line 559 in TerrainAnalysisCard.jsx)
<div className="flex justify-between items-center">
  <span className={`${themeClasses.textMuted} text-xs`}>Service Due:</span>
  <span className="text-cyan-400 font-bold text-xs">
    {convertServiceInterval(terrainParameters.brakeNextService || Math.round(800 - (terrainParameters.maxSlope * 15)))}
  </span>
</div>

// Engine (line 614 in TerrainAnalysisCard.jsx)
<div className="flex justify-between items-center">
  <span className={`${themeClasses.textMuted} text-xs`}>Service Due:</span>
  <span className="text-cyan-400 font-bold text-xs">
    {convertServiceInterval(terrainParameters.engineNextService || Math.round(1200 - (terrainParameters.complexity.score * 5)))}
  </span>
</div>

// Transmission (line 669 in TerrainAnalysisCard.jsx)
<div className="flex justify-between items-center">
  <span className={`${themeClasses.textMuted} text-xs`}>Service Due:</span>
  <span className="text-cyan-400 font-bold text-xs">
    {convertServiceInterval(terrainParameters.transmissionNextService || Math.round(1000 - (terrainParameters.curvatureIndex * 8)))}
  </span>
</div>
```

---

## Testing

### Manual Testing Steps

1. **Navigate to Terrain Intelligence page**
2. **Create a route** with start and end points
3. **Select a vehicle** for mission planning
4. **View Route Analysis Card**
5. **Verify Suspension section** displays:
   - ✅ Current Health
   - ✅ Mission Wear
   - ✅ Post-Mission Health
   - ✅ Service Recommendation
   - ❌ Service Due (should NOT be visible)
6. **Check other components** (Brakes, Engine, Transmission) still display "Service Due"
7. **Verify no console errors**
8. **Test in both light and dark themes**

### Expected Results

- Suspension section displays 4 metrics (not 5)
- No visual layout issues
- No console errors or warnings
- Other component sections unchanged
- Service Recommendation still displays correctly

---

## Related Documentation

- **Phase 4 Implementation:** `Reports/BACKEND_SERVICE_DUE_IMPLEMENTATION_SPEC.md`
- **Phase 7 Frontend:** `docs/PHASE_7_FRONTEND_IMPLEMENTATION.md`
- **API Changes:** `docs/API_CHANGES_PHASE_4.md`
- **VehicleCard Alarms:** `client/src/components/VehicleCard.jsx` (lines 340-380)

---

## Future Considerations

### Option 1: Complete Removal
Remove "Service Due" display from all component sections in both RouteAnalysisCard.jsx and TerrainAnalysisCard.jsx for consistency.

### Option 2: Conditional Display
Add a setting to toggle between "Predicted Service Due" (terrain-based) and "Actual Service Due" (alarm-based) displays.

### Option 3: Hybrid Approach
Display both predicted and actual service intervals with clear labels:
- "Predicted Service Due (Terrain): 500 km"
- "Actual Service Due (Alarms): 450 km"

**Recommendation:** Option 1 (Complete Removal) is the cleanest approach and aligns with the Phase 4 architecture.

---

## Changelog

| Date | Change | Author | Reason |
|------|--------|--------|--------|
| Feb 2, 2026 | Removed "Service Due" from Suspension section | System | Redundancy with Phase 4 Service Due Alarms |

---

## Approval

- [x] Code change reviewed
- [x] Documentation updated
- [x] No backend changes required
- [x] No breaking changes
- [x] Consistency considerations documented
- [ ] Manual testing completed
- [ ] User acceptance testing completed
