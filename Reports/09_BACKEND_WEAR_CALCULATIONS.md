# Backend Wear Calculation Logic
## Mission Wear, Post-Mission Health & Service Due

**Date:** January 26, 2026  
**Source:** `server/services/terrainAnalysisService.js`, `server/routes/missions.js`, `server/routes/fleet.js`

---

## 1. MISSION WEAR RATE

### Location: `terrainAnalysisService.js` (lines 1107-1184)

Each component has its own wear formula:

### Suspension Wear
```javascript
roughnessFactor = surfaceMetrics.roughnessIndex / 100    // 0-1
distanceFactor = distanceKm / 100
wearRate = roughnessFactor × 15 × distanceFactor × cargoWeightFactor
```

### Brake Wear
```javascript
slopeFactor = maxSlopeDegrees / 45                       // 0-1
descentFactor = elevationProfile.descent / 1000          // per 1000m
wearRate = (slopeFactor × 20 + descentFactor × 10) × distanceFactor × cargoWeightFactor
```

### Engine Wear
```javascript
ascentFactor = elevationProfile.ascent / 1000            // per 1000m
slopeFactor = avgSlopeDegrees / 30
wearRate = (ascentFactor × 15 + slopeFactor × 10) × distanceFactor × cargoWeightFactor
```

### Transmission Wear
```javascript
slopeFactor = avgSlopeDegrees / 30
steepFactor = steepSectionsPercent / 100
wearRate = (slopeFactor × 12 + steepFactor × 8) × distanceFactor × cargoWeightFactor
```

### Cargo Weight Factor
```javascript
cargoWeightKg = cargoWeight_lbs × 0.453592
cargoWeightFactor = 1 + (cargoWeightKg / 5000)           // +10% per 5,000 kg
```

---

## 2. POST-MISSION HEALTH

### Formula (all components)
```javascript
postMissionHealth = max(0, currentHealth - wearRate)
```

### Default Starting Health (if null)
| Component | Default |
|-----------|---------|
| Suspension | 90% |
| Brakes | 85% |
| Engine | 92% |
| Transmission | 90% |

---

## 3. SERVICE DUE (nextService)

### Location: Each component calculation function

```javascript
// Suspension
nextService = max(150, 500 - (roughnessFactor × 300))    // km

// Brakes
nextService = max(200, 800 - (slopeFactor × 400))        // km

// Engine
nextService = max(300, 1000 - (ascentFactor × 500))      // km

// Transmission
nextService = max(250, 900 - (slopeFactor × 400))        // km
```

**Logic:** Higher terrain stress → shorter service interval.

---

## 4. ALERT LEVEL

### Location: `missions.js` (lines 750-758)

```javascript
if (minComponent < 50 || overallHealth < 60) {
    alertLevel = 'high';
} else if (minComponent < 70 || overallHealth < 75) {
    alertLevel = 'medium';
} else {
    alertLevel = 'low';
}
```

| Condition | Alert Level |
|-----------|-------------|
| Any component < 50% OR overall < 60% | HIGH |
| Any component < 70% OR overall < 75% | MEDIUM |
| Otherwise | LOW |

---

## 5. OVERALL HEALTH

### Formula
```javascript
overallHealth = average(engine, brakes, suspension, transmission)
```

---

## 6. DATA FLOW SUMMARY

```
Route Analysis
     ↓
terrainAnalysisService.calculateRealComponentStress()
     ↓
├── calculateSuspensionStress() → { wearRate, postMissionHealth, nextService }
├── calculateBrakeStress()      → { wearRate, postMissionHealth, nextService }
├── calculateEngineStress()     → { wearRate, postMissionHealth, nextService }
└── calculateTransmissionStress() → { wearRate, postMissionHealth, nextService }
     ↓
Mission Completion (missions.js)
     ↓
├── Update componentHealth with postMissionHealth
├── Calculate new overallHealth (average)
├── Determine alertLevel
└── Save to vehicle record
```

---

## 7. KEY OBSERVATIONS

| Aspect | Current Implementation |
|--------|----------------------|
| Physics Model | **Simplified linear** - not physics-based |
| Vehicle Mass | **Not used** - only cargo weight considered |
| Temperature/Altitude | **Not used** |
| Fractal Dimension | **Not used** in wear calculations |
| nextService | **Distance-based only** - no time factor |

---

## 8. FORMULA CONSTANTS

| Constant | Value | Purpose |
|----------|-------|---------|
| Suspension multiplier | 15 | Scale roughness to wear |
| Brake slope multiplier | 20 | Scale slope to wear |
| Brake descent multiplier | 10 | Scale descent to wear |
| Engine ascent multiplier | 15 | Scale ascent to wear |
| Engine slope multiplier | 10 | Scale slope to wear |
| Trans slope multiplier | 12 | Scale slope to wear |
| Trans steep multiplier | 8 | Scale steep sections to wear |
| Distance divisor | 100 | Normalize per 100 km |
| Cargo divisor | 5000 | +10% per 5000 kg |
