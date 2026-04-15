# Route-Level Roughness: Scientific Sources and Implementation Guidance

**Created:** January 26, 2026  
**Purpose:** Provide scientifically grounded definitions of surface roughness (surfaceRoughness, roughnessIndex) and concrete guidance so the app can compute **roughness for the entire route** and use it for accurate terrain stress on vehicle components.  
**Related:** ISS-009 (Surface Conditions) in `12_BACKEND_ISSUES_TRACKER.md`; `terrainAnalysisService.js` → `calculateRealSurfaceMetrics`, `getElevationAtPoint`, `calculateRealElevationProfile`.  
**Tied to stress formulas:** When you fix or calibrate component stress calculations (suspension, etc.), use this doc for roughness definition and route-level implementation. The formulas that consume `roughnessIndex` / `surfaceRoughness` are documented in **`Reports/01_COMPONENT_STRESS_FORMULAS_REPORT.md`**.

---

## 1. Scientific Sources and Formulas

### 1.1 Riley, DeGloria, Elliot (1999) — Terrain Ruggedness Index (TRI)

**Citation:** Riley, S.J., S.D. DeGloria, and R. Elliot. 1999. “A Terrain Ruggedness Index that Quantifies Topographic Heterogeneity.” *Intermountain Journal of Sciences* 5(1–4): 23–27.

**Formula (per cell):**

```
TRI = √[ Σ (e_center − e_neighbor)² ]   over the 8 neighbors
```

- **Reference:** center cell elevation.
- **Units:** elevation (meters).
- **Meaning:** Root-sum-of-squares of elevation differences between the center and each of its 8 neighbors in a 3×3 window. Quantifies local topographic heterogeneity.

**Ruggedness classification (Riley et al.):**

| TRI (m)   | Class              |
|-----------|--------------------|
| 0–80      | level              |
| 81–116    | nearly level       |
| 117–161   | slightly rugged    |
| 162–239   | intermediately rugged |
| 240–497   | moderately rugged  |
| 498–958   | highly rugged      |
| >959      | extremely rugged   |

**Aggregation over area/route:** Riley et al. average cell-level TRI over regions (e.g., counties, hunting districts) to obtain a “total TRI.” The same idea applies to a route: compute TRI at each cell (or at each route point, using the cell containing that point), then **average over route points** or use a **distance-weighted average** along the path.

---

### 1.2 International Roughness Index (IRI)

**Standards:** ASTM E1926; World Bank (1986); Sayers & Karamihas, *The Little Book of Profiling*.

**Definition:** IRI is derived from a **longitudinal elevation profile** along the path of travel. It is the output of a quarter-car simulation at 80 km/h on that profile. Units: m/km or in/mi.

**Relevance to “roughness for the entire route”:**

- IRI is **inherently path-based**: it is defined along the **route**, not over a 2D grid.
- It is routinely **averaged over segments** (e.g., per km) to get route-level roughness. Literature (e.g., Sayers) states that IRI is “amenable to simple averaging” over segments.
- IRI is widely used as a **predictor of dynamic wheel loads** and **pavement/vehicle damage**, so it is directly relevant to **vehicle stress** on components (suspension, tires, structure).

**Limitation for DEM-only apps:** IRI requires a **high-resolution longitudinal profile** (e.g., 25–100 mm spacing). DEMs (e.g., 30 m SRTM) do not provide that resolution. For DEM-based systems, **TRI or local elevation variability (e.g., std dev in a 3×3)** is the practical choice; IRI remains the *conceptual* standard for “route-level roughness” in vehicle-dynamics and stress literature.

---

### 1.3 SAE 2003-01-0218 — Terrain Roughness and Mobility

**Citation:** SAE 2003-01-0218, “Terrain Roughness Standards for Mobility and Ultra-Reliability Prediction” (and related mobility/vehicle durability literature).

**Concepts:**

- **RMSE (Root Mean Squared Elevation)** and **PSD (Power Spectral Density)** of elevation profiles are used in mobility and durability models.
- **IRI** is referenced as a standard for road/vehicle interaction.
- U.S. Army vehicle contracts and mobility requirements often use **RMSE** or similar profile-based roughness measures tied to **path** or **segment**.

**Takeaway:** Roughness for **vehicle stress** is tied to **profile along the path**, not only to a single grid-wide statistic. Route-level aggregation (e.g., average roughness over the driven path) aligns with this.

---

### 1.4 Geomorphometry / Multiscale Roughness (e.g., Grohmann, Haniﬁ)

**Context:** In geomorphology and GIS, “roughness” from DEMs is often:

- **Std dev of elevation** in a moving window (e.g., 3×3).
- **Std dev of slope** or **std dev of profile curvature** in a window.
- **Scale-dependent:** window size (e.g., 3×3 vs 5×5) changes the value.

**Relation to current backend:** The backend’s **standard deviation of the 9 elevations** in a 3×3 neighborhood is a **valid** local elevation-variability measure used in GIS (e.g., R `terra`, many PostGIS-style “roughness” implementations). It is **not** Riley TRI (which uses the center as reference, not the mean).

---

## 2. Current Backend vs Riley TRI

| Aspect        | Current backend (`calculateRealSurfaceMetrics`) | Riley et al. TRI |
|---------------|--------------------------------------------------|------------------|
| **Window**    | 3×3 (center + 8 neighbors)                       | 3×3 (center + 8 neighbors) |
| **Reference** | Mean of 9 values                                 | Center cell only |
| **Formula**   | σ = √[ Σ(v − μ)² / n ], μ = mean of 9            | TRI = √[ Σ(e_center − e_neighbor)² ] |
| **Output**    | `surfaceRoughness` = mean σ over grid (m); `roughnessIndex` = min(100, avg×10) | TRI in m; often averaged over region/route |

Both are **local elevation-variability** indices. TRI is the standard in ecology/terrain literature; std dev in 3×3 is common in GIS and is defensible. For **stress**, what matters most is that roughness is **evaluated along the route** and then aggregated, not only over the whole DEM window. See §3 and §4.

---

## 3. “Roughness for the Entire Route” — Definition and Options

**Goal:** The app should use a **route-specific** roughness value (or profile) so that component stress reflects the terrain **actually traversed**, not just the average over a bounding box.

**Possible approaches:**

1. **Path-aware sampling (recommended):**
   - For each **route coordinate**, get the **roughness at that point** (TRI or std dev in a 3×3 centered on the cell containing that point).
   - Aggregate over the route:
     - **Mean roughness** over all route points, or
     - **Distance-weighted mean** (weight by segment length), or
     - **Percentiles** (e.g., 95th) for “worst segment” stress.
   - Expose as **route-level** `surfaceRoughness` and `roughnessIndex` (and optionally a per-point or per-segment profile for advanced stress models).

2. **Multi-point sampling (current pattern):**
   - The app already uses **multiple sample boxes** along the route and **weighted averages** of slope and surface metrics (`aggregateSurface`). Each sample’s `calculateRealSurfaceMetrics` is **grid-wide** within that box, so the result is “average of whole-box roughness over several boxes,” not “roughness at each route point.”
   - **Enhancement:** For each sample box, optionally compute **route-segment roughness** by sampling roughness at each route point that falls inside that box, then averaging; use that instead of (or in addition to) the grid-wide average for that box when aggregating. That aligns with “roughness for the entire route.”

3. **Elevation-profile-based proxy:**
   - From the **route elevation profile** (already computed via `calculateRealElevationProfile`), one can derive a **longitudinal roughness proxy**, e.g. std dev of consecutive elevation differences or of detrended elevations. This does **not** replace TRI or 3×3 std dev but can complement it as a “path-only” roughness measure when no 2D window is used.

---

## 4. Implementation Guidance for the App

### 4.1 Add route-level roughness in the terrain service

**Suggested steps:**

1. **`getRoughnessAtPoint(coord, elevationData [, method])`**
   - Input: one coordinate, the elevation grid (or equivalent), optional `method`: `'tri'` or `'stddev'`.
   - Resolve the grid cell containing `coord` (reuse logic similar to `getElevationAtPoint`).
   - For that cell, take the 3×3 window:
     - **TRI:** `√[ Σ(center − n_i)² ]` over 8 neighbors, in meters.
     - **Std dev:** current formula (std dev of 9 values), in meters.
   - Return one roughness value (m) for that point.

2. **`calculateRouteRoughnessProfile(coordinates, elevationData [, method])`**
   - For each coordinate in `coordinates`, call `getRoughnessAtPoint(coord, elevationData, method)`.
   - Return:
     - `roughnesses`: array of per-point values (m),
     - `meanRoughness`: mean of those values (m),
     - `maxRoughness`: max over route (m),
     - `roughnessIndex`: same 0–100 scale as now, e.g. `min(100, meanRoughness * 10)` or `min(100, (distance-weighted mean) * 10)`.

3. **Use route-level roughness in stress and in API**
   - When a **route** is available (e.g., mission path), compute `calculateRouteRoughnessProfile(route.coordinates, elevationData)` and use its `meanRoughness` / `roughnessIndex` for:
     - Component stress (suspension, transmission, etc.) so that stress reflects **path** roughness,
     - Surface conditions / `surfaceType` if desired.
   - When only a **bounding box** is available (no path), keep existing grid-wide `calculateRealSurfaceMetrics` for backward compatibility.

### 4.2 Choosing TRI vs std dev

- **TRI:** Aligns with Riley et al. and much of the terrain/ecology literature; center-based definition.
- **Std dev (current):** Easier to keep consistent with existing `surfaceRoughness`/`roughnessIndex` semantics; already used in GIS.
- **Recommendation:** Prefer **TRI** for new route-level metrics if you want to cite Riley et al. and use their ruggedness bands; otherwise keep **std dev** but **sample it along the route** and aggregate (path-aware), which already improves stress accuracy.

### 4.3 Relation to stress calculations

- **Today:** Stress uses a **single** roughness value (grid-wide or multi-box weighted average). That does not reflect “roughness for the entire route.”
- **After change:** Use **route-level** `meanRoughness` or `roughnessIndex` (from `calculateRouteRoughnessProfile`) in stress formulas so that suspension, transmission, and other components see the roughness **along the driven path**. Optionally, use **percentile roughness** (e.g., 95th) for conservative “worst segment” stress.

---

## 5. Summary Table — Sources and Use in the App

| Source              | Measure          | Formula / definition                              | Route-level use in app                                      |
|---------------------|------------------|---------------------------------------------------|-------------------------------------------------------------|
| Riley et al. (1999) | TRI              | √[Σ(center − neighbor)²] over 8 neighbors         | Per-route-point TRI → mean or distance-weighted mean        |
| IRI (ASTM E1926)    | IRI              | Quarter-car on longitudinal profile; m/km         | Conceptual model for “path roughness”; DEM resolution limits |
| SAE / mobility      | RMSE, PSD, IRI   | Profile-based                                     | Route-level aggregate aligns with mobility/durability usage  |
| GIS / geomorphometry| Std dev 3×3      | σ of 9 elevations in window                       | Per-route-point std dev → mean (or keep as current default) |
| **Current backend** | Std dev 3×3      | σ over grid only                                  | Replace or supplement with **path-aware** route roughness   |

---

## 6. References (short)

1. Riley, S.J., S.D. DeGloria, and R. Elliot. 1999. “A Terrain Ruggedness Index that Quantifies Topographic Heterogeneity.” *Intermountain Journal of Sciences* 5(1–4): 23–27.
2. ASTM E1926, Standard Practice for Computing International Roughness Index of Roads from Longitudinal Profile Measurements.
3. Sayers, M.W., and S.M. Karamihas. *The Little Book of Profiling*. University of Michigan Transportation Research Institute.
4. SAE 2003-01-0218 (and related SAE/mobility docs on terrain roughness and vehicle durability).
5. Grohmann, C.H., and similar geomorphometry/GIS roughness work (e.g., std dev of elevation/slope in moving windows).

---

## 7. Tracker and Code References

- **ISS-009** in `Reports/12_BACKEND_ISSUES_TRACKER.md`: documents that backend roughness is std dev (mean-based), not Riley TRI; traction/obstacle are heuristics.
- **Terrain service:** `server/services/terrainAnalysisService.js`
  - `getElevationAtPoint(coord, elevationData)` — pattern for point-in-grid lookup.
  - `calculateRealElevationProfile(coordinates, elevationData)` — pattern for “per-route-point value → aggregate.”
  - `calculateRealSurfaceMetrics(elevationData)` — current grid-wide roughness; no route input.
  - Multi-point flow: `aggregateSurface` → weighted average of grid-wide surface metrics per sample box.

Using **path-aware** roughness (per-route-point TRI or std dev, then mean or distance-weighted mean) gives the app "roughness for the entire route" and ties stress to the traversed path in line with the scientific sources above.

---

## 8. Related Reports

| Report | Purpose |
|--------|---------|
| **`Reports/01_COMPONENT_STRESS_FORMULAS_REPORT.md`** | Where **roughnessIndex** / **surfaceRoughness** are consumed in stress formulas (suspension, etc.). Use when fixing or calibrating those formulas so they use route-level roughness from this report. |
