# FracAdapt Backend Data Processing Report

## Executive Summary

This report details how the FracAdapt backend processes 30M DEM (Digital Elevation Model) data and handles route requests when users add addresses. The system uses a combination of external APIs and sophisticated algorithms to provide terrain intelligence for military vehicle route planning.

---

## Part 1: 30M DEM Data Processing

### 1.1 Data Source

**Primary API:** OpenTopography Global DEM API  
**Endpoint:** `https://portal.opentopography.org/API/globaldem`  
**DEM Type:** `SRTMGL1` (30-meter resolution Shuttle Radar Topography Mission data)

### 1.2 API Request Parameters

When the backend requests elevation data, it sends:

| Parameter | Value | Description |
|-----------|-------|-------------|
| `demtype` | `SRTMGL1` | 30-meter resolution SRTM data |
| `south` | Float | Southern boundary latitude |
| `north` | Float | Northern boundary latitude |
| `west` | Float | Western boundary longitude |
| `east` | Float | Eastern boundary longitude |
| `outputFormat` | `AAIGrid` | ASCII Grid format |
| `API_Key` | Environment variable | OpenTopography API key |

### 1.3 Data Retrieved from DEM

The OpenTopography API returns elevation data in **AAIGrid (ASCII Grid) format**:

**Header Information (6 lines):**
```
ncols         <number of columns>
nrows         <number of rows>
xllcorner     <west boundary longitude>
yllcorner     <south boundary latitude>
cellsize      <cell size in degrees, ~0.000277° for 30m>
nodata_value  <value representing missing data, typically -9999>
```

**Grid Data:**
- 2D array of elevation values in meters
- Each row contains space-separated elevation values
- Grid resolution: ~30 meters per cell

### 1.4 Data Volume Calculation

The backend calculates expected data points before making requests:

```
Points = (latRange × 111,000 / 30) × (lngRange × 111,000 / 30)
```

**Where:**
- `latRange` = north - south (in degrees)
- `lngRange` = east - west (in degrees)
- `111,000` = approximate meters per degree
- `30` = resolution in meters

**Example Data Volumes:**

| Route Length | Bounding Box | Approx Points | Data Size |
|-------------|--------------|---------------|-----------|
| 50 km | 0.5° × 0.5° | ~3.4M points | ~10-15 MB |
| 100 km | 0.9° × 0.9° | ~11M points | ~30-50 MB |
| 200 km | 1.8° × 1.8° | ~44M points | Split into segments |

### 1.5 Limits and Constraints

| Constraint | Value | Purpose |
|-----------|-------|---------|
| Max points per request | 10,000,000 | Prevent memory issues |
| Max bounding box area | 25 deg² | Prevent excessive API usage |
| Request timeout | 60 seconds | Handle large requests |
| Max response size | 100 MB | Memory protection |
| Daily call limit | 500 calls | API quota (academic tier) |
| Daily area limit | 450,000 km² | API quota |

### 1.6 Data Processing Pipeline

**Step 1: Request Validation**
```javascript
// Validates bounding box coordinates
- Latitude: -90° to +90°
- Longitude: -180° to +180°
- North > South validation
- Area limit check (max 25 deg²)
- Point count check (max 10M points)
```

**Step 2: Cache Check**
```javascript
// Cache key generation using MD5 hash of rounded coordinates
cacheKey = MD5(south, north, west, east) // rounded to 2 decimal places
// Cache duration: 90 days
```

**Step 3: Quota Verification**
```javascript
// Check if request is within daily limits
- Calls remaining (500/day)
- Area remaining (450,000 km²/day)
```

**Step 4: API Request & Response Parsing**
```javascript
// Parse AAIGrid format
for each line after header:
    row = line.split(/\s+/).map(parseFloat)
    grid.push(row)

return {
    header: { ncols, nrows, xllcorner, yllcorner, cellsize, nodata_value },
    grid: [[elevation values]],
    resolution_m: 30,
    source: 'SRTM-30m'
}
```

### 1.7 Multi-Point Sampling for Long Routes

For routes exceeding 0.8° (~88 km) in any direction:

```
Route: Start ──────────────────────────────────── End
         │          │          │          │          │
       0%        25%        50%        75%       100%
       ↓          ↓          ↓          ↓          ↓
    [Sample 1] [Sample 2] [Sample 3] [Sample 4] [Sample 5]
    
Each sample: 0.2° × 0.2° (~22km × 22km)
Weights: 17.5%   17.5%     30%       17.5%      17.5%
```

**Processing:**
1. Fetches all 5 samples in parallel
2. Aggregates using weighted averaging
3. Middle section weighted higher (30%) for route centerline accuracy

### 1.8 Caching Strategy

| Feature | Value |
|---------|-------|
| Cache Type | In-memory Map |
| Key Format | MD5 hash of bbox coordinates |
| Duration | 90 days |
| Coordinate Rounding | 2 decimal places |
| Cache Hit Tracking | Yes (quota tracker) |

---

## Part 2: Route Request Processing

### 2.1 Complete Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           USER ADDS ADDRESS                                  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  STEP 1: GEOCODING (Nominatim/OpenStreetMap)                                │
│  ────────────────────────────────────────────                               │
│  API: https://nominatim.openstreetmap.org/search                            │
│  Input: Address string                                                       │
│  Output: { lat, lng, display_name } (up to 5 suggestions)                   │
│  Data Size: ~1-2 KB per request                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  STEP 2: ROUTE CALCULATION (OpenRouteService)                               │
│  ────────────────────────────────────────────                               │
│  API: https://api.openrouteservice.org/v2/directions/{profile}/geojson      │
│  Request Body:                                                               │
│  {                                                                           │
│    "coordinates": [[start.lng, start.lat], [end.lng, end.lat]],            │
│    "extra_info": ["steepness", "surface", "waytype"],                       │
│    "elevation": true,                                                        │
│    "instructions": true,                                                     │
│    "preference": "recommended"                                               │
│  }                                                                           │
│                                                                              │
│  Response Contains:                                                          │
│  ├── coordinates: Array of [lng, lat, elevation] points                     │
│  ├── distance: Total distance in meters                                      │
│  ├── duration: Estimated travel time in seconds                             │
│  ├── ascent: Total elevation gain in meters                                 │
│  ├── descent: Total elevation loss in meters                                │
│  └── segments: Turn-by-turn instructions with waytype info                  │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  STEP 3: ELEVATION ENRICHMENT (OpenTopography SRTM)                         │
│  ───────────────────────────────────────────────────                        │
│  API: https://portal.opentopography.org/API/globaldem                       │
│  Input: Bounding box around route + 2km margin                              │
│  Output: 30m resolution elevation grid                                       │
│  Processing: Maps SRTM elevation to each route coordinate                   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  STEP 4: TERRAIN ANALYSIS (Backend Processing)                              │
│  ─────────────────────────────────────────────                              │
│  Input: Elevation grid + Route coordinates                                   │
│  Processing:                                                                 │
│  ├── Elevation Profile: min, max, mean, ascent, descent                     │
│  ├── Slope Metrics: max/avg slope, steep sections %                         │
│  ├── Surface Roughness: roughness index, traction index                     │
│  ├── Terrain Complexity: fractal analysis, complexity score                 │
│  ├── Terrain Classification: type, soil, surface, vegetation                │
│  ├── Traversability: TTI score, accessibility, risk level                   │
│  └── Component Stress: engine, brakes, suspension, transmission             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  STEP 5: WEATHER INTEGRATION (Open-Meteo)                                   │
│  ────────────────────────────────────────                                   │
│  API: https://api.open-meteo.com/v1/forecast                                │
│  Data: Temperature, humidity, wind, precipitation, visibility               │
│  Processing: Duration-based forecast averaging for mission length           │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Data Volume Per Route Request

#### OpenRouteService Response:

| Route Type | Coordinate Points | Data Size |
|-----------|-------------------|-----------|
| Short (<50 km) | 50-200 points | ~5-15 KB |
| Medium (50-200 km) | 200-800 points | ~15-50 KB |
| Long (>200 km) | 800-2000+ points | ~50-150 KB |

**Each coordinate contains:**
- Longitude (8 bytes)
- Latitude (8 bytes)
- Elevation (8 bytes)
- **Total: ~24 bytes per point**

#### OpenTopography Response:

| Route Length | Bounding Box | Grid Points | Data Size |
|-------------|--------------|-------------|-----------|
| 50 km | ~0.5° × 0.5° | ~3.4M cells | 10-15 MB |
| 100 km | ~0.9° × 0.9° | ~11M cells | 30-50 MB |
| 200 km | Multi-point | 5 × ~1M cells | 15-25 MB |
| 500 km | Multi-point | 5 × ~1M cells | 15-25 MB |

### 2.3 Terrain Analysis Metrics Calculated

#### A. Elevation Profile

Elevations are sampled from the DEM at each route coordinate (or from `coord.elevation` in lightweight mode). Gain and loss are the sums of positive and absolute-negative elevation changes between consecutive points; no threshold or filtering is applied.

```javascript
{
    min: meters,              // Lowest elevation on route (min of sampled points)
    max: meters,              // Highest elevation on route (max of sampled points)
    mean: meters,             // Average elevation
    range: meters,            // max - min
    ascent: meters,           // Total climb (sum of positive elevation deltas between consecutive points)
    descent: meters           // Total descent (sum of absolute negative deltas)
}
```

*(The client maps `ascent` to "elevation gain" and `descent` to "loss." These are total climb/descent, not net change.)*

**Known limitation:** Gain and loss are unfiltered; they may overestimate by ~10–30% compared to methods that use an elevation or distance threshold. A configurable elevation threshold is a possible future enhancement.

#### B. Slope Metrics (from SRTM grid)
```javascript
{
    maxSlopeDegrees: degrees,       // 95th percentile (filters outliers)
    avgSlopeDegrees: degrees,       // Mean slope
    medianSlopeDegrees: degrees,    // Median slope
    maxSlopePercent: percent,       // Converted to grade %
    avgSlopePercent: percent,       // Average grade %
    steepSectionsPercent: percent,  // % of area > 15°
    gradeClassification: string     // Flat/Gentle/Moderate/Steep/Extreme
}
```

**Slope Calculation Method (forward difference, latitude-corrected):**
```
centerLat = yllcorner + (nrows × cellsize) / 2
dx = cellsize × 111320 × cos(centerLat)   // east-west (longitude)
dy = cellsize × 111320                     // north-south (latitude)

For each grid cell (i, j):
    dz_dx = (grid[i][j+1] - grid[i][j]) / dx
    dz_dy = (grid[i+1][j] - grid[i][j]) / dy
    slope = atan(sqrt(dz_dx² + dz_dy²))
```
*(Longitude distance uses cos(latitude) because meters per degree longitude = 111,320 × cos(lat).)*

#### C. Surface Roughness (from SRTM grid)
```javascript
{
    surfaceRoughness: meters,       // Std dev of 3×3 neighborhood
    maxRoughness: meters,           // Maximum local variation
    roughnessIndex: 0-100,          // Normalized roughness score
    tractionIndex: 0-100,           // Inverse of roughness
    obstacleDensity: 0-100          // Derived from max roughness
}
```

#### D. Terrain Complexity (Fractal Analysis)
```javascript
{
    fractalDimension: 2.0-3.0,     // Box-counting method
    complexityScore: 0-100,        // Normalized complexity
    complexityLevel: string,       // Low/Moderate/High
    elevationVariance: meters²,    // Statistical variance
    elevationStdDev: meters        // Standard deviation
}
```

**Fractal Dimension Interpretation:**
| D Value | Terrain Type |
|---------|-------------|
| 2.0 | Perfectly flat plane |
| 2.1-2.3 | Gentle rolling terrain |
| 2.3-2.5 | Typical mountainous terrain |
| 2.5-2.7 | Highly complex mountains |
| 2.7-3.0 | Extremely rugged terrain |

#### E. Terrain Classification (Derived from SRTM)
```javascript
{
    terrainType: string,        // High Mountain/Mountainous/Hilly/etc.
    soilType: string,           // Rocky/Gravelly/Silty/Sandy
    surfaceType: string,        // Rocky Path/Dirt Track/Gravel/Paved
    vegetationCover: percent,   // Estimated vegetation %
    aspect: string,             // Dominant slope direction (N/NE/E/etc.)
    elevationZone: string       // Alpine/Mountain/Submontane/Hill/Lowland
}
```

#### F. Traversability Index
```javascript
{
    ttiScore: 0-100,           // Terrain Traversability Index
    accessibility: 0-100,       // Overall accessibility score
    riskLevel: string,         // Low/Moderate/High
    riskColor: string          // #4caf50/#ff9800/#f44336
}
```

**TTI Calculation:**
```
TTI = (slopeFactor × 0.4) + (roughnessFactor × 0.3) + (complexityFactor × 0.3)

Where:
- slopeFactor = max(0, 100 - avgSlopeDegrees × 3)
- roughnessFactor = max(0, 100 - roughnessIndex)
- complexityFactor = max(0, 100 - complexityScore)
```
*(Implementation uses `Math.max(0, ...)` to clamp factors to non-negative values.)*

#### G. Component Stress Predictions
```javascript
{
    suspension: {
        stressFactor: 0-100,
        wearRate: percent/km,
        predictedWear: percent,
        postMissionHealth: percent
    },
    brakes: { ... },
    engine: { ... },
    transmission: { ... }
}
```

### 2.4 API Quota Tracking

The backend tracks all external API usage:

**OpenRouteService (Monthly Limits):**
| Endpoint | Limit | Per Minute |
|----------|-------|------------|
| directionsV2 | 2,000 | 40 |
| elevation | 2,000 | 100 |
| geocodeSearch | 1,000 | 100 |
| matrix | 500 | 40 |

**OpenTopography (Daily Limits):**
| Metric | Limit |
|--------|-------|
| Daily calls | 500 |
| Daily area | 450,000 km² |

---

## Part 3: Summary Statistics

### Typical Route Request Data Volumes

| Phase | Data Source | Data Volume |
|-------|------------|-------------|
| Geocoding | Nominatim | ~1-2 KB |
| Routing | OpenRouteService | ~15-50 KB |
| Elevation | OpenTopography | ~10-50 MB |
| Weather | Open-Meteo | ~2-5 KB |
| **Total per route** | | **~10-50 MB** |

### Processing Time (Typical)

| Operation | Time |
|-----------|------|
| Geocoding | 100-500 ms |
| Routing | 500-2000 ms |
| Elevation fetch | 2-15 seconds |
| Terrain analysis | 1-5 seconds |
| Weather fetch | 200-500 ms |
| **Total** | **5-25 seconds** |

### Computed Metrics Summary

| Category | Metrics Count |
|----------|--------------|
| Elevation Profile | 7 metrics |
| Slope Analysis | 7 metrics |
| Surface Roughness | 5 metrics |
| Terrain Complexity | 5 metrics |
| Terrain Classification | 6 metrics |
| Traversability | 3 metrics |
| Component Stress | 16 metrics (4 per component) |
| Weather | 10+ metrics |
| **Total** | **~50+ terrain metrics** |

---

## Part 4: Architecture Diagram

```
                                    ┌─────────────────┐
                                    │   User Input    │
                                    │  (Address/Map)  │
                                    └────────┬────────┘
                                             │
                         ┌───────────────────┴───────────────────┐
                         │                                       │
                    ┌────▼────┐                            ┌─────▼─────┐
                    │Nominatim│                            │   Client  │
                    │Geocoding│                            │  (React)  │
                    └────┬────┘                            └─────┬─────┘
                         │                                       │
                         │ lat/lng                               │ Route Request
                         ▼                                       ▼
                  ┌──────────────────────────────────────────────────────┐
                  │                    Backend Server                     │
                  │                     (Node.js)                         │
                  │  ┌────────────────────────────────────────────────┐  │
                  │  │                 API Router                      │  │
                  │  │  POST /api/v1/routing/route                     │  │
                  │  │  POST /api/v1/terrain/route-analysis           │  │
                  │  │  POST /api/v1/terrain/elevation                │  │
                  │  └────────────────────────────────────────────────┘  │
                  │                         │                            │
                  │         ┌───────────────┼───────────────┐           │
                  │         ▼               ▼               ▼           │
                  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐   │
                  │  │  Routing    │ │  Elevation  │ │  Terrain    │   │
                  │  │  Service    │ │  Service    │ │  Analysis   │   │
                  │  └──────┬──────┘ └──────┬──────┘ └──────┬──────┘   │
                  │         │               │               │           │
                  │         │               │               │           │
                  └─────────┼───────────────┼───────────────┼───────────┘
                            │               │               │
                            ▼               ▼               ▼
                  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
                  │OpenRoute    │   │OpenTopo     │   │Open-Meteo   │
                  │Service API  │   │API (SRTM)   │   │Weather API  │
                  │             │   │             │   │             │
                  │Route coords │   │30m DEM Grid │   │Forecast     │
                  │Distance     │   │Elevation    │   │Temperature  │
                  │Duration     │   │Header info  │   │Humidity     │
                  │Turn-by-turn │   │             │   │Wind         │
                  └─────────────┘   └─────────────┘   └─────────────┘
```

---

## Appendix A: Key File Locations

| File | Purpose |
|------|---------|
| `server/services/elevationService.js` | SRTM data fetching and caching |
| `server/services/routingService.js` | Route calculation via ORS |
| `server/services/terrainAnalysisService.js` | Terrain metrics calculation |
| `server/analysis/fractalAnalysis.js` | Fractal dimension computation |
| `middleware/quotaTracker.js` | API quota management |

---

## Appendix B: External API Dependencies

| API | Purpose | Auth Required | Free Tier |
|-----|---------|---------------|-----------|
| OpenTopography | 30m DEM elevation data | Yes (API key) | 500 calls/day |
| OpenRouteService | Route calculation | Yes (API key) | 2000 calls/month |
| Open-Meteo | Weather forecasts | No | Unlimited |
| Nominatim | Address geocoding | No | Rate limited |

---

*Report generated: January 2026*  
*FracAdapt Terrain Intelligence System - Phase I*
