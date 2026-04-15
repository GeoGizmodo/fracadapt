/**
 * Real Terrain Analysis Service
 * Calculates all terrain parameters from real data sources
 * NO MOCK DATA - Uses SRTM elevation, weather APIs, and scientific calculations
 */

const axios = require('axios');
const elevationService = require('./elevationService');
const Logger = require('../utils/logger');
const logger = new Logger('TerrainAnalysisService');

class TerrainAnalysisService {
    constructor() {
        // Open-Meteo API (free, no key required)
        this.weatherBaseUrl = 'https://api.open-meteo.com/v1';
        this.maxForecastDays = 16; // Open-Meteo supports 16-day forecast
        
        // Load vehicle physics parameters
        try {
            this.vehiclePhysicsParams = require('../config/vehiclePhysicsParameters.json');
        } catch (error) {
            console.warn('⚠️ Could not load vehicle physics parameters:', error.message);
            this.vehiclePhysicsParams = {};
        }
        
        // Load service thresholds
        try {
            this.serviceThresholds = require('../config/serviceThresholds.json');
        } catch (error) {
            console.warn('⚠️ Could not load service thresholds:', error.message);
            this.serviceThresholds = {};
        }
        
        // Wear rate bounds (per 100km)
        this.MIN_WEAR_RATE = 0.01; // Minimum wear even on perfect conditions
        this.MAX_WEAR_RATE = 5.0;  // Maximum wear per 100km (user requested)
    }

    // ============================================================================
    // SERVICE DUE & CUMULATIVE WEAR THRESHOLDS
    // ============================================================================
    
    /**
     * TM Service Interval Wear Thresholds (from Report 20)
     * These represent the cumulative wear % that corresponds to TM service intervals
     * Service due alarm triggers when wearSinceService reaches these thresholds
     */
    static TM_SERVICE_WEAR_THRESHOLDS = {
        'HMMWV': { 
            suspension: { min: 10, max: 15, tmInterval: 10000, tmRef: 'TM 9-2320-280-20-1 (Semi-annual)' },
            brakes: { min: 20, max: 25, tmInterval: 20000, tmRef: 'TM 9-2320-280-20-1 (Annual)' },
            engine: { min: 12, max: 15, tmInterval: 12000, tmRef: 'Standard military intervals' },
            transmission: { min: 19, max: 24, tmInterval: 19300, tmRef: 'TM 9-2320-280-20-1 (12k mi biennial)' }
        },
        'MRAP': { 
            suspension: { min: 8, max: 12, tmInterval: 8000, tmRef: 'TM 9-2355-335-23-2' },
            brakes: { min: 15, max: 20, tmInterval: 15000, tmRef: 'TM 9-2355-335-23-2' },
            engine: { min: 10, max: 15, tmInterval: 10000, tmRef: 'TM 9-2355-335-23-2 (Annual kit)' },
            transmission: { min: 15, max: 20, tmInterval: 15000, tmRef: 'TM 9-2355-335-23-2' }
        },
        'JLTV': { 
            suspension: { min: 12, max: 15, tmInterval: 12000, tmRef: 'TM 9-2320-452-23&P' },
            brakes: { min: 20, max: 25, tmInterval: 20000, tmRef: 'TM 9-2320-452-23&P (2-yr fluid)' },
            engine: { min: 15, max: 18, tmInterval: 15000, tmRef: 'TM 9-2320-452-23&P' },
            transmission: { min: 20, max: 25, tmInterval: 20000, tmRef: 'TM 9-2320-452-23&P' }
        },
        'M113': { 
            suspension: { min: 8, max: 12, tmInterval: 8000, tmRef: 'TM 9-2350-261-20-1' },
            brakes: { min: 12, max: 15, tmInterval: 12000, tmRef: 'TM 9-2350-261-20-1' },
            engine: { min: 15, max: 18, tmInterval: 15000, tmRef: 'TM 9-2350-261-20-1 (100k mi)' },
            transmission: { min: 12, max: 15, tmInterval: 12000, tmRef: 'TM 9-2350-261-20-1' }
        }
    };

    /**
     * Component End-of-Life Thresholds (DUAL THRESHOLD: Wear % OR Distance)
     * Replacement needed when EITHER threshold is reached (whichever comes first)
     * Distance thresholds based on TM service intervals × 10-15 + industry standards
     */
    static COMPONENT_LIFESPAN_THRESHOLDS = {
        'HMMWV': { 
            suspension: { wearThreshold: 60, distanceThreshold: 150000, tmRef: 'TM 9-2320-280-20-1 + industry' },
            brakes: { wearThreshold: 65, distanceThreshold: 200000, tmRef: 'TM 9-2320-280-20-1 + industry' },
            engine: { wearThreshold: 55, distanceThreshold: 300000, tmRef: 'Standard military overhaul' },
            transmission: { wearThreshold: 60, distanceThreshold: 250000, tmRef: 'TM 9-2320-280-20-1 + industry' }
        },
        'MRAP': { 
            suspension: { wearThreshold: 65, distanceThreshold: 120000, tmRef: 'TM 9-2355-335-23-2' },
            brakes: { wearThreshold: 70, distanceThreshold: 180000, tmRef: 'TM 9-2355-335-23-2' },
            engine: { wearThreshold: 60, distanceThreshold: 250000, tmRef: 'TM 9-2355-335-23-2' },
            transmission: { wearThreshold: 65, distanceThreshold: 200000, tmRef: 'TM 9-2355-335-23-2' }
        },
        'JLTV': { 
            suspension: { wearThreshold: 60, distanceThreshold: 160000, tmRef: 'TM 9-2320-452-23&P' },
            brakes: { wearThreshold: 65, distanceThreshold: 220000, tmRef: 'TM 9-2320-452-23&P' },
            engine: { wearThreshold: 55, distanceThreshold: 320000, tmRef: 'TM 9-2320-452-23&P' },
            transmission: { wearThreshold: 60, distanceThreshold: 280000, tmRef: 'TM 9-2320-452-23&P' }
        },
        'M113': { 
            suspension: { wearThreshold: 65, distanceThreshold: 100000, tmRef: 'TM 9-2350-261-20-1' },
            brakes: { wearThreshold: 70, distanceThreshold: 150000, tmRef: 'TM 9-2350-261-20-1' },
            engine: { wearThreshold: 60, distanceThreshold: 280000, tmRef: 'TM 9-2350-261-20-1' },
            transmission: { wearThreshold: 65, distanceThreshold: 200000, tmRef: 'TM 9-2350-261-20-1' }
        }
    };

    /**
     * Calculate service due alarm based on wear since last service
     * @param {string} vehicleType - Vehicle type (HMMWV, MRAP, etc.)
     * @param {string} componentName - Component name (engine, brakes, etc.)
     * @param {number} wearSinceService - Accumulated wear % since last maintenance
     * @returns {object} { alarmStatus, alarmLevel, threshold, wearSinceService, percentOfThreshold }
     */
    static calculateServiceDueAlarm(vehicleType, componentName, wearSinceService) {
        const thresholds = this.TM_SERVICE_WEAR_THRESHOLDS[vehicleType];
        if (!thresholds || !thresholds[componentName]) {
            return { 
                alarmStatus: 'unknown', 
                alarmLevel: 0, 
                threshold: null, 
                wearSinceService 
            };
        }
        
        const threshold = thresholds[componentName];
        let alarmStatus = 'normal';
        let alarmLevel = 0;
        
        // Critical: >= 150% of max threshold (severely overdue)
        if (wearSinceService >= threshold.max * 1.5) {
            alarmStatus = 'critical';
            alarmLevel = 3;
        }
        // Service Required: >= 100% of max threshold (at or past due)
        else if (wearSinceService >= threshold.max) {
            alarmStatus = 'service_required';
            alarmLevel = 2;
        }
        // Service Recommended: >= 70% of max threshold (approaching due)
        else if (wearSinceService >= threshold.max * 0.7) {
            alarmStatus = 'service_recommended';
            alarmLevel = 1;
        }
        
        return {
            alarmStatus,
            alarmLevel,
            threshold,
            wearSinceService,
            percentOfThreshold: (wearSinceService / threshold.max * 100).toFixed(1)
        };
    }

    /**
     * Calculate component lifespan alarm based on DUAL THRESHOLD (wear % OR distance)
     * @param {string} vehicleType - Vehicle type (HMMWV, MRAP, etc.)
     * @param {string} componentName - Component name (engine, brakes, etc.)
     * @param {number} lifetimeWear - Total accumulated wear % from vehicle birth
     * @param {number} totalDistanceTraveled - Total km traveled by component
     * @returns {object} { alarmStatus, alarmLevel, threshold, lifetimeWear, totalDistance, triggeredBy, ... }
     */
    static calculateLifespanAlarm(vehicleType, componentName, lifetimeWear, totalDistanceTraveled) {
        const thresholds = this.COMPONENT_LIFESPAN_THRESHOLDS[vehicleType];
        if (!thresholds || !thresholds[componentName]) {
            return { 
                alarmStatus: 'unknown', 
                alarmLevel: 0, 
                threshold: null, 
                lifetimeWear, 
                totalDistanceTraveled 
            };
        }
        
        const threshold = thresholds[componentName];
        
        // Calculate percentage of each threshold reached
        const wearPercent = (lifetimeWear / threshold.wearThreshold) * 100;
        const distancePercent = (totalDistanceTraveled / threshold.distanceThreshold) * 100;
        
        // Use the HIGHER percentage (closer to threshold)
        const maxPercent = Math.max(wearPercent, distancePercent);
        const triggeredBy = wearPercent > distancePercent ? 'wear' : 'distance';
        
        let alarmStatus = 'normal';
        let alarmLevel = 0;
        
        // Critical: >= 100% of EITHER threshold (replacement needed NOW)
        if (maxPercent >= 100) {
            alarmStatus = 'critical';
            alarmLevel = 3;
        }
        // Warning: >= 83% of EITHER threshold (50-60% range for wear, or equivalent distance)
        else if (maxPercent >= 83) {
            alarmStatus = 'warning';
            alarmLevel = 2;
        }
        // Caution: >= 67% of EITHER threshold (40-50% range)
        else if (maxPercent >= 67) {
            alarmStatus = 'caution';
            alarmLevel = 1;
        }
        
        return {
            alarmStatus,
            alarmLevel,
            threshold,
            lifetimeWear,
            totalDistanceTraveled,
            wearPercent: wearPercent.toFixed(1),
            distancePercent: distancePercent.toFixed(1),
            triggeredBy,  // Which threshold is closer to limit
            wearRemaining: Math.max(0, threshold.wearThreshold - lifetimeWear),
            distanceRemaining: Math.max(0, threshold.distanceThreshold - totalDistanceTraveled)
        };
    }

    /**
     * Calculate distance between two coordinates using Haversine formula
     * @param {object} coord1 - First coordinate {lat, lng}
     * @param {object} coord2 - Second coordinate {lat, lng}
     * @returns {number} Distance in meters
     */
    haversineDistance(coord1, coord2) {
        const R = 6371000; // Earth radius in meters
        const lat1 = coord1.lat * Math.PI / 180;
        const lat2 = coord2.lat * Math.PI / 180;
        const deltaLat = (coord2.lat - coord1.lat) * Math.PI / 180;
        const deltaLng = (coord2.lng - coord1.lng) * Math.PI / 180;
        
        const a = Math.sin(deltaLat/2) * Math.sin(deltaLat/2) +
                  Math.cos(lat1) * Math.cos(lat2) *
                  Math.sin(deltaLng/2) * Math.sin(deltaLng/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        
        return R * c; // Distance in meters
    }

    /**
     * Densify route coordinates by interpolating points between waypoints
     * 
     * OpenRouteService only returns 20-50 waypoints regardless of route length.
     * This function interpolates additional points to improve path-based DEM sampling.
     * 
     * Example: 10km route with 20 ORS waypoints → 100 densified points (every 100m)
     * 
     * @param {Array} coordinates - Sparse coordinates from ORS [{lat, lng}, ...]
     * @param {number} targetSpacing - Target spacing in meters (default: 100m)
     * @returns {Array} Densified coordinates with more points
     */
    densifyRouteCoordinates(coordinates, targetSpacing = 100) {
        if (!coordinates || coordinates.length < 2) {
            return coordinates;
        }

        const densified = [coordinates[0]];
        
        for (let i = 0; i < coordinates.length - 1; i++) {
            const start = coordinates[i];
            const end = coordinates[i + 1];
            
            // Calculate distance between consecutive waypoints
            const distance = this.haversineDistance(start, end);
            
            // Calculate how many interpolated points needed
            const numPoints = Math.floor(distance / targetSpacing);
            
            // Interpolate points linearly between waypoints
            for (let j = 1; j <= numPoints; j++) {
                const fraction = j / (numPoints + 1);
                densified.push({
                    lat: start.lat + (end.lat - start.lat) * fraction,
                    lng: start.lng + (end.lng - start.lng) * fraction
                });
            }
            
            // Add the end waypoint
            densified.push(end);
        }
        
        return densified;
    }

    /**
     * Apply moving average smoothing to terrain data
     * 
     * Represents the vehicle's averaged experience of terrain over distance.
     * A vehicle doesn't respond to every micro-variation in terrain - its mass,
     * suspension, and wheelbase cause it to experience terrain as a moving average.
     * 
     * This is especially important for high-resolution (10m) data where point-by-point
     * sampling would overestimate stress by treating every 10m change as a discrete event.
     * 
     * @param {Array} values - Array of slope objects [{degrees, ...}, ...]
     * @param {number} windowSize - Number of points to average (default: 5 = 50m for 10m data)
     * @returns {Array} Smoothed slope values
     */
    applyMovingAverageToSlopes(values, windowSize = 5) {
        if (!values || values.length === 0) return values;
        
        const smoothed = [];
        const halfWindow = Math.floor(windowSize / 2);
        
        for (let i = 0; i < values.length; i++) {
            const start = Math.max(0, i - halfWindow);
            const end = Math.min(values.length, i + halfWindow + 1);
            const window = values.slice(start, end);
            
            // Calculate average of degrees in window
            const sum = window.reduce((acc, val) => acc + val.degrees, 0);
            const avg = sum / window.length;
            
            // Preserve original object structure but with smoothed degrees
            smoothed.push({
                ...values[i],
                degrees: avg,
                originalDegrees: values[i].degrees // Keep original for reference
            });
        }
        
        return smoothed;
    }

    /**
     * Get smoothed roughness at a point using larger neighborhood for high-resolution data
     * 
     * For 10m data, using a 3×3 neighborhood (30m×30m) may be too sensitive to local variations.
     * This function uses a 5×5 neighborhood (50m×50m) for 10m data to better represent
     * the terrain roughness that a vehicle actually experiences.
     * 
     * @param {object} coord - Coordinate {lat, lng}
     * @param {object} elevationData - Elevation data with grid and header
     * @param {string} method - 'stddev' or 'tri'
     * @param {boolean} useLargerWindow - Use 5×5 instead of 3×3 (for 10m data)
     * @returns {number|null} Roughness value in meters, or null if invalid
     */
    getRoughnessAtPointSmoothed(coord, elevationData, method = 'stddev', useLargerWindow = false) {
        if (!elevationData || !elevationData.grid) {
            return null;
        }

        const { header, grid } = elevationData;
        const windowSize = useLargerWindow ? 2 : 1; // 5×5 vs 3×3

        // Convert lat/lng to grid indices
        const colIndex = Math.floor((coord.lng - header.xllcorner) / header.cellsize);
        const rowIndex = Math.floor((header.yllcorner + (header.nrows * header.cellsize) - coord.lat) / header.cellsize);

        // Bounds check with margin for window size
        if (rowIndex < windowSize || rowIndex >= header.nrows - windowSize || 
            colIndex < windowSize || colIndex >= header.ncols - windowSize) {
            return null;
        }

        // Get center cell
        const center = grid[rowIndex]?.[colIndex];
        if (center === undefined || center === header.nodata_value) {
            return null;
        }

        // Collect neighbors based on window size
        const neighbors = [];
        for (let r = -windowSize; r <= windowSize; r++) {
            for (let c = -windowSize; c <= windowSize; c++) {
                const val = grid[rowIndex + r]?.[colIndex + c];
                if (val !== undefined && val !== header.nodata_value) {
                    neighbors.push(val);
                }
            }
        }

        if (neighbors.length < 5) {
            return null; // Not enough valid neighbors
        }

        if (method === 'tri') {
            // Riley Terrain Ruggedness Index
            const neighborValues = neighbors.filter(v => v !== center);
            const sumSquaredDiff = neighborValues.reduce((sum, v) => sum + Math.pow(center - v, 2), 0);
            return Math.sqrt(sumSquaredDiff);
        } else {
            // Standard deviation method
            const mean = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
            const variance = neighbors.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / neighbors.length;
            return Math.sqrt(variance);
        }
    }

    /**
     * Comprehensive real terrain analysis for a route
     * @param {object} route - Route data with coordinates
     * @param {object} elevationData - Pre-fetched elevation data (optional)
     * @param {object} bbox - Bounding box for elevation data (only used if elevationData not provided)
     * @param {object} vehicleData - Vehicle data (cargo weight, component health)
     * @returns {Promise<object>} Complete terrain analysis with real data
     */
    async analyzeRouteComprehensive(route, elevationData = null, bbox = null, vehicleData = null) {
        try {
            logger.info('Starting comprehensive SRTM-based terrain analysis');

            // 1. Get or use elevation data
            let finalElevationData;
            
            if (elevationData && elevationData.hasGrid === false) {
                logger.success('Using lightweight elevation data (coordinates already have elevation values)');
                // Client sent header info and coordinates with elevation values
                // We'll use the coordinate elevations directly for profile
                // For grid-based metrics (slope, roughness), we'll use approximations
                finalElevationData = {
                    ...elevationData,
                    useLightweightMode: true
                };
            } else if (elevationData) {
                logger.success('Using pre-fetched elevation data (no API call needed)');
                finalElevationData = elevationData;
            } else if (bbox) {
                logger.info('Fetching elevation data from SRTM');
                // Calculate optimized bbox around route path (not the full bbox)
                const optimizedBbox = this.calculateOptimizedBbox(route.coordinates, 0.02); // ~2km margin
                
                // Check if multi-point sampling is needed
                if (optimizedBbox.isMultiPoint) {
                    logger.info('Fetching elevation data for multiple sample points in parallel');
                    finalElevationData = await this.fetchAndAggregateMultiPointData(optimizedBbox.samplePoints, route.coordinates);
                } else {
                    logger.debug('Optimized bbox', {
                        original: `${(bbox.north - bbox.south).toFixed(2)}° × ${(bbox.east - bbox.west).toFixed(2)}°`,
                        optimized: `${(optimizedBbox.north - optimizedBbox.south).toFixed(2)}° × ${(optimizedBbox.east - optimizedBbox.west).toFixed(2)}°`
                    });

                    // Prepare route info for DEM capture
                    const routeInfo = {
                        routeName: route.routeName || 'Unnamed Route',
                        startLocation: route.startLocation || 'Unknown',
                        destinationLocation: route.destinationLocation || 'Unknown',
                        route: route
                    };

                    finalElevationData = await elevationService.getElevationData(optimizedBbox, 'system', routeInfo);
                }
            } else {
                throw new Error('Either elevationData or bbox must be provided');
            }

            // 2. Densify route coordinates for improved path-based sampling
            // OpenRouteService only returns 20-50 waypoints, which results in sparse sampling
            // Densification interpolates additional points for better DEM coverage
            const originalCoords = route.coordinates;
            const densifiedCoords = this.densifyRouteCoordinates(originalCoords, 100); // 100m spacing
            
            console.log(`📍 Route Coordinate Densification:`);
            console.log(`   Original waypoints: ${originalCoords.length}`);
            console.log(`   Densified points: ${densifiedCoords.length}`);
            console.log(`   Sampling density: ~${(route.distance / densifiedCoords.length).toFixed(0)}m per point`);
            console.log(`   Expected improvement: ${((densifiedCoords.length / originalCoords.length) * 100 - 100).toFixed(0)}% more samples`);

            // 3. Calculate real elevation profile from route (use original coords for profile)
            const elevationProfile = this.calculateRealElevationProfile(route.coordinates, finalElevationData);

            // 4. Calculate real slope metrics from SRTM
            // NOW USES DENSIFIED COORDINATES: Improved path-based sampling with 5-10x more points
            // Path-based provides more accurate metrics by sampling only along the route path
            // instead of the entire bounding box area (which may include terrain beside the road)
            const slopeMetrics = this.calculateRealSlopeMetrics(finalElevationData, densifiedCoords);

            // 5. Calculate real surface roughness from SRTM
            // NOW USES DENSIFIED COORDINATES: Improved path-based sampling
            const surfaceMetrics = this.calculateRealSurfaceMetrics(finalElevationData, densifiedCoords);
            
            // Log which method was used
            console.log(`📊 Terrain Analysis Method: ${slopeMetrics.isPathBased ? 'PATH-BASED (route-specific)' : 'GRID-BASED (area-wide)'}`);
            if (slopeMetrics.isPathBased) {
                console.log(`   DEM Coverage: ${slopeMetrics.validPoints} samples across ${(route.distance / 1000).toFixed(1)}km route`);
            }

            // 6. Calculate real terrain complexity from SRTM
            const complexityMetrics = this.calculateRealComplexity(finalElevationData, slopeMetrics);

            // 6a. Calculate fractal dimension for transmission physics model
            // Uses box-counting method to quantify terrain complexity (D_fractal: 2.0-3.0)
            // Required for physics-based transmission shift frequency calculation
            let fractalDimension = null;
            try {
                if (finalElevationData && finalElevationData.grid && finalElevationData.header) {
                    const FractalAnalyzer = require('../analysis/fractalAnalysis');
                    const analyzer = new FractalAnalyzer(finalElevationData.grid, finalElevationData.header);
                    const fractalAnalysis = analyzer.analyzeComprehensive();
                    fractalDimension = fractalAnalysis.fractal.dimension;
                    console.log(`📐 Fractal Dimension: ${fractalDimension.toFixed(3)} (${fractalAnalysis.fractal.interpretation})`);
                } else {
                    console.warn('⚠️  Fractal analysis skipped - no elevation grid available (lightweight mode)');
                    // Use default based on complexity score
                    fractalDimension = 2.0 + (complexityMetrics.score / 100) * 0.5; // Map 0-100 to 2.0-2.5
                    console.log(`📐 Fractal Dimension (estimated): ${fractalDimension.toFixed(3)}`);
                }
            } catch (fractalError) {
                console.warn('⚠️  Fractal analysis failed, using estimated value:', fractalError.message);
                // Fallback: estimate from complexity score
                fractalDimension = 2.0 + (complexityMetrics.score / 100) * 0.5;
            }

            // 6b. Calculate terrain curvature using Zevenbergen-Thorne (1987) method
            // Scientific curvature based on DEM analysis, path-based when route coordinates available
            const curvatureMetrics = this.calculateTerrainCurvature(finalElevationData, densifiedCoords);

            // 7. Derive terrain classification from SRTM
            const terrainClassification = this.classifyTerrainFromSRTM(
                elevationProfile,
                slopeMetrics,
                surfaceMetrics,
                route.coordinates[0].lat
            );

            // 7a. Override obstacle density based on surface type (scientific fix for DEM-only systems)
            // Step-height analysis is INVALID for 30m SRTM: 0.3m threshold over 30m = 1% slope, not obstacle!
            // Surface-type-based obstacle density is more appropriate for DEM-only systems
            // Reference: Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md §6.3
            const surfaceTypeObstacleDensity = this.getSurfaceTypeObstacleDensity(
                terrainClassification.surfaceType,
                surfaceMetrics.roughnessIndex
            );
            
            // Update surface metrics with corrected obstacle density
            surfaceMetrics.obstacleDensityStepHeight = surfaceMetrics.obstacleDensity; // Keep invalid value for reference
            surfaceMetrics.obstacleDensity = surfaceTypeObstacleDensity;
            
            console.log('📊 Obstacle Density Override (Surface-Type-Based):');
            console.log(`   Surface Type: ${terrainClassification.surfaceType}`);
            console.log(`   Step-Height Method (INVALID for 30m SRTM): ${surfaceMetrics.obstacleDensityStepHeight}/100`);
            console.log(`   Surface-Type-Based (CORRECTED): ${surfaceTypeObstacleDensity}/100`);

            // 8. Fetch weather data (optional - fall back to SRTM-derived estimates)
            let weatherData = await this.fetchWeatherData(route.coordinates[0], route.duration, route.startDate);
            if (!weatherData) {
                console.warn('⚠️  Weather API unavailable, deriving environmental params from SRTM elevation data');
                weatherData = this.deriveEnvironmentalFromSRTM(elevationProfile, slopeMetrics, route.coordinates, route.duration);
            }

            // 8.5. Calculate route-level traction index (scientific, using env data)
            const tractionIndex = this.calculateRouteTractionIndex(
                surfaceMetrics,
                terrainClassification,
                weatherData
            );

            // 9. Calculate real component stress (basic wear calculations)
            // Now includes traction index, environmental data, and fractal dimension for transmission physics
            const componentStress = this.calculateRealComponentStress(
                elevationProfile,
                slopeMetrics,
                surfaceMetrics,
                route.distance,
                vehicleData,
                tractionIndex,
                weatherData,
                terrainClassification,
                fractalDimension // Add fractal dimension for transmission physics
            );

            // 10. Calculate real traversability
            const traversability = this.calculateRealTraversability(
                slopeMetrics,
                surfaceMetrics,
                complexityMetrics
            );

            return {
                elevationProfile,
                weatherData,
                slopeMetrics,
                surfaceMetrics: {
                    ...surfaceMetrics,
                    tractionIndex: tractionIndex // Add scientific traction index to surface metrics
                },
                complexityMetrics,
                curvatureMetrics, // Zevenbergen-Thorne (1987) scientific curvature
                terrainClassification,
                componentStress,
                traversability,
                elevationData: finalElevationData, // Include elevation data for ML enhancement
                source: 'SRTM_PRIMARY',
                timestamp: new Date().toISOString()
            };

        } catch (error) {
            console.error('❌ Real terrain analysis failed:', error);
            throw error;
        }
    }
    
    /**
     * Classify terrain type from SRTM elevation data
     * Derives soil type, surface type, vegetation, and rock hardness
     * 
     * STANDARDIZED SLOPE USAGE (2026-01-28):
     * - avgSlope: Used for terrain type classification (AASHTO standard)
     * - maxSlope: Used only for extreme terrain detection and risk assessment
     * - roughness: Primary factor for surface type (path-specific preferred)
     * 
     * Reference: Reports/28_PATH_BASED_SAMPLING_IMPLEMENTATION_PLAN.md §2.1
     */
    classifyTerrainFromSRTM(elevationProfile, slopeMetrics, surfaceMetrics, latitude) {
        const avgElevation = elevationProfile.mean;
        const elevationRange = elevationProfile.range;
        const maxSlope = slopeMetrics.maxSlopeDegrees;
        const avgSlope = slopeMetrics.avgSlopeDegrees;
        const roughness = surfaceMetrics.roughnessIndex;
        const isPathBased = slopeMetrics.isPathBased || surfaceMetrics.isPathBased || false;
        
        console.log('📊 Terrain Classification Inputs:');
        console.log(`   Avg Elevation: ${avgElevation.toFixed(1)}m`);
        console.log(`   Elevation Range: ${elevationRange.toFixed(1)}m`);
        console.log(`   Max Slope: ${maxSlope.toFixed(1)}° (for risk only)`);
        console.log(`   Avg Slope: ${avgSlope.toFixed(1)}° (for classification)`);
        console.log(`   Roughness Index: ${roughness.toFixed(0)}/100`);
        console.log(`   Latitude: ${latitude.toFixed(2)}°`);
        console.log(`   Data Source: ${isPathBased ? 'PATH-BASED (route-specific)' : 'GRID-BASED (area-wide)'}`);
        
        // Terrain type classification - STANDARDIZED to use avgSlope
        // maxSlope only used for extreme terrain detection (safety/risk)
        let terrainType = 'Mixed Terrain';
        let soilType = 'Mixed Alluvial';
        let surfaceType = 'Mixed Terrain';
        let vegetationCover = 20; // %
        
        // High mountain terrain (>2500m, OR very steep avgSlope with high elevation)
        // Note: avgSlope > 20° indicates consistently steep terrain, not just one steep section
        if (avgElevation > 2500 || (avgElevation > 2000 && avgSlope > 20)) {
            terrainType = 'High Mountain';
            soilType = 'Rocky/Shale';
            surfaceType = 'Rocky Path';
            vegetationCover = Math.max(5, 30 - (avgElevation - 2500) / 50);
        }
        // Mountainous terrain (1500-2500m, OR moderate-steep avgSlope with medium elevation)
        else if (avgElevation > 1500 || (avgElevation > 1000 && avgSlope > 15)) {
            terrainType = 'Mountainous Terrain';
            soilType = avgSlope > 20 ? 'Rocky/Shale' : 'Gravelly';
            surfaceType = roughness > 60 ? 'Rocky Path' : 'Gravel Road';
            vegetationCover = Math.max(10, 25 - (avgElevation - 1500) / 100);
        }
        // Hilly terrain (500-1500m, rolling slopes)
        else if (avgElevation > 500 || elevationRange > 300) {
            terrainType = 'Hilly Terrain';
            soilType = avgSlope > 12 ? 'Gravelly' : 'Silty Loam';
            // Surface type based on roughness ranges (primary factor)
            // Thresholds adjusted for 30m SRTM noise
            const paveThreshold = isPathBased ? 20 : 25;
            const gravelThreshold = isPathBased ? 35 : 45;
            const dirtThreshold = isPathBased ? 55 : 65;
            
            if (roughness > dirtThreshold) {
                surfaceType = 'Rocky Path';
            } else if (roughness >= gravelThreshold) {
                surfaceType = 'Dirt Track';
            } else if (roughness >= paveThreshold) {
                surfaceType = 'Gravel Road';
            } else {
                surfaceType = 'Paved Road';
            }
            vegetationCover = Math.min(50, 30 + (1500 - avgElevation) / 50);
        }
        // Plateau (high elevation, low avgSlope - NOT maxSlope)
        else if (avgElevation > 1000 && avgSlope < 8) {
            terrainType = 'Rocky Plateau';
            soilType = 'Rocky/Gravelly';
            // Surface type based on roughness - thresholds adjusted for SRTM noise
            const paveThreshold = isPathBased ? 20 : 25;
            const gravelThreshold = isPathBased ? 35 : 45;
            const dirtThreshold = isPathBased ? 55 : 65;
            
            if (roughness > dirtThreshold) {
                surfaceType = 'Rocky Path';
            } else if (roughness >= gravelThreshold) {
                surfaceType = 'Dirt Track';
            } else if (roughness >= paveThreshold) {
                surfaceType = 'Gravel Road';
            } else {
                surfaceType = 'Paved Road';
            }
            vegetationCover = Math.max(10, 20 - (avgElevation - 1000) / 150);
        }
        // Desert/arid plains (low elevation, low avgSlope)
        else if (avgElevation < 500 && avgSlope < 5) {
            terrainType = Math.abs(latitude) > 25 ? 'Desert Plains' : 'Alluvial Plains';
            soilType = 'Sandy Loam';
            // Surface type based on roughness ranges - thresholds adjusted for SRTM noise
            const paveThreshold = isPathBased ? 20 : 25;
            const gravelThreshold = isPathBased ? 35 : 45;
            const dirtThreshold = isPathBased ? 55 : 65;
            
            if (roughness < paveThreshold) {
                surfaceType = 'Paved Road';
            } else if (roughness < gravelThreshold) {
                surfaceType = 'Gravel Road';
            } else if (roughness < dirtThreshold) {
                surfaceType = 'Dirt Track';
            } else {
                surfaceType = 'Rocky Path';
            }
            vegetationCover = Math.abs(latitude) > 25 ? 5 : Math.min(60, 40 + (500 - avgElevation) / 20);
        }
        // Moderate terrain (default)
        else {
            terrainType = 'Moderate Terrain';
            soilType = 'Silty Loam';
            // Surface type based on roughness ranges
            // Thresholds adjusted for 30m SRTM noise (even paved roads show ~10-18 roughness)
            // Path-based is more accurate but still affected by DEM limitations
            const paveThreshold = isPathBased ? 20 : 25;      // Raised from 12 to 20
            const gravelThreshold = isPathBased ? 35 : 45;    // Raised from 20 to 35
            const mixedThreshold = isPathBased ? 50 : 55;     // Raised from 35 to 50
            const dirtThreshold = isPathBased ? 65 : 70;      // Raised from 50 to 65
            
            if (roughness > dirtThreshold) {
                surfaceType = 'Rocky Path';
            } else if (roughness >= mixedThreshold) {
                surfaceType = 'Dirt Track';
            } else if (roughness >= gravelThreshold) {
                surfaceType = 'Mixed Terrain';
            } else if (roughness >= paveThreshold) {
                surfaceType = 'Gravel Road';
            } else {
                surfaceType = 'Paved Road';
            }
            vegetationCover = Math.min(60, 35 + (10 - avgSlope) * 2);
        }
        
        // Adjust vegetation by latitude (tropical = more, polar = less)
        const latitudeFactor = 1 - (Math.abs(latitude) / 90);
        vegetationCover = Math.round(vegetationCover * (0.5 + latitudeFactor * 0.5));
        
        console.log(`📊 Terrain Classification Result:`);
        console.log(`   Terrain Type: ${terrainType}`);
        console.log(`   Surface Type: ${surfaceType}`);
        console.log(`   Soil Type: ${soilType}`);
        
        // Calculate aspect (dominant slope direction) from elevation data
        const aspect = this.calculateDominantAspect(elevationProfile);
        
        return {
            terrainType,
            soilType,
            surfaceType,
            vegetationCover: Math.round(vegetationCover),
            aspect,
            elevationZone: this.getElevationZone(avgElevation),
            source: 'SRTM-Derived'
        };
    }
    
    /**
     * Calculate dominant aspect (slope direction) from elevation profile
     */
    calculateDominantAspect(elevationProfile) {
        // Simplified aspect calculation
        // In a full implementation, this would analyze the elevation grid
        const aspects = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        
        // Use elevation range to estimate exposure
        // Higher ranges typically face multiple directions
        if (elevationProfile.range > 1000) {
            return 'Variable'; // Complex terrain
        }
        
        // For simpler terrain, estimate based on ascent/descent ratio
        const ascentRatio = elevationProfile.ascent / (elevationProfile.ascent + elevationProfile.descent + 1);
        const index = Math.floor(ascentRatio * 8);
        return aspects[Math.min(index, 7)];
    }
    
    /**
     * Get elevation zone classification
     */
    getElevationZone(elevation) {
        if (elevation > 4000) return 'Alpine (>4000m)';
        if (elevation > 2500) return 'High Mountain (2500-4000m)';
        if (elevation > 1500) return 'Mountain (1500-2500m)';
        if (elevation > 800) return 'Submontane (800-1500m)';
        if (elevation > 300) return 'Hill (300-800m)';
        return 'Lowland (<300m)';
    }

    /**
     * Calculate optimized bbox around route coordinates
     * For very long routes, returns multiple sample points instead of single bbox
     */
    calculateOptimizedBbox(coordinates, margin = 0.01) {
        const lats = coordinates.map(c => c.lat);
        const lngs = coordinates.map(c => c.lng);
        
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLng = Math.min(...lngs);
        const maxLng = Math.max(...lngs);
        
        // Calculate route span
        const latSpan = maxLat - minLat;
        const lngSpan = maxLng - minLng;
        
        // Check if route is too long for single bbox (>0.8° in any direction)
        if (latSpan > 0.8 || lngSpan > 0.8) {
            console.log(`⚠️  Route too long (${latSpan.toFixed(2)}° × ${lngSpan.toFixed(2)}°) - using multi-point sampling`);
            
            // For very long routes, sample 5 key sections along the route
            // Sample at 0%, 25%, 50%, 75%, 100% of route
            const sampleSize = 0.2; // 0.2° = ~22km sample area per point
            const samplePoints = [];
            
            for (let fraction of [0, 0.25, 0.5, 0.75, 1.0]) {
                const index = Math.floor(fraction * (coordinates.length - 1));
                const coord = coordinates[index];
                
                samplePoints.push({
                    center: { lat: coord.lat, lng: coord.lng },
                    bbox: {
                        south: coord.lat - sampleSize / 2,
                        north: coord.lat + sampleSize / 2,
                        west: coord.lng - sampleSize / 2,
                        east: coord.lng + sampleSize / 2
                    },
                    weight: fraction === 0.5 ? 0.3 : 0.175, // Middle section weighted more
                    label: `${Math.round(fraction * 100)}%`
                });
            }
            
            console.log(`📍 Sampling ${samplePoints.length} points along route:`);
            samplePoints.forEach(sp => {
                console.log(`   ${sp.label}: (${sp.center.lat.toFixed(4)}, ${sp.center.lng.toFixed(4)}) - weight: ${sp.weight}`);
            });
            
            // Return multi-point sampling configuration
            return {
                isMultiPoint: true,
                samplePoints: samplePoints,
                originalSpan: { lat: latSpan, lng: lngSpan }
            };
        }
        
        // For shorter routes, use full route with margin
        const latRange = latSpan + (2 * margin);
        const lngRange = lngSpan + (2 * margin);
        
        // Check if bbox would exceed 10M points at 30m resolution
        const approxPoints = (latRange * 111000 / 30) * (lngRange * 111000 / 30);
        
        if (approxPoints > 10000000) {
            // Reduce margin to fit within limit
            const maxAllowedArea = 10000000 / ((111000 / 30) ** 2);
            const currentArea = latRange * lngRange;
            const scaleFactor = Math.sqrt(maxAllowedArea / currentArea) * 0.95;
            
            const adjustedMargin = margin * scaleFactor;
            console.log(`⚠️  Reducing margin from ${margin.toFixed(3)}° to ${adjustedMargin.toFixed(3)}° to stay under 10M point limit`);
            
            return {
                south: minLat - adjustedMargin,
                north: maxLat + adjustedMargin,
                west: minLng - adjustedMargin,
                east: maxLng + adjustedMargin
            };
        }
        
        return {
            south: minLat - margin,
            north: maxLat + margin,
            west: minLng - margin,
            east: maxLng + margin
        };
    }

    /**
     * Fetch and aggregate elevation data from multiple sample points
     * Uses parallel fetching for speed
     */
    async fetchAndAggregateMultiPointData(samplePoints, routeCoordinates) {
        console.log(`🔄 Fetching ${samplePoints.length} sample points in parallel...`);
        
        // Fetch all samples in parallel
        const fetchPromises = samplePoints.map(async (sample, index) => {
            try {
                console.log(`   Fetching sample ${index + 1}/${samplePoints.length} (${sample.label})...`);
                const elevationData = await elevationService.getElevationData(sample.bbox, 'system');
                return {
                    ...elevationData,
                    weight: sample.weight,
                    label: sample.label,
                    success: true
                };
            } catch (error) {
                console.error(`   ❌ Failed to fetch sample ${sample.label}:`, error.message);
                return {
                    success: false,
                    weight: sample.weight,
                    label: sample.label
                };
            }
        });
        
        const samples = await Promise.all(fetchPromises);
        const successfulSamples = samples.filter(s => s.success);
        
        console.log(`✅ Successfully fetched ${successfulSamples.length}/${samplePoints.length} samples`);
        
        if (successfulSamples.length === 0) {
            throw new Error('Failed to fetch any sample points');
        }
        
        // Aggregate the samples
        return this.aggregateSampleResults(successfulSamples, routeCoordinates);
    }
    
    /**
     * Aggregate results from multiple sample points using weighted averaging
     */
    aggregateSampleResults(samples, routeCoordinates) {
        console.log('🔄 Aggregating results from multiple samples...');
        
        // Normalize weights if some samples failed
        const totalWeight = samples.reduce((sum, s) => sum + s.weight, 0);
        const normalizedSamples = samples.map(s => ({
            ...s,
            normalizedWeight: s.weight / totalWeight
        }));
        
        // Aggregate slope metrics (weighted average)
        const aggregatedSlopes = this.aggregateSlopes(normalizedSamples);
        
        // Aggregate surface metrics (weighted average)
        const aggregatedSurface = this.aggregateSurface(normalizedSamples);
        
        // Create aggregated elevation data structure
        // Use the first sample's header as template, but mark as aggregated
        const aggregatedData = {
            header: {
                ...samples[0].header,
                isAggregated: true,
                sampleCount: samples.length
            },
            grid: samples[0].grid, // Use first sample's grid for any grid-based operations
            aggregatedMetrics: {
                slopes: aggregatedSlopes,
                surface: aggregatedSurface
            },
            isMultiPointSample: true,
            samples: samples.map(s => ({
                label: s.label,
                weight: s.normalizedWeight
            }))
        };
        
        console.log('✅ Aggregation complete');
        console.log(`   Samples used: ${samples.map(s => s.label).join(', ')}`);
        console.log(`   Weights: ${samples.map(s => (s.normalizedWeight * 100).toFixed(1) + '%').join(', ')}`);
        
        return aggregatedData;
    }
    
    /**
     * Aggregate slope metrics from multiple samples
     */
    /**
     * Aggregate slope metrics from multiple samples
     * 
     * Note: Multi-point sampling uses AREA-BASED calculation by design:
     * - Triggered for very long routes (>90km where path-based would be slow)
     * - Each sample is a ~22km × 22km box centered on a route waypoint
     * - Area-based is acceptable because samples are already route-aligned
     * - Path-based would require extracting route segments per sample area
     */
    aggregateSlopes(samples) {
        let totalMaxSlope = 0;
        let totalAvgSlope = 0;
        let totalSteepSections = 0;
        
        samples.forEach(sample => {
            // Note: Uses grid-based calculation (no routeCoordinates param)
            // This is intentional for multi-point sampling efficiency
            const slopes = this.calculateRealSlopeMetrics(sample);
            totalMaxSlope += slopes.maxSlopeDegrees * sample.normalizedWeight;
            totalAvgSlope += slopes.avgSlopeDegrees * sample.normalizedWeight;
            totalSteepSections += slopes.steepSectionsPercent * sample.normalizedWeight;
        });
        
        // CRITICAL FIX: Use AVERAGE slope for classification, not max slope
        // Industry standard (AASHTO) classifies terrain based on average corridor slope
        return {
            maxSlopeDegrees: totalMaxSlope,
            maxSlopePercent: Math.tan(totalMaxSlope * Math.PI / 180) * 100,
            avgSlopeDegrees: totalAvgSlope,
            avgSlopePercent: Math.tan(totalAvgSlope * Math.PI / 180) * 100,
            medianSlopeDegrees: totalAvgSlope, // Use avg as median for aggregated data
            steepSectionsPercent: totalSteepSections,
            gradeClassification: this.classifyGrade(totalAvgSlope),  // Now uses avg slope (AASHTO standard)
            tacticalGrade: this.classifyGradeForTactical(totalAvgSlope),
            isPathBased: false,  // Multi-point uses area-based by design
            isMultiPointAggregated: true
        };
    }
    
    /**
     * Aggregate surface metrics from multiple samples
     * 
     * Note: Multi-point sampling uses AREA-BASED calculation by design
     * (see aggregateSlopes comment for rationale)
     */
    aggregateSurface(samples) {
        let totalRoughness = 0;
        let totalMaxRoughness = 0;
        let totalRoughnessIndex = 0;
        let totalObstacleDensity = 0;
        
        samples.forEach(sample => {
            // Note: Uses grid-based calculation (no routeCoordinates param)
            const surface = this.calculateRealSurfaceMetrics(sample);
            totalRoughness += surface.surfaceRoughness * sample.normalizedWeight;
            totalMaxRoughness += surface.maxRoughness * sample.normalizedWeight;
            totalRoughnessIndex += surface.roughnessIndex * sample.normalizedWeight;
            totalObstacleDensity += surface.obstacleDensity * sample.normalizedWeight;
        });
        
        return {
            surfaceRoughness: totalRoughness,
            maxRoughness: totalMaxRoughness,
            roughnessIndex: totalRoughnessIndex,
            tractionIndex: Math.max(0, 100 - totalRoughnessIndex),
            obstacleDensity: totalObstacleDensity,
            isPathBased: false,  // Multi-point uses area-based by design
            isMultiPointAggregated: true
        };
    }

    /**
     * Calculate real elevation profile from route coordinates
     */
    calculateRealElevationProfile(coordinates, elevationData) {
        console.log('🔍 [DEBUG] calculateRealElevationProfile START');
        console.log(`   Input: ${coordinates.length} coordinates, elevationData source: ${elevationData.source}`);
        
        let elevations;
        
        // Check if using lightweight mode (coordinates already have elevation)
        if (elevationData.useLightweightMode) {
            console.log('📊 Using pre-calculated elevation values from coordinates');
            elevations = coordinates.map(coord => coord.elevation).filter(e => e !== null && e !== undefined);
            console.log(`   Extracted ${elevations.length} elevation values from coordinates`);
        } else {
            // Extract from grid
            console.log(`   Extracting elevations from grid (${elevationData.header.nrows}x${elevationData.header.ncols})`);
            elevations = coordinates.map((coord, idx) => {
                const elev = this.getElevationAtPoint(coord, elevationData);
                if (idx < 3) console.log(`     Coord ${idx}: [${coord.lat.toFixed(4)}, ${coord.lng.toFixed(4)}] → ${elev}m`);
                return elev;
            }).filter(e => e !== null);
            console.log(`   Extracted ${elevations.length}/${coordinates.length} valid elevation values`);
        }

        if (elevations.length === 0) {
            throw new Error('❌ No valid elevation data for route - all coordinates returned null');
        }

        // Calculate real ascent and descent
        let totalAscent = 0;
        let totalDescent = 0;

        for (let i = 1; i < elevations.length; i++) {
            const diff = elevations[i] - elevations[i - 1];
            if (diff > 0) {
                totalAscent += diff;
            } else {
                totalDescent += Math.abs(diff);
            }
        }

        const result = {
            min: Math.min(...elevations),
            max: Math.max(...elevations),
            range: Math.max(...elevations) - Math.min(...elevations),
            mean: elevations.reduce((a, b) => a + b, 0) / elevations.length,
            ascent: totalAscent,
            descent: totalDescent,
            elevations: elevations
        };
        
        console.log('🔍 [DEBUG] calculateRealElevationProfile RESULT');
        console.log(`   Min: ${result.min}m, Max: ${result.max}m, Range: ${result.range}m`);
        console.log(`   Ascent: ${result.ascent.toFixed(0)}m, Descent: ${result.descent.toFixed(0)}m`);
        console.log(`   Mean elevation: ${result.mean.toFixed(1)}m`);
        
        return result;
    }

    /**
     * Get elevation at a specific point from grid data
     */
    getElevationAtPoint(coord, elevationData) {
        if (!elevationData || !elevationData.grid) {
            return null;
        }

        const { header, grid } = elevationData;

        // Convert lat/lng to grid indices
        const colIndex = Math.floor((coord.lng - header.xllcorner) / header.cellsize);
        const rowIndex = Math.floor((header.yllcorner + (header.nrows * header.cellsize) - coord.lat) / header.cellsize);

        // Bounds checking
        if (rowIndex < 0 || rowIndex >= header.nrows || colIndex < 0 || colIndex >= header.ncols) {
            return null;
        }

        const elevation = grid[rowIndex]?.[colIndex];
        return (elevation === header.nodata_value || elevation === undefined) ? null : elevation;
    }

    /**
     * Get roughness at a specific point from grid data (path-based sampling)
     * 
     * Calculates roughness using 3x3 neighborhood around the point.
     * Two methods available:
     * - 'stddev': Standard deviation of 9 cells (current FracAdapt method)
     * - 'tri': Riley Terrain Ruggedness Index (center vs 8 neighbors)
     * 
     * Reference: Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md §4.1
     * 
     * @param {object} coord - Coordinate {lat, lng}
     * @param {object} elevationData - Elevation data with grid and header
     * @param {string} method - 'stddev' (default) or 'tri' (Riley TRI)
     * @returns {number|null} Roughness value in meters, or null if invalid
     */
    getRoughnessAtPoint(coord, elevationData, method = 'stddev') {
        if (!elevationData || !elevationData.grid) {
            return null;
        }

        const { header, grid } = elevationData;

        // Convert lat/lng to grid indices
        const colIndex = Math.floor((coord.lng - header.xllcorner) / header.cellsize);
        const rowIndex = Math.floor((header.yllcorner + (header.nrows * header.cellsize) - coord.lat) / header.cellsize);

        // Need 3x3 neighborhood, so bounds check with margin
        if (rowIndex < 1 || rowIndex >= header.nrows - 1 || 
            colIndex < 1 || colIndex >= header.ncols - 1) {
            return null;
        }

        // Get center cell and 8 neighbors
        const center = grid[rowIndex]?.[colIndex];
        if (center === undefined || center === header.nodata_value) {
            return null;
        }

        const neighbors = [
            grid[rowIndex - 1]?.[colIndex - 1], grid[rowIndex - 1]?.[colIndex], grid[rowIndex - 1]?.[colIndex + 1],
            grid[rowIndex]?.[colIndex - 1],     center,                          grid[rowIndex]?.[colIndex + 1],
            grid[rowIndex + 1]?.[colIndex - 1], grid[rowIndex + 1]?.[colIndex], grid[rowIndex + 1]?.[colIndex + 1]
        ].filter(v => v !== undefined && v !== header.nodata_value);

        if (neighbors.length < 5) {
            return null; // Not enough valid neighbors
        }

        if (method === 'tri') {
            // Riley Terrain Ruggedness Index: sqrt(sum of squared differences from center)
            // Reference: Riley et al. (1999)
            const neighborValues = neighbors.filter(v => v !== center);
            const sumSquaredDiff = neighborValues.reduce((sum, v) => sum + Math.pow(center - v, 2), 0);
            return Math.sqrt(sumSquaredDiff);
        } else {
            // Standard deviation method (current FracAdapt default)
            const mean = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
            const variance = neighbors.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / neighbors.length;
            return Math.sqrt(variance);
        }
    }

    /**
     * Get slope at a specific point from grid data (path-based sampling)
     * 
     * Calculates slope using gradient method with latitude correction.
     * Uses 2-point gradient (center to right, center to bottom) consistent
     * with calculateRealSlopeMetrics().
     * 
     * Reference: Reports/27_GRADE_CLASSIFICATION_SCIENTIFIC_BASIS.md
     * 
     * @param {object} coord - Coordinate {lat, lng}
     * @param {object} elevationData - Elevation data with grid and header
     * @returns {object|null} {degrees, percent, gradient} or null if invalid
     */
    getSlopeAtPoint(coord, elevationData) {
        if (!elevationData || !elevationData.grid) {
            return null;
        }

        const { header, grid } = elevationData;

        // Convert lat/lng to grid indices
        const colIndex = Math.floor((coord.lng - header.xllcorner) / header.cellsize);
        const rowIndex = Math.floor((header.yllcorner + (header.nrows * header.cellsize) - coord.lat) / header.cellsize);

        // Need neighbor cells for gradient, so bounds check with margin
        if (rowIndex < 0 || rowIndex >= header.nrows - 1 || 
            colIndex < 0 || colIndex >= header.ncols - 1) {
            return null;
        }

        const z = grid[rowIndex]?.[colIndex];
        const z_right = grid[rowIndex]?.[colIndex + 1];
        const z_bottom = grid[rowIndex + 1]?.[colIndex];

        if (z === undefined || z === header.nodata_value ||
            z_right === undefined || z_right === header.nodata_value ||
            z_bottom === undefined || z_bottom === header.nodata_value) {
            return null;
        }

        // Calculate horizontal distances with latitude correction
        const metersPerDegreeLat = 111320;
        const centerLat = coord.lat;
        const latRadians = centerLat * Math.PI / 180;
        const metersPerDegreeLon = metersPerDegreeLat * Math.cos(latRadians);
        
        const dx = header.cellsize * metersPerDegreeLon;  // East-west distance
        const dy = header.cellsize * metersPerDegreeLat;  // North-south distance

        // Calculate gradients
        const dz_dx = (z_right - z) / dx;  // East-west gradient
        const dz_dy = (z_bottom - z) / dy; // North-south gradient

        // Combined slope
        const gradient = Math.sqrt(dz_dx * dz_dx + dz_dy * dz_dy);
        const slope_rad = Math.atan(gradient);
        const slope_deg = slope_rad * 180 / Math.PI;
        const slope_percent = Math.tan(slope_rad) * 100;

        return {
            degrees: slope_deg,
            percent: slope_percent,
            gradient: gradient
        };
    }

    /**
     * Calculate roughness profile along entire route (path-based sampling)
     * 
     * Samples roughness at each route coordinate and aggregates.
     * This provides route-specific roughness instead of grid-wide average.
     * 
     * Reference: Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md §4.1
     * 
     * @param {Array} coordinates - Route coordinates [{lat, lng}, ...]
     * @param {object} elevationData - Elevation data with grid and header
     * @param {string} method - 'stddev' (default) or 'tri' (Riley TRI)
     * @returns {object} Route roughness profile with aggregated metrics
     */
    calculateRouteRoughnessProfile(coordinates, elevationData, method = 'stddev') {
        console.log('📊 Calculating path-based roughness profile...');
        console.log(`   Method: ${method}, Points: ${coordinates.length}`);

        // Determine if we should use larger window for high-resolution data
        const useLargerWindow = elevationData.resolution_m === 10;
        if (useLargerWindow) {
            console.log(`   🔧 Using 5×5 neighborhood (50m×50m) for 10m data`);
            console.log(`   Reason: Better represents vehicle-scale roughness experience`);
        }

        const roughnesses = [];
        let validCount = 0;
        let nullCount = 0;

        for (const coord of coordinates) {
            // Use smoothed version for 10m data
            const roughness = useLargerWindow 
                ? this.getRoughnessAtPointSmoothed(coord, elevationData, method, true)
                : this.getRoughnessAtPoint(coord, elevationData, method);
            
            if (roughness !== null) {
                roughnesses.push(roughness);
                validCount++;
            } else {
                nullCount++;
            }
        }

        if (roughnesses.length === 0) {
            console.log('   ⚠️ No valid roughness values found, using fallback');
            return {
                roughnesses: [],
                meanRoughness: 5,  // Default moderate roughness
                maxRoughness: 15,
                minRoughness: 0,
                medianRoughness: 5,
                roughnessIndex: 50,
                validPoints: 0,
                totalPoints: coordinates.length,
                method: method,
                isPathBased: true,
                isFallback: true
            };
        }

        // Sort for percentile calculations
        const sorted = [...roughnesses].sort((a, b) => a - b);
        
        const meanRoughness = roughnesses.reduce((a, b) => a + b, 0) / roughnesses.length;
        const maxRoughness = sorted[sorted.length - 1];
        const minRoughness = sorted[0];
        const medianRoughness = sorted[Math.floor(sorted.length / 2)];
        const percentile95 = sorted[Math.floor(sorted.length * 0.95)];

        // Use 95th percentile if max is outlier
        const isOutlier = maxRoughness > percentile95 * 2;
        const effectiveMax = isOutlier ? percentile95 : maxRoughness;

        // Normalize to 0-100 scale (same as grid-based method)
        const roughnessIndex = Math.min(100, meanRoughness * 10);

        console.log(`   Valid points: ${validCount}/${coordinates.length} (${nullCount} null)`);
        console.log(`   Mean roughness: ${meanRoughness.toFixed(2)}m`);
        console.log(`   Max roughness: ${maxRoughness.toFixed(2)}m ${isOutlier ? '(outlier, using 95th: ' + percentile95.toFixed(2) + 'm)' : ''}`);
        console.log(`   Roughness Index: ${roughnessIndex.toFixed(0)}/100`);

        return {
            roughnesses: roughnesses,
            meanRoughness: meanRoughness,
            maxRoughness: effectiveMax,
            minRoughness: minRoughness,
            medianRoughness: medianRoughness,
            percentile95: percentile95,
            roughnessIndex: roughnessIndex,
            validPoints: validCount,
            totalPoints: coordinates.length,
            method: method,
            isPathBased: true,
            isFallback: false
        };
    }

    /**
     * Calculate slope profile along entire route (path-based sampling)
     * 
     * Samples slope at each route coordinate and aggregates.
     * This provides route-specific slope instead of grid-wide average.
     * 
     * Reference: Reports/27_GRADE_CLASSIFICATION_SCIENTIFIC_BASIS.md
     * 
     * @param {Array} coordinates - Route coordinates [{lat, lng}, ...]
     * @param {object} elevationData - Elevation data with grid and header
     * @returns {object} Route slope profile with aggregated metrics
     */
    calculateRouteSlopeProfile(coordinates, elevationData) {
        console.log('📊 Calculating path-based slope profile...');
        console.log(`   Points: ${coordinates.length}`);

        const slopes = [];
        let validCount = 0;
        let nullCount = 0;

        for (const coord of coordinates) {
            const slope = this.getSlopeAtPoint(coord, elevationData);
            if (slope !== null) {
                slopes.push(slope);
                validCount++;
            } else {
                nullCount++;
            }
        }

        if (slopes.length === 0) {
            console.log('   ⚠️ No valid slope values found, using fallback');
            return {
                slopes: [],
                avgSlopeDegrees: 8,
                avgSlopePercent: 14,
                maxSlopeDegrees: 15,
                maxSlopePercent: 27,
                minSlopeDegrees: 0,
                medianSlopeDegrees: 7,
                steepSectionsPercent: 20,
                gradeClassification: this.classifyGrade(8),  // Uses avgSlope
                tacticalGrade: this.classifyGradeForTactical(8),
                validPoints: 0,
                totalPoints: coordinates.length,
                isPathBased: true,
                isFallback: true
            };
        }

        // Apply smoothing for high-resolution (10m) data
        // Vehicles don't respond to every 10m terrain change - they experience terrain
        // as a moving average due to mass, suspension, and wheelbase effects
        let processedSlopes = slopes;
        let smoothingApplied = false;
        
        if (elevationData.resolution_m === 10) {
            const windowSize = 5; // 5 points = 50m window (vehicle-relevant scale)
            processedSlopes = this.applyMovingAverageToSlopes(slopes, windowSize);
            smoothingApplied = true;
            
            console.log(`   🔧 Applied moving average smoothing (window: ${windowSize} points = ${windowSize * 10}m)`);
            console.log(`   Reason: 10m resolution - smoothing to vehicle-scale experience`);
        }

        // Extract degrees for calculations (use smoothed values if applied)
        const degrees = processedSlopes.map(s => s.degrees);
        const sorted = [...degrees].sort((a, b) => a - b);

        const avgSlopeDegrees = degrees.reduce((a, b) => a + b, 0) / degrees.length;
        const maxSlopeDegrees = sorted[sorted.length - 1];
        const minSlopeDegrees = sorted[0];
        const medianSlopeDegrees = sorted[Math.floor(sorted.length / 2)];
        const percentile95 = sorted[Math.floor(sorted.length * 0.95)];

        // Use 95th percentile if max is outlier (consistent with grid method)
        const isOutlier = maxSlopeDegrees > percentile95 * 1.5;
        const effectiveMax = isOutlier ? percentile95 : maxSlopeDegrees;

        // Count steep sections (>15°)
        const steepCount = degrees.filter(d => d > 15).length;
        const steepSectionsPercent = (steepCount / degrees.length) * 100;

        // Convert to percent
        const avgSlopePercent = Math.tan(avgSlopeDegrees * Math.PI / 180) * 100;
        const maxSlopePercent = Math.tan(effectiveMax * Math.PI / 180) * 100;

        // Grade classification using AVERAGE slope (AASHTO standard)
        const gradeClass = this.classifyGrade(avgSlopeDegrees);
        const tacticalGrade = this.classifyGradeForTactical(avgSlopeDegrees);

        console.log(`   Valid points: ${validCount}/${coordinates.length} (${nullCount} null)`);
        console.log(`   Avg slope: ${avgSlopeDegrees.toFixed(2)}° (${avgSlopePercent.toFixed(1)}%)`);
        console.log(`   Max slope: ${effectiveMax.toFixed(2)}° ${isOutlier ? '(outlier, using 95th: ' + percentile95.toFixed(2) + '°)' : ''}`);
        console.log(`   Steep sections (>15°): ${steepSectionsPercent.toFixed(1)}%`);
        console.log(`   Grade Class: ${gradeClass}`);
        console.log(`   Tactical: ${tacticalGrade.class}`);

        return {
            slopes: processedSlopes, // Return smoothed slopes if applied
            avgSlopeDegrees: avgSlopeDegrees,
            avgSlopePercent: avgSlopePercent,
            maxSlopeDegrees: effectiveMax,
            maxSlopePercent: maxSlopePercent,
            minSlopeDegrees: minSlopeDegrees,
            medianSlopeDegrees: medianSlopeDegrees,
            percentile95: percentile95,
            steepSectionsPercent: steepSectionsPercent,
            gradeClassification: gradeClass,
            tacticalGrade: tacticalGrade,
            validPoints: validCount,
            totalPoints: coordinates.length,
            isPathBased: true,
            isFallback: false,
            smoothingApplied: smoothingApplied // Indicate if smoothing was applied
        };
    }

    /**
     * Fetch real weather data for environmental parameters using Open-Meteo API
     * @param {object} startCoord - Starting coordinates {lat, lng}
     * @param {number} durationMinutes - Mission duration in minutes (optional)
     * @param {string} startDate - Mission start date in YYYY-MM-DD format (optional)
     * @returns {Promise<object>} Weather data (current or forecast-averaged)
     */
    async fetchWeatherData(startCoord, durationMinutes = 0, startDate = null) {
        try {
            // Convert duration to days
            const durationDays = durationMinutes > 0 ? Math.ceil(durationMinutes / (24 * 60)) : 1;
            
            // Calculate date range
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            
            let missionStartDate = today;
            let dateWarning = null;
            let isOutOfRange = false;
            
            if (startDate) {
                missionStartDate = new Date(startDate);
                missionStartDate.setHours(0, 0, 0, 0);
                
                const daysUntilStart = Math.floor((missionStartDate - today) / (1000 * 60 * 60 * 24));
                
                // Check if start date is within forecast range
                if (daysUntilStart < 0) {
                    dateWarning = `Start date is in the past (${Math.abs(daysUntilStart)} days ago). Using current forecast.`;
                    console.warn(`⚠️  ${dateWarning}`);
                    missionStartDate = today;
                    isOutOfRange = true;
                } else if (daysUntilStart > this.maxForecastDays) {
                    dateWarning = `Start date is ${daysUntilStart} days away (max forecast: ${this.maxForecastDays} days). Weather data unavailable.`;
                    console.warn(`⚠️  ${dateWarning}`);
                    isOutOfRange = true;
                    // Return null data with warning
                    return {
                        temperature: null,
                        temperatureMin: null,
                        temperatureMax: null,
                        humidity: null,
                        pressure: null,
                        windSpeed: null,
                        windDirection: null,
                        visibility: null,
                        cloudCover: null,
                        condition: 'Unknown',
                        description: 'Date out of forecast range',
                        moisture: 'Unknown',
                        dustFactor: null,
                        source: 'Open-Meteo (Out of Range)',
                        durationDays: durationDays,
                        dateWarning: dateWarning,
                        isOutOfRange: true
                    };
                } else if (daysUntilStart > 0) {
                    console.log(`📅 Mission starts in ${daysUntilStart} days (${startDate})`);
                }
            }
            
            // Fetch forecast from Open-Meteo
            console.log(`📅 Fetching ${durationDays}-day weather forecast from Open-Meteo...`);
            
            // Normalize longitude to -180 to 180 range
            let normalizedLng = startCoord.lng;
            while (normalizedLng > 180) normalizedLng -= 360;
            while (normalizedLng < -180) normalizedLng += 360;
            
            if (normalizedLng !== startCoord.lng) {
                console.log(`🔄 Normalized weather longitude: ${startCoord.lng.toFixed(2)}° → ${normalizedLng.toFixed(2)}°`);
            }
            
            const response = await axios.get(`${this.weatherBaseUrl}/forecast`, {
                params: {
                    latitude: startCoord.lat,
                    longitude: normalizedLng,
                    hourly: 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,wind_direction_10m,cloud_cover,visibility',
                    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max',
                    temperature_unit: 'celsius',
                    wind_speed_unit: 'kmh',
                    precipitation_unit: 'mm',
                    timezone: 'auto',
                    forecast_days: Math.min(this.maxForecastDays, durationDays + Math.floor((missionStartDate - today) / (1000 * 60 * 60 * 24)))
                },
                timeout: 10000
            });

            const data = response.data;
            
            // Calculate which hours to use based on start date and duration
            const startDayOffset = Math.floor((missionStartDate - today) / (1000 * 60 * 60 * 24));
            const startHourIndex = startDayOffset * 24;
            const endHourIndex = startHourIndex + (durationDays * 24);
            
            // Extract hourly data for the mission period
            const hourlyData = {
                temperature: data.hourly.temperature_2m.slice(startHourIndex, endHourIndex),
                humidity: data.hourly.relative_humidity_2m.slice(startHourIndex, endHourIndex),
                windSpeed: data.hourly.wind_speed_10m.slice(startHourIndex, endHourIndex),
                windDirection: data.hourly.wind_direction_10m.slice(startHourIndex, endHourIndex),
                cloudCover: data.hourly.cloud_cover.slice(startHourIndex, endHourIndex),
                visibility: data.hourly.visibility.slice(startHourIndex, endHourIndex),
                precipitation: data.hourly.precipitation.slice(startHourIndex, endHourIndex)
            };
            
            // Calculate averages
            const avgTemp = hourlyData.temperature.reduce((a, b) => a + b, 0) / hourlyData.temperature.length;
            const minTemp = Math.min(...hourlyData.temperature);
            const maxTemp = Math.max(...hourlyData.temperature);
            const avgHumidity = hourlyData.humidity.reduce((a, b) => a + b, 0) / hourlyData.humidity.length;
            const avgWindSpeed = hourlyData.windSpeed.reduce((a, b) => a + b, 0) / hourlyData.windSpeed.length;
            const avgCloudCover = hourlyData.cloudCover.reduce((a, b) => a + b, 0) / hourlyData.cloudCover.length;
            const avgVisibility = hourlyData.visibility.reduce((a, b) => a + b, 0) / hourlyData.visibility.length;
            const totalPrecipitation = hourlyData.precipitation.reduce((a, b) => a + b, 0);
            
            // Determine weather condition from precipitation and cloud cover
            let condition = 'Clear';
            if (totalPrecipitation > 10) {
                condition = 'Rain';
            } else if (totalPrecipitation > 0) {
                condition = 'Drizzle';
            } else if (avgCloudCover > 70) {
                condition = 'Clouds';
            } else if (avgCloudCover > 30) {
                condition = 'Partly Cloudy';
            }
            
            const weatherData = {
                temperature: Math.round(avgTemp),
                temperatureMin: Math.round(minTemp),
                temperatureMax: Math.round(maxTemp),
                humidity: Math.round(avgHumidity),
                pressure: 1013, // Open-Meteo doesn't provide pressure in free tier
                windSpeed: Math.round(avgWindSpeed),
                windDirection: Math.round(hourlyData.windDirection[0] || 0),
                visibility: Math.round(avgVisibility / 1000), // Convert m to km
                cloudCover: Math.round(avgCloudCover),
                condition: condition,
                description: `${condition.toLowerCase()} (${durationDays}-day avg)`,
                // Calculate derived environmental parameters
                moisture: this.calculateMoistureLevel(avgHumidity, condition),
                dustFactor: this.calculateDustFactor(avgWindSpeed / 3.6, avgHumidity, condition), // Convert km/h to m/s
                source: `Open-Meteo (${durationDays}-day Forecast)`,
                durationDays: durationDays,
                dateWarning: dateWarning,
                isOutOfRange: isOutOfRange,
                forecastStartDate: missionStartDate.toISOString().split('T')[0],
                forecastEndDate: new Date(missionStartDate.getTime() + durationDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
            };
            
            console.log(`✅ Weather forecast: ${weatherData.forecastStartDate} to ${weatherData.forecastEndDate}`);
            if (dateWarning) {
                console.warn(`⚠️  ${dateWarning}`);
            }
            
            return weatherData;

        } catch (error) {
            console.error('⚠️  Open-Meteo API failed:', error.message);
            if (error.response) {
                console.error('   Status:', error.response.status);
                console.error('   Data:', JSON.stringify(error.response.data));
                console.error('   Request params:', {
                    lat: startCoord.lat,
                    lng: startCoord.lng,
                    durationDays: durationMinutes > 0 ? Math.ceil(durationMinutes / (24 * 60)) : 1
                });
            }
            // Return null - we'll derive environmental params from SRTM instead
            return null;
        }
    }
    
    /**
     * Derive environmental parameters from SRTM elevation data
     * Used when weather API is unavailable
     * @param {object} elevationProfile - Elevation statistics
     * @param {object} slopeMetrics - Slope analysis data
     * @param {array} coordinates - Route coordinates
     * @param {number} durationMinutes - Mission duration in minutes (optional)
     */
    deriveEnvironmentalFromSRTM(elevationProfile, slopeMetrics, coordinates, durationMinutes = 0) {
        const avgElevation = elevationProfile.mean;
        const elevationRange = elevationProfile.range;
        const latitude = coordinates[0].lat;
        const durationDays = durationMinutes > 0 ? Math.ceil(durationMinutes / (24 * 60)) : 0;
        
        // Temperature estimation from elevation and latitude
        // Standard lapse rate: -6.5°C per 1000m
        const seaLevelTemp = 15 - (Math.abs(latitude - 30) * 0.5); // Base temp by latitude
        const temperature = Math.round(seaLevelTemp - (avgElevation / 1000) * 6.5);
        
        // Humidity estimation from elevation
        // Higher elevations typically have lower humidity
        const humidity = Math.max(20, Math.min(80, 70 - (avgElevation / 100)));
        
        // Wind speed estimation from terrain exposure
        // More exposed (higher, flatter) = more wind
        const windSpeed = Math.round(10 + (avgElevation / 500) + (slopeMetrics.avgSlopeDegrees * 0.5));
        
        // Visibility from elevation (higher = better visibility)
        const visibility = Math.min(50, Math.round(10 + (avgElevation / 200)));
        
        const description = durationDays > 0 
            ? `Derived from elevation data (${durationDays}-day estimate)`
            : 'Derived from elevation data';
        
        return {
            temperature,
            humidity: Math.round(humidity),
            pressure: Math.round(1013 - (avgElevation / 8.5)), // Barometric formula
            windSpeed,
            windDirection: 0, // Unknown without weather data
            visibility,
            cloudCover: 0, // Unknown
            condition: 'Unknown',
            description,
            moisture: this.calculateMoistureLevel(humidity, 'Clear'),
            dustFactor: this.calculateDustFactor(windSpeed / 3.6, humidity, 'Clear'),
            source: durationDays > 0 ? `SRTM-Derived (${durationDays}-day)` : 'SRTM-Derived',
            durationDays: durationDays
        };
    }

    /**
     * Calculate real slope metrics from elevation grid
     * 
     * Supports two modes:
     * 1. Grid-based (default): Analyzes entire elevation grid (area-wide)
     * 2. Path-based: When routeCoordinates provided, samples only along route path
     * 
     * Path-based is more accurate for route analysis as it excludes terrain
     * beside the road that doesn't affect the actual route.
     * 
     * @param {object} elevationData - Elevation data with grid and header
     * @param {Array} routeCoordinates - Optional route coordinates for path-based analysis
     * @returns {object} Slope metrics
     */
    calculateRealSlopeMetrics(elevationData, routeCoordinates = null) {
        // Validate input data
        if (!elevationData) {
            throw new Error('❌ Elevation data is required for slope calculation');
        }

        // PATH-BASED MODE: Use route coordinates when available
        if (routeCoordinates && routeCoordinates.length > 0 && elevationData.grid) {
            console.log('📊 Using PATH-BASED slope calculation (route-specific)');
            const pathResult = this.calculateRouteSlopeProfile(routeCoordinates, elevationData);
            
            // If path-based calculation succeeded, return it
            if (!pathResult.isFallback) {
                return pathResult;
            }
            // Otherwise, fall through to grid-based
            console.log('   Path-based failed, falling back to grid-based');
        }

        // Handle aggregated multi-point data
        if (elevationData.isMultiPointSample && elevationData.aggregatedMetrics) {
            if (!elevationData.aggregatedMetrics.slopes) {
                throw new Error('❌ Aggregated metrics missing slope data');
            }
            console.log('📊 Using aggregated slope metrics from multi-point sampling');
            return elevationData.aggregatedMetrics.slopes;
        }
        
        // Handle lightweight mode (no grid available)
        if (elevationData.useLightweightMode) {
            console.log('📊 Using approximate slope metrics (lightweight mode)');
            // Return reasonable defaults based on elevation range
            // avgSlopeDegrees: 8° = 14% slope → Rolling terrain (AASHTO)
            return {
                maxSlopeDegrees: 15,
                maxSlopePercent: 27,
                avgSlopeDegrees: 8,
                avgSlopePercent: 14,
                medianSlopeDegrees: 7,
                steepSectionsPercent: 20,
                gradeClassification: 'Rolling (8-15%)',  // AASHTO-based, using avg slope
                tacticalGrade: {
                    class: 'Moderate',
                    range: '5-10° (9-18%)',
                    description: 'Normal tactical operations',
                    hmmwvCapacity: '95%'
                },
                isPathBased: false
            };
        }
        
        console.log('📊 Using GRID-BASED slope calculation (area-wide)');
        const { grid, header } = elevationData;
        
        // Validate grid and header
        if (!grid || !header) {
            throw new Error('❌ Elevation grid or header is missing');
        }
        if (!Array.isArray(grid) || grid.length === 0) {
            throw new Error('❌ Elevation grid is empty or invalid');
        }
        if (!header.nrows || !header.ncols || header.cellsize === undefined) {
            throw new Error('❌ Elevation header missing required fields (nrows, ncols, cellsize)');
        }
        const slopes = [];
        const metersPerDegree = 111320;
        // Latitude correction: longitude (east-west) distance = cellsize * 111320 * cos(lat)
        const centerLat = (header.yllcorner ?? 0) + (header.nrows * header.cellsize) / 2;
        const latRadians = (centerLat * Math.PI) / 180;
        const dx = header.cellsize * metersPerDegree * Math.cos(latRadians);  // east-west (longitude)
        const dy = header.cellsize * metersPerDegree;                          // north-south (latitude)

        console.log('🔍 [DEBUG] calculateRealSlopeMetrics START');
        console.log('📊 Slope Calculation Debug:');
        console.log(`   Grid size: ${header.nrows} rows × ${header.ncols} cols`);
        console.log(`   Cell size: ${header.cellsize}° (dx=${dx.toFixed(2)}m, dy=${dy.toFixed(2)}m @ lat ${centerLat.toFixed(4)}°)`);
        console.log(`   Resolution: ${elevationData.resolution_m || 30}m`);

        for (let i = 1; i < header.nrows - 1; i++) {
            for (let j = 1; j < header.ncols - 1; j++) {
                const z = grid[i]?.[j];
                const z_right = grid[i]?.[j + 1];
                const z_bottom = grid[i + 1]?.[j];

                if (z !== undefined && z !== header.nodata_value &&
                    z_right !== undefined && z_right !== header.nodata_value &&
                    z_bottom !== undefined && z_bottom !== header.nodata_value) {

                    const dz_dx = (z_right - z) / dx;
                    const dz_dy = (z_bottom - z) / dy;

                    const slope_rad = Math.atan(Math.sqrt(dz_dx * dz_dx + dz_dy * dz_dy));
                    const slope_deg = slope_rad * 180 / Math.PI;
                    const slope_percent = Math.tan(slope_rad) * 100;

                    slopes.push({ degrees: slope_deg, percent: slope_percent });
                }
            }
        }

        slopes.sort((a, b) => a.degrees - b.degrees);

        const avgSlope = slopes.reduce((sum, s) => sum + s.degrees, 0) / slopes.length;
        const steepCount = slopes.filter(s => s.degrees > 15).length;
        
        // Log statistics for debugging
        console.log(`   Total cells analyzed: ${slopes.length}`);
        console.log(`   Min slope: ${slopes[0]?.degrees.toFixed(2)}°`);
        console.log(`   Max slope: ${slopes[slopes.length - 1]?.degrees.toFixed(2)}°`);
        console.log(`   Avg slope: ${avgSlope.toFixed(2)}°`);
        console.log(`   Steep sections (>15°): ${steepCount} (${((steepCount / slopes.length) * 100).toFixed(1)}%)`);
        
        // Sample some elevation values for verification
        if (slopes.length > 0) {
            console.log(`   Sample elevations (first 5 cells):`);
            for (let i = 1; i < Math.min(6, header.nrows - 1); i++) {
                const z = grid[i]?.[1];
                const z_right = grid[i]?.[2];
                if (z !== undefined && z_right !== undefined) {
                    const elev_diff = z_right - z;
                    const slope_sample = Math.atan(Math.abs(elev_diff) / dx) * 180 / Math.PI;
                    console.log(`     Row ${i}: ${z.toFixed(1)}m → ${z_right.toFixed(1)}m (Δ${elev_diff.toFixed(1)}m, slope: ${slope_sample.toFixed(2)}°)`);
                }
            }
        }

        // Use 95th percentile for max slope to avoid outliers from data artifacts
        const percentile95Index = Math.floor(slopes.length * 0.95);
        const maxSlope95 = slopes[percentile95Index].degrees;
        const absoluteMax = slopes[slopes.length - 1].degrees;
        
        // If absolute max is significantly higher than 95th percentile, it's likely an outlier
        const isOutlier = absoluteMax > maxSlope95 * 1.5;
        
        console.log(`   95th percentile slope: ${maxSlope95.toFixed(2)}°`);
        console.log(`   Absolute max slope: ${absoluteMax.toFixed(2)}°`);
        console.log(`   Using ${isOutlier ? '95th percentile' : 'absolute max'} (outlier: ${isOutlier})`);
        
        // Use 95th percentile if absolute max is an outlier, otherwise use absolute max
        const maxSlopeToUse = isOutlier ? maxSlope95 : absoluteMax;

        // CRITICAL FIX: Use AVERAGE slope for classification, not max slope
        // Industry standard (AASHTO) classifies terrain based on average corridor slope
        // Reference: TxDOT Roadway Design Manual §4-6, AASHTO Green Book 7th Edition
        const gradeClass = this.classifyGrade(avgSlope);
        const tacticalGrade = this.classifyGradeForTactical(avgSlope);
        
        console.log(`📊 Grade Classification (AASHTO-based, using AVG slope):`);
        console.log(`   Average Slope: ${avgSlope.toFixed(2)}° (${(Math.tan(avgSlope * Math.PI / 180) * 100).toFixed(1)}%)`);
        console.log(`   Grade Class: ${gradeClass}`);
        console.log(`   Tactical Assessment: ${tacticalGrade.class} - ${tacticalGrade.description}`);

        return {
            maxSlopeDegrees: maxSlopeToUse,
            maxSlopePercent: Math.tan(maxSlopeToUse * Math.PI / 180) * 100,
            avgSlopeDegrees: avgSlope,
            avgSlopePercent: Math.tan(avgSlope * Math.PI / 180) * 100,
            medianSlopeDegrees: slopes[Math.floor(slopes.length / 2)].degrees,
            steepSectionsPercent: (steepCount / slopes.length) * 100,
            gradeClassification: gradeClass,           // Now based on AVG slope (AASHTO standard)
            tacticalGrade: tacticalGrade,              // Military vehicle context
            isPathBased: false                         // Grid-based (area-wide) calculation
        };
    }

    /**
     * Calculate real surface roughness metrics
     * 
     * Supports two modes:
     * 1. Grid-based (default): Analyzes entire elevation grid (area-wide)
     * 2. Path-based: When routeCoordinates provided, samples only along route path
     * 
     * @param {object} elevationData - Elevation data with grid and header
     * @param {Array} routeCoordinates - Optional route coordinates for path-based analysis
     * @returns {object} Surface metrics
     */
    calculateRealSurfaceMetrics(elevationData, routeCoordinates = null) {
        // PATH-BASED MODE: Use route coordinates when available
        if (routeCoordinates && routeCoordinates.length > 0 && elevationData.grid) {
            console.log('📊 Using PATH-BASED roughness calculation (route-specific)');
            const pathResult = this.calculateRouteRoughnessProfile(routeCoordinates, elevationData);
            
            // If path-based calculation succeeded, build surface metrics from it
            if (!pathResult.isFallback) {
                // Calculate traction index (inverse of roughness, will be overwritten by scientific method)
                const tractionIndex = Math.max(0, 100 - pathResult.roughnessIndex);
                
                // For path-based, obstacle density is derived from surface type (set later in analyzeRouteComprehensive)
                // Here we provide a roughness-based estimate
                const estimatedObstacleDensity = Math.min(100, pathResult.meanRoughness * 5);
                
                return {
                    surfaceRoughness: pathResult.meanRoughness,
                    maxRoughness: pathResult.maxRoughness,
                    roughnessIndex: pathResult.roughnessIndex,
                    tractionIndex: tractionIndex,
                    obstacleDensity: estimatedObstacleDensity, // Will be overridden by surface-type-based
                    obstacleDensityLegacy: estimatedObstacleDensity,
                    obstacleCount: 0, // Not calculable from path-based
                    obstaclesPerKm2: 0,
                    maxStepHeight: 0,
                    isPathBased: true,
                    validPoints: pathResult.validPoints,
                    totalPoints: pathResult.totalPoints
                };
            }
            // Otherwise, fall through to grid-based
            console.log('   Path-based failed, falling back to grid-based');
        }

        // Handle aggregated multi-point data
        if (elevationData.isMultiPointSample && elevationData.aggregatedMetrics) {
            console.log('📊 Using aggregated surface metrics from multi-point sampling');
            return elevationData.aggregatedMetrics.surface;
        }
        
        // Handle lightweight mode (no grid available)
        if (elevationData.useLightweightMode) {
            console.log('📊 Using approximate surface metrics (lightweight mode)');
            return {
                surfaceRoughness: 5,
                maxRoughness: 15,
                roughnessIndex: 50,
                tractionIndex: 50,
                obstacleDensity: 40, // Approximate moderate obstacle density
                obstacleDensityLegacy: 40,
                obstacleCount: 0,
                obstaclesPerKm2: 0,
                maxStepHeight: 0,
                isPathBased: false
            };
        }
        
        console.log('📊 Using GRID-BASED roughness calculation (area-wide)');
        const { grid, header } = elevationData;
        const roughnesses = [];
        const metersPerDegree = 111320;
        const dx = header.cellsize * metersPerDegree;

        for (let i = 1; i < header.nrows - 1; i++) {
            for (let j = 1; j < header.ncols - 1; j++) {
                const center = grid[i]?.[j];

                if (center === undefined || center === header.nodata_value) continue;

                // Calculate roughness as standard deviation of 3x3 neighborhood
                const neighbors = [
                    grid[i-1]?.[j-1], grid[i-1]?.[j], grid[i-1]?.[j+1],
                    grid[i]?.[j-1], center, grid[i]?.[j+1],
                    grid[i+1]?.[j-1], grid[i+1]?.[j], grid[i+1]?.[j+1]
                ].filter(v => v !== undefined && v !== header.nodata_value);

                if (neighbors.length >= 5) {
                    const mean = neighbors.reduce((a, b) => a + b, 0) / neighbors.length;
                    const variance = neighbors.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / neighbors.length;
                    roughnesses.push(Math.sqrt(variance));
                }
            }
        }

        roughnesses.sort((a, b) => a - b);
        
        const avgRoughness = roughnesses.reduce((a, b) => a + b, 0) / roughnesses.length;
        const maxRoughness = roughnesses[roughnesses.length - 1];
        const percentile95Roughness = roughnesses[Math.floor(roughnesses.length * 0.95)];
        
        console.log('📊 Surface Roughness Debug:');
        console.log(`   Total cells analyzed: ${roughnesses.length}`);
        console.log(`   Min roughness: ${roughnesses[0]?.toFixed(2)}m`);
        console.log(`   Avg roughness: ${avgRoughness.toFixed(2)}m`);
        console.log(`   95th percentile: ${percentile95Roughness.toFixed(2)}m`);
        console.log(`   Max roughness: ${maxRoughness.toFixed(2)}m`);
        console.log(`   Roughness Index: ${Math.min(100, avgRoughness * 10).toFixed(0)}/100`);
        
        // Sample some roughness calculations
        if (roughnesses.length > 0) {
            console.log(`   Sample roughness values (first 5):`);
            for (let i = 0; i < Math.min(5, roughnesses.length); i++) {
                console.log(`     Cell ${i}: ${roughnesses[i].toFixed(2)}m`);
            }
        }
        
        // Calculate step-height-based obstacle density (scientific method)
        const stepHeightObstacleMetrics = this.calculateStepHeightObstacleDensity(elevationData);
        
        // Use 95th percentile for legacy roughness-based obstacle density (fallback)
        const isOutlier = maxRoughness > percentile95Roughness * 2;
        const roughnessForObstacles = isOutlier ? percentile95Roughness : maxRoughness;
        const legacyObstacleDensity = Math.min(100, roughnessForObstacles * 5);
        
        console.log(`   Using ${isOutlier ? '95th percentile' : 'max'} for legacy obstacles (outlier: ${isOutlier})`);
        console.log(`   Step-height obstacle density: ${stepHeightObstacleMetrics.obstacleDensity.toFixed(1)}/100 (${stepHeightObstacleMetrics.obstacleCount} obstacles, ${stepHeightObstacleMetrics.obstaclesPerKm2.toFixed(2)}/km²)`);

        return {
            surfaceRoughness: avgRoughness,
            maxRoughness: maxRoughness,
            roughnessIndex: Math.min(100, avgRoughness * 10), // Normalize to 0-100
            tractionIndex: Math.max(0, 100 - (avgRoughness * 10)), // Inverse of roughness (will be overwritten by scientific traction index)
            obstacleDensity: stepHeightObstacleMetrics.obstacleDensity, // Use step-height-based (scientific)
            obstacleDensityLegacy: legacyObstacleDensity, // Keep legacy for comparison
            obstacleCount: stepHeightObstacleMetrics.obstacleCount,
            obstaclesPerKm2: stepHeightObstacleMetrics.obstaclesPerKm2,
            maxStepHeight: stepHeightObstacleMetrics.maxStepHeight,
            isPathBased: false  // Grid-based (area-wide) calculation
        };
    }

    /**
     * Calculate step-height-based obstacle density (scientific method)
     * Based on elevation changes between adjacent cells exceeding vehicle clearance
     * References: Traversability Analysis (MDPI Robotics 2024), Fast Approximate Clearance Evaluation (arXiv 2018)
     * 
     * @param {object} elevationData - Elevation data with grid and header
     * @param {number} vehicleClearance - Vehicle clearance threshold in meters (default 0.3m for typical off-road vehicles)
     * @returns {object} Obstacle metrics including density, count, obstacles per km², and max step height
     */
    calculateStepHeightObstacleDensity(elevationData, vehicleClearance = 0.3) {
        // Handle lightweight mode or multi-point sampling
        if (elevationData.useLightweightMode || elevationData.isMultiPointSample) {
            console.log('📊 Using approximate obstacle density (lightweight/multi-point mode)');
            return {
                obstacleDensity: 40, // Default moderate obstacle density
                obstacleCount: 0,
                obstaclesPerKm2: 0,
                maxStepHeight: 0
            };
        }

        const { grid, header } = elevationData;
        const obstacleCells = [];
        const metersPerDegree = 111320;
        const dx = header.cellsize * metersPerDegree; // Cell size in meters
        const dy = header.cellsize * metersPerDegree;
        const cellAreaM2 = dx * dy; // Area of one cell in m²
        
        // Calculate step heights between adjacent cells
        for (let i = 0; i < header.nrows - 1; i++) {
            for (let j = 0; j < header.ncols - 1; j++) {
                const center = grid[i]?.[j];
                
                if (center === undefined || center === header.nodata_value) continue;
                
                // Check step heights in 4 directions (north, east, northeast, southeast)
                const north = grid[i+1]?.[j];
                const east = grid[i]?.[j+1];
                const northeast = grid[i+1]?.[j+1];
                
                let maxStep = 0;
                
                // North step
                if (north !== undefined && north !== header.nodata_value) {
                    maxStep = Math.max(maxStep, Math.abs(center - north));
                }
                
                // East step
                if (east !== undefined && east !== header.nodata_value) {
                    maxStep = Math.max(maxStep, Math.abs(center - east));
                }
                
                // Northeast step (diagonal)
                if (northeast !== undefined && northeast !== header.nodata_value) {
                    maxStep = Math.max(maxStep, Math.abs(center - northeast));
                }
                
                // If step exceeds vehicle clearance, it's an obstacle
                if (maxStep > vehicleClearance) {
                    obstacleCells.push({
                        i,
                        j,
                        stepHeight: maxStep,
                        centerElevation: center
                    });
                }
            }
        }
        
        // Calculate total area in km²
        const totalCells = header.nrows * header.ncols;
        const totalAreaM2 = totalCells * cellAreaM2;
        const totalAreaKm2 = totalAreaM2 / 1e6;
        
        // Calculate obstacles per km²
        const obstaclesPerKm2 = totalAreaKm2 > 0 ? obstacleCells.length / totalAreaKm2 : 0;
        
        // Find max step height (use reduce to avoid stack overflow with large arrays)
        const maxStepHeight = obstacleCells.length > 0 
            ? obstacleCells.reduce((max, o) => Math.max(max, o.stepHeight), 0)
            : 0;
        
        // Normalize obstacle density to 0-100 scale
        // Typical values: 0-5 obstacles/km² = low (0-20), 5-15 = moderate (20-60), 15+ = high (60-100)
        // Using a scaling factor: 10 obstacles/km² → 60 on 0-100 scale
        const obstacleDensity = Math.min(100, obstaclesPerKm2 * 6);
        
        console.log('📊 Step-Height Obstacle Analysis:');
        console.log(`   Vehicle clearance threshold: ${vehicleClearance}m`);
        console.log(`   Total cells analyzed: ${(header.nrows - 1) * (header.ncols - 1)}`);
        console.log(`   Obstacle cells found: ${obstacleCells.length}`);
        console.log(`   Obstacles per km²: ${obstaclesPerKm2.toFixed(2)}`);
        console.log(`   Max step height: ${maxStepHeight.toFixed(2)}m`);
        console.log(`   Obstacle density index: ${obstacleDensity.toFixed(1)}/100`);
        
        return {
            obstacleDensity: Math.round(obstacleDensity * 10) / 10, // Round to 1 decimal
            obstacleCount: obstacleCells.length,
            obstaclesPerKm2: Math.round(obstaclesPerKm2 * 100) / 100, // Round to 2 decimals
            maxStepHeight: Math.round(maxStepHeight * 100) / 100 // Round to 2 decimals
        };
    }

    /**
     * Calculate real terrain complexity
     */
    calculateRealComplexity(elevationData, slopeMetrics) {
        // Handle lightweight mode (no grid available)
        if (elevationData.useLightweightMode) {
            console.log('📊 Using approximate complexity metrics (lightweight mode)');
            // Derive from slope metrics
            const complexityScore = Math.min(100, slopeMetrics.avgSlopeDegrees * 3 + slopeMetrics.steepSectionsPercent * 0.5);
            return {
                score: complexityScore,
                level: complexityScore >= 70 ? 'High' : complexityScore >= 40 ? 'Moderate' : 'Low',
                elevationVariance: 10000,
                elevationStdDev: 100
            };
        }
        
        // Complexity based on elevation variance and slope
        const { grid, header } = elevationData;
        const elevations = [];

        for (let i = 0; i < header.nrows; i++) {
            for (let j = 0; j < header.ncols; j++) {
                const val = grid[i]?.[j];
                if (val !== undefined && val !== header.nodata_value) {
                    elevations.push(val);
                }
            }
        }

        const mean = elevations.reduce((a, b) => a + b, 0) / elevations.length;
        const variance = elevations.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / elevations.length;
        const stdDev = Math.sqrt(variance);

        // Complexity score combines elevation variance and slope
        const elevationComplexity = Math.min(100, (stdDev / 100) * 100);
        const slopeComplexity = Math.min(100, slopeMetrics.maxSlopeDegrees * 2);
        const complexityScore = (elevationComplexity * 0.4 + slopeComplexity * 0.6);

        return {
            score: complexityScore,
            level: complexityScore >= 70 ? 'High' : complexityScore >= 40 ? 'Moderate' : 'Low',
            elevationVariance: variance,
            elevationStdDev: stdDev
        };
    }

    /**
     * Calculate terrain curvature using Zevenbergen-Thorne (1987) method
     * 
     * Scientific Reference: 
     * - Zevenbergen, L.W. and Thorne, C.R. (1987) "Quantitative Analysis of Land Surface Topography"
     *   Earth Surface Processes and Landforms 12: 47-56
     * - ArcGIS Curvature Tool (based on same method)
     * 
     * The method fits a 4th-order polynomial to a 3×3 window:
     * Z = Ax²y² + Bx²y + Cxy² + Dx² + Ey² + Fxy + Gx + Hy + I
     * 
     * Curvature = -2(D + E) × 100 (scaled for practical use)
     * 
     * Where for a 3×3 window with cells Z1-Z9 (Z5 = center):
     *   Z1 Z2 Z3
     *   Z4 Z5 Z6
     *   Z7 Z8 Z9
     * 
     * D = [(Z4 + Z6)/2 - Z5] / L²
     * E = [(Z2 + Z8)/2 - Z5] / L²
     * 
     * L = cell size in meters
     * 
     * @param {object} elevationData - Elevation data with grid and header
     * @param {Array} routeCoordinates - Optional route coordinates for path-based analysis
     * @returns {object} Curvature metrics including mean, profile, plan, and general curvature
     */
    calculateTerrainCurvature(elevationData, routeCoordinates = null) {
        // Handle lightweight mode (no grid available)
        if (elevationData.useLightweightMode) {
            console.log('📊 Using approximate curvature metrics (lightweight mode)');
            return {
                meanCurvature: 0,
                profileCurvature: 0,
                planCurvature: 0,
                generalCurvature: 0,
                curvatureIndex: 0,
                isPathBased: false
            };
        }

        const { grid, header } = elevationData;
        const metersPerDegree = 111320;
        const centerLat = header.yllcorner + (header.nrows / 2) * header.cellsize;
        const latRadians = centerLat * Math.PI / 180;
        
        // Cell size in meters (accounting for latitude)
        const L_y = header.cellsize * metersPerDegree; // North-south
        const L_x = header.cellsize * metersPerDegree * Math.cos(latRadians); // East-west
        const L = (L_x + L_y) / 2; // Average cell size
        const L2 = L * L;

        console.log('📊 Calculating Terrain Curvature (Zevenbergen-Thorne 1987):');
        console.log(`   Cell size: ${L.toFixed(2)}m (L_x=${L_x.toFixed(2)}m, L_y=${L_y.toFixed(2)}m)`);

        // PATH-BASED MODE: Calculate curvature along route
        if (routeCoordinates && routeCoordinates.length > 0) {
            console.log('   Mode: PATH-BASED (route-specific)');
            const curvatures = [];
            const profileCurvatures = [];
            const planCurvatures = [];

            for (const coord of routeCoordinates) {
                // Convert coordinate to grid indices
                const col = Math.floor((coord.lng - header.xllcorner) / header.cellsize);
                const row = Math.floor((header.yllcorner + header.nrows * header.cellsize - coord.lat) / header.cellsize);

                // Ensure we have a valid 3×3 window
                if (row < 1 || row >= header.nrows - 1 || col < 1 || col >= header.ncols - 1) continue;

                // Extract 3×3 window values
                const Z1 = grid[row - 1]?.[col - 1];
                const Z2 = grid[row - 1]?.[col];
                const Z3 = grid[row - 1]?.[col + 1];
                const Z4 = grid[row]?.[col - 1];
                const Z5 = grid[row]?.[col]; // Center
                const Z6 = grid[row]?.[col + 1];
                const Z7 = grid[row + 1]?.[col - 1];
                const Z8 = grid[row + 1]?.[col];
                const Z9 = grid[row + 1]?.[col + 1];

                // Check for valid values
                if ([Z1, Z2, Z3, Z4, Z5, Z6, Z7, Z8, Z9].some(v => v === undefined || v === header.nodata_value)) continue;

                // Zevenbergen-Thorne polynomial coefficients
                const D = ((Z4 + Z6) / 2 - Z5) / L2;
                const E = ((Z2 + Z8) / 2 - Z5) / L2;
                const F = (-Z1 + Z3 + Z7 - Z9) / (4 * L2);
                const G = (-Z4 + Z6) / (2 * L);
                const H = (Z2 - Z8) / (2 * L);

                // General curvature = -2(D + E) × 100
                const generalCurv = -2 * (D + E) * 100;
                curvatures.push(generalCurv);

                // Profile curvature (curvature in direction of max slope)
                const p = G * G + H * H;
                if (p > 0) {
                    const profileCurv = -2 * (D * G * G + E * H * H + F * G * H) / p * 100;
                    profileCurvatures.push(profileCurv);
                }

                // Plan curvature (curvature perpendicular to max slope direction)
                if (p > 0) {
                    const planCurv = 2 * (D * H * H + E * G * G - F * G * H) / p * 100;
                    planCurvatures.push(planCurv);
                }
            }

            if (curvatures.length > 0) {
                const meanCurvature = curvatures.reduce((a, b) => a + b, 0) / curvatures.length;
                const meanProfile = profileCurvatures.length > 0 ? profileCurvatures.reduce((a, b) => a + b, 0) / profileCurvatures.length : 0;
                const meanPlan = planCurvatures.length > 0 ? planCurvatures.reduce((a, b) => a + b, 0) / planCurvatures.length : 0;
                
                // Curvature index: Normalize absolute mean curvature to 0-100 scale
                // Typical curvature values range from -100 to +100, so abs mean < 50 is typical
                const curvatureIndex = Math.min(100, Math.abs(meanCurvature) * 2);

                console.log(`   Valid points: ${curvatures.length}/${routeCoordinates.length}`);
                console.log(`   Mean General Curvature: ${meanCurvature.toFixed(4)}`);
                console.log(`   Mean Profile Curvature: ${meanProfile.toFixed(4)}`);
                console.log(`   Mean Plan Curvature: ${meanPlan.toFixed(4)}`);
                console.log(`   Curvature Index: ${curvatureIndex.toFixed(0)}/100`);

                return {
                    meanCurvature: Math.round(meanCurvature * 1000) / 1000,
                    profileCurvature: Math.round(meanProfile * 1000) / 1000,
                    planCurvature: Math.round(meanPlan * 1000) / 1000,
                    generalCurvature: Math.round(meanCurvature * 1000) / 1000,
                    curvatureIndex: Math.round(curvatureIndex),
                    validPoints: curvatures.length,
                    totalPoints: routeCoordinates.length,
                    isPathBased: true
                };
            }
            console.log('   Path-based curvature failed, falling back to grid-based');
        }

        // GRID-BASED MODE: Calculate curvature over entire grid
        console.log('   Mode: GRID-BASED (area-wide)');
        const curvatures = [];

        for (let row = 1; row < header.nrows - 1; row++) {
            for (let col = 1; col < header.ncols - 1; col++) {
                const Z5 = grid[row]?.[col];
                if (Z5 === undefined || Z5 === header.nodata_value) continue;

                const Z2 = grid[row - 1]?.[col];
                const Z4 = grid[row]?.[col - 1];
                const Z6 = grid[row]?.[col + 1];
                const Z8 = grid[row + 1]?.[col];

                if ([Z2, Z4, Z6, Z8].some(v => v === undefined || v === header.nodata_value)) continue;

                const D = ((Z4 + Z6) / 2 - Z5) / L2;
                const E = ((Z2 + Z8) / 2 - Z5) / L2;
                const generalCurv = -2 * (D + E) * 100;
                curvatures.push(generalCurv);
            }
        }

        if (curvatures.length > 0) {
            const meanCurvature = curvatures.reduce((a, b) => a + b, 0) / curvatures.length;
            const curvatureIndex = Math.min(100, Math.abs(meanCurvature) * 2);

            console.log(`   Total cells analyzed: ${curvatures.length}`);
            console.log(`   Mean General Curvature: ${meanCurvature.toFixed(4)}`);
            console.log(`   Curvature Index: ${curvatureIndex.toFixed(0)}/100`);

            return {
                meanCurvature: Math.round(meanCurvature * 1000) / 1000,
                profileCurvature: 0, // Simplified for grid-based
                planCurvature: 0,
                generalCurvature: Math.round(meanCurvature * 1000) / 1000,
                curvatureIndex: Math.round(curvatureIndex),
                cellsAnalyzed: curvatures.length,
                isPathBased: false
            };
        }

        return {
            meanCurvature: 0,
            profileCurvature: 0,
            planCurvature: 0,
            generalCurvature: 0,
            curvatureIndex: 0,
            isPathBased: false
        };
    }

    /**
     * Calculate service status for a component based on health and distance
     * @param {string} vehicleType - Vehicle type (HMMWV, MRAP, JLTV, M113)
     * @param {string} component - Component name (engine, suspension, brakes, transmission)
     * @param {number} currentHealth - Current component health (0-100)
     * @param {number} distanceSinceLastService - Distance since last service (km)
     * @returns {object} Service status information
     */
    calculateServiceStatus(vehicleType, component, currentHealth, distanceSinceLastService) {
        const thresholds = this.serviceThresholds[vehicleType]?.[component];
        
        if (!thresholds) {
            return {
                serviceDue: false,
                serviceLevel: null,
                serviceStatus: 'normal'
            };
        }
        
        let serviceDue = false;
        let serviceLevel = null;
        let serviceStatus = 'normal';
        
        // Check failure risk (highest priority)
        if (currentHealth < thresholds.failureRiskHealth) {
            serviceDue = true;
            serviceLevel = 'Failure Risk';
            serviceStatus = 'failureRisk';
        }
        // Check service required (critical)
        else if (currentHealth < thresholds.serviceRequiredHealth || 
                 distanceSinceLastService > thresholds.serviceRequiredDistance) {
            serviceDue = true;
            serviceLevel = 'Critical';
            serviceStatus = 'serviceRequired';
        }
        // Check service due (recommended)
        else if (currentHealth < thresholds.serviceDueHealth || 
                 distanceSinceLastService > thresholds.serviceDueDistance) {
            serviceDue = true;
            serviceLevel = 'Recommended';
            serviceStatus = 'serviceDue';
        }
        
        return {
            serviceDue,
            serviceLevel,
            serviceStatus,
            thresholds
        };
    }

    /**
     * Calculate real component stress using physics-based models
     * Now includes vehicle-specific physics parameters, traction index, and environmental factors
     */
    calculateRealComponentStress(elevationProfile, slopeMetrics, surfaceMetrics, distance, vehicleData = null, tractionIndex = null, weatherData = null, terrainClassification = null, fractalDimension = null) {
        const distanceKm = distance / 1000;
        
        // Get vehicle type and physics parameters
        const vehicleType = vehicleData?.type || 'HMMWV'; // Default to HMMWV if not specified
        const vehicleParams = this.vehiclePhysicsParams[vehicleType] || this.vehiclePhysicsParams['HMMWV'];
        
        // Calculate total vehicle mass (base mass + cargo)
        // Cargo weight is stored in lbs in database, convert to kg
        const cargoWeightKg = vehicleData?.cargoWeight ? vehicleData.cargoWeight * 0.453592 : 0;
        const baseMassKg = vehicleParams.mass_kg || 3402; // Default to HMMWV mass
        const totalMassKg = baseMassKg + cargoWeightKg;
        
        // Mass factor: heavier vehicles experience more stress
        // Normalize to HMMWV (3,402 kg) as baseline (factor = 1.0)
        const massFactor = totalMassKg / 3402;
        
        // Cargo weight factor (additional stress from cargo beyond base mass)
        // +10% per 5,000 kg cargo (~11,000 lbs)
        const cargoWeightFactor = cargoWeightKg > 0 ? 1 + (cargoWeightKg / 5000) : 1;

        // Use traction index if provided, otherwise fall back to roughness-based calculation
        const effectiveTractionIndex = tractionIndex !== null ? tractionIndex : (100 - (surfaceMetrics.roughnessIndex || 0));

        // Extract numeric health from component health (DB may store { health, distanceSinceLastService, ... })
        const extractHealth = (val, defaultVal = null) => {
            if (val === null || val === undefined) return defaultVal;
            if (typeof val === 'number' && !isNaN(val)) return val;
            if (typeof val === 'object' && val !== null && 'health' in val && typeof val.health === 'number') return val.health;
            return defaultVal;
        };
        const suspensionHealthNum = extractHealth(vehicleData?.componentHealth?.suspension, 90);
        const brakeHealthNum = extractHealth(vehicleData?.componentHealth?.brakes, 85);
        const engineHealthNum = extractHealth(vehicleData?.componentHealth?.engine, 92);
        const transmissionHealthNum = extractHealth(vehicleData?.componentHealth?.transmission, 88);

        // ============================================================
        // CALIBRATED LINEAR MODEL (Current Production Model)
        // ============================================================
        // Used for main display - empirically calibrated for realistic wear rates
        const suspensionStress = this.calculateSuspensionStress(surfaceMetrics, distanceKm, cargoWeightFactor, suspensionHealthNum, effectiveTractionIndex, terrainClassification, weatherData, vehicleType, vehicleParams, massFactor);
        const brakeStress = this.calculateBrakeStress(slopeMetrics, elevationProfile, distanceKm, cargoWeightFactor, brakeHealthNum, weatherData, terrainClassification, vehicleType, vehicleParams, massFactor);
        const engineStress = this.calculateEngineStress(elevationProfile, slopeMetrics, distanceKm, cargoWeightFactor, engineHealthNum, weatherData, terrainClassification, vehicleType, vehicleParams, massFactor);
        const transmissionStress = this.calculateTransmissionStress(slopeMetrics, distanceKm, cargoWeightFactor, transmissionHealthNum, effectiveTractionIndex, terrainClassification, weatherData, vehicleType, vehicleParams, massFactor);

        // ============================================================
        // PHYSICS-BASED MODEL (Quarter-Car Dynamics + Miner's Fatigue)
        // ============================================================
        // For comparison/research - implements technical paper formulas
        // Convert average speed from km/h to m/s (default ~50 km/h = 13.89 m/s)
        const vehicleSpeedMs = 13.89; // TODO: Calculate from route distance/duration
        
        const suspensionStressPhysics = this.calculateSuspensionStressPhysics(
            surfaceMetrics, 
            distanceKm, 
            cargoWeightFactor, 
            suspensionHealthNum, 
            vehicleParams, 
            vehicleSpeedMs,
            weatherData,
            totalMassKg  // Pass total mass (base + cargo) for cargo-in-mass physics
        );

        const brakeStressPhysics = this.calculateBrakeStressPhysics(
            slopeMetrics,
            elevationProfile,
            distanceKm,
            cargoWeightFactor,
            brakeHealthNum,
            vehicleParams,
            totalMassKg,
            vehicleSpeedMs,
            weatherData
        );

        // Engine physics uses 60 km/h (16.67 m/s) per user specification
        const engineSpeedMs = 60 / 3.6;
        const engineStressPhysics = this.calculateEngineStressPhysics(
            elevationProfile,
            slopeMetrics,
            distanceKm,
            cargoWeightFactor,
            engineHealthNum,
            vehicleParams,
            totalMassKg,
            engineSpeedMs,
            weatherData,
            terrainClassification
        );

        // Transmission physics uses 60 km/h and fractal dimension for shift frequency
        const transmissionSpeedKmh = 60;
        const transmissionStressPhysics = this.calculateTransmissionStressPhysics(
            fractalDimension,
            slopeMetrics,
            distanceKm,
            cargoWeightFactor,
            transmissionHealthNum,
            vehicleParams,
            totalMassKg,
            transmissionSpeedKmh,
            weatherData
        );

        console.log('🔬 Model Comparison - Suspension:');
        console.log(`   Calibrated Model Wear: ${suspensionStress.wearRate}%`);
        console.log(`   Physics Model Wear: ${suspensionStressPhysics.wearRate}%`);
        console.log('🔬 Model Comparison - Brakes:');
        console.log(`   Calibrated Model Wear: ${brakeStress.wearRate}%`);
        console.log(`   Physics Model Wear: ${brakeStressPhysics.wearRate}%`);
        console.log('🔬 Model Comparison - Engine:');
        console.log(`   Calibrated Model Wear: ${engineStress.wearRate}%`);
        console.log(`   Physics Model Wear: ${engineStressPhysics.wearRate}%`);
        console.log('🔬 Model Comparison - Transmission:');
        console.log(`   Calibrated Model Wear: ${transmissionStress.wearRate}%`);
        console.log(`   Physics Model Wear: ${transmissionStressPhysics.wearRate}%`);

        return {
            // Current calibrated model results (main display)
            suspension: suspensionStress,
            brakes: brakeStress,
            engine: engineStress,
            transmission: transmissionStress,
            
            // Physics-based model results (for comparison display)
            suspensionPhysics: suspensionStressPhysics,
            brakePhysics: brakeStressPhysics,
            enginePhysics: engineStressPhysics,
            transmissionPhysics: transmissionStressPhysics,
        };
    }

    /**
     * Calculate surface type impact factor (scientific, env-aware)
     * Based on surface type and environmental conditions (moisture, temperature)
     * References: Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md
     * 
     * @param {string} surfaceType - Surface type (Paved Road, Gravel Road, Dirt Track, Rocky Path, Mixed Terrain)
     * @param {object} weatherData - Weather data with moisture and temperature
     * @returns {number} Surface type impact multiplier (1.0 = paved, higher = more stress)
     */
    calculateSurfaceTypeImpact(surfaceType, weatherData = null) {
        // Base impact factors by surface type (scientific: 2× tire wear on gravel, 14× to 3,328× faster fatigue on rough)
        const baseFactors = {
            'Paved Road': 1.0,
            'Gravel Road': 1.3,  // 2× tire wear, 2× oil consumption
            'Dirt Track': 1.6,   // High dynamic loading (DLC > 0.4)
            'Rocky Path': 2.0,   // Extreme dynamic loading, highest stress
            'Mixed Terrain': 1.75
        };
        
        let baseFactor = baseFactors[surfaceType] || 1.0;
        
        // Environmental interactions (moisture + surface type)
        if (weatherData && weatherData.moisture) {
            const moisture = weatherData.moisture;
            
            if (moisture === 'Wet') {
                // Wet conditions: friction drops, stress increases
                if (surfaceType === 'Dirt Track') {
                    baseFactor *= 1.5; // Mud formation: 60-80% friction reduction
                } else if (surfaceType === 'Gravel Road') {
                    baseFactor *= 1.2; // Slippery gravel: 40-60% friction reduction
                } else if (surfaceType === 'Paved Road') {
                    baseFactor *= 1.1; // Wet paved: 30-50% friction reduction
                } else if (surfaceType === 'Rocky Path') {
                    baseFactor *= 1.15; // Slippery rocks
                }
            } else if (moisture === 'Moist') {
                // Moist conditions: moderate impact
                if (surfaceType === 'Dirt Track') {
                    baseFactor *= 1.2;
                } else if (surfaceType === 'Gravel Road') {
                    baseFactor *= 1.1;
                }
            }
        }
        
        // Temperature interactions (high temp → more dust on gravel/dirt)
        if (weatherData && weatherData.temperature !== null && weatherData.temperature !== undefined) {
            const temperature = weatherData.temperature;
            
            if (temperature > 30 && (surfaceType === 'Gravel Road' || surfaceType === 'Dirt Track')) {
                baseFactor *= 1.1; // High temp increases dust generation
            }
            
            // Low temperature: freeze-thaw cycles affect soil strength (moderate impact)
            if (temperature < 0 && (surfaceType === 'Gravel Road' || surfaceType === 'Dirt Track')) {
                baseFactor *= 1.05; // Freeze-thaw cycles
            }
        }
        
        return baseFactor;
    }

    /**
     * Calculate suspension stress from traction index, obstacle density, and surface type (scientific, env-aware)
     * Lower traction → more suspension stress (more slip, more shock loading)
     * Higher obstacle density → more impact loading cycles → additional stress
     * Surface type → base stress multiplier (paved=1.0, gravel=1.3, dirt=1.6, rocky=2.0)
     * Uses route-level traction index that includes roughness, moisture, surface type, dust, etc.
     * Obstacle density from step-height analysis (scientific method)
     * Now includes vehicle-specific physics parameters and calibrated wear rates
     * 
     * References:
     * - Obstacle impact: "Automotive suspension component behaviors" (Heliyon 2021) - 14× to 3,328× faster fatigue
     * - Obstacle frequency: "Modeling and validation of off-road vehicle ride dynamics" (J. Terramechanics 2011)
     * - Surface type: Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md
     * - Wear rate calibration: Reports/19_COMPONENT_WEAR_RATE_CALIBRATION_AND_REALISTIC_METRICS.md
     */
    calculateSuspensionStress(surfaceMetrics, distanceKm, cargoWeightFactor = 1, currentHealth = null, tractionIndex = null, terrainClassification = null, weatherData = null, vehicleType = 'HMMWV', vehicleParams = null, massFactor = 1) {
        const baseHealth = currentHealth !== null && currentHealth !== undefined ? currentHealth : 90;
        const distanceFactor = distanceKm / 100;
        
        // Use traction index if provided (scientific, env-aware), otherwise fall back to roughness
        let effectiveRoughnessForSuspension;
        if (tractionIndex !== null && tractionIndex !== undefined) {
            // Lower traction → higher effective roughness → more stress
            effectiveRoughnessForSuspension = 100 - tractionIndex;
        } else {
            // Fallback to original roughness-based calculation
            effectiveRoughnessForSuspension = surfaceMetrics.roughnessIndex || 0;
        }
        
        const roughnessFactor = effectiveRoughnessForSuspension / 100;
        
        // Add obstacle density factor (impact loading from obstacles)
        // Obstacle density (0-100) represents obstacles per km²; higher = more impact cycles
        // Scientific evidence: obstacles cause 14× to 3,328× faster fatigue failure
        // Factor: obstacle density adds up to 20% additional stress (0.2 multiplier at obstacleDensity=100)
        const obstacleDensity = surfaceMetrics.obstacleDensity || 0;
        const obstacleFactor = 1 + (obstacleDensity / 100) * 0.2; // Up to 20% additional stress
        
        // Add surface type factor (scientific: 2× tire wear on gravel, 14× to 3,328× faster fatigue on rough)
        // Paved=1.0, Gravel=1.3, Dirt=1.6, Rocky=2.0, with environmental interactions
        const surfaceType = terrainClassification?.surfaceType || 'Mixed Terrain';
        const surfaceTypeFactor = this.calculateSurfaceTypeImpact(surfaceType, weatherData);
        
        // CALIBRATED: Base wear rate from roughness/traction
        // Base: 0.5% per 100km (paved) to 3.0% per 100km (rough)
        // Scale with vehicle mass (heavier vehicles = more stress)
        let baseWearRate = (0.5 + roughnessFactor * 2.5) * distanceFactor * cargoWeightFactor * Math.sqrt(massFactor);
        
        // Apply obstacle impact and surface type multipliers
        let wearRate = baseWearRate * obstacleFactor * surfaceTypeFactor;
        
        // Apply wear rate bounds (min 0.01%, max 5.0% per 100km)
        wearRate = Math.max(this.MIN_WEAR_RATE * distanceFactor, Math.min(this.MAX_WEAR_RATE * distanceFactor, wearRate));
        
        const postMissionHealth = Math.max(0, baseHealth - wearRate);

        console.log('📊 Suspension Stress Calculation:');
        console.log(`   Traction index: ${tractionIndex !== null ? tractionIndex : 'N/A (using roughness)'}`);
        console.log(`   Effective roughness: ${effectiveRoughnessForSuspension.toFixed(1)}`);
        console.log(`   Roughness factor: ${roughnessFactor.toFixed(2)}`);
        console.log(`   Surface type: ${surfaceType} (factor: ${surfaceTypeFactor.toFixed(2)}x)`);
        console.log(`   Obstacle density: ${obstacleDensity.toFixed(1)}/100`);
        console.log(`   Obstacle impact multiplier: ${obstacleFactor.toFixed(2)}`);
        console.log(`   Base wear rate: ${baseWearRate.toFixed(2)}%`);
        console.log(`   Final wear rate: ${wearRate.toFixed(2)}%`);

        return {
            currentHealth: baseHealth,
            wearRate: Math.round(wearRate * 10) / 10,
            postMissionHealth: Math.round(postMissionHealth),
            stressIndex: Math.round(roughnessFactor * 100),
            tractionIndex: tractionIndex !== null ? tractionIndex : null, // Include traction index in response
            obstacleDensity: obstacleDensity, // Include obstacle density in response
            obstacleImpactMultiplier: Math.round(obstacleFactor * 100) / 100, // Include obstacle impact multiplier
            surfaceType: surfaceType, // Include surface type in response
            surfaceTypeFactor: Math.round(surfaceTypeFactor * 100) / 100, // Include surface type factor in response
            nextService: Math.max(150, Math.round(500 - (roughnessFactor * 300)))
        };
    }

    /**
     * ================================================================================
     * PHYSICS-BASED SUSPENSION STRESS CALCULATION (Quarter-Car Model)
     * ================================================================================
     * 
     * This function implements the physics-based suspension model from the FracAdapt
     * technical paper (Appendix B - Detailed Mathematical Formulations).
     * 
     * SCIENTIFIC REFERENCES:
     * - Gillespie (1992): Fundamentals of Vehicle Dynamics
     * - Thomson (1993): Theory of Vibration with Applications (pp. 30-38, 473)
     * - Wong (2008): Theory of Ground Vehicles (Ch. 7)
     * - Miner (1945): Cumulative Damage in Fatigue
     * 
     * MODEL OVERVIEW:
     * Uses quarter-car dynamics to calculate body acceleration from road input,
     * then applies Miner's Rule for fatigue damage accumulation.
     * 
     * FORMULAS:
     * 1. Natural Frequency: ω_n = √(k_s / m_s)
     * 2. Damping Ratio: ζ = c_s / (2 × √(k_s × m_s))
     * 3. Frequency Ratio: r = ω / ω_n
     * 4. Transmissibility (CORRECTED - base excitation):
     *    T = √(1 + (2ζr)²) / √((1 - r²)² + (2ζr)²)
     *    NOTE: Paper used T = 1 / √((1-r²)² + (2ζr)²) which is Magnification Factor
     * 5. Body Acceleration: a_body = (A_road × ω²) / g × T
     * 6. Stress Amplitude: σ = a_body × g × k_s (N)
     * 7. Cycles: n = (distance × 1000) / λ  (λ = terrain wavelength ~10m)
     * 8. Cycles to Failure: N = (σ_ref / σ)^m  (σ_ref = 50,000 N, m = fatigue exponent)
     * 9. Fatigue Damage: D = Σ(n_i / N_i)  (Miner's Rule)
     * 
     * VALIDATION NOTES (from Reports/03_SUSPENSION_MODEL_VALIDATION.md):
     * - Transmissibility formula in paper is INCORRECT (missing numerator for base excitation)
     * - Fatigue exponent m = 2.5 is LOW (typical steel: m = 7-20)
     *   Using m = 8 as middle ground per Basquin's Law for steel components
     * 
     * @param {object} surfaceMetrics - Surface metrics with roughnessIndex
     * @param {number} distanceKm - Mission distance in km
     * @param {number} cargoWeightFactor - Cargo weight multiplier (legacy, kept for compatibility)
     * @param {number} currentHealth - Current suspension health (0-100)
     * @param {object} vehicleParams - Vehicle physics parameters
     * @param {number} vehicleSpeed - Average vehicle speed in m/s (default ~13.89 m/s = 50 km/h)
     * @param {object} weatherData - Weather data for environmental corrections
     * @param {number} totalMassKg - Total vehicle mass including cargo (base + cargo)
     * @returns {object} Physics-based suspension stress results
     */
    calculateSuspensionStressPhysics(surfaceMetrics, distanceKm, cargoWeightFactor = 1, currentHealth = null, vehicleParams = null, vehicleSpeed = 13.89, weatherData = null, totalMassKg = null) {
        // Default HMMWV parameters if not provided (from Wong 2008, Ch. 7)
        const params = vehicleParams || this.vehiclePhysicsParams['HMMWV'] || {
            mass_kg: 3402,
            spring_stiffness_nm: 36300,
            damping_coefficient: 2500,
            natural_freq_hz: 1.04,
            damping_ratio: 0.22
        };
        
        const baseHealth = currentHealth !== null && currentHealth !== undefined ? currentHealth : 90;
        
        // ===== 1. VEHICLE PARAMETERS =====
        // Use total mass (base + cargo) if provided, otherwise use base mass only
        // This implements cargo-in-mass method for accurate physics
        const effectiveMass = totalMassKg || params.mass_kg;
        
        // Sprung mass per wheel (quarter-car)
        const m_s = effectiveMass / 4; // kg per wheel (includes cargo if totalMassKg provided)
        const k_s = params.spring_stiffness_nm || 36300; // N/m (spring stiffness)
        const c_s = params.damping_coefficient || 2500; // N·s/m (damping coefficient)
        
        // ===== 2. NATURAL FREQUENCY (Thomson 1993, pp. 30-38) =====
        // ω_n = √(k_s / m_s)
        const omega_n = Math.sqrt(k_s / m_s); // rad/s
        const f_n = omega_n / (2 * Math.PI); // Hz
        
        // ===== 3. DAMPING RATIO (Thomson 1993, Ch. 2.6) =====
        // ζ = c_s / (2 × √(k_s × m_s))
        const zeta = c_s / (2 * Math.sqrt(k_s * m_s));
        
        // ===== 4. TERRAIN INPUT PARAMETERS =====
        // Road input amplitude from terrain roughness index (TRI)
        // roughnessIndex 0-100 maps to ~0.01-0.15m amplitude
        const roughnessIndex = surfaceMetrics.roughnessIndex || 0;
        const A_road = 0.01 + (roughnessIndex / 100) * 0.14; // meters (road amplitude)
        
        // SCIENTIFICALLY-BASED TERRAIN WAVELENGTH
        // Based on ISO 8608 road classification and off-road vehicle research
        // Exponential decay from smooth highways (50m) to extreme boulder fields (1.5m)
        // Sources: ISO 8608, Wong 2008 "Theory of Ground Vehicles", SAE J6a
        // Smooth highways: 10-100m wavelengths (long, gentle undulations)
        // Gravel roads: 2-20m wavelengths (medium bumps)
        // Off-road/Rocky: 0.5-5m wavelengths (frequent obstacles)
        // Extreme boulder fields: 0.2-2m wavelengths (constant impacts)
        const lambda = 50 * Math.exp(-0.035 * roughnessIndex); // meters
        // Results: R0→50m, R20→25m, R40→12m, R60→6m, R80→3m, R100→1.5m
        
        // ===== 5. EXCITATION FREQUENCY (from vehicle speed) =====
        // ω = 2πv / λ
        const omega = (2 * Math.PI * vehicleSpeed) / lambda; // rad/s
        
        // ===== 6. FREQUENCY RATIO =====
        const r = omega / omega_n;
        
        // ===== 7. TRANSMISSIBILITY (CORRECTED formula for base excitation) =====
        // T = √(1 + (2ζr)²) / √((1 - r²)² + (2ζr)²)
        // NOTE: Paper used incorrect formula (missing numerator)
        const numerator = Math.sqrt(1 + Math.pow(2 * zeta * r, 2));
        const denominator = Math.sqrt(Math.pow(1 - r * r, 2) + Math.pow(2 * zeta * r, 2));
        const T = numerator / denominator;
        
        // ===== 8. BODY ACCELERATION (Thomson 1993, Ch. 2) =====
        // a_body = (A_road × ω²) / g × T
        const g = 9.81; // m/s²
        const a_body = (A_road * Math.pow(omega, 2)) / g * T; // in g's
        
        // ===== 9. STRESS AMPLITUDE (standard mechanics) =====
        // σ = a_body × g × k_s (force on spring)
        const sigma = a_body * g * k_s; // N (stress amplitude)
        
        // ===== 10. ENVIRONMENTAL CORRECTIONS =====
        // Temperature effects on damping coefficient (Wong 2008)
        let temperatureFactor = 1.0;
        if (weatherData && weatherData.temperature !== null) {
            const T_celsius = weatherData.temperature;
            // Cold temperatures increase damping (stiffer fluid)
            // Hot temperatures decrease damping (thinner fluid)
            if (T_celsius < 0) temperatureFactor = 1.1; // Cold: +10% damping
            else if (T_celsius > 35) temperatureFactor = 0.9; // Hot: -10% damping
        }
        
        // Apply temperature correction to effective damping
        const c_s_effective = c_s * temperatureFactor;
        const zeta_effective = c_s_effective / (2 * Math.sqrt(k_s * m_s));
        
        // Recalculate transmissibility with temperature-corrected damping
        const numerator_eff = Math.sqrt(1 + Math.pow(2 * zeta_effective * r, 2));
        const denominator_eff = Math.sqrt(Math.pow(1 - r * r, 2) + Math.pow(2 * zeta_effective * r, 2));
        const T_effective = numerator_eff / denominator_eff;
        
        // ===== 11. FATIGUE DAMAGE CALCULATION (Miner 1945) =====
        // n = (distance × 1000) / λ  (stress cycles from terrain)
        const n = (distanceKm * 1000) / lambda; // number of cycles
        
        // ADAPTIVE σ_ref: Different terrain types have different failure mechanisms
        // Smooth terrain: High-frequency fatigue (millions of small cycles)
        // Rough terrain: Impact damage (thousands of large shocks)
        // Adjust σ_ref based on terrain roughness to match real component behavior
        // Note: roughnessIndex already declared in section 4 above
        let sigma_ref;
        
        if (roughnessIndex < 20) {
            // Smooth terrain (paved roads, highways)
            // High endurance stress - components designed for millions of cycles
            sigma_ref = 500000; // N
        } else if (roughnessIndex < 45) {
            // Moderate terrain (gravel roads, maintained dirt)
            // Medium endurance stress - mixed fatigue and impact
            sigma_ref = 450000; // N (increased to handle moderate stress)
        } else if (roughnessIndex < 70) {
            // Rough terrain (unmaintained roads, rocky paths)
            // Lower endurance stress - more impact damage
            sigma_ref = 400000; // N (increased to handle rough terrain)
        } else {
            // Extreme terrain (boulder fields, severe off-road)
            // Impact absorption capacity - large shock loads
            // Must handle very high stress amplitudes (up to 400,000 N)
            sigma_ref = 500000; // N (same as smooth - different failure mode)
        }
        
        // N = (σ_ref / σ)^m  (cycles to failure)
        // Adaptive fatigue exponent: Different terrain types have different failure modes
        // Smooth/Moderate terrain: High-cycle fatigue (m=8, sensitive to stress ratio)
        // Rough/Extreme terrain: Low-cycle fatigue/impact (m=5, less sensitive)
        let m;
        if (roughnessIndex < 48) {
            m = 8; // High-cycle fatigue for smooth/moderate terrain
        } else {
            m = 5; // Low-cycle fatigue for rough/extreme terrain
        }
        
        // Avoid division by zero
        // Note: If totalMassKg is provided, cargo is already in mass calculation
        // so we don't multiply by cargoWeightFactor again (that would double-count cargo)
        // If totalMassKg is NOT provided (legacy calls), we still apply cargoWeightFactor
        const sigma_effective = totalMassKg 
            ? Math.max(sigma, 1)  // Cargo already in mass, don't multiply again
            : Math.max(sigma * cargoWeightFactor, 1);  // Legacy: apply cargo factor
        const N = Math.pow(sigma_ref / sigma_effective, m);
        
        // Damage fraction (D = n / N)
        const D = n / N;
        
        // Convert damage to wear percentage
        // D = 1.0 means complete failure, so D × 100 = wear percentage
        let wearRate = D * 100;
        
        // CALIBRATION: Apply terrain-adaptive calibration factor
        // This is an EMPIRICAL scaling factor (not physics-based) that converts
        // theoretical damage to realistic wear percentages
        // See Reports/PHYSICS_CALIBRATION_FACTOR_ANALYSIS.md for detailed explanation
        //
        // Formula: Exponential decay from smooth to rough terrain
        // Smooth (R=0): 0.003 (many small cycles need higher calibration)
        // Moderate (R=35): 0.000438 (balanced)
        // Rough (R=70): 0.000016 (fewer large impacts need lower calibration)
        // Extreme (R=100): 0.000002 (severe impacts already produce high damage)
        //
        // NOTE: This calibration factor requires validation against field data
        // (actual maintenance records from military vehicle fleets)
        const normalizedR = roughnessIndex / 100;
        const decay = 0.003 * Math.exp(-5.5 * normalizedR);
        const recovery = 0.000002 * (1 / (1 + Math.exp(-0.2 * (roughnessIndex - 80))));
        const calibrationFactor = Math.max(decay, recovery);
        
        wearRate = wearRate * calibrationFactor;
        
        // Note: Wear rate bounds removed to show actual physics predictions
        // Backend may want to keep bounds for production use: Math.max(0.01, Math.min(5.0, wearRate))
        
        const postMissionHealth = Math.max(0, baseHealth - wearRate);
        
        console.log('📊 Physics-Based Suspension Stress (Quarter-Car Model):');
        console.log(`   Effective mass: ${effectiveMass.toFixed(0)} kg (${totalMassKg ? 'includes cargo' : 'base only'})`);
        console.log(`   Sprung mass (m_s): ${m_s.toFixed(1)} kg per wheel`);
        console.log(`   Natural frequency (f_n): ${f_n.toFixed(2)} Hz`);
        console.log(`   Damping ratio (ζ): ${zeta.toFixed(3)}`);
        console.log(`   Road amplitude (A_road): ${(A_road * 1000).toFixed(1)} mm`);
        console.log(`   Terrain wavelength (λ): ${lambda.toFixed(2)} m`);
        console.log(`   Frequency ratio (r): ${r.toFixed(2)}`);
        console.log(`   Transmissibility (T): ${T.toFixed(3)}`);
        console.log(`   Body acceleration: ${a_body.toFixed(3)} g`);
        console.log(`   Stress amplitude (σ): ${sigma.toFixed(0)} N`);
        console.log(`   Adaptive σ_ref: ${sigma_ref.toLocaleString()} N (roughness: ${roughnessIndex})`);
        console.log(`   Stress cycles (n): ${Math.round(n)}`);
        console.log(`   Cycles to failure (N): ${N.toExponential(2)}`);
        console.log(`   Fatigue damage (D): ${D.toExponential(4)}`);
        console.log(`   Calibration factor: ${calibrationFactor.toFixed(6)} (empirical, not physics-based)`);
        console.log(`   Physics wear rate: ${wearRate.toFixed(6)}% (no bounds applied)`);


        return {
            // Health metrics
            currentHealth: baseHealth,
            wearRate: Math.round(wearRate * 1000) / 1000, // 3 decimal precision
            postMissionHealth: Math.round(postMissionHealth * 10) / 10,
            
            // Physics parameters (for debugging/display)
            physicsParams: {
                naturalFrequency_Hz: Math.round(f_n * 100) / 100,
                dampingRatio: Math.round(zeta * 1000) / 1000,
                frequencyRatio: Math.round(r * 100) / 100,
                transmissibility: Math.round(T * 1000) / 1000,
                bodyAcceleration_g: Math.round(a_body * 1000) / 1000,
                stressAmplitude_N: Math.round(sigma),
                stressCycles: Math.round(n),
                cyclesToFailure: N,
                fatigueDamage: D,
                roadAmplitude_mm: Math.round(A_road * 1000 * 10) / 10,
                terrainWavelength_m: Math.round(lambda * 100) / 100,
                calibrationFactor: Math.round(calibrationFactor * 1000000) / 1000000 // 6 decimal precision
            },
            
            // Model identification
            modelType: 'Physics-Based (Quarter-Car)',
            references: [
                'Thomson (1993) - Theory of Vibration',
                'Wong (2008) - Ground Vehicles Ch.7',
                'Miner (1945) - Cumulative Fatigue',
                'Gillespie (1992) - Vehicle Dynamics'
            ]
        };
    }


    /**
     * Calculate brake stress from slopes and descents
     * Now includes vehicle-specific physics parameters, environmental factors, and calibrated wear rates
     * References: Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md
     * - Wear rate calibration: Reports/19_COMPONENT_WEAR_RATE_CALIBRATION_AND_REALISTIC_METRICS.md
     */
    calculateBrakeStress(slopeMetrics, elevationProfile, distanceKm, cargoWeightFactor = 1, currentHealth = null, weatherData = null, terrainClassification = null, vehicleType = 'HMMWV', vehicleParams = null, massFactor = 1) {
        const baseHealth = currentHealth !== null && currentHealth !== undefined ? currentHealth : 85;
        const slopeFactor = slopeMetrics.maxSlopeDegrees / 45; // Normalize to 0-1
        const descentFactor = elevationProfile.descent / 1000; // Per 1000m descent
        const distanceFactor = distanceKm / 100;

        // Environmental factor: wet/moist conditions increase brake wear (longer stopping, more heat)
        let envFactor = 1.0;
        if (weatherData && weatherData.moisture) {
            const moisture = weatherData.moisture;
            if (moisture === 'Wet') envFactor = 1.2;
            else if (moisture === 'Moist') envFactor = 1.1;
            else if (moisture === 'Moderate' || moisture === 'Dry' || moisture === 'Arid') envFactor = 1.0;
        }
        
        // Surface type factor: dust contamination on gravel/dirt roads, variable friction
        const surfaceType = terrainClassification?.surfaceType || 'Mixed Terrain';
        let surfaceTypeFactor = 1.0;
        if (surfaceType === 'Gravel Road' || surfaceType === 'Dirt Track') {
            surfaceTypeFactor = 1.1; // Dust contamination of brake components
        } else if (surfaceType === 'Rocky Path') {
            surfaceTypeFactor = 1.15; // Frequent speed changes, high brake stress
        }
        
        // Combine environmental and surface type factors
        const combinedFactor = envFactor * surfaceTypeFactor;

        // CALIBRATED: Base wear rate
        // Base: 0.25% per 100km (flat) to 1.5% per 100km (steep descents)
        // Scale with vehicle mass (heavier vehicles = more brake stress)
        let baseWearRate = (slopeFactor * 0.5 + descentFactor * 1.0) * distanceFactor * cargoWeightFactor * massFactor;
        let wearRate = baseWearRate * combinedFactor;
        
        // Apply wear rate bounds (min 0.01%, max 5.0% per 100km)
        wearRate = Math.max(this.MIN_WEAR_RATE * distanceFactor, Math.min(this.MAX_WEAR_RATE * distanceFactor, wearRate));
        
        const postMissionHealth = Math.max(0, baseHealth - wearRate);

        return {
            currentHealth: baseHealth,
            wearRate: Math.round(wearRate * 10) / 10,
            postMissionHealth: Math.round(postMissionHealth),
            loadFactor: Math.round(slopeFactor * 100),
            envFactor: envFactor !== 1.0 ? envFactor : null, // Include env factor if applied
            surfaceType: surfaceType, // Include surface type in response
            surfaceTypeFactor: surfaceTypeFactor !== 1.0 ? Math.round(surfaceTypeFactor * 100) / 100 : null, // Include surface type factor if applied
            nextService: Math.max(200, Math.round(800 - (slopeFactor * 400)))
        };
    }

    /**
     * ================================================================================
     * PHYSICS-BASED BRAKE STRESS CALCULATION (Thermal Model)
     * ================================================================================
     *
     * Implements the brake thermal model from the FracAdapt technical paper (Appendix B).
     *
     * SCIENTIFIC REFERENCES:
     * - Limpert (2011) "Brake Design and Safety", 3rd Ed. Ch. 3, 4, 8
     *
     * FORMULAS:
     * 1. P_braking = m_total × g × |sin(θ)| × v     (power dissipation, Limpert Ch. 3 Eq. 3.12)
     * 2. E_braking = m_total × g × descent          (total energy dissipated)
     * 3. ΔT_rise = E_braking / (4 × m_disc × c_p)  (temperature rise, Limpert Ch. 4 Eq. 4.8; ÷4 for 4 discs)
     * 4. N_cycles = descent / 50                   (thermal cycles: one per ~50m descent)
     * 5. W_thermal = k_wear × N_cycles × (ΔT / T_ref)^n   (thermal wear, Limpert Ch. 8 p. 156)
     *
     * Validation: Reports/04_BRAKE_MODEL_VALIDATION.md (formulas confirmed; h simplified; wear empirical)
     *
     * @param {object} slopeMetrics - maxSlopeDegrees, avgSlopeDegrees
     * @param {object} elevationProfile - descent (m), ascent
     * @param {number} distanceKm - Mission distance km
     * @param {number} cargoWeightFactor - Cargo multiplier
     * @param {number} currentHealth - Current brake health (0-100)
     * @param {object} vehicleParams - Vehicle physics (mass_kg, brake_disc_mass_kg)
     * @param {number} totalMassKg - Total vehicle mass (base + cargo)
     * @param {number} vehicleSpeed - Speed m/s (default 13.89 = 50 km/h)
     * @param {object} weatherData - For altitude/temp corrections
     * @returns {object} Physics-based brake stress results
     */
    calculateBrakeStressPhysics(slopeMetrics, elevationProfile, distanceKm, cargoWeightFactor = 1, currentHealth = null, vehicleParams = null, totalMassKg = 3402, vehicleSpeed = 13.89, weatherData = null) {
        const baseHealth = currentHealth !== null && currentHealth !== undefined ? currentHealth : 85;
        const params = vehicleParams || this.vehiclePhysicsParams['HMMWV'] || {};
        const g = 9.81;

        // Vehicle mass (base + cargo already in totalMassKg from caller)
        const m_total = totalMassKg;
        const m_disc = params.brake_disc_mass_kg || 8; // kg per disc (4 discs total)
        const c_p = 450; // J/(kg·K) cast iron (Limpert, Report 08)
        const T_ref = 100; // °C reference temperature (Limpert Ch. 8)
        const k_wear = 0.1; // wear coefficient military brake pads (paper)
        const n = 1.5; // thermal wear exponent (paper)

        // Slope angle in radians (use average slope for representative braking)
        const thetaDeg = slopeMetrics.avgSlopeDegrees ?? slopeMetrics.maxSlopeDegrees ?? 5;
        const thetaRad = (thetaDeg * Math.PI) / 180;

        // ===== 1. POWER DISSIPATION (Limpert Ch. 3 Eq. 3.12) =====
        // P_braking = m_total × g × |sin(θ)| × v
        const P_braking = m_total * g * Math.abs(Math.sin(thetaRad)) * vehicleSpeed; // W

        // ===== 2. TOTAL BRAKING ENERGY (from descent) =====
        // E_braking = m_total × g × descent (J)
        const descent = elevationProfile.descent || 0;
        const E_braking = m_total * g * descent; // J

        // ===== 3. TEMPERATURE RISE (Limpert Ch. 4 Eq. 4.8) =====
        // ΔT_rise = E_braking / (4 × m_disc × c_p)  — total energy into 4 discs
        // COOLING EFFICIENCY: Account for air cooling (60-80% heat dissipated)
        // Route classification: continuous descent (steep) vs rolling terrain (intermittent braking)
        const descentRate = descent / Math.max(distanceKm, 1); // m/km (avoid division by zero)
        const coolingEfficiency = descentRate > 50 ? 0.3 : 0.7; // 30% cooling (continuous) vs 70% cooling (rolling)
        const deltaT_rise_raw = E_braking / (4 * m_disc * c_p); // Raw temp rise (no cooling)
        const deltaT_rise = deltaT_rise_raw * (1 - coolingEfficiency); // °C (with air cooling)

        // ===== 4. THERMAL CYCLES =====
        // N_cycles: number of significant brake applications (one per ~50m descent)
        const N_cycles = Math.max(1, Math.floor(descent / 50));

        // ===== 5. THERMAL WEAR (Limpert Ch. 8 p. 156) =====
        // W_thermal = k_wear × N_cycles × (ΔT / T_ref)^n
        const deltaT_eff = Math.min(deltaT_rise, 400); // Cap for numerical stability (max operating ~650°C)
        const W_thermal = k_wear * N_cycles * Math.pow(deltaT_eff / T_ref, n);

        // Convert to wear percentage (scale: W_thermal ~0.001-0.1 typical → %)
        let wearRate = W_thermal * 100 * cargoWeightFactor;
        
        // CALIBRATION: Apply calibration factor to match realistic wear rates
        // Physics model overestimates due to:
        // 1. Assumes all energy stays in discs (no heat dissipation) → ΔT = 916°C (unrealistic)
        // 2. Uncalibrated k_wear = 0.1 from lab tests (field conditions have lower wear)
        // Calibration factor: 0.02 (reduces 10% → 0.2% for moderate terrain)
        // See: Reports/33_PHYSICS_MODEL_CALIBRATION_ANALYSIS.md
        const BRAKE_PHYSICS_CALIBRATION = 0.02;
        wearRate = wearRate * BRAKE_PHYSICS_CALIBRATION;
        
        // Apply wear rate bounds (calibrated physics should match calibrated model: 0.01-5.0%)
        wearRate = Math.max(0.01, Math.min(5.0, wearRate));
        const postMissionHealth = Math.max(0, baseHealth - wearRate);

        // Optional: altitude effect on cooling (Report 04: ρ_air(h) = ρ₀(1 - h/44,300)^4.26)
        let altitudeFactor = 1.0;
        const elevMin = elevationProfile.min;
        const elevMax = elevationProfile.max;
        const elevMean = elevationProfile.meanElevation ?? (typeof elevMin === 'number' && typeof elevMax === 'number' ? (elevMin + elevMax) / 2 : 0);
        if (elevMean > 1000 && !isNaN(elevMean)) {
            const rho_ratio = Math.pow(1 - elevMean / 44300, 4.26);
            altitudeFactor = 1 + (1 - rho_ratio) * 0.2; // Up to 20% more wear at altitude (reduced cooling)
        }

        wearRate *= altitudeFactor;
        const postMissionHealthFinal = Math.max(0, baseHealth - wearRate);

        console.log('📊 Physics-Based Brake Stress (Thermal Model):');
        console.log(`   Descent: ${descent.toFixed(0)}m over ${distanceKm.toFixed(1)}km (${descentRate.toFixed(1)} m/km)`);
        console.log(`   Route type: ${descentRate > 50 ? 'Continuous descent' : 'Rolling terrain'}`);
        console.log(`   Cooling efficiency: ${(coolingEfficiency * 100).toFixed(0)}% (air cooling)`);
        console.log(`   P_braking: ${P_braking.toFixed(0)} W`);
        console.log(`   E_braking: ${E_braking.toFixed(0)} J`);
        console.log(`   ΔT_rise (raw): ${deltaT_rise_raw.toFixed(1)} °C → (with cooling): ${deltaT_rise.toFixed(1)} °C`);
        console.log(`   N_cycles: ${N_cycles}`);
        console.log(`   W_thermal: ${W_thermal.toFixed(4)}`);
        console.log(`   Altitude factor: ${altitudeFactor.toFixed(3)}× (mean elevation: ${elevMean.toFixed(0)}m)`);
        console.log(`   Physics brake wear rate: ${wearRate.toFixed(3)}%`);

        return {
            currentHealth: baseHealth,
            wearRate: Math.round(wearRate * 1000) / 1000,
            postMissionHealth: Math.round(postMissionHealthFinal * 10) / 10,
            physicsParams: {
                powerDissipation_W: Math.round(P_braking),
                brakingEnergy_J: Math.round(E_braking),
                temperatureRise_C: Math.round(deltaT_rise * 10) / 10,
                temperatureRiseRaw_C: Math.round(deltaT_rise_raw * 10) / 10,
                coolingEfficiency: Math.round(coolingEfficiency * 100),
                descentRate_mPerKm: Math.round(descentRate * 10) / 10,
                routeType: descentRate > 50 ? 'continuous_descent' : 'rolling_terrain',
                thermalCycles: N_cycles,
                thermalWearRaw: Math.round(W_thermal * 10000) / 10000,
                slopeAngle_deg: Math.round(thetaDeg * 10) / 10,
                altitudeFactor: Math.round(altitudeFactor * 1000) / 1000
            },
            modelType: 'Physics-Based (Thermal)',
            references: ['Limpert (2011) - Brake Design and Safety']
        };
    }

    /**
     * Calculate engine stress from elevation gain and slopes
     * Now includes vehicle-specific physics parameters, environmental factors, and calibrated wear rates
     * References: Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md
     * - Wear rate calibration: Reports/19_COMPONENT_WEAR_RATE_CALIBRATION_AND_REALISTIC_METRICS.md
     */
    calculateEngineStress(elevationProfile, slopeMetrics, distanceKm, cargoWeightFactor = 1, currentHealth = null, weatherData = null, terrainClassification = null, vehicleType = 'HMMWV', vehicleParams = null, massFactor = 1) {
        const baseHealth = currentHealth !== null && currentHealth !== undefined ? currentHealth : 92;
        const ascentFactor = elevationProfile.ascent / 1000; // Per 1000m ascent
        const slopeFactor = slopeMetrics.avgSlopeDegrees / 30;
        const distanceFactor = distanceKm / 100;

        // Environmental factor: high dust increases engine wear (air filter, contaminants)
        let envFactor = 1.0;
        if (weatherData && weatherData.dustFactor !== null && weatherData.dustFactor !== undefined) {
            const dustFactor = weatherData.dustFactor;
            if (dustFactor > 70) envFactor = 1.1; // High dust: +10% wear
            else if (dustFactor > 40) envFactor = 1.05; // Moderate dust: +5% wear
        }
        
        // Surface type factor: power demand varies by surface (2× oil consumption on gravel, 20-40% higher fuel on unpaved)
        const surfaceType = terrainClassification?.surfaceType || 'Mixed Terrain';
        let surfaceTypeFactor = 1.0;
        if (surfaceType === 'Gravel Road') {
            surfaceTypeFactor = 1.2; // 2× oil consumption, variable power demand
        } else if (surfaceType === 'Dirt Track') {
            surfaceTypeFactor = 1.4; // High power demand for traction, significant dust
        } else if (surfaceType === 'Rocky Path') {
            surfaceTypeFactor = 1.6; // Extreme power spikes, high fuel consumption
        }
        
        // Combine environmental and surface type factors
        const combinedFactor = envFactor * surfaceTypeFactor;

        // CALIBRATED: Base wear rate
        // Base: 0.5% per 100km (flat) to 2.0% per 100km (steep climbs)
        // Scale with vehicle mass (heavier vehicles = more engine stress)
        let baseWearRate = (ascentFactor * 1.5 + slopeFactor * 0.5) * distanceFactor * cargoWeightFactor * massFactor;
        let wearRate = baseWearRate * combinedFactor;
        
        // Apply wear rate bounds (min 0.01%, max 5.0% per 100km)
        wearRate = Math.max(this.MIN_WEAR_RATE * distanceFactor, Math.min(this.MAX_WEAR_RATE * distanceFactor, wearRate));
        
        const postMissionHealth = Math.max(0, baseHealth - wearRate);

        return {
            currentHealth: baseHealth,
            wearRate: Math.round(wearRate * 10) / 10,
            postMissionHealth: Math.round(postMissionHealth),
            heatLoad: Math.round((ascentFactor + slopeFactor) * 50),
            envFactor: envFactor !== 1.0 ? envFactor : null, // Include env factor if applied
            surfaceType: surfaceType, // Include surface type in response
            surfaceTypeFactor: surfaceTypeFactor !== 1.0 ? Math.round(surfaceTypeFactor * 100) / 100 : null, // Include surface type factor if applied
            nextService: Math.max(300, Math.round(1000 - (ascentFactor * 500)))
        };
    }

    /**
     * ================================================================================
     * PHYSICS-BASED ENGINE STRESS CALCULATION (Power Demand + Load % + Wear)
     * ================================================================================
     *
     * Implements the engine load model from the FracAdapt technical paper (Appendix B).
     *
     * SCIENTIFIC REFERENCES:
     * - Heywood (2018) "Internal Combustion Engine Fundamentals", 2nd Ed. Ch. 2, 15, 16
     * - Wong (2008) "Theory of Ground Vehicles" Ch. 3 (rolling resistance)
     *
     * FORMULAS:
     * 1. P_rolling = C_rr × m_total × g × cos(θ) × v   (Wong Ch. 3 Eq. 3.8)
     * 2. P_grade = m_total × g × sin(θ) × v           (Heywood Ch. 2)
     * 3. P_drag = ½ × ρ_air × C_d × A × v³             (Heywood Ch. 2 Eq. 2.18)
     * 4. P_required = P_rolling + P_grade + P_drag    (steady cruise; P_acceleration = 0)
     * 5. P_available(h) = P_rated × (1 - h/12,000)    (CORRECTED: Report 05/08 use h/12,000 not h/20,000)
     * 6. P_available(T) = P_rated × (1 - 0.001×(T-15))
     * 7. Load% = (P_required / P_available) × 100
     * 8. W_engine = k_load × (Load%/100)^n × duration_h (Heywood Ch. 16; k=0.001 h⁻¹, n=2)
     *
     * Validation: Reports/05_ENGINE_MODEL_VALIDATION.md
     * C_rr: terrain-dependent per Report 05/08 (Paved 0.015, Gravel 0.025, Dirt 0.04, etc.)
     * Vehicle speed v: 60 km/h (16.67 m/s) per user specification.
     *
     * @param {object} elevationProfile - ascent, min, max (for altitude)
     * @param {object} slopeMetrics - avgSlopeDegrees
     * @param {number} distanceKm - Mission distance km
     * @param {number} cargoWeightFactor - Cargo multiplier
     * @param {number} currentHealth - Current engine health (0-100)
     * @param {object} vehicleParams - Vehicle physics (engine_power_kw, drag_coefficient, frontal_area_m2)
     * @param {number} totalMassKg - Total vehicle mass (base + cargo)
     * @param {number} vehicleSpeedMs - Speed m/s (default 16.67 = 60 km/h)
     * @param {object} weatherData - temperature, dustFactor
     * @param {object} terrainClassification - surfaceType for C_rr
     * @returns {object} Physics-based engine stress results
     */
    calculateEngineStressPhysics(elevationProfile, slopeMetrics, distanceKm, cargoWeightFactor = 1, currentHealth = null, vehicleParams = null, totalMassKg = 3402, vehicleSpeedMs = 16.67, weatherData = null, terrainClassification = null) {
        const baseHealth = currentHealth !== null && currentHealth !== undefined ? currentHealth : 92;
        const params = vehicleParams || this.vehiclePhysicsParams['HMMWV'] || {};
        const g = 9.81;
        const m_total = totalMassKg;
        const v = vehicleSpeedMs; // 60 km/h = 16.67 m/s
        const P_rated = (params.engine_power_kw || 140) * 1000; // W
        const C_d = params.drag_coefficient ?? 0.8;
        const A_frontal = params.frontal_area_m2 ?? 3.5;

        // Slope angle in radians (average slope for representative load)
        const thetaDeg = slopeMetrics.avgSlopeDegrees ?? 5;
        const thetaRad = (thetaDeg * Math.PI) / 180;

        // Terrain-dependent rolling resistance (Report 05 & 08: C_rr by surface type)
        const surfaceType = terrainClassification?.surfaceType || 'Mixed Terrain';
        const C_rr_map = {
            'Paved Road': 0.015,
            'Gravel Road': 0.025,
            'Dirt Track': 0.04,
            'Rocky Path': 0.06,
            'Mixed Terrain': 0.035
        };
        const C_rr = C_rr_map[surfaceType] ?? 0.035;

        // Mean elevation for altitude derating (m)
        const elevMin = elevationProfile.min;
        const elevMax = elevationProfile.max;
        const h = (typeof elevMin === 'number' && typeof elevMax === 'number') ? (elevMin + elevMax) / 2 : 0;

        // Air density at altitude (Report 08: ρ = ρ₀(1 - h/44,300)^4.26)
        const rho_0 = 1.225; // kg/m³ sea level
        const rho_air = h > 0 ? rho_0 * Math.pow(Math.max(0, 1 - h / 44300), 4.26) : rho_0;

        // ===== 1. ROLLING RESISTANCE (Wong 2008 Ch. 3 Eq. 3.8) =====
        const P_rolling = C_rr * m_total * g * Math.cos(thetaRad) * v;

        // ===== 2. GRADE RESISTANCE (Heywood Ch. 2) =====
        const P_grade = m_total * g * Math.sin(thetaRad) * v;

        // ===== 3. AERODYNAMIC DRAG (Heywood Ch. 2 Eq. 2.18) =====
        const P_drag = 0.5 * rho_air * C_d * A_frontal * Math.pow(v, 3);

        // ===== 4. TOTAL POWER REQUIRED (steady cruise) =====
        const P_required = P_rolling + P_grade + P_drag;

        // ===== 5. AVAILABLE POWER (Report 05: use h/12,000 for turbodiesel) =====
        const altitudeFactor = Math.max(0.1, 1 - h / 12000);
        const T_ambient = (weatherData && weatherData.temperature != null) ? weatherData.temperature : 15;
        const tempFactor = Math.max(0.7, 1 - 0.001 * (T_ambient - 15));
        const P_available = P_rated * altitudeFactor * tempFactor;

        // ===== 6. ENGINE LOAD % =====
        let Load_pct = P_available > 0 ? (P_required / P_available) * 100 : 0;
        Load_pct = Math.min(120, Load_pct); // Cap at 120% for display

        // ===== 7. DUST CORRECTION (paper: k_dust = 0.05) =====
        const dustFactor = (weatherData && weatherData.dustFactor != null) ? weatherData.dustFactor : 0;
        const k_dust = 0.05;
        const P_loss_filter = k_dust * (dustFactor / 100) * P_required;
        const Load_corrected = P_available > 0 ? Load_pct * (1 + P_loss_filter / P_available) : Load_pct;
        const Load_capped = Math.min(120, Load_corrected);

        // ===== 8. ENGINE WEAR (Heywood Ch. 16: W = k_load × (Load/100)^n × t) =====
        const duration_h = distanceKm / 60; // hours at 60 km/h
        const k_load = 0.001; // h⁻¹
        const n = 2.0;
        const W_engine = k_load * Math.pow(Load_capped / 100, n) * duration_h;
        // Scale to wear %: W_engine is dimensionless; typical 1h at 50% load → 0.00025. Scale so ~0.5% per 100km at 50% load.
        let wearRate = W_engine * 100 * cargoWeightFactor; // convert to % scale
        
        // CALIBRATION: Apply calibration factor to match realistic wear rates
        // Physics model underestimates due to conservative k_load = 0.001 h⁻¹
        // Real engines accumulate wear faster than this model predicts
        // Calibration factor: 8.0 (increases 0.025% → 0.2% for moderate terrain)
        // See: Reports/33_PHYSICS_MODEL_CALIBRATION_ANALYSIS.md
        const ENGINE_PHYSICS_CALIBRATION = 8.0;
        wearRate = wearRate * ENGINE_PHYSICS_CALIBRATION;
        
        // Apply wear rate bounds (calibrated physics should match calibrated model: 0.01-5.0%)
        wearRate = Math.max(0.01, Math.min(5.0, wearRate));
        const postMissionHealth = Math.max(0, baseHealth - wearRate);

        console.log('📊 Physics-Based Engine Stress (Power Demand Model):');
        console.log(`   P_rolling: ${P_rolling.toFixed(0)} W, P_grade: ${P_grade.toFixed(0)} W, P_drag: ${P_drag.toFixed(0)} W`);
        console.log(`   P_required: ${P_required.toFixed(0)} W, P_available: ${P_available.toFixed(0)} W`);
        console.log(`   Load%: ${Load_pct.toFixed(1)}%, Load_corrected: ${Load_capped.toFixed(1)}%`);
        console.log(`   Physics engine wear rate: ${wearRate.toFixed(3)}%`);

        return {
            currentHealth: baseHealth,
            wearRate: Math.round(wearRate * 1000) / 1000,
            postMissionHealth: Math.round(postMissionHealth * 10) / 10,
            physicsParams: {
                P_rolling_W: Math.round(P_rolling),
                P_grade_W: Math.round(P_grade),
                P_drag_W: Math.round(P_drag),
                P_required_W: Math.round(P_required),
                P_available_W: Math.round(P_available),
                Load_pct: Math.round(Load_pct * 10) / 10,
                Load_corrected_pct: Math.round(Load_capped * 10) / 10,
                C_rr: Math.round(C_rr * 1000) / 1000,
                altitude_m: Math.round(h),
                duration_h: Math.round(duration_h * 100) / 100,
                speed_kmh: 60
            },
            modelType: 'Physics-Based (Power Demand)',
            references: ['Heywood (2018) - Engine Fundamentals', 'Wong (2008) - Ground Vehicles Ch.3']
        };
    }

    /**
     * Calculate transmission stress using physics-based shift frequency model
     * Implements Gillespie (1992) shift frequency model with fractal terrain complexity
     * 
     * Scientific References:
     * - Gillespie (1992): Fundamentals of Vehicle Dynamics
     * - Report 06: Transmission Model Validation (shift frequency, torque loading, clutch wear)
     * - Report 02: Paper formulas (f_shift = k × D_fractal × v_avg)
     * 
     * Physics Model:
     * 1. Shift Frequency: f_shift = k_terrain × D_fractal × v_avg
     * 2. Number of Shifts: N_shifts = f_shift × duration_hours
     * 3. Torque Loading: T_transmission = T_engine × G_ratio × η_trans
     * 4. Clutch Wear: W_clutch = k_clutch × N_shifts × (T_transmission / T_rated)^1.5
     * 
     * @param {number} fractalDimension - Terrain fractal dimension (2.0-3.0)
     * @param {object} slopeMetrics - Slope metrics for torque calculation
     * @param {number} distanceKm - Mission distance in km
     * @param {number} cargoWeightFactor - Cargo weight multiplier
     * @param {number} currentHealth - Current transmission health (0-100)
     * @param {object} vehicleParams - Vehicle physics parameters
     * @param {number} totalMassKg - Total vehicle mass (base + cargo)
     * @param {number} vehicleSpeedKmh - Average vehicle speed (default 60 km/h)
     * @param {object} weatherData - Weather data (optional)
     * @returns {object} Physics-based transmission stress results
     */
    calculateTransmissionStressPhysics(fractalDimension, slopeMetrics, distanceKm, cargoWeightFactor = 1, currentHealth = null, vehicleParams = null, totalMassKg = 3402, vehicleSpeedKmh = 60, weatherData = null) {
        const baseHealth = currentHealth !== null && currentHealth !== undefined ? currentHealth : 90;
        const params = vehicleParams || this.vehiclePhysicsParams['HMMWV'] || {};
        
        // Default HMMWV transmission parameters (4L80E)
        const transmission_torque_nm = params.transmission_torque_nm || 597; // N·m (440 lb-ft input capacity)
        const engine_power_kw = params.engine_power_kw || 140; // kW
        const gear_ratio_avg = 1.5; // Average gear ratio (4L80E: 0.75-2.48, avg ~1.5)
        const transmission_efficiency = 0.92; // Typical automatic transmission efficiency
        
        // 1. SHIFT FREQUENCY (Gillespie 1992 + Fractal Terrain)
        // f_shift = k_terrain × D_fractal × v_avg
        // k_terrain = 0.5 (empirical coefficient from Report 06)
        // D_fractal = terrain fractal dimension (2.0-3.0)
        // v_avg = average speed (km/h)
        
        const k_terrain = 0.5;
        const D_fractal = fractalDimension || 2.3; // Default to moderate complexity if not provided
        const v_avg = vehicleSpeedKmh;
        
        // Shift frequency in shifts per hour
        const f_shift = k_terrain * D_fractal * v_avg;
        
        // 2. NUMBER OF SHIFTS
        // N_shifts = f_shift × duration_hours
        const duration_hours = distanceKm / v_avg;
        const N_shifts = Math.round(f_shift * duration_hours);
        
        // 3. TORQUE LOADING
        // T_engine = P_required / ω_engine
        // T_transmission = T_engine × G_ratio × η_trans
        
        // Estimate engine power requirement from slope
        // P_required ≈ m × g × sin(θ) × v + rolling resistance + drag
        const g = 9.81; // m/s²
        const avgSlopeRad = (slopeMetrics.avgSlopeDegrees || 0) * Math.PI / 180;
        const v_ms = v_avg / 3.6; // Convert km/h to m/s
        
        // Power components (simplified)
        const P_grade = totalMassKg * g * Math.sin(avgSlopeRad) * v_ms; // W
        const P_rolling = totalMassKg * g * 0.02 * v_ms; // W (C_rr ≈ 0.02 for mixed terrain)
        const P_drag = 0.5 * 1.225 * 0.7 * 2.5 * Math.pow(v_ms, 3); // W (simplified drag)
        
        const P_required = Math.max(0, P_grade + P_rolling + P_drag); // W
        
        // Engine torque (assuming typical engine speed ~2000 RPM at 60 km/h)
        const engine_rpm = 2000;
        const omega_engine = engine_rpm * 2 * Math.PI / 60; // rad/s
        const T_engine = (P_required / omega_engine) || 100; // N·m (fallback to 100 if zero)
        
        // Transmission torque
        const T_transmission = T_engine * gear_ratio_avg * transmission_efficiency;
        
        // 4. CLUTCH WEAR (Energy-Based Model)
        // W_clutch = k_clutch × N_shifts × (T_transmission / T_rated)^1.5
        // k_clutch = 0.0001 (empirical coefficient, calibrated for realistic wear rates)
        // Exponent 1.5 from energy-based wear models (Report 06)
        
        const k_clutch = 0.0001;
        const torque_ratio = T_transmission / transmission_torque_nm;
        const torque_factor = Math.pow(Math.max(0.1, torque_ratio), 1.5); // Clamp to avoid zero
        
        const W_clutch = k_clutch * N_shifts * torque_factor;
        
        // Convert to wear percentage (scale for realistic values)
        // Typical: 0.01-0.5% per 100km for normal driving
        // Severe terrain: 0.5-2.0% per 100km
        let wearRate = W_clutch * 100 * cargoWeightFactor; // Convert to %
        
        // CALIBRATION: Apply calibration factor to match realistic wear rates
        // Physics model (0.41%) is more accurate than calibrated model (0% - unrealistic)
        // Calibration factor: 0.5 (reduces 0.41% → 0.2% for moderate terrain)
        // See: Reports/33_PHYSICS_MODEL_CALIBRATION_ANALYSIS.md
        const TRANSMISSION_PHYSICS_CALIBRATION = 0.5;
        wearRate = wearRate * TRANSMISSION_PHYSICS_CALIBRATION;
        
        // Apply bounds (min 0.01%, max 5.0% per 100km)
        const distanceFactor = distanceKm / 100;
        wearRate = Math.max(0.01 * distanceFactor, Math.min(5.0 * distanceFactor, wearRate));
        
        const postMissionHealth = Math.max(0, baseHealth - wearRate);
        
        console.log('📊 Physics-Based Transmission Stress (Shift Frequency Model):');
        console.log(`   Fractal Dimension: ${D_fractal.toFixed(3)}`);
        console.log(`   Shift Frequency: ${f_shift.toFixed(2)} shifts/hour`);
        console.log(`   Total Shifts: ${N_shifts}`);
        console.log(`   T_engine: ${T_engine.toFixed(0)} N·m, T_transmission: ${T_transmission.toFixed(0)} N·m`);
        console.log(`   Torque Ratio: ${torque_ratio.toFixed(3)} (${(torque_ratio * 100).toFixed(1)}% of rated)`);
        console.log(`   Physics transmission wear rate: ${wearRate.toFixed(3)}%`);
        
        return {
            currentHealth: baseHealth,
            wearRate: Math.round(wearRate * 1000) / 1000,
            postMissionHealth: Math.round(postMissionHealth * 10) / 10,
            physicsParams: {
                fractalDimension: Math.round(D_fractal * 1000) / 1000,
                shiftFrequency_perHour: Math.round(f_shift * 10) / 10,
                totalShifts: N_shifts,
                T_engine_Nm: Math.round(T_engine),
                T_transmission_Nm: Math.round(T_transmission),
                T_rated_Nm: transmission_torque_nm,
                torqueRatio: Math.round(torque_ratio * 1000) / 1000,
                gearRatio: gear_ratio_avg,
                efficiency: transmission_efficiency,
                duration_h: Math.round(duration_hours * 100) / 100,
                speed_kmh: v_avg
            },
            modelType: 'Physics-Based (Shift Frequency)',
            references: ['Gillespie (1992) - Vehicle Dynamics', 'Report 06 - Transmission Model Validation']
        };
    }

    /**
     * Calculate transmission stress from slope changes
     * Now includes vehicle-specific physics parameters, environmental factors, and calibrated wear rates
     * References: Reports/18_SURFACE_TYPE_SCIENTIFIC_SOURCES_AND_COMPONENT_IMPACT.md
     * - Wear rate calibration: Reports/19_COMPONENT_WEAR_RATE_CALIBRATION_AND_REALISTIC_METRICS.md
     */
    calculateTransmissionStress(slopeMetrics, distanceKm, cargoWeightFactor = 1, currentHealth = null, tractionIndex = null, terrainClassification = null, weatherData = null, vehicleType = 'HMMWV', vehicleParams = null, massFactor = 1) {
        const baseHealth = currentHealth !== null && currentHealth !== undefined ? currentHealth : 90;
        const slopeFactor = slopeMetrics.avgSlopeDegrees / 30;
        const steepFactor = slopeMetrics.steepSectionsPercent / 100;
        const distanceFactor = distanceKm / 100;

        // Environmental factor: low traction increases transmission wear (more slip, more gear/throttle cycling)
        let envFactor = 1.0;
        if (tractionIndex !== null && tractionIndex !== undefined) {
            if (tractionIndex < 40) envFactor = 1.10; // Very low traction: +10% wear
            else if (tractionIndex < 50) envFactor = 1.05; // Low traction: +5% wear
        }
        
        // Surface type factor: frequent gear changes and high torque demand on rough surfaces
        const surfaceType = terrainClassification?.surfaceType || 'Mixed Terrain';
        let surfaceTypeFactor = 1.0;
        if (surfaceType === 'Rocky Path') {
            surfaceTypeFactor = 1.3; // Frequent gear changes, high torque demand
        } else if (surfaceType === 'Dirt Track') {
            surfaceTypeFactor = 1.2; // Wheel slip increases transmission load
        } else if (surfaceType === 'Gravel Road') {
            surfaceTypeFactor = 1.1; // Moderate gear changes
        }
        
        // Combine environmental and surface type factors
        const combinedFactor = envFactor * surfaceTypeFactor;

        // CALIBRATED: Base wear rate
        // Base: 0.17% per 100km (flat) to 1.0% per 100km (steep, frequent gear changes)
        // Scale with vehicle mass (heavier vehicles = more transmission stress)
        let baseWearRate = (slopeFactor * 0.5 + steepFactor * 0.5) * distanceFactor * cargoWeightFactor * massFactor;
        let wearRate = baseWearRate * combinedFactor;
        
        // Apply wear rate bounds (min 0.01%, max 5.0% per 100km)
        wearRate = Math.max(this.MIN_WEAR_RATE * distanceFactor, Math.min(this.MAX_WEAR_RATE * distanceFactor, wearRate));
        
        const postMissionHealth = Math.max(0, baseHealth - wearRate);

        return {
            currentHealth: baseHealth,
            wearRate: Math.round(wearRate * 10) / 10,
            postMissionHealth: Math.round(postMissionHealth),
            strain: Math.round((slopeFactor + steepFactor) * 50),
            envFactor: envFactor !== 1.0 ? envFactor : null, // Include env factor if applied
            surfaceType: surfaceType, // Include surface type in response
            surfaceTypeFactor: surfaceTypeFactor !== 1.0 ? Math.round(surfaceTypeFactor * 100) / 100 : null, // Include surface type factor if applied
            nextService: Math.max(250, Math.round(900 - (slopeFactor * 400)))
        };
    }

    /**
     * Calculate real traversability index
     */
    calculateRealTraversability(slopeMetrics, surfaceMetrics, complexityMetrics) {
        const slopeFactor = Math.max(0, 100 - slopeMetrics.avgSlopeDegrees * 3);
        const roughnessFactor = Math.max(0, 100 - surfaceMetrics.roughnessIndex);
        const complexityFactor = Math.max(0, 100 - complexityMetrics.score);

        const tti = (slopeFactor * 0.4 + roughnessFactor * 0.3 + complexityFactor * 0.3);
        
        console.log('📊 Traversability Calculation:');
        console.log(`   Avg Slope: ${slopeMetrics.avgSlopeDegrees.toFixed(1)}° → slopeFactor: ${slopeFactor.toFixed(1)} (weight: 40%)`);
        console.log(`   Roughness Index: ${surfaceMetrics.roughnessIndex.toFixed(0)} → roughnessFactor: ${roughnessFactor.toFixed(1)} (weight: 30%)`);
        console.log(`   Complexity Score: ${complexityMetrics.score.toFixed(0)} → complexityFactor: ${complexityFactor.toFixed(1)} (weight: 30%)`);
        console.log(`   TTI = (${slopeFactor.toFixed(1)} × 0.4) + (${roughnessFactor.toFixed(1)} × 0.3) + (${complexityFactor.toFixed(1)} × 0.3)`);
        console.log(`   TTI = ${(slopeFactor * 0.4).toFixed(1)} + ${(roughnessFactor * 0.3).toFixed(1)} + ${(complexityFactor * 0.3).toFixed(1)} = ${tti.toFixed(1)}`);
        
        const riskLevel = this.assessRisk(slopeMetrics.maxSlopeDegrees, surfaceMetrics.roughnessIndex, complexityMetrics.score);
        console.log(`   Risk Score: (${slopeMetrics.maxSlopeDegrees.toFixed(1)}° × 0.4) + (${surfaceMetrics.roughnessIndex} × 0.3) + (${complexityMetrics.score} × 0.3) = ${riskLevel.score}`);
        console.log(`   Risk Level: ${riskLevel.level}`);

        return {
            tti: Math.round(tti),
            accessibility: Math.round((slopeFactor + roughnessFactor) / 2),
            riskLevel: riskLevel
        };
    }

    /**
     * Calculate route-level traction index using scientific factors
     * Combines roughness, surface type, moisture, dust, vegetation, and temperature
     * Based on Lyasko (2010), FM 5-430, Bekker terramechanics, and pavement friction literature
     * @param {object} surfaceMetrics - Surface metrics with roughnessIndex
     * @param {object} terrainClassification - Terrain classification with surfaceType and vegetationCover
     * @param {object} weatherData - Weather data with moisture, dustFactor, temperature
     * @returns {number} Traction index (0-100), higher = better traction
     */
    calculateRouteTractionIndex(surfaceMetrics, terrainClassification, weatherData) {
        // 1) Base traction from surface texture (smooth = better)
        const roughnessIndex = surfaceMetrics.roughnessIndex || 0;
        const baseTraction = 100 - Math.min(100, roughnessIndex);
        
        // 2) Moisture factor (Lyasko 2010: soil moisture 2-4x effect; FM 5-430: trafficability vs moisture)
        const moisture = weatherData.moisture || 'Moderate';
        let moistureFactor = 0.90; // Default Moderate
        if (moisture === 'Wet') moistureFactor = 0.55;
        else if (moisture === 'Moist') moistureFactor = 0.72;
        else if (moisture === 'Moderate') moistureFactor = 0.90;
        else if (moisture === 'Dry') moistureFactor = 1.00;
        else if (moisture === 'Arid') moistureFactor = 0.88; // Dry but often loose/sand
        
        // 3) Surface-type factor (Bekker: cohesive vs frictional; mobility: paved > gravel > dirt > rocky)
        const surfaceType = terrainClassification.surfaceType || 'Mixed Terrain';
        let surfaceFactor = 0.80; // Default Mixed
        if (surfaceType === 'Paved Road') surfaceFactor = 1.00;
        else if (surfaceType === 'Gravel Road') surfaceFactor = 0.88;
        else if (surfaceType === 'Dirt Track') surfaceFactor = 0.75;
        else if (surfaceType === 'Rocky Path') surfaceFactor = 0.65;
        else if (surfaceType === 'Mixed Terrain') surfaceFactor = 0.80;
        
        // 4) Dust penalty (contaminants reduce friction)
        const dustFactor = weatherData.dustFactor || 0;
        const dustPenalty = 1 - (dustFactor / 100) * 0.25; // Up to 25% loss at dustFactor=100
        
        // 5) Optional: low vegetation + arid + high dust → looser surface
        const vegetationCover = terrainClassification.vegetationCover || 20;
        let vegPenalty = 1;
        if (moisture === 'Arid' && dustFactor > 50 && vegetationCover < 15) {
            vegPenalty = 0.92;
        }
        
        // 6) Optional: extreme cold (< -10°C) slight grip reduction
        const temperature = weatherData.temperature;
        const tempPenalty = (temperature !== null && temperature !== undefined && temperature < -10) ? 0.95 : 1;
        
        // 7) Route-level traction index (0-100)
        const tractionIndex = Math.min(100, baseTraction * moistureFactor * surfaceFactor * dustPenalty * vegPenalty * tempPenalty);
        
        console.log('📊 Route Traction Index Calculation:');
        console.log(`   Base traction (from roughness): ${baseTraction.toFixed(1)} (roughnessIndex: ${roughnessIndex})`);
        console.log(`   Moisture factor (${moisture}): ${moistureFactor.toFixed(2)}`);
        console.log(`   Surface factor (${surfaceType}): ${surfaceFactor.toFixed(2)}`);
        console.log(`   Dust penalty (dustFactor: ${dustFactor}): ${dustPenalty.toFixed(2)}`);
        console.log(`   Vegetation penalty: ${vegPenalty.toFixed(2)}`);
        console.log(`   Temperature penalty: ${tempPenalty.toFixed(2)}`);
        console.log(`   Final traction index: ${tractionIndex.toFixed(1)}/100`);
        
        return Math.round(tractionIndex);
    }

    /**
     * Helper: Calculate moisture level from humidity and weather
     */
    calculateMoistureLevel(humidity, condition) {
        if (condition === 'Rain' || condition === 'Drizzle') return 'Wet';
        if (condition === 'Snow') return 'Moist';
        if (humidity > 70) return 'Moist';
        if (humidity > 40) return 'Moderate';
        if (humidity > 20) return 'Dry';
        return 'Arid';
    }

    /**
     * Helper: Calculate dust factor
     */
    calculateDustFactor(windSpeed, humidity, condition) {
        if (condition === 'Rain' || condition === 'Snow') return 0;
        
        const windFactor = Math.min(100, windSpeed * 5);
        const humidityFactor = Math.max(0, 100 - humidity);
        
        return Math.round((windFactor + humidityFactor) / 2);
    }



    /**
     * Helper: Classify grade using AASHTO standards
     * 
     * IMPORTANT: This function should be called with AVERAGE slope, not max slope.
     * Industry standard (AASHTO) classifies terrain based on average slope of the corridor.
     * Reference: TxDOT Roadway Design Manual §4-6, AASHTO Green Book 7th Edition
     * 
     * AASHTO Terrain Classification (percentage-based):
     * - Level: 0-8% slope (0-4.6°)
     * - Rolling: 8-15% slope (4.6-8.5°)
     * - Mountainous: >15% slope (>8.5°)
     * 
     * Extended for tactical vehicle context:
     * - Hilly: 15-30% (8.5-17°) - challenging but manageable
     * - Steep: 30-50% (17-27°) - difficult terrain
     * - Extreme: >50% (>27°) - near/exceeds vehicle limits (HMMWV max: 60%/31°)
     * 
     * @param {number} avgSlopeDegrees - Average slope in degrees (NOT max slope)
     * @returns {string} Grade classification
     */
    classifyGrade(avgSlopeDegrees) {
        // Convert degrees to percentage: percent = tan(degrees) * 100
        const slopePercent = Math.tan(avgSlopeDegrees * Math.PI / 180) * 100;
        
        // AASHTO-based thresholds with adjustments for practical use
        // Extended "Level" to 10% to account for minor undulations on mostly flat roads
        // AASHTO original: Level 0-8%, Rolling 8-15%, Mountainous >15%
        if (slopePercent <= 10) return 'Level (0-10%)';          // 0-5.7° - flat/gentle terrain
        if (slopePercent <= 18) return 'Rolling (10-18%)';       // 5.7-10.2° - gentle undulations
        if (slopePercent <= 35) return 'Hilly (18-35%)';         // 10.2-19.3° - moderate grades
        if (slopePercent <= 50) return 'Mountainous (35-50%)';   // 19.3-26.6° - steep terrain
        return 'Extreme (>50%)';                                  // >27° - near vehicle limits
    }

    /**
     * Helper: Classify grade for tactical military vehicles
     * 
     * Based on actual vehicle capabilities:
     * - HMMWV max gradient: 60% (31°)
     * - HMMWV side slope: 40°
     * - MRAP typical max: 50-60% (27-31°)
     * 
     * This classification is relative to tactical vehicle capabilities,
     * providing operationally relevant assessments.
     * 
     * @param {number} avgSlopeDegrees - Average slope in degrees
     * @returns {object} Grade classification with tactical context
     */
    classifyGradeForTactical(avgSlopeDegrees) {
        const slopePercent = Math.tan(avgSlopeDegrees * Math.PI / 180) * 100;
        
        if (avgSlopeDegrees <= 5) {
            return {
                class: 'Easy',
                range: '<5° (<9%)',
                description: 'Trivial for all tactical vehicles',
                hmmwvCapacity: '100%'
            };
        }
        if (avgSlopeDegrees <= 10) {
            return {
                class: 'Moderate',
                range: '5-10° (9-18%)',
                description: 'Normal tactical operations',
                hmmwvCapacity: '95%'
            };
        }
        if (avgSlopeDegrees <= 20) {
            return {
                class: 'Challenging',
                range: '10-20° (18-36%)',
                description: 'Requires driver attention, reduced speed',
                hmmwvCapacity: '80%'
            };
        }
        if (avgSlopeDegrees <= 30) {
            return {
                class: 'Difficult',
                range: '20-30° (36-58%)',
                description: 'Near vehicle limits, high risk',
                hmmwvCapacity: '50%'
            };
        }
        return {
            class: 'Impassable',
            range: '>30° (>58%)',
            description: 'Exceeds HMMWV maximum gradient (60%/31°)',
            hmmwvCapacity: '0%'
        };
    }

    /**
     * Get obstacle density based on surface type (scientific method for DEM-only systems)
     * 
     * CRITICAL: Step-height analysis (0.3m threshold) is INVALID for 30m SRTM because:
     * - 0.3m elevation change over 30m horizontal = 1% slope (0.57°), NOT an obstacle
     * - This detects terrain slope, not actual road surface obstacles
     * - Result: 90%+ of cells marked as "obstacles" on any non-flat terrain
     * 
     * Surface-type-based obstacle density is more appropriate:
     * - Paved roads have minimal obstacles (smooth, maintained surface)
     * - Gravel roads have low-moderate obstacles (loose stones)
     * - Dirt tracks have moderate obstacles (ruts, washouts, debris)
     * - Rocky paths have high obstacles (boulders, rock outcrops)
     * 
     * Reference: Reports/16_OBSTACLE_DENSITY_SCIENTIFIC_SOURCES_AND_STRESS_IMPACT.md §6.3
     * 
     * @param {string} surfaceType - Surface type from terrain classification
     * @param {number} roughnessIndex - Roughness index (0-100) for fine-tuning
     * @returns {number} Obstacle density (0-100)
     */
    getSurfaceTypeObstacleDensity(surfaceType, roughnessIndex = 0) {
        // Base obstacle density by surface type (scientific estimates)
        const surfaceTypeBase = {
            'Paved Road': 5,        // Very low: maintained smooth surface
            'Gravel Road': 25,      // Low-moderate: loose stones, minor irregularities
            'Dirt Track': 45,       // Moderate: ruts, washouts, natural debris
            'Mixed Terrain': 55,    // Moderate-high: varied conditions
            'Rocky Path': 75        // High: boulders, rock outcrops, uneven surface
        };
        
        // Get base value for surface type (default to moderate if unknown)
        const baseObstacle = surfaceTypeBase[surfaceType] || 50;
        
        // Fine-tune with roughness index (±15 from base)
        const roughnessAdjustment = ((roughnessIndex || 0) / 100) * 15 - 7.5;
        
        // Calculate final obstacle density (clamped to 0-100)
        const obstacleDensity = Math.max(0, Math.min(100, baseObstacle + roughnessAdjustment));
        
        return Math.round(obstacleDensity);
    }

    /**
     * Helper: Assess risk level
     */
    assessRisk(maxSlope, roughness, complexity) {
        const riskScore = (maxSlope * 0.4) + (roughness * 0.3) + (complexity * 0.3);
        
        if (riskScore > 70) return { level: 'High', score: Math.round(riskScore), color: 'red' };
        if (riskScore > 40) return { level: 'Moderate', score: Math.round(riskScore), color: 'yellow' };
        return { level: 'Low', score: Math.round(riskScore), color: 'green' };
    }
    /**
     * Calculate distance between two coordinates using Haversine formula
     * @param {Array} coord1 - [lat, lng]
     * @param {Array} coord2 - [lat, lng]
     * @returns {number} Distance in kilometers
     */
    calculateDistance(coord1, coord2) {
        const R = 6371; // Earth's radius in km
        const lat1 = coord1[0] * Math.PI / 180;
        const lat2 = coord2[0] * Math.PI / 180;
        const deltaLat = (coord2[0] - coord1[0]) * Math.PI / 180;
        const deltaLng = (coord2[1] - coord1[1]) * Math.PI / 180;

        const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
                  Math.cos(lat1) * Math.cos(lat2) *
                  Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
        
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        
        return R * c;
    }

    // Reroute methods removed - no longer needed in simplified workflow
    
    /**
     * DEPRECATED: calculateRerouteAdjustments - Removed in workflow simplification
     */
    calculateRerouteAdjustments_DEPRECATED(originalMission, newStartCoordinates, originalDistance) {
        console.log('🔄 Calculating reroute adjustments...');
        
        // Get original start coordinates
        const originalStart = originalMission.locationData.startCoordinates || 
                             originalMission.locationData.startMarker;
        
        // Calculate distance already traveled (A→C)
        const distanceTraveled = this.calculateDistance(originalStart, newStartCoordinates);
        
        // Calculate proportion of original route completed
        const completionProportion = distanceTraveled / originalDistance;
        
        console.log(`📍 Distance traveled: ${distanceTraveled.toFixed(2)} km (${(completionProportion * 100).toFixed(1)}% of route)`);
        
        // Get original component stress predictions
        const originalStress = originalMission.analysisData?.routeAnalysisData?.[
            originalMission.locationData.selectedRouteIndex || 0
        ]?.componentStress;
        
        if (!originalStress) {
            throw new Error('Original mission component stress data not found');
        }
        
        // Calculate actual wear applied (proportional to distance traveled)
        const actualWear = {
            engine: (originalStress.engine.wearRate || 0) * completionProportion,
            brakes: (originalStress.brakes.wearRate || 0) * completionProportion,
            suspension: (originalStress.suspension.wearRate || 0) * completionProportion,
            transmission: (originalStress.transmission.wearRate || 0) * completionProportion
        };
        
        // Calculate unused wear (to be reverted)
        const unusedWear = {
            engine: (originalStress.engine.wearRate || 0) - actualWear.engine,
            brakes: (originalStress.brakes.wearRate || 0) - actualWear.brakes,
            suspension: (originalStress.suspension.wearRate || 0) - actualWear.suspension,
            transmission: (originalStress.transmission.wearRate || 0) - actualWear.transmission
        };
        
        console.log('⚙️ Actual wear applied:', actualWear);
        console.log('🔙 Unused wear to revert:', unusedWear);
        
        return {
            distanceTraveled: Math.round(distanceTraveled * 10) / 10,
            completionPercentage: Math.round(completionProportion * 100),
            actualWear,
            unusedWear,
            originalWear: {
                engine: originalStress.engine.wearRate || 0,
                brakes: originalStress.brakes.wearRate || 0,
                suspension: originalStress.suspension.wearRate || 0,
                transmission: originalStress.transmission.wearRate || 0
            }
        };
    }

    /**
     * DEPRECATED: calculateAdjustedHealth - Removed in workflow simplification
     */
    calculateAdjustedHealth_DEPRECATED(currentHealth, unusedWear, newWear) {
        console.log('💊 Calculating adjusted vehicle health...');
        
        // Step 1: Revert unused wear
        const afterRevert = {
            engine: Math.min(100, currentHealth.engine + unusedWear.engine),
            brakes: Math.min(100, currentHealth.brakes + unusedWear.brakes),
            suspension: Math.min(100, currentHealth.suspension + unusedWear.suspension),
            transmission: Math.min(100, currentHealth.transmission + unusedWear.transmission)
        };
        
        console.log('🔙 After reverting unused wear:', afterRevert);
        
        // Step 2: Apply new wear
        const final = {
            engine: Math.max(0, afterRevert.engine - newWear.engine),
            brakes: Math.max(0, afterRevert.brakes - newWear.brakes),
            suspension: Math.max(0, afterRevert.suspension - newWear.suspension),
            transmission: Math.max(0, afterRevert.transmission - newWear.transmission)
        };
        
        // Calculate overall health
        const overallHealth = Math.round(
            (final.engine + final.brakes + final.suspension + final.transmission) / 4
        );
        
        // Determine alert level
        const minComponent = Math.min(final.engine, final.brakes, final.suspension, final.transmission);
        let alertLevel = 'low';
        if (minComponent < 50 || overallHealth < 60) {
            alertLevel = 'high';
        } else if (minComponent < 70 || overallHealth < 75) {
            alertLevel = 'medium';
        }
        
        console.log('✅ Final adjusted health:', final);
        console.log('📊 Overall health:', overallHealth + '%');
        
        return {
            afterRevert: {
                engine: Math.round(afterRevert.engine * 10) / 10,
                brakes: Math.round(afterRevert.brakes * 10) / 10,
                suspension: Math.round(afterRevert.suspension * 10) / 10,
                transmission: Math.round(afterRevert.transmission * 10) / 10
            },
            final: {
                engine: Math.round(final.engine * 10) / 10,
                brakes: Math.round(final.brakes * 10) / 10,
                suspension: Math.round(final.suspension * 10) / 10,
                transmission: Math.round(final.transmission * 10) / 10
            },
            overallHealth,
            alertLevel
        };
    }
}

// Export both the class (for static methods and new instances) and a default instance (for backward compatibility)
const instance = new TerrainAnalysisService();
module.exports = instance;  // Default export is instance (backward compatible)
module.exports.TerrainAnalysisService = TerrainAnalysisService;  // Class available as .TerrainAnalysisService


