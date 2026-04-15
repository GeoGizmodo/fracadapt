# Comprehensive Summary: Cross Country Mobility (CCM) Modeling Using Triangulated Irregular Networks (TIN)

## Document Overview
This is a technical report (ERDC/GRL TR-22-5) from the US Army Engineer Research and Development Center's Geospatial Research Laboratory, published November 2022. It explores using Triangulated Irregular Networks (TINs) as an alternative to traditional raster-based methods for modeling cross-country vehicle mobility on terrain without established roads.

## Core Problem & Motivation

### The Challenge
Military operations require understanding how vehicles can traverse undeveloped terrain. Historically, this was done through hand-drawn maps or raster-based cost analysis, both with significant limitations.

### Limitations of Current Raster Methods
- Computationally expensive and time-consuming
- Large file sizes requiring multiple related datasets
- Inefficient for mobile/handheld devices with limited processing power
- Can lose fine terrain details through averaging and downsampling
- Pixelated visualization obscures smaller terrain features

### Proposed Solution
TINs offer a more efficient alternative by storing terrain data as irregularly-shaped triangles with integrated attributes, reducing file size and computation time while maintaining or improving terrain accuracy.

## Technical Methodology

### CCM Calculation Factors
The report evaluates and modifies existing Army formulas (from FM 5-33: Terrain Analysis) using four primary factors:

1. **F1 - Slope/Speed**: Maximum obtainable vehicle speed based on terrain slope
2. **F2 - Terrain Roughness**: Curvature measurement (replaces older Slope Intercept Frequency method) capturing terrain variability in both positive and negative directions
3. **F3 - Vegetation**: Impact of land cover on vehicle maneuverability (type, spacing, roughness)
4. **F4 - Soil**: Effect of soil type and moisture on vehicle speed

**Key Modification**: The report replaces the manual Slope Intercept Frequency (SIF) method with digital curvature calculation, which fits a plane to a 3×3 pixel neighborhood. This provides higher fidelity and reduces error compared to previous digitized methods.

**Normalization**: All factors are normalized to a 0-1 scale using the formula: Xn = (X - Xmin) / (Xmax - Xmin), where 0 indicates impassable terrain and 1 indicates no impediment to speed.

**Final Calculation**: Speed (kph) = F1 × F2 × F3 × F4

### TIN Creation & Attribution

**TIN Generation Process**:
- TINs are vector products derived from raster Digital Elevation Models (DEMs)
- Points are selected from the DEM and triangulated to form a network
- Three algorithms are compared:
  - **Random**: Selects random points
  - **VIP (Very Important Points)**: Selects significant points based on elevation variation
  - **NVIP (Not Very Important Points)**: Inverse of VIP, selects less significant points

**Triangle Density**: Resolution varies within a TIN—smaller triangles cluster over high-relief areas with greater elevation changes, while larger triangles cover flatter terrain.

**Attribution Method**:
- **Variable data** (elevation): Pixel values are averaged for each triangle
- **Thematic data** (LULC, soil): Modal (most common) pixel value is assigned to each triangle
- Additional vehicle-specific calculations are performed at runtime and stored in new attribute fields

### Routing Approach: Centroid vs. Edge

**Edge-Based Routing** (Initial approach):
- Uses triangle edges as the routing network
- Problem: Edges represent borders between dissimilar terrain types, potentially creating routes between very different conditions

**Centroid-Based Routing** (Selected approach):
- Uses center points of triangles to form the routing network
- Advantage: More accurately represents terrain characteristics by routing through similar areas
- Allows identification of routing corridors with better average values between triangles

## Testing & Validation

### Test Setup
- **Test Areas**: Four 2 km × 2 km areas of interest (AOIs) representing common terrain patterns:
  - Extreme Mountains
  - Mixed Relief
  - Mostly Flat
  - Flat Small Ridge

- **Data Sources**:
  - 1-meter resolution Buckeye DEMs
  - 30-meter VISNAV LULC (Land Use/Land Cover) rasters
  - 30-meter SoilScape soil rasters
  - All obtained from Army Geospatial Center's Common Map Background portal

- **Test Vehicle**: M917 Utility Vehicle in dry soil conditions
- **Comparison**: TIN results compared against SAGE (Situational Awareness Geospatially Enabled) raster-based CCM overlays

### Speed Classification
Results were categorized into five speed bins:
- ≤3 kph: Impassable
- ≤10 kph: Restricted
- ≤30 kph: Slow
- ≤55 kph: Passable
- ≤110 kph: Max Speed

(More granular than FM 5-33 due to increased resolution)

### Visualization
Red-to-green color scale applied:
- Red/Orange: No or restricted progress
- Yellow: Slow progress
- Green: Fastest progress

## Key Findings

### Similarities Between TIN and SAGE Methods
- Both identified the same general subareas with similar mobility levels
- Both selected low-slope, minimal land cover areas as passable
- Both identified high-slope and high-curvature areas as impassable
- Overall results are comparable

### Critical Differences

**Visualization Quality**:
- SAGE raster overlays appear rough with distinct pixelation
- TIN overlays are more detailed and capture smaller individual features
- TIN's variable triangle density better represents terrain complexity

**Area Classification Accuracy**:
- TIN method consistently identified more impassable area and less maximum-speed area across all AOIs
- Difference is most pronounced in areas with subtle terrain features

**Feature Detection Example** (Mostly Flat AOI subarea):
- SAGE: Classified 0.25 km × 0.25 km ridge area as mostly passable with some slow zones
- TIN: Revealed several impassable/restricted areas and higher total slow-movement zones
- TIN better captures the actual terrain impediments

**Area Quantification** (Table 2 comparison):
- Extreme Mountains: TIN identified 3.3M km² impassable vs. SAGE's 2.7M km²
- Mostly Flat: TIN identified 7,105 km² impassable vs. SAGE's 802 km²
- Flat Small Ridge: TIN identified 235,784 km² impassable vs. SAGE's 174,925 km²

## Advantages of TIN-Based CCM

1. **Integrated Network**: Single TIN serves both for analysis and routing, eliminating need for multiple related files
2. **Improved Visualization**: Better captures terrain contours and reveals feature details lost in raster averaging
3. **Reduced File Size**: Stores terrain characteristics more efficiently than multiple raster datasets
4. **Computational Efficiency**: Faster processing, especially beneficial for mobile/handheld devices
5. **Variable Resolution**: Automatically provides higher resolution over complex terrain and lower resolution over flat areas
6. **Accurate Feature Detection**: Reveals impediments and terrain nuances that raster downsampling obscures
7. **Flexible Point Selection**: User can adjust triangle density via point selection ratio to balance accuracy and performance

## Limitations & Considerations

- TIN generation may introduce minor errors in the final elevation model
- Boundary effects can occur where triangles become stretched at AOI edges
- Algorithm selection (Random, VIP, NVIP) affects TIN quality and accuracy
- Point selection ratio must be carefully chosen to balance detail and computational efficiency

## Practical Applications

- **Military Route Planning**: More accurate identification of passable vs. impassable terrain
- **Mission Planning**: Better terrain-aware vehicle routing and movement predictions
- **Mobile Operations**: Efficient processing on devices with limited computational resources
- **Visualization**: Clearer communication of terrain mobility constraints to commanders
- **Integration**: Can be integrated with Open Routing Interface (ORI) and other applications

## Conclusion

The report demonstrates that TINs provide a viable and superior alternative to raster-based CCM modeling. By achieving comparable accuracy to established methods while offering better visualization, reduced file storage, improved computational efficiency, and more accurate feature detection, TINs represent a significant advancement in terrain mobility analysis for military operations.

The modified CCM formula incorporating digital curvature measurement provides more precise terrain characterization than previous methods, and the centroid-based routing approach ensures routes traverse similar terrain types rather than crossing dissimilar boundaries.

## Reference Information

- **Report**: ERDC/GRL TR-22-5
- **Authors**: Sarah Rehrer, Andrew Griffin, Matthew Renner
- **Organization**: US Army Engineer Research and Development Center, Geospatial Research Laboratory
- **Date**: November 2022
- **Funding**: Office of the Under Secretary of Defense (USDI I2F) and US Army Corps of Engineers (USACE)
- **Classification**: Unclassified, approved for public release
- **Pages**: 30
