/**
 * Mission Storage and Management System
 * Handles saving, loading, and managing mission data using localStorage
 */

const STORAGE_KEY = 'fracadapt_saved_missions';
const STORAGE_VERSION = '1.0';

/**
 * Mission data structure
 */
export const createMissionData = (missionInfo, analysisData, fracAdaptData = null) => {
  return {
    id: generateMissionId(),
    version: STORAGE_VERSION,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    
    // Basic mission information
    missionInfo: {
      name: missionInfo.missionName,
      startDate: missionInfo.startDate,
      duration: missionInfo.duration,
      selectedVehicle: missionInfo.selectedVehicle,
      vehicleInfo: missionInfo.vehicleInfo,
      routeProfile: missionInfo.routeProfile
    },
    
    // Location and route data
    locationData: {
      startMarker: missionInfo.startMarker,
      destinationMarker: missionInfo.destinationMarker,
      startLocationName: missionInfo.startLocationName,
      destinationLocationName: missionInfo.destinationLocationName,
      routes: missionInfo.routes,
      selectedRouteIndex: missionInfo.selectedRouteIndex,
      terrainType: missionInfo.terrainType
    },
    
    // Weather data
    weatherData: missionInfo.weatherData,
    
    // Analysis results
    analysisData: analysisData,
    
    // FracAdapt alternatives (if available)
    fracAdaptData: fracAdaptData,
    
    // Mission status and metadata
    status: 'planned', // 'planned', 'applied', 'in-progress', 'completed', 'cancelled'
    tags: [],
    notes: '',
    
    // Vehicle health prediction
    predictedHealth: null, // Predicted vehicle health after mission completion (calculated from component analysis)
    
    // Vehicle application tracking
    appliedToVehicle: null, // { vehicleId, vehicleInfo, appliedAt, appliedBy }
    completionPercentage: 0, // 0-100, tracks mission progress
    actualDistanceTraveled: 0, // in km
    
    // Reroute tracking
    reroutes: [], // Array of reroute events
    originalRoute: null, // Stored when first reroute happens
    
    // Statistics for quick overview
    summary: {
      totalDistance: analysisData.cardA.totalDistance,
      estimatedDuration: analysisData.cardA.estimatedDuration,
      fuelEstimate: analysisData.cardA.fuelEstimate,
      complexityScore: analysisData.cardE.missionComplexityScore,
      complexityLevel: analysisData.cardE.overallComplexity.level
    }
  };
};

/**
 * Generate unique mission ID
 */
const generateMissionId = () => {
  return `mission_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * Optimize mission data for storage (remove large unnecessary data)
 */
const optimizeMissionData = (missionData) => {
  const optimized = { ...missionData };
  
  // Remove large raw data from routes
  if (optimized.locationData?.routes) {
    optimized.locationData.routes = optimized.locationData.routes.map(route => ({
      ...route,
      // Keep only essential route data, remove raw elevation data
      rawElevationData: undefined,
      // Limit coordinates to every 10th point for storage (can be recalculated)
      coordinates: route.coordinates?.filter((_, index) => index % 10 === 0) || []
    }));
  }
  
  return optimized;
};

/**
 * Save mission to localStorage
 */
export const saveMission = (missionData) => {
  try {
    const savedMissions = getSavedMissions();
    
    // Optimize data before saving
    const optimizedData = optimizeMissionData(missionData);
    
    // Check if mission already exists (update scenario)
    const existingIndex = savedMissions.findIndex(m => m.id === optimizedData.id);
    
    if (existingIndex >= 0) {
      // Update existing mission
      savedMissions[existingIndex] = {
        ...optimizedData,
        updatedAt: new Date().toISOString()
      };
    } else {
      // Add new mission
      savedMissions.push(optimizedData);
    }
    
    // Limit to 20 most recent missions to prevent quota issues
    if (savedMissions.length > 20) {
      savedMissions.splice(20);
    }
    
    // Sort by creation date (newest first)
    savedMissions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedMissions));
    } catch (quotaError) {
      // If quota exceeded, remove oldest missions and retry
      if (quotaError.name === 'QuotaExceededError') {
        console.warn('Storage quota exceeded, removing old missions...');
        
        // Keep only the 10 most recent missions
        const recentMissions = savedMissions.slice(0, 10);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(recentMissions));
        
        return {
          success: true,
          missionId: optimizedData.id,
          isUpdate: existingIndex >= 0,
          warning: 'Storage limit reached. Older missions were removed to save this mission.'
        };
      }
      throw quotaError;
    }
    
    return {
      success: true,
      missionId: optimizedData.id,
      isUpdate: existingIndex >= 0
    };
  } catch (error) {
    console.error('Failed to save mission:', error);
    return {
      success: false,
      error: error.name === 'QuotaExceededError' 
        ? 'Storage quota exceeded. Please delete some old missions.'
        : 'Failed to save mission to storage'
    };
  }
};

/**
 * Get all saved missions
 */
export const getSavedMissions = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    
    const missions = JSON.parse(stored);
    
    // Validate and migrate if necessary
    return missions.filter(mission => validateMissionData(mission));
  } catch (error) {
    console.error('Failed to load saved missions:', error);
    return [];
  }
};

/**
 * Get mission by ID
 */
export const getMissionById = (missionId) => {
  const missions = getSavedMissions();
  return missions.find(m => m.id === missionId) || null;
};

/**
 * Delete mission by ID
 */
export const deleteMission = (missionId) => {
  try {
    const missions = getSavedMissions();
    const filteredMissions = missions.filter(m => m.id !== missionId);
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filteredMissions));
    
    return {
      success: true,
      deletedCount: missions.length - filteredMissions.length
    };
  } catch (error) {
    console.error('Failed to delete mission:', error);
    return {
      success: false,
      error: 'Failed to delete mission'
    };
  }
};

/**
 * Update mission metadata (name, notes, tags, status)
 */
export const updateMissionMetadata = (missionId, updates) => {
  try {
    const missions = getSavedMissions();
    const missionIndex = missions.findIndex(m => m.id === missionId);
    
    if (missionIndex === -1) {
      return { success: false, error: 'Mission not found' };
    }
    
    // Update allowed fields
    const allowedUpdates = ['name', 'notes', 'tags', 'status'];
    const mission = missions[missionIndex];
    
    allowedUpdates.forEach(field => {
      if (updates.hasOwnProperty(field)) {
        if (field === 'name') {
          mission.missionInfo.name = updates[field];
        } else {
          mission[field] = updates[field];
        }
      }
    });
    
    mission.updatedAt = new Date().toISOString();
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
    
    return { success: true, mission };
  } catch (error) {
    console.error('Failed to update mission metadata:', error);
    return { success: false, error: 'Failed to update mission' };
  }
};

/**
 * Search missions by name, tags, or notes
 */
export const searchMissions = (query) => {
  const missions = getSavedMissions();
  const searchTerm = query.toLowerCase();
  
  return missions.filter(mission => {
    const name = mission.missionInfo.name.toLowerCase();
    const notes = mission.notes.toLowerCase();
    const tags = mission.tags.join(' ').toLowerCase();
    
    return name.includes(searchTerm) || 
           notes.includes(searchTerm) || 
           tags.includes(searchTerm);
  });
};

/**
 * Get missions by status
 */
export const getMissionsByStatus = (status) => {
  const missions = getSavedMissions();
  return missions.filter(m => m.status === status);
};

/**
 * Get mission statistics
 */
export const getMissionStatistics = () => {
  const missions = getSavedMissions();
  
  const stats = {
    total: missions.length,
    byStatus: {
      draft: 0,
      analyzed: 0,
      completed: 0
    },
    byComplexity: {
      low: 0,
      moderate: 0,
      high: 0,
      'very high': 0
    },
    totalDistance: 0,
    totalFuel: 0,
    averageComplexity: 0
  };
  
  missions.forEach(mission => {
    // Status counts
    stats.byStatus[mission.status] = (stats.byStatus[mission.status] || 0) + 1;
    
    // Complexity counts
    const complexity = mission.summary.complexityLevel.toLowerCase();
    stats.byComplexity[complexity] = (stats.byComplexity[complexity] || 0) + 1;
    
    // Totals
    const distance = parseFloat(mission.summary.totalDistance) || 0;
    const fuel = parseFloat(mission.summary.fuelEstimate) || 0;
    
    stats.totalDistance += distance;
    stats.totalFuel += fuel;
    stats.averageComplexity += mission.summary.complexityScore || 0;
  });
  
  if (missions.length > 0) {
    stats.averageComplexity = Math.round(stats.averageComplexity / missions.length);
  }
  
  return stats;
};

/**
 * Export mission data as JSON
 */
export const exportMission = (missionId) => {
  const mission = getMissionById(missionId);
  if (!mission) {
    return { success: false, error: 'Mission not found' };
  }
  
  try {
    const exportData = {
      ...mission,
      exportedAt: new Date().toISOString(),
      exportVersion: STORAGE_VERSION
    };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    return {
      success: true,
      blob: dataBlob,
      filename: `mission_${mission.missionInfo.name.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().split('T')[0]}.json`
    };
  } catch (error) {
    console.error('Failed to export mission:', error);
    return { success: false, error: 'Failed to export mission data' };
  }
};

/**
 * Import mission data from JSON
 */
export const importMission = (jsonData) => {
  try {
    const missionData = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
    
    if (!validateMissionData(missionData)) {
      return { success: false, error: 'Invalid mission data format' };
    }
    
    // Generate new ID to avoid conflicts
    missionData.id = generateMissionId();
    missionData.createdAt = new Date().toISOString();
    missionData.updatedAt = new Date().toISOString();
    
    const result = saveMission(missionData);
    
    return {
      success: result.success,
      missionId: result.missionId,
      error: result.error
    };
  } catch (error) {
    console.error('Failed to import mission:', error);
    return { success: false, error: 'Failed to parse mission data' };
  }
};

/**
 * Validate mission data structure
 */
const validateMissionData = (mission) => {
  if (!mission || typeof mission !== 'object') return false;
  
  // Check required fields
  const requiredFields = ['id', 'missionInfo', 'locationData', 'analysisData'];
  
  for (const field of requiredFields) {
    if (!mission.hasOwnProperty(field)) {
      console.warn(`Mission missing required field: ${field}`);
      return false;
    }
  }
  
  // Check mission info structure
  if (!mission.missionInfo.name || !mission.locationData.startMarker || !mission.locationData.destinationMarker) {
    console.warn('Mission missing essential location or name data');
    return false;
  }
  
  return true;
};

/**
 * Clear all saved missions (with confirmation)
 */
export const clearAllMissions = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
    return { success: true };
  } catch (error) {
    console.error('Failed to clear missions:', error);
    return { success: false, error: 'Failed to clear mission storage' };
  }
};

/**
 * Get storage usage information
 */
export const getStorageInfo = () => {
  try {
    const missions = getSavedMissions();
    const dataStr = localStorage.getItem(STORAGE_KEY) || '';
    
    return {
      missionCount: missions.length,
      storageSize: new Blob([dataStr]).size,
      storageSizeFormatted: formatBytes(new Blob([dataStr]).size),
      lastUpdated: missions.length > 0 ? missions[0].updatedAt : null
    };
  } catch (error) {
    console.error('Failed to get storage info:', error);
    return {
      missionCount: 0,
      storageSize: 0,
      storageSizeFormatted: '0 B',
      lastUpdated: null
    };
  }
};

/**
 * Format bytes to human readable string
 */
const formatBytes = (bytes, decimals = 2) => {
  if (bytes === 0) return '0 B';
  
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
};

/**

 * Apply mission to vehicle
 * Updates mission status and links it to a vehicle
 */
export const applyMissionToVehicle = (missionId, vehicleInfo, appliedBy = 'User') => {
  try {
    const missions = getSavedMissions();
    const missionIndex = missions.findIndex(m => m.id === missionId);
    
    if (missionIndex === -1) {
      return { success: false, error: 'Mission not found' };
    }
    
    const mission = missions[missionIndex];
    
    // Update mission status
    mission.status = 'applied';
    mission.appliedToVehicle = {
      vehicleId: vehicleInfo.id,
      vehicleInfo: {
        brand: vehicleInfo.brand,
        model: vehicleInfo.model,
        type: vehicleInfo.type,
        uniqueId: vehicleInfo.uniqueId
      },
      appliedAt: new Date().toISOString(),
      appliedBy: appliedBy
    };
    mission.updatedAt = new Date().toISOString();
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
    
    return { success: true, mission };
  } catch (error) {
    console.error('Failed to apply mission to vehicle:', error);
    return { success: false, error: 'Failed to apply mission' };
  }
};

/**
 * Start mission (change status to in-progress)
 */
export const startMission = (missionId) => {
  try {
    const missions = getSavedMissions();
    const missionIndex = missions.findIndex(m => m.id === missionId);
    
    if (missionIndex === -1) {
      return { success: false, error: 'Mission not found' };
    }
    
    const mission = missions[missionIndex];
    
    if (mission.status !== 'applied') {
      return { success: false, error: 'Mission must be applied to vehicle before starting' };
    }
    
    mission.status = 'in-progress';
    mission.startedAt = new Date().toISOString();
    mission.updatedAt = new Date().toISOString();
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
    
    return { success: true, mission };
  } catch (error) {
    console.error('Failed to start mission:', error);
    return { success: false, error: 'Failed to start mission' };
  }
};

/**
 * Complete mission
 */
export const completeMission = (missionId, actualData = {}) => {
  try {
    const missions = getSavedMissions();
    const missionIndex = missions.findIndex(m => m.id === missionId);
    
    if (missionIndex === -1) {
      return { success: false, error: 'Mission not found' };
    }
    
    const mission = missions[missionIndex];
    
    mission.status = 'completed';
    mission.completedAt = new Date().toISOString();
    mission.completionPercentage = 100;
    mission.actualData = actualData; // Store actual vs predicted data
    mission.updatedAt = new Date().toISOString();
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
    
    return { success: true, mission };
  } catch (error) {
    console.error('Failed to complete mission:', error);
    return { success: false, error: 'Failed to complete mission' };
  }
};

/**
 * Check if vehicle has active mission
 * Returns active mission if found, null otherwise
 */
export const getActiveMissionForVehicle = (vehicleId) => {
  try {
    const missions = getSavedMissions();
    
    // Find missions that are applied or in-progress for this vehicle
    const activeMission = missions.find(m => 
      (m.status === 'applied' || m.status === 'in-progress') &&
      m.appliedToVehicle?.vehicleId === vehicleId
    );
    
    return activeMission || null;
  } catch (error) {
    console.error('Failed to check active mission:', error);
    return null;
  }
};

/**
 * Check if vehicle has mission conflict
 * Returns conflict info if found
 */
export const checkMissionConflict = (vehicleId, missionStartDate, missionEndDate) => {
  try {
    const missions = getSavedMissions();
    
    // Find active or in-progress missions for this vehicle
    const conflictingMissions = missions.filter(m => {
      if (m.appliedToVehicle?.vehicleId !== vehicleId) return false;
      if (m.status !== 'applied' && m.status !== 'in-progress') return false;
      
      // Check date overlap
      const missionStart = new Date(m.missionInfo.startDate);
      const missionEnd = new Date(missionStart);
      
      // Parse duration (e.g., "3 days" -> 3)
      const durationMatch = m.missionInfo.duration.match(/(\d+)/);
      const durationDays = durationMatch ? parseInt(durationMatch[1]) : 1;
      missionEnd.setDate(missionEnd.getDate() + durationDays);
      
      const newStart = new Date(missionStartDate);
      const newEnd = new Date(missionEndDate);
      
      // Check if dates overlap
      return (newStart <= missionEnd && newEnd >= missionStart);
    });
    
    if (conflictingMissions.length > 0) {
      return {
        hasConflict: true,
        conflictingMission: conflictingMissions[0]
      };
    }
    
    return { hasConflict: false };
  } catch (error) {
    console.error('Failed to check mission conflict:', error);
    return { hasConflict: false };
  }
};

/**
 * Add reroute event to mission
 */
export const addRerouteToMission = (missionId, rerouteData) => {
  try {
    const missions = getSavedMissions();
    const missionIndex = missions.findIndex(m => m.id === missionId);
    
    if (missionIndex === -1) {
      return { success: false, error: 'Mission not found' };
    }
    
    const mission = missions[missionIndex];
    
    // Store original route if this is the first reroute
    if (!mission.originalRoute && mission.locationData) {
      mission.originalRoute = {
        startMarker: mission.locationData.startMarker,
        destinationMarker: mission.locationData.destinationMarker,
        startLocationName: mission.locationData.startLocationName,
        destinationLocationName: mission.locationData.destinationLocationName,
        routes: mission.locationData.routes,
        selectedRouteIndex: mission.locationData.selectedRouteIndex
      };
    }
    
    // Add reroute event
    const rerouteEvent = {
      id: `reroute_${Date.now()}`,
      timestamp: new Date().toISOString(),
      completionPercentage: rerouteData.completionPercentage,
      currentLocation: rerouteData.currentLocation,
      newDestination: rerouteData.newDestination,
      previousWear: rerouteData.previousWear,
      newWear: rerouteData.newWear,
      wearAdjustment: rerouteData.wearAdjustment,
      reason: rerouteData.reason || 'User requested reroute'
    };
    
    if (!mission.reroutes) {
      mission.reroutes = [];
    }
    mission.reroutes.push(rerouteEvent);
    
    // Update mission location data with new route
    mission.locationData.destinationMarker = rerouteData.newDestination;
    mission.locationData.destinationLocationName = rerouteData.newDestinationName;
    mission.locationData.routes = rerouteData.newRoutes;
    mission.locationData.selectedRouteIndex = rerouteData.selectedRouteIndex || 0;
    
    // Update completion percentage
    mission.completionPercentage = rerouteData.completionPercentage;
    mission.actualDistanceTraveled = rerouteData.actualDistanceTraveled;
    
    mission.updatedAt = new Date().toISOString();
    
    localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
    
    return { success: true, mission, rerouteEvent };
  } catch (error) {
    console.error('Failed to add reroute:', error);
    return { success: false, error: 'Failed to add reroute' };
  }
};

/**
 * Calculate completion percentage based on current location
 */
export const calculateCompletionPercentage = (startCoords, currentCoords, endCoords) => {
  try {
    // Calculate total distance from start to end
    const totalDistance = calculateDistance(startCoords, endCoords);
    
    // Calculate distance from start to current position
    const traveledDistance = calculateDistance(startCoords, currentCoords);
    
    // Calculate percentage
    const percentage = Math.min(100, Math.max(0, (traveledDistance / totalDistance) * 100));
    
    return {
      percentage: Math.round(percentage * 10) / 10, // Round to 1 decimal
      traveledDistance: traveledDistance,
      totalDistance: totalDistance,
      remainingDistance: totalDistance - traveledDistance
    };
  } catch (error) {
    console.error('Failed to calculate completion percentage:', error);
    return {
      percentage: 0,
      traveledDistance: 0,
      totalDistance: 0,
      remainingDistance: 0
    };
  }
};

/**
 * Calculate distance between two coordinates (Haversine formula)
 * Returns distance in kilometers
 */
const calculateDistance = (coord1, coord2) => {
  const R = 6371; // Earth's radius in km
  const dLat = toRad(coord2.lat - coord1.lat);
  const dLon = toRad(coord2.lng - coord1.lng);
  
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(coord1.lat)) * Math.cos(toRad(coord2.lat)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  
  return distance;
};

const toRad = (degrees) => {
  return degrees * (Math.PI / 180);
};
