# Summary: Mobility Performance Algorithms for Small Unmanned Ground Vehicles

## Document Overview
ERDC TR-09-6 (May 2009) addresses the critical need to model and simulate Small Unmanned Ground Vehicles (SUGV) in Army military simulations. The report examines existing mobility performance algorithms and their applicability to unmanned vehicles in the 10-5000 lb weight range.

## Problem Statement
- Future Combat Systems (FCS) will include SUGV with 40% of military fleet potentially becoming robotic
- Deployed SUGV include TALON (80 lb), PackBot (50 lb), and Gator (2500 lb)
- Army simulations (COMBATXXI, OneSAF) use Standard Mobility API (STNDMob) for vehicle performance estimation
- **Gap**: Only Gator can be represented in STNDMob, and it's modeled as a manned vehicle
- Need to enhance and validate mobility models before SUGV can be simulated with confidence

## Vehicles Studied
- **TALON**: 80-140 lb tracked, electric, autonomous level 1, skid steering
- **PackBot**: 48 lb tracked, electric, autonomous level 1.5, skid steering
- **MATILDA**: 40 lb tracked, electric, autonomous level 1, skid steering
- **M151 Jeep**: 1,100 lb wheeled (manned, for comparison)
- **CRREL Instrumented Vehicle (CIV)**: 1978 Jeep Cherokee (manned, for comparison)

## Existing Mobility Models

### NATO Reference Mobility Model (NRMM)
- Comprehensive model predicting vehicle speed on roads, trails, and cross-country in all weather
- Calculates available traction and motion resistance on soft (deformable) surfaces
- Uses traction-versus-slip relationships with power-train capabilities
- Outputs: velocities up/down-slope, average velocity, speed-controlling algorithm code
- **Limitation**: Based on manned standard military vehicles; lacks terrain data at suitable fidelity for small vehicles

### Vehicle Dynamics Model (VEHDYN 4)
- Estimates vehicle speed limits based on driver tolerance of vibration (ride) or shock
- Three principal outputs:
  1. **Ride Performance**: Random vibrations from uneven surfaces; 6W absorbed power criterion for crew task effectiveness
  2. **Shock Performance**: Sudden severe vibrations from discrete obstacles; 2.5g vertical acceleration limit for manned vehicles
  3. **Obstacle Forces & Clearances**: Additional forces from slope climbing and chassis interference

### Standard Mobility API (STNDMob)
- Developed to support COMBATXXI and OneSAF entity-level simulations
- Based on NRMM with parametric or regional-based terrain
- **Fidelity Levels**:
  - Level 1-2: Currently used by COMBATXXI and OneSAF
  - Level 3: Groups vehicles into bins using representative vehicle for predictions
  - Level 4: Uses actual vehicle data instead of representative vehicle
- **Vehicle Bins**: Categorize vehicles by mobility characteristics (high-mobility tracked, medium-mobility tracked, etc.)

## Key Findings

### Applicable Algorithms
Most existing STNDMob algorithms are applicable to SUGV, including:
- Tractive force versus speed equations
- Maximum traction and braking coefficients
- Surface resistance calculations
- Visibility-limited speed
- Vehicle cornering resistance
- Vegetation-limited speed

### Critical Gaps Identified

1. **Wheeled Vehicle Skid Steering**: No existing algorithms for SUGV skid steering behavior
2. **Building Materials**: Data for surface traction on interior building floors and roofs needed
3. **Stair Climbing**: No algorithms for SUGV stair negotiation
4. **Wet Surface Conditions**: Lacking data; current 0.5 maximum traction coefficient on wet pavement may be too conservative for SUGV
5. **Vegetation Effects**: Heavy grass, small shrubs, and plants affect SUGV speeds much more than full-sized vehicles; current algorithms invalid
6. **Deep Snow Performance**: Algorithms exist but need implementation in STNDMob

### Performance Characteristics

#### Terrain Performance
- SUGV tested on sand, silt, slopes, and obstacles
- Performance predictions compared well using available STNDMob algorithms
- Acceleration performance documented for small vehicles

#### Obstacle Negotiation
- Maximum speed predictions for obstacle crossing developed
- Clearance and force data collected for SUGV
- Performance varies significantly by vehicle type and obstacle characteristics

#### Slope Performance
- Predictions made for dry and wet pavement
- Soft slippery soil performance characterized
- Vehicle-specific slope climbing capabilities documented

## SUGV-Specific Considerations

### Autonomous Operation
- SUGV operate with varying autonomy levels (1-2 on ALFUS scale)
- Driver effects algorithms need modification for robotic vehicles
- Response, reaction, and maneuver times differ from manned vehicles

### Electric Propulsion
- Most SUGV use electric motors (NiMH or similar batteries)
- Electric vehicle model developed for trafficability assessment
- Power limitations differ from internal combustion engines

### Terrain Interaction
- Lower ground pressure than manned vehicles
- Different traction characteristics on various surfaces
- Skid steering affects mobility differently than conventional steering

### Building Operations
- SUGV designed for urban operations and building reconnaissance
- Need algorithms for interior floor/roof surfaces
- Stair climbing capability critical for urban missions

## Recommendations

### Priority 1: Data Collection
1. **Wet Surface Traction**: Collect data on SUGV traction coefficients on wet pavement and building materials
2. **Building Materials**: Test SUGV performance on various interior floor types (tile, concrete, wood, carpet)
3. **Vegetation**: Characterize SUGV performance in heavy grass, shrubs, and dense vegetation
4. **Stair Climbing**: Develop algorithms and collect data for stair negotiation

### Priority 2: Algorithm Development
1. **Skid Steering**: Develop algorithms for wheeled SUGV skid steering behavior
2. **Obstacle Crossing**: Investigate higher-fidelity obstacle crossing using VEHDYN 4
3. **Generic Tractive Force Curve**: Develop normalized curve for vehicle weight and speed
4. **Deep Snow**: Implement existing snow performance algorithms in STNDMob

### Priority 3: Model Validation
1. **Verification Testing**: Conduct additional testing and model analysis
2. **Autonomous Vehicle Modeling**: Refine algorithms for robotic vs. manned vehicle differences
3. **Multi-Vehicle Scenarios**: Test performance predictions in complex terrain scenarios

## Technical Specifications

### Vehicle Weight Range
- 10-5000 lb Gross Vehicle Weight (GVW)
- Covers micro-robots (PackBot 50 lb) to small utility vehicles (Gator 2500 lb)

### Mobility Algorithms Covered
- Tractive force vs. speed
- Traction and braking coefficients
- Surface resistance
- Visibility-limited speed
- Cornering resistance
- Vegetation effects
- Slope performance
- Obstacle negotiation

### Terrain Features Addressed
- Roads and trails
- Cross-country terrain
- Soft deformable soils
- Vegetation
- Obstacles (discrete and distributed)
- Building materials and surfaces
- Snow and winter conditions

## Relevance to FracAdapt

This research directly supports FracAdapt's terrain intelligence and mobility prediction capabilities by:
- Providing algorithms for vehicle-terrain interaction modeling
- Establishing baseline performance data for small vehicles
- Defining terrain characteristics affecting vehicle mobility
- Supporting mission planning with realistic mobility predictions
- Enabling terrain-aware maintenance modeling based on vehicle stress
- Offering data for route optimization based on vehicle capabilities
- Informing component wear predictions based on terrain conditions

## Reference Information

- **Report**: ERDC TR-09-6
- **Authors**: Paul W. Richmond, George L. Mason, Victoria D. Moore, Barry A. Coutermarsh, Jason Pusey
- **Organization**: US Army Engineer Research and Development Center
- **Date**: May 2009
- **Classification**: Unclassified, approved for public release
- **Pages**: 90+ (with appendices)
- **Project**: UO-2005-37, Small Unmanned Ground Vehicles Models and Data
