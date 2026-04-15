import axios from 'axios';
import { fetchRouteElevation, enrichCoordinatesWithElevation } from './realElevationAPI';
import { fetchRouteViaBackend } from './backendRoutingAPI';

// Routing API configuration - Using multiple services for reliability
const ROUTING_SERVICES = {
  // OpenRouteService (primary)
  ORS: {
    baseUrl: 'https://api.openrouteservice.org/v2',
    apiKey: '5b3ce3597851110001cf6248f4d2cc8e60744cb9841f95d2e2ba4e64'
  },
  // Fallback to a simpler routing service
  OSRM: {
    baseUrl: 'https://router.project-osrm.org'
  }
};

// Flags
const USE_REAL_ELEVATION = true;
const USE_BACKEND_ROUTING = true;  // Use backend proxy to avoid CORS

// OSRM fallback removed - using backend routing only

// Direct ORS calls removed - using backend routing proxy only

/**
 * Main route fetching function - REAL DATA ONLY
 * @param {object} start - Start coordinates { lat, lng }
 * @param {object} destination - Destination coordinates { lat, lng }
 * @param {string} profile - Route profile: 'driving-car', 'walking', etc.
 * @param {number} alternatives - Number of alternative routes (0 = single route only)
 * @returns {Promise<array>} Array with single route data (real data only)
 */
export const fetchRoute = async (start, destination, profile = 'driving-car', alternatives = 0) => {
  // Fetch REAL elevation data first
  let realElevationData = null;
  try {
    console.log('🌍 Fetching REAL elevation data from OpenTopography via backend...');
    realElevationData = await fetchRouteElevation(start, destination);
    console.log('✅ Real elevation data loaded!', realElevationData.source);
  } catch (error) {
    console.error('❌ Failed to fetch elevation data:', error.message);
    throw new Error(`Elevation data fetch failed: ${error.message}`);
  }

  // Fetch route from backend (no alternatives)
  let routes;
  try {
    console.log('🗺️  Fetching route via backend proxy...');
    routes = await fetchRouteViaBackend(start, destination, profile, alternatives);
    
    if (!routes || routes.length === 0) {
      throw new Error('No routes returned from routing service');
    }
    
    console.log(`✅ Got ${routes.length} route(s) from backend`);
  } catch (error) {
    console.error('❌ Routing failed:', error.message);
    throw new Error(`Route fetch failed: ${error.message}`);
  }

  // Enrich routes with REAL elevation data
  routes = routes.map(route => ({
    ...route,
    coordinates: enrichCoordinatesWithElevation(route.coordinates, realElevationData),
    elevationData: calculateElevationProfile(enrichCoordinatesWithElevation(route.coordinates, realElevationData)),
    hasRealElevation: true,
    rawElevationData: realElevationData  // Store raw elevation grid for later analysis
  }));
  
  console.log('✅ Route enriched with REAL SRTM elevation data');
  console.log(`✅ Returning ${routes.length} real route(s)`);
  
  return routes;
};

/**
 * Parse OSRM response into usable route data
 * @param {object} data - Raw response from OSRM API
 * @returns {object} Parsed route data
 */
const parseOSRMResponse = (data) => {
  const routes = [];

  if (data.routes && data.routes.length > 0) {
    data.routes.forEach((route, index) => {
      // Decode the geometry coordinates
      const coordinates = route.geometry.coordinates.map(coord => ({
        lat: coord[1],
        lng: coord[0],
        elevation: 0 // OSRM doesn't provide elevation data
      }));

      // Generate mock elevation data based on coordinates and route type
      let routeType = 'direct';
      if (index > 0) {
        const distanceRatio = route.distance / (data.routes[0].distance || route.distance);
        routeType = distanceRatio > 1.2 ? 'scenic' : 'highway';
      }

      const elevationData = generateMockElevationByType(coordinates, routeType);

      routes.push({
        id: index,
        coordinates: coordinates.map((coord, i) => ({
          ...coord,
          elevation: elevationData[i] || 0
        })),
        distance: route.distance, // in meters
        duration: route.duration, // in seconds
        ascent: Math.max(0, calculateAscentByType(routeType)), // Mock data based on route type
        descent: Math.max(0, calculateDescentByType(routeType)), // Mock data based on route type
        terrainSegments: generateTerrainSegments(coordinates, routeType), // Generate terrain segments
        elevationData: calculateElevationProfile(coordinates.map((coord, i) => ({
          ...coord,
          elevation: elevationData[i] || 0
        }))),
        instructions: route.legs?.[0]?.steps || [],
        isAlternative: index > 0,
        routeType: routeType
      });
    });
  }

  return routes;
};

/**
 * Generate mock elevation data based on route type
 * @param {array} coordinates - Array of coordinates
 * @param {string} routeType - Type of route
 * @returns {array} Array of elevation values
 */
const generateMockElevationByType = (coordinates, routeType) => {
  return coordinates.map((coord, index) => {
    const progress = index / (coordinates.length - 1);
    let baseElevation = Math.abs(coord.lat - 30) * 50;

    switch (routeType) {
      case 'scenic':
        baseElevation += Math.sin(progress * Math.PI * 2) * 400 + 600;
        break;
      case 'highway':
        baseElevation += Math.sin(progress * Math.PI * 0.5) * 150 + 200;
        break;
      default: // direct
        baseElevation += Math.sin(progress * Math.PI) * 200 + 300;
    }

    return Math.max(100, baseElevation + (Math.random() - 0.5) * 100);
  });
};

/**
 * Calculate ascent based on route type
 * @param {string} routeType - Type of route
 * @returns {number} Ascent in meters
 */
const calculateAscentByType = (routeType) => {
  switch (routeType) {
    case 'scenic': return Math.random() * 800 + 400; // 400-1200m
    case 'highway': return Math.random() * 300 + 100; // 100-400m
    default: return Math.random() * 500 + 200; // 200-700m
  }
};

/**
 * Calculate descent based on route type
 * @param {string} routeType - Type of route
 * @returns {number} Descent in meters
 */
const calculateDescentByType = (routeType) => {
  switch (routeType) {
    case 'scenic': return Math.random() * 700 + 350; // 350-1050m
    case 'highway': return Math.random() * 250 + 80; // 80-330m
    default: return Math.random() * 450 + 180; // 180-630m
  }
};

/**
 * Generate mock elevation data for coordinates
 * @param {array} coordinates - Array of coordinates
 * @returns {array} Array of elevation values
 */
const generateMockElevation = (coordinates) => {
  return coordinates.map((coord, index) => {
    // Simple elevation model based on latitude (higher latitudes = higher elevation)
    const baseElevation = Math.abs(coord.lat - 30) * 50; // Rough approximation
    const variation = Math.sin(index * 0.1) * 100; // Add some variation
    return Math.max(0, baseElevation + variation);
  });
};

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param {object} coord1 - First coordinate { lat, lng }
 * @param {object} coord2 - Second coordinate { lat, lng }
 * @returns {number} Distance in meters
 */
const calculateDistance = (coord1, coord2) => {
  const R = 6371000; // Earth's radius in meters
  const dLat = (coord2.lat - coord1.lat) * Math.PI / 180;
  const dLng = (coord2.lng - coord1.lng) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(coord1.lat * Math.PI / 180) * Math.cos(coord2.lat * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

/**
 * Generate multiple realistic alternative routes
 * @param {object} start - Start coordinates
 * @param {object} destination - Destination coordinates
 * @param {string} profile - Route profile
 * @param {number} alternatives - Number of alternative routes to generate
 * @param {object} realElevationData - Optional real elevation data from backend
 * @returns {array} Array of route data
 */
const generateMockRoute = (start, destination, profile, alternatives = 2, realElevationData = null) => {
  console.warn('Generating mock route data - routing services unavailable');

  const routes = [];
  const baseDistance = calculateDistance(start, destination);

  // Generate main route (most direct)
  routes.push(generateSingleRoute(start, destination, profile, 0, baseDistance, 'direct', realElevationData));

  // Generate alternative routes - limit to 1 alternative (maintenance-optimized)
  for (let i = 1; i <= alternatives; i++) {
    const routeType = 'maintenance-optimized'; // Always use maintenance-optimized for the single alternative
    routes.push(generateSingleRoute(start, destination, profile, i, baseDistance, routeType, realElevationData));
  }

  return routes;
};

/**
 * Generate a single route with specific characteristics
 * @param {object} start - Start coordinates
 * @param {object} destination - Destination coordinates
 * @param {string} profile - Route profile
 * @param {number} routeIndex - Index of the route (0 = main, 1+ = alternatives)
 * @param {number} baseDistance - Base distance for calculations
 * @param {string} routeType - Type of route: 'direct', 'scenic', 'highway'
 * @param {object} realElevationData - Optional real elevation data
 * @returns {object} Single route data
 */
const generateSingleRoute = (start, destination, profile, routeIndex, baseDistance, routeType, realElevationData = null) => {
  const coordinates = [];
  let distance = baseDistance;
  let duration;

  // Route-specific parameters
  const routeParams = getRouteParameters(routeType, routeIndex);

  // Adjust distance based on route type
  distance *= routeParams.distanceMultiplier;

  // Generate waypoints based on route type
  const waypoints = generateWaypoints(start, destination, routeType, routeParams);

  // Create coordinates from waypoints
  waypoints.forEach((waypoint, index) => {
    if (index === 0) {
      coordinates.push(waypoint);
    } else {
      // Interpolate between waypoints
      const prevWaypoint = waypoints[index - 1];
      const segments = Math.max(3, Math.floor(calculateDistance(prevWaypoint, waypoint) / 5000)); // Every 5km

      for (let j = 1; j <= segments; j++) {
        const ratio = j / segments;
        const lat = prevWaypoint.lat + (waypoint.lat - prevWaypoint.lat) * ratio;
        const lng = prevWaypoint.lng + (waypoint.lng - prevWaypoint.lng) * ratio;
        const elevation = generateElevationForPoint(lat, lng, routeType, ratio);

        coordinates.push({ lat, lng, elevation });
      }
    }
  });

  // Use REAL elevation if available, otherwise calculate mock elevation
  let enrichedCoordinates = coordinates;
  if (realElevationData && USE_REAL_ELEVATION) {
    console.log('🌍 Using REAL SRTM elevation data for route');
    enrichedCoordinates = enrichCoordinatesWithElevation(coordinates, realElevationData);
  }

  const elevationData = calculateElevationProfile(enrichedCoordinates);

  // Calculate duration based on route type and profile
  const speedMap = {
    'driving-car': routeParams.avgSpeed,
    'driving-hgv': routeParams.avgSpeed * 0.8,
    'foot-walking': 5,
    'foot-hiking': 4
  };

  const speed = speedMap[profile] || routeParams.avgSpeed;
  duration = (distance / 1000) / speed * 3600; // seconds

  // Add some variation to duration based on terrain complexity
  duration *= routeParams.durationMultiplier;

  return {
    id: routeIndex,
    coordinates: enrichedCoordinates,
    distance: Math.round(distance),
    duration: Math.round(duration),
    ascent: Math.round(elevationData.totalAscent * routeParams.elevationMultiplier),
    descent: Math.round(elevationData.totalDescent * routeParams.elevationMultiplier),
    terrainSegments: generateTerrainSegments(enrichedCoordinates, routeType),
    elevationData: {
      ...elevationData,
      totalAscent: Math.round(elevationData.totalAscent * routeParams.elevationMultiplier),
      totalDescent: Math.round(elevationData.totalDescent * routeParams.elevationMultiplier)
    },
    instructions: generateRouteInstructions(routeType, routeIndex),
    isAlternative: routeIndex > 0,
    isMockData: !realElevationData,  // False if using real elevation!
    hasRealElevation: !!realElevationData,  // True if real elevation used
    routeType: routeType
  };
};

/**
 * Get route parameters based on route type
 * @param {string} routeType - Type of route
 * @param {number} routeIndex - Route index
 * @returns {object} Route parameters
 */
const getRouteParameters = (routeType, routeIndex) => {
  const params = {
    direct: {
      distanceMultiplier: 1.0,
      durationMultiplier: 1.0,
      elevationMultiplier: 1.0,
      avgSpeed: 55,
      complexity: 'low'
    },
    'maintenance-optimized': {
      distanceMultiplier: 1.1,
      durationMultiplier: 1.05,
      elevationMultiplier: 0.6,
      avgSpeed: 50,
      complexity: 'low'
    },
    scenic: {
      distanceMultiplier: 1.3 + (routeIndex * 0.1),
      durationMultiplier: 1.2,
      elevationMultiplier: 1.5,
      avgSpeed: 45,
      complexity: 'medium'
    },
    highway: {
      distanceMultiplier: 1.15 + (routeIndex * 0.05),
      durationMultiplier: 0.9,
      elevationMultiplier: 0.8,
      avgSpeed: 70,
      complexity: 'low'
    }
  };

  return params[routeType] || params.direct;
};

/**
 * Generate waypoints for different route types
 * @param {object} start - Start coordinates
 * @param {object} destination - Destination coordinates
 * @param {string} routeType - Type of route
 * @param {object} routeParams - Route parameters
 * @returns {array} Array of waypoints
 */
const generateWaypoints = (start, destination, routeType, routeParams) => {
  const waypoints = [start];

  const latDiff = destination.lat - start.lat;
  const lngDiff = destination.lng - start.lng;
  const distance = Math.sqrt(latDiff * latDiff + lngDiff * lngDiff);

  // Create more realistic route variations based on actual GPS routing patterns
  switch (routeType) {
    case 'direct':
      // Most direct route - straight line with minimal deviation
      if (distance > 0.5) { // Only add waypoint for longer routes
        waypoints.push({
          lat: start.lat + latDiff * 0.5,
          lng: start.lng + lngDiff * 0.5,
          elevation: 800 + Math.random() * 200
        });
      }
      break;

    case 'maintenance-optimized':
      // Maintenance-optimized route - avoids rough terrain, minimizes wear
      const maintenanceOffset = distance * 0.15; // 15% offset - gentle deviation
      const perpLatMaint = -lngDiff / distance * maintenanceOffset * 0.7; // Smaller perpendicular offset
      const perpLngMaint = latDiff / distance * maintenanceOffset * 0.7;

      waypoints.push({
        lat: start.lat + latDiff * 0.35 + perpLatMaint,
        lng: start.lng + lngDiff * 0.35 + perpLngMaint,
        elevation: 700 + Math.random() * 100 // Lower elevation changes
      });
      waypoints.push({
        lat: start.lat + latDiff * 0.65 + perpLatMaint * 0.8,
        lng: start.lng + lngDiff * 0.65 + perpLngMaint * 0.8,
        elevation: 750 + Math.random() * 100
      });
      break;

    case 'scenic':
      // Scenic route - takes a more northern/southern path to avoid direct route
      const scenicOffset = distance * 0.4; // 40% offset from direct route
      const perpLat = -lngDiff / distance * scenicOffset; // Perpendicular offset
      const perpLng = latDiff / distance * scenicOffset;

      waypoints.push({
        lat: start.lat + latDiff * 0.2 + perpLat,
        lng: start.lng + lngDiff * 0.2 + perpLng,
        elevation: 1200 + Math.random() * 400
      });
      waypoints.push({
        lat: start.lat + latDiff * 0.5 + perpLat * 1.3,
        lng: start.lng + lngDiff * 0.5 + perpLng * 1.3,
        elevation: 1500 + Math.random() * 600
      });
      waypoints.push({
        lat: start.lat + latDiff * 0.8 + perpLat * 0.7,
        lng: start.lng + lngDiff * 0.8 + perpLng * 0.7,
        elevation: 1000 + Math.random() * 300
      });
      break;

    case 'highway':
      // Highway route - takes a more eastern/western path following major roads
      const highwayOffset = distance * 0.25; // 25% offset from direct route
      const perpLatHwy = lngDiff / distance * highwayOffset; // Opposite direction from scenic
      const perpLngHwy = -latDiff / distance * highwayOffset;

      waypoints.push({
        lat: start.lat + latDiff * 0.3 + perpLatHwy,
        lng: start.lng + lngDiff * 0.3 + perpLngHwy,
        elevation: 600 + Math.random() * 150
      });
      waypoints.push({
        lat: start.lat + latDiff * 0.7 + perpLatHwy * 0.8,
        lng: start.lng + lngDiff * 0.7 + perpLngHwy * 0.8,
        elevation: 650 + Math.random() * 100
      });
      break;
  }

  waypoints.push(destination);
  return waypoints;
};

/**
 * Generate elevation for a specific point based on route type
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @param {string} routeType - Type of route
 * @param {number} progress - Progress along route (0-1)
 * @returns {number} Elevation in meters
 */
const generateElevationForPoint = (lat, lng, routeType, progress) => {
  let baseElevation = Math.abs(lat - 30) * 50; // Rough approximation based on latitude

  switch (routeType) {
    case 'direct':
      baseElevation += Math.sin(progress * Math.PI) * 150;
      break;
    case 'scenic':
      baseElevation += Math.sin(progress * Math.PI * 2) * 300 + 400;
      break;
    case 'highway':
      baseElevation += Math.sin(progress * Math.PI * 0.5) * 100;
      break;
  }

  return Math.max(200, baseElevation + (Math.random() - 0.5) * 100);
};

/**
 * Generate terrain segments for route
 * @param {array} coordinates - Route coordinates
 * @param {string} routeType - Type of route
 * @returns {array} Terrain segments
 */
const generateTerrainSegments = (coordinates, routeType) => {
  const segments = [];
  const segmentLength = Math.floor(coordinates.length / 5);

  for (let i = 0; i < coordinates.length - segmentLength; i += segmentLength) {
    const endIdx = Math.min(i + segmentLength, coordinates.length - 1);

    // Generate different terrain types based on route type
    let terrainType, difficulty;
    switch (routeType) {
      case 'direct':
        terrainType = ['paved', 'gravel'][Math.floor(Math.random() * 2)];
        difficulty = Math.floor(Math.random() * 3) + 1; // 1-3
        break;
      case 'scenic':
        terrainType = ['gravel', 'dirt', 'rocky'][Math.floor(Math.random() * 3)];
        difficulty = Math.floor(Math.random() * 4) + 2; // 2-5
        break;
      case 'highway':
        terrainType = 'paved';
        difficulty = 1;
        break;
      default:
        terrainType = 'mixed';
        difficulty = 2;
    }

    segments.push({
      type: 'surface',
      startIndex: i,
      endIndex: endIdx,
      value: difficulty,
      label: terrainType,
      color: getSurfaceColorByType(terrainType),
      coordinates: coordinates.slice(i, endIdx + 1)
    });
  }

  return segments;
};

/**
 * Get surface color by terrain type
 * @param {string} terrainType - Type of terrain
 * @returns {string} Color hex code
 */
const getSurfaceColorByType = (terrainType) => {
  const colors = {
    'paved': '#00cc00',
    'gravel': '#ffcc00',
    'dirt': '#cc6600',
    'rocky': '#cc0000',
    'mixed': '#666666'
  };
  return colors[terrainType] || '#666666';
};

/**
 * Generate route instructions based on route type
 * @param {string} routeType - Type of route
 * @param {number} routeIndex - Route index
 * @returns {array} Route instructions
 */
const generateRouteInstructions = (routeType, routeIndex) => {
  const baseInstructions = [
    { instruction: 'Head toward destination' },
    { instruction: 'Continue straight' },
    { instruction: 'Arrive at destination' }
  ];

  switch (routeType) {
    case 'direct':
      return [
        { instruction: 'Take the most direct route' },
        { instruction: 'Continue on main road' },
        { instruction: 'Arrive at destination' }
      ];
    case 'scenic':
      return [
        { instruction: 'Take scenic route through elevated terrain' },
        { instruction: 'Navigate through mountainous area' },
        { instruction: 'Descend toward destination' },
        { instruction: 'Arrive at destination' }
      ];
    case 'highway':
      return [
        { instruction: 'Take highway route' },
        { instruction: 'Continue on major roads' },
        { instruction: 'Exit toward destination' },
        { instruction: 'Arrive at destination' }
      ];
    default:
      return baseInstructions;
  }
};

/**
 * Get general direction between two points
 * @param {object} start - Start coordinates
 * @param {object} destination - Destination coordinates
 * @returns {string} Direction
 */
const getDirection = (start, destination) => {
  const latDiff = destination.lat - start.lat;
  const lngDiff = destination.lng - start.lng;

  if (Math.abs(latDiff) > Math.abs(lngDiff)) {
    return latDiff > 0 ? 'north' : 'south';
  } else {
    return lngDiff > 0 ? 'east' : 'west';
  }
};

/**
 * Parse OpenRouteService response into usable route data
 * @param {object} data - Raw response from ORS API
 * @returns {object} Parsed route data
 */
const parseRouteResponse = (data) => {
  const routes = [];

  data.features.forEach((feature, index) => {
    const props = feature.properties;
    const summary = props.summary;
    const segments = props.segments || [];

    // Extract coordinates from geometry
    const coordinates = feature.geometry.coordinates.map(coord => ({
      lat: coord[1],
      lng: coord[0],
      elevation: coord[2] || 0
    }));

    // Parse extra info for terrain attributes
    const terrainSegments = parseTerrainSegments(props.extras, coordinates);

    // Calculate elevation data
    const elevationData = calculateElevationProfile(coordinates);

    // Determine route type based on characteristics
    let routeType = 'direct';
    if (index > 0) {
      // Analyze route characteristics to determine type
      const distanceRatio = summary.distance / (data.features[0].properties.summary.distance || summary.distance);
      const elevationRatio = (props.ascent || 0) / Math.max(1, data.features[0].properties.ascent || 1);

      if (elevationRatio > 1.3) {
        routeType = 'scenic';
      } else if (distanceRatio < 1.1) {
        routeType = 'highway';
      } else {
        routeType = 'alternative';
      }
    }

    routes.push({
      id: index,
      coordinates,
      distance: summary.distance, // in meters
      duration: summary.duration, // in seconds
      ascent: props.ascent || 0,
      descent: props.descent || 0,
      terrainSegments,
      elevationData,
      instructions: segments.flatMap(seg => seg.steps || []),
      isAlternative: index > 0,
      routeType: routeType
    });
  });

  return routes;
};

/**
 * Parse terrain segments from extra info
 * @param {object} extras - Extra info from ORS
 * @param {array} coordinates - Route coordinates
 * @returns {array} Terrain segments with attributes
 */
const parseTerrainSegments = (extras, coordinates) => {
  if (!extras) return [];

  const segments = [];

  // Parse steepness data
  if (extras.steepness) {
    extras.steepness.values.forEach(([startIdx, endIdx, value]) => {
      segments.push({
        type: 'steepness',
        startIndex: startIdx,
        endIndex: endIdx,
        value,
        label: getSteepnessLabel(value),
        color: getSteepnessColor(value),
        coordinates: coordinates.slice(startIdx, endIdx + 1)
      });
    });
  }

  // Parse surface data
  if (extras.surface) {
    extras.surface.values.forEach(([startIdx, endIdx, value]) => {
      segments.push({
        type: 'surface',
        startIndex: startIdx,
        endIndex: endIdx,
        value,
        label: getSurfaceLabel(value),
        color: getSurfaceColor(value),
        coordinates: coordinates.slice(startIdx, endIdx + 1)
      });
    });
  }

  // Parse waytype data
  if (extras.waytype) {
    extras.waytype.values.forEach(([startIdx, endIdx, value]) => {
      segments.push({
        type: 'waytype',
        startIndex: startIdx,
        endIndex: endIdx,
        value,
        label: getWaytypeLabel(value),
        color: getWaytypeColor(value),
        coordinates: coordinates.slice(startIdx, endIdx + 1)
      });
    });
  }

  return segments;
};

/**
 * Calculate elevation profile data
 * @param {array} coordinates - Route coordinates with elevation
 * @returns {object} Elevation statistics
 */
const calculateElevationProfile = (coordinates) => {
  let totalAscent = 0;
  let totalDescent = 0;
  let maxElevation = -Infinity;
  let minElevation = Infinity;

  for (let i = 1; i < coordinates.length; i++) {
    const elevDiff = coordinates[i].elevation - coordinates[i - 1].elevation;
    if (elevDiff > 0) totalAscent += elevDiff;
    if (elevDiff < 0) totalDescent += Math.abs(elevDiff);

    maxElevation = Math.max(maxElevation, coordinates[i].elevation);
    minElevation = Math.min(minElevation, coordinates[i].elevation);
  }

  return {
    totalAscent: Math.round(totalAscent),
    totalDescent: Math.round(totalDescent),
    maxElevation: Math.round(maxElevation),
    minElevation: Math.round(minElevation),
    elevationGain: Math.round(maxElevation - minElevation)
  };
};

// Steepness helpers
const getSteepnessLabel = (value) => {
  const labels = {
    '-5': 'Very steep descent',
    '-4': 'Steep descent',
    '-3': 'Moderate descent',
    '-2': 'Slight descent',
    '-1': 'Gentle descent',
    '0': 'Flat',
    '1': 'Gentle incline',
    '2': 'Slight incline',
    '3': 'Moderate incline',
    '4': 'Steep incline',
    '5': 'Very steep incline'
  };
  return labels[value.toString()] || 'Unknown';
};

const getSteepnessColor = (value) => {
  if (value <= -4) return '#0066cc'; // Dark blue - steep descent
  if (value <= -2) return '#3399ff'; // Light blue - descent
  if (value <= 1) return '#00cc00'; // Green - flat/gentle
  if (value <= 3) return '#ffcc00'; // Yellow - moderate
  if (value <= 4) return '#ff6600'; // Orange - steep
  return '#cc0000'; // Red - very steep
};

// Surface helpers
const getSurfaceLabel = (value) => {
  const labels = {
    '0': 'Unknown',
    '1': 'Paved',
    '2': 'Unpaved',
    '3': 'Asphalt',
    '4': 'Concrete',
    '5': 'Cobblestone',
    '6': 'Metal',
    '7': 'Wood',
    '8': 'Compacted Gravel',
    '9': 'Fine Gravel',
    '10': 'Gravel',
    '11': 'Dirt',
    '12': 'Ground',
    '13': 'Ice',
    '14': 'Paving Stones',
    '15': 'Sand',
    '16': 'Grass'
  };
  return labels[value.toString()] || 'Unknown';
};

const getSurfaceColor = (value) => {
  if (value <= 4) return '#00cc00'; // Green - paved
  if (value <= 8) return '#ffcc00'; // Yellow - semi-paved
  return '#cc6600'; // Brown - unpaved
};

// Waytype helpers
const getWaytypeLabel = (value) => {
  const labels = {
    '0': 'Unknown',
    '1': 'State Road',
    '2': 'Road',
    '3': 'Street',
    '4': 'Path',
    '5': 'Track',
    '6': 'Cycleway',
    '7': 'Footway',
    '8': 'Steps',
    '9': 'Ferry',
    '10': 'Construction'
  };
  return labels[value.toString()] || 'Unknown';
};

const getWaytypeColor = (value) => {
  if (value <= 2) return '#0066cc'; // Blue - major roads
  if (value <= 3) return '#3399ff'; // Light blue - streets
  if (value <= 5) return '#ffcc00'; // Yellow - paths/tracks
  return '#cc6600'; // Brown - footways/other
};

/**
 * Calculate route statistics
 * @param {object} route - Route object
 * @returns {object} Statistics
 */
export const calculateRouteStats = (route) => {
  const distanceKm = (route.distance / 1000).toFixed(2);
  const durationHours = Math.floor(route.duration / 3600);
  const durationMinutes = Math.floor((route.duration % 3600) / 60);

  return {
    distance: `${distanceKm} km`,
    duration: `${durationHours}h ${durationMinutes}m`,
    ascent: route.ascent ? `${route.ascent}m` : 'N/A',
    descent: route.descent ? `${route.descent}m` : 'N/A',
    elevationGain: route.elevationData?.elevationGain ? `${route.elevationData.elevationGain}m` : 'N/A',
    maxElevation: route.elevationData?.maxElevation ? `${route.elevationData.maxElevation}m` : 'N/A',
    minElevation: route.elevationData?.minElevation ? `${route.elevationData.minElevation}m` : 'N/A'
  };
};

/**
 * Get route color based on route type
 * @param {number} routeIndex - Index of route (0 = main, 1+ = alternatives)
 * @returns {string} Color hex code
 */
export const getRouteColor = (routeIndex) => {
  const colors = [
    '#0066cc', // Blue - main route
    '#cc6600', // Orange - alt 1
    '#9900cc'  // Purple - alt 2
  ];
  return colors[routeIndex] || '#666666';
};

/**
 * Available route profiles
 */
export const ROUTE_PROFILES = {
  DRIVING_CAR: 'driving-car',
  DRIVING_HGV: 'driving-hgv', // Heavy goods vehicle
  WALKING: 'foot-walking',
  HIKING: 'foot-hiking',
  CYCLING: 'cycling-regular'
};
