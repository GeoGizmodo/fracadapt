/**
 * Vehicle Health Updater - Predictive Maintenance System
 * Applies mission analysis results to vehicle health metrics
 * Supports undo/redo functionality and mission history tracking
 */

// Calculate component wear based on mission analysis
export const calculateComponentWear = (componentStress, missionDistance) => {
  if (!componentStress) return { engine: 0, suspension: 0, brakes: 0, transmission: 0 };

  const wear = {
    engine: 0,
    suspension: 0,
    brakes: 0,
    transmission: 0
  };

  // Suspension wear calculation
  if (componentStress.suspension?.vibration) {
    const vibration = componentStress.suspension.vibration;
    const baseWear = 0.5; // Base wear per 100km
    
    // Acceleration-based wear multiplier
    const accelMultiplier = vibration.acceleration_g > 2.0 ? 3.0 :
                           vibration.acceleration_g > 1.5 ? 2.0 :
                           vibration.acceleration_g > 1.0 ? 1.5 : 1.0;
    
    // Validation color severity multiplier
    const severityMultiplier = vibration.validationColor === 'red' ? 2.5 :
                               vibration.validationColor === 'orange' ? 2.0 :
                               vibration.validationColor === 'yellow' ? 1.5 : 1.0;
    
    wear.suspension = (baseWear * accelMultiplier * severityMultiplier * missionDistance) / 100;
  }

  // Brake wear calculation
  if (componentStress.brakes?.temperature) {
    const temp = componentStress.brakes.temperature;
    const baseWear = 0.3; // Base wear per 100km
    
    // Temperature-based wear multiplier
    const tempMultiplier = temp.temperature_c > 280 ? 4.0 :
                          temp.temperature_c > 250 ? 3.0 :
                          temp.temperature_c > 200 ? 2.0 : 1.0;
    
    // Risk level multiplier
    const riskMultiplier = temp.risk_level === 'CRITICAL' ? 3.0 :
                          temp.risk_level === 'HIGH' ? 2.0 :
                          temp.risk_level === 'MODERATE' ? 1.5 : 1.0;
    
    // Braking time factor
    const brakingFactor = 1 + (temp.braking_time_min / 60); // More braking = more wear
    
    wear.brakes = (baseWear * tempMultiplier * riskMultiplier * brakingFactor * missionDistance) / 100;
  }

  // Engine wear calculation (based on terrain difficulty)
  if (componentStress.terrain) {
    const baseWear = 0.4; // Base wear per 100km
    
    // Slope-based multiplier
    const slopeMultiplier = componentStress.terrain.maxSlope > 25 ? 2.5 :
                           componentStress.terrain.maxSlope > 15 ? 2.0 :
                           componentStress.terrain.maxSlope > 8 ? 1.5 : 1.0;
    
    // Elevation gain factor
    const elevationFactor = 1 + (componentStress.terrain.elevationGain / 1000); // Per 1000m gain
    
    wear.engine = (baseWear * slopeMultiplier * elevationFactor * missionDistance) / 100;
  }

  // Transmission wear calculation
  if (componentStress.terrain) {
    const baseWear = 0.35; // Base wear per 100km
    
    // Terrain complexity multiplier
    const complexityMultiplier = componentStress.terrain.complexity?.score > 70 ? 2.5 :
                                 componentStress.terrain.complexity?.score > 40 ? 2.0 : 1.5;
    
    // Steep sections factor
    const steepFactor = 1 + (componentStress.terrain.steepSections / 100);
    
    wear.transmission = (baseWear * complexityMultiplier * steepFactor * missionDistance) / 100;
  }

  // Cap maximum wear per mission at 15% per component
  Object.keys(wear).forEach(key => {
    wear[key] = Math.min(wear[key], 15);
    wear[key] = Math.round(wear[key] * 10) / 10; // Round to 1 decimal
  });

  return wear;
};

// Apply wear to vehicle health
export const applyWearToVehicle = (vehicle, wear) => {
  const updatedComponents = { ...vehicle.components };
  
  Object.keys(wear).forEach(component => {
    if (updatedComponents[component] !== undefined) {
      updatedComponents[component] = Math.max(0, updatedComponents[component] - wear[component]);
      updatedComponents[component] = Math.round(updatedComponents[component]);
    }
  });

  // Calculate new overall health
  const avgHealth = Math.round(
    (updatedComponents.engine + updatedComponents.suspension + 
     updatedComponents.brakes + updatedComponents.transmission) / 4
  );

  // Determine new alert level
  let alertLevel = 'low';
  const minComponent = Math.min(
    updatedComponents.engine,
    updatedComponents.suspension,
    updatedComponents.brakes,
    updatedComponents.transmission
  );

  if (minComponent < 50 || avgHealth < 60) {
    alertLevel = 'high';
  } else if (minComponent < 70 || avgHealth < 75) {
    alertLevel = 'medium';
  }

  return {
    ...vehicle,
    components: updatedComponents,
    health: avgHealth,
    alertLevel
  };
};

// Create mission history entry
export const createMissionHistoryEntry = (missionData, wear, previousHealth, newHealth) => {
  return {
    id: `mission_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    timestamp: new Date().toISOString(),
    missionName: missionData.missionDetails?.missionName || 'Unnamed Mission',
    missionDate: missionData.missionDetails?.startDate || new Date().toISOString(),
    distance: missionData.missionDetails?.totalDistance || 'N/A',
    duration: missionData.missionDetails?.duration || 'N/A',
    route: {
      start: missionData.missionDetails?.startLocation || 'Unknown',
      destination: missionData.missionDetails?.destination || 'Unknown'
    },
    wear: wear,
    healthChange: {
      before: previousHealth,
      after: newHealth,
      components: {
        engine: { before: previousHealth.components.engine, after: newHealth.components.engine },
        suspension: { before: previousHealth.components.suspension, after: newHealth.components.suspension },
        brakes: { before: previousHealth.components.brakes, after: newHealth.components.brakes },
        transmission: { before: previousHealth.components.transmission, after: newHealth.components.transmission }
      }
    },
    terrainAnalysis: {
      maxSlope: missionData.terrainParameters?.maxSlopeDegrees || 0,
      elevationGain: missionData.terrainParameters?.elevationGain || 0,
      complexity: missionData.terrainParameters?.complexity?.level || 'Unknown',
      tti: missionData.terrainParameters?.tti || 0
    },
    componentStress: {
      suspensionAccel: missionData.componentStress?.suspension?.vibration?.acceleration_g || 0,
      brakeTemp: missionData.componentStress?.brakes?.temperature?.temperature_c || 0,
      brakeRisk: missionData.componentStress?.brakes?.temperature?.risk_level || 'LOW'
    },
    canUndo: true
  };
};

// Update vehicle in backend
export const updateVehicleHealth = async (countryId, baseId, vehicleId, updatedVehicle, missionHistory) => {
  try {
    const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5005';
    
    const response = await fetch(`${apiUrl}/api/vehicles/${countryId}/${baseId}/${vehicleId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        vehicle: updatedVehicle,
        missionHistory: missionHistory
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to update vehicle health');
    }

    return await response.json();
  } catch (error) {
    console.error('Error updating vehicle health:', error);
    throw error;
  }
};

// Undo mission application
export const undoMissionApplication = async (countryId, baseId, vehicleId, missionHistoryId) => {
  try {
    const apiUrl = process.env.REACT_APP_API_URL || 'http://localhost:5005';
    
    const response = await fetch(`${apiUrl}/api/vehicles/${countryId}/${baseId}/${vehicleId}/undo/${missionHistoryId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      }
    });

    if (!response.ok) {
      throw new Error('Failed to undo mission application');
    }

    return await response.json();
  } catch (error) {
    console.error('Error undoing mission application:', error);
    throw error;
  }
};

// Parse distance string to kilometers
export const parseDistanceToKm = (distanceStr) => {
  if (!distanceStr) return 0;
  
  const match = distanceStr.toString().match(/[\d.]+/);
  if (!match) return 0;
  
  const value = parseFloat(match[0]);
  
  // Check if it's in miles
  if (distanceStr.includes('mi')) {
    return value * 1.60934; // Convert miles to km
  }
  
  return value; // Already in km
};
