# Comprehensive Summary: Vehicle Mobility on Highly Organic Soils

## Document Overview
This is a technical report (ERDC/CRREL MP-20-8) from the US Army Engineer Research and Development Center's Cold Regions Research and Engineering Laboratory (ERDC-CRREL), published August 2020. The report presents field testing results of current military vehicles operating on highly organic soils (peat) found in northern regions, with implications for mobility modeling and military operations in these environments.

## Executive Summary
The report addresses a critical gap in military vehicle mobility modeling for northern regions with peat and highly organic soils. Current mobility prediction codes lack adequate algorithms for these terrain types, often severely restricting or marking them as "no-go" areas. This study provides empirical data from testing two modern military vehicles (HMMWV and SUSV) across multiple seasons on actual peat and organic soil sites, establishing baseline mobility parameters for future model improvements.

## Strategic Context & Motivation

### Geopolitical Drivers
- Renewed military interest in northern regions of the world
- Northern terrain dominance of boreal and sub-boreal environments (Scandinavia, Baltic States, Korea)
- Need for operational capability in these strategically important areas

### Technical Gap
- **Current Problem**: Existing vehicle mobility models use low strength values for unfrozen peat, resulting in overly conservative "no-go" predictions
- **Reality**: Specially designed vehicles with low ground pressure can traverse weak organic soils; some organic areas are drier than others; frozen organic soils have significantly increased strength
- **Knowledge Gap**: Current models don't adequately account for:
  - Seasonal variations in peat strength
  - Freezing/thawing cycles
  - Vegetation impacts on mobility
  - Modern military vehicle characteristics

### Historical Context
- Previous studies are outdated (mid-1980s and earlier)
- Wong et al. (1984): Used older tracked vehicles with different track designs
- Radforth & Rush (1964): Low ground pressure track vehicles on muskeg
- Shoop (1995): Equations for frozen peat based on 1940s-1980s data
- **Gap**: No comprehensive data on current military vehicles with modern loading configurations

## Field Testing Program

### Test Sites

#### 1. Camp Ethan Allen Training Site (CEATS), Vermont
- **Location**: Jericho, VT (home to Army Mountain Warfare School)
- **Advantages**: 
  - Proximity to CRREL for multi-season testing
  - Wide range of terrain and soil types
  - Flat, level test area eliminating slope effects
- **Soil Composition**: Organic layer typically 5-8 cm thick
- **Testing Seasons**: Winter (February 2019) and Spring (April 2019)

#### 2. Grantham Test Site, New Hampshire
- **Location**: South of CRREL in Grantham, NH
- **Advantages**: 
  - Different vegetation, soil composition, and moisture content than CEATS
  - Easy vehicle access (bordered by highway and state road)
- **Soil Types**: 
  - Sb: Saco mucky silty loam
  - Gw: Greenwood mucky peat
- **Organic Layer**: Typically 7-14 cm thick
- **Testing Season**: Spring/Summer (June 2019)

### Test Vehicles

#### 1. HMMWV (High Mobility Multipurpose Wheeled Vehicle)
- **Model**: 1097
- **Weight**: 2,994 kg
- **Ground Pressure**: 83.4 kPa (high pressure)
- **Tire Width**: 31.5 cm
- **Tire Diameter**: 93.0 cm
- **Center of Gravity Height**: 74.2 cm
- **Ground Clearance**: 40.6 cm
- **Purpose**: Common multi-purpose military vehicle

#### 2. SUSV (Small Unit Support Vehicle)
- **Model**: BV206
- **Weight**: 6,566 kg
- **Ground Pressure**: 13.3 kPa (low pressure - designed for soft terrain)
- **Track Width**: 61.0 cm
- **Track Length**: 198.1 cm
- **Center of Gravity Height**: 79.8 cm
- **Ground Clearance**: 35.6 cm
- **Purpose**: Specialized vehicle designed for soft terrain operation

**Vehicle Selection Rationale**: Both vehicles chosen for low ground pressure to maximize chances of traversing highly organic soil test sites across all seasonal conditions.

### Instrumentation

#### HMMWV Instrumentation
- Individual wheel force transducers (lateral, longitudinal, vertical forces and moments)
- 6-DOF IMU (surge, sway, heave, roll, pitch, yaw)
- 5th wheel for true vehicle speed measurement
- GPS for position and speed
- LiDAR for wheel rut measurement
- Angular encoders for individual wheel speeds
- FLIR camera for ground surface parameters
- Driver input sensors (steering angle, throttle position, brake pedal force)

#### SUSV Instrumentation
- 6-DOF IMU
- GPS for position and speed
- Wheel speed sensors
- LiDAR for track rut measurement
- FLIR camera for terrain surface conditions
- String potentiometer for steering angle (front/rear cab articulation)
- String potentiometer for throttle position (0-100%)
- Force transducer for brake pedal force

#### Soil Instrumentation & Measurements
- **Meteorological Stations**: Continuous monitoring from November through field testing
  - Soil moisture, soil and air temperature
  - Snow depth, liquid precipitation
  - Wind speed and direction, relative humidity
  - Air pressure, incoming solar radiation

- **Localized Soil Characterization**:
  - Troxler E-gauge (soil moisture, bulk density)
  - Field Scout (volumetric moisture)
  - Dynamic Cone Penetrometer (DCP) - soil strength profile
  - Army cone penetrometer - soil strength
  - Clegg hammer - soil surface strength
  - Split tube sampler - soil density, root structure, layering
  - Vegetation classification (above and below ground)

## Test Methods

### 1. Hard Surface Rolling Resistance (HSRR)
**Purpose**: Measure internal and external rolling resistance of vehicles on hard surfaces (asphalt)

**Components**:
- **Internal Resistance**: Transmission, transfer case, greased joints, bearing friction, track system friction
- **External Resistance**: Tire/track interaction with hard surface

**Procedure**:
- Test vehicle towed by tow vehicle with inline cable and load cell
- Constant speed: 10 km/h
- Transmission in neutral
- Flat, level hard surface

**Key Finding**: Temperature significantly affects HSRR due to grease/oil viscosity changes at low temperatures

### 2. Motion Resistance (MR)
**Purpose**: Measure force required to tow vehicle over given surface conditions

**Procedure**:
- Test vehicle towed in offset configuration (undisturbed surface)
- Constant speed: 10 km/h
- Cable and load cell assembly

**Calculation**: MR_net = MR_ts - HSRR
- MR_ts: Towed test surface motion resistance
- HSRR: Hard surface rolling resistance

**Interpretation**: Higher MR indicates greater terrain difficulty; caused by sinkage and surface interaction

### 3. Draw-Bar Pull (DBP)
**Purpose**: Measure net tractive force vehicle can generate on given surface

**Procedure**:
- Test vehicle connected in-line to hold-back vehicle with cable and load cell
- Test vehicle accelerates to 10 km/h
- Hold-back vehicle applies brakes while test vehicle applies throttle
- Maintains constant speed (zero acceleration) causing wheel/track slip

**Calculation**: Tf_net = m × a_v + F_c
- m: Vehicle mass
- a_v: Longitudinal acceleration
- F_c: Hold-back force on cable

**Post-Processing**: Accounts for intermittent acceleration to obtain true tractive force

## Experimental Results

### Test Conditions Summary

#### February Testing (CEATS - Winter)
- **Surface**: Snow over frozen organic soil and vegetation
- **Snow Depth**: Average 11.9 cm
- **Snow Density**: 0.318 g/cm³
- **Soil Condition**: Frozen

#### April Testing (CEATS - Spring)
- **Surface**: No snow, dormant vegetation
- **Soil Condition**: Firm, thawed
- **Rut Formation**: Neither vehicle left ruts during MR or DBP testing

#### June Testing (Grantham - Summer)
- **Surface**: Heavily vegetated, wet soil
- **Water Conditions**: Some areas with shallow standing surface water
- **Soil Condition**: Soft, significant rut formation where standing water present

### Hard Surface Rolling Resistance (HSRR) Results

**Key Findings**:
- Both vehicles show significant temperature dependence
- HMMWV and SUSV tested on same asphalt surface
- Temperature variation between test dates caused measurable HSRR differences
- Greases and oils become stiffer/more viscous at low temperatures
- **Importance**: HSRR must be measured at same temperature as other tests for accurate comparison

### Motion Resistance (MR) Results

**HMMWV vs. SUSV Comparison**:
- HMMWV significantly higher MR than SUSV
- Reason: HMMWV ground pressure (83.4 kPa) vs. SUSV (13.3 kPa)
- Higher ground pressure → larger sinkage → increased motion resistance

**Seasonal Trends** (Both vehicles):
- **February (Winter)**: Shallow snow layer increases MR due to sinkage
- **April (Spring)**: Lower MR - soil drier and firmer, no measurable sinkage
- **June (Summer)**: Highest MR - soft soil with notable sinkage

**Site Variability** (Grantham June):
- North side: Much wetter, lower elevation, more standing water → higher MR
- South side: Drier conditions → lower MR
- HMMWV deemed too heavy for north side (too soft)

**Key Insight**: Highly organic soils have wide variability in soil and vegetation conditions greatly affecting vehicle sinkage and motion resistance.

### Draw-Bar Pull (DBP) Results

#### February Testing (CEATS - Winter)
- **HMMWV**: Dug through snow, spun up vegetation from frozen soil
- **SUSV**: Also dug through snow to ground surface, spun up vegetation
- **Confirmation**: Both vehicles interacting with frozen soil, not just snow

#### April Testing (CEATS - Spring)
- **HMMWV**: No significant sinkage, vegetation removal from tire spinning
- **SUSV**: Spun up grass but did not dig into soil
- **Configuration**: SUSV required additional HMMWV with chains as hold-back vehicle

#### June Testing (Grantham - Summer)
- **HMMWV**: DBP values decreased with increasing moisture (no standing water → shallow water → deep standing water)
- **SUSV**: Tracks spun, ripped vegetation tops, but did not dig to soil surface
- **North vs. South**: Higher water table and grass-like vegetation had minimal effect on DBP values

**Key Findings** (Figure 10b):
- **SUSV**: 75-100% increase in traction when operating on non-snow covered, unfrozen organic soil
- **HMMWV**: >100% improvement in traction between winter and spring CEATS tests
- **HMMWV at Grantham**: Similar traction to winter CEATS due to high sinkage into wet organic soil

**Interpretation**: 
- Low ground pressure vehicles (SUSV) maintain better traction on soft organic soils
- High ground pressure vehicles (HMMWV) experience significant traction loss due to sinkage
- Frozen conditions improve traction for both vehicles
- Vegetation type and water content significantly affect traction

## Key Conclusions

### Vehicle Performance Insights

1. **Ground Pressure Impact**: 
   - HMMWV's higher ground pressure (83.4 kPa) causes greater sinkage and motion resistance
   - SUSV's low ground pressure (13.3 kPa) provides better flotation and traction

2. **Seasonal Effects**:
   - Frozen organic soils provide significantly better mobility than thawed soils
   - Snow cover increases motion resistance through sinkage
   - Wet conditions severely degrade HMMWV performance but have less impact on SUSV

3. **Soil Variability**:
   - Highly organic soils exhibit wide variability in soil and vegetation conditions
   - Standing water dramatically increases motion resistance
   - Vegetation type and density affect vehicle performance

4. **Vehicle-Specific Observations**:
   - **HMMWV**: Better suited for firmer conditions; struggles in wet, soft organic soils
   - **SUSV**: Designed for soft terrain; maintains better traction and lower motion resistance across conditions

### Implications for Mobility Modeling

- Current models underestimate mobility on organic soils by using overly conservative strength values
- Frozen organic soils warrant different treatment than unfrozen peat
- Vehicle ground pressure is critical factor in organic soil mobility
- Seasonal variations must be incorporated into predictive models
- Vegetation and water content significantly affect traversability

### Data Gaps Addressed

- First comprehensive testing of current military vehicles on highly organic soils
- Multi-seasonal data (winter, spring, summer) providing seasonal variation insights
- Comparison of wheeled vs. tracked vehicle performance on organic soils
- Quantified impact of ground pressure on mobility
- Real-world field data replacing outdated 1980s and earlier studies

## Future Work

- Complete summer "dry" organic soil testing (scheduled for 2019)
- Collect bare frozen soil data (missing seasonal condition)
- Test additional vehicle types and configurations
- Incorporate findings into existing mobility prediction codes
- Develop improved algorithms for peat and organic soil strength
- Expand testing to other northern regions (Scandinavia, Baltic States, Korea)

## Technical Specifications & Nomenclature

### Key Abbreviations
- **CEATS**: Camp Ethan Allen Training Site
- **CRREL**: Cold Regions Research and Engineering Laboratory
- **DBP**: Draw-Bar Pull (N)
- **DCP**: Dynamic Cone Penetrometer
- **FLIR**: Forward Looking InfraRed
- **GPS**: Global Positioning System
- **HMMWV**: High Mobility Multipurpose Wheeled Vehicle
- **HSRR**: Hard Surface Rolling Resistance (N)
- **IMU**: Inertial Measurement Unit
- **LiDAR**: Light Detection and Ranging
- **MR**: Motion Resistance (N)
- **SUSV**: Small Unit Support Vehicle

### Soil Classifications
- **Sb**: Saco mucky silty loam
- **Gw**: Greenwood mucky peat

## Reference Information

- **Report**: ERDC/CRREL MP-20-8
- **Authors**: Michael Parker, Alexander Stott, Mark Bodie, Susan Frankenstein, Sally Shoop
- **Organization**: US Army Engineer Research and Development Center, Cold Regions Research and Engineering Laboratory
- **Location**: 72 Lyme Road, Hanover, NH 03755
- **Date**: August 2020
- **Funding**: Assistant Secretary of the Army/Acquisitions, Logistics & Technology; Program Element 62784, Project AT40, Task 48
- **Classification**: Unclassified, approved for public release
- **Pages**: 13
- **Original Publication**: Proceedings of the ISTVS 15th European-African Regional Conference, Prague, Czech Republic, September 9-11, 2019

## Relevance to FracAdapt

This research directly supports FracAdapt's terrain intelligence capabilities by:
- Providing empirical vehicle mobility data for organic soil terrain
- Establishing baseline parameters for terrain-aware predictive maintenance
- Demonstrating seasonal variations in vehicle performance
- Offering data for improving terrain analysis algorithms
- Supporting mission planning with realistic mobility predictions on challenging terrain
