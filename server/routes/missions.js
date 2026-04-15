const express = require('express');
const router = express.Router();
const { Mission, Vehicle, Component, sequelize } = require('../database/models');
const { Op } = require('sequelize');

/**
 * Get all missions
 * Optional query params: status, limit, offset, summary
 */
router.get('/', async (req, res) => {
  try {
    const { status, limit = 100, offset = 0, summary = 'false' } = req.query;
    
    const where = {};
    if (status) {
      where.status = status;
    }
    
    // If summary mode, exclude heavy fields (reduces payload size)
    // Note: We exclude rather than include to avoid issues with missing fields
    const attributes = summary === 'true' ? {
      exclude: ['analysisData', 'fracAdaptData', 'weatherData']
    } : undefined;
    
    const missions = await Mission.findAll({
      where,
      attributes,
      limit: parseInt(limit),
      offset: parseInt(offset),
      order: [['createdAt', 'DESC']],
    });
    
    // Get total count for pagination
    const total = await Mission.count({ where });
    
    res.json({
      success: true,
      data: missions,
      count: missions.length,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: parseInt(offset) + missions.length < total
      }
    });
  } catch (error) {
    console.error('❌ Error fetching missions:', error);
    console.error('Error details:', error.message);
    console.error('Stack trace:', error.stack);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch missions',
      message: error.message,
    });
  }
});

/**
 * Get mission by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const mission = await Mission.findByPk(req.params.id);
    
    if (!mission) {
      return res.status(404).json({
        success: false,
        error: 'Mission not found',
      });
    }
    
    res.json({
      success: true,
      data: mission,
    });
  } catch (error) {
    console.error('❌ Error fetching mission:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch mission',
      message: error.message,
    });
  }
});

/**
 * Create new mission
 */
router.post('/', async (req, res) => {
  try {
    const missionData = req.body;
    
    // Validate required fields
    if (!missionData.name || !missionData.locationData || !missionData.analysisData || !missionData.summary) {
      console.log('⚠️  Mission creation failed: Missing required fields');
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: name, locationData, analysisData, summary',
      });
    }
    
    // Generate ID if not provided
    if (!missionData.id) {
      missionData.id = `mission_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    
    const mission = await Mission.create(missionData);
    
    console.log(`💾 Mission saved: "${mission.name}" (ID: ${mission.id})`);
    
    res.status(201).json({
      success: true,
      data: mission,
      missionId: mission.id,
    });
  } catch (error) {
    console.error('❌ Error creating mission:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to create mission',
      message: error.message,
    });
  }
});

/**
 * Update mission
 */
router.put('/:id', async (req, res) => {
  try {
    const mission = await Mission.findByPk(req.params.id);
    
    if (!mission) {
      console.log(`⚠️  Mission not found: ${req.params.id}`);
      return res.status(404).json({
        success: false,
        error: 'Mission not found',
      });
    }
    
    // Update mission
    await mission.update(req.body);
    
    console.log(`📝 Mission updated: "${mission.name}" (Status: ${mission.status})`);
    
    res.json({
      success: true,
      data: mission,
    });
  } catch (error) {
    console.error('❌ Error updating mission:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to update mission',
      message: error.message,
    });
  }
});

/**
 * Delete mission
 */
router.delete('/:id', async (req, res) => {
  try {
    const mission = await Mission.findByPk(req.params.id);
    
    if (!mission) {
      console.log(`⚠️  Mission not found for deletion: ${req.params.id}`);
      return res.status(404).json({
        success: false,
        error: 'Mission not found',
      });
    }
    
    const missionName = mission.name;
    await mission.destroy();
    
    console.log(`🗑️  Mission deleted: "${missionName}"`);
    
    res.json({
      success: true,
      message: 'Mission deleted successfully',
    });
  } catch (error) {
    console.error('❌ Error deleting mission:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to delete mission',
      message: error.message,
    });
  }
});

/**
 * Search missions by name, tags, or notes
 */
router.get('/search/:query', async (req, res) => {
  try {
    const { query } = req.params;
    
    const missions = await Mission.findAll({
      where: {
        [Op.or]: [
          { name: { [Op.like]: `%${query}%` } },
          { notes: { [Op.like]: `%${query}%` } },
        ],
      },
      order: [['createdAt', 'DESC']],
    });
    
    res.json({
      success: true,
      data: missions,
      count: missions.length,
    });
  } catch (error) {
    console.error('❌ Error searching missions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search missions',
      message: error.message,
    });
  }
});

/**
 * Get mission statistics
 */
router.get('/stats/summary', async (req, res) => {
  try {
    const total = await Mission.count();
    const byStatus = await Mission.findAll({
      attributes: [
        'status',
        [sequelize.fn('COUNT', sequelize.col('status')), 'count'],
      ],
      group: ['status'],
    });
    
    res.json({
      success: true,
      data: {
        total,
        byStatus: byStatus.reduce((acc, item) => {
          acc[item.status] = item.get('count');
          return acc;
        }, {}),
      },
    });
  } catch (error) {
    console.error('❌ Error fetching statistics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch statistics',
      message: error.message,
    });
  }
});

/**
 * Start mission
 * POST /api/missions/:id/start
 */
router.post('/:id/start', async (req, res) => {
  try {
    const { vehicleId, vehicleHealth, vehicleInfo } = req.body;
    
    console.log('\n========================================');
    console.log('🚀 START MISSION ENDPOINT CALLED');
    console.log('========================================');
    console.log('Mission ID:', req.params.id);
    console.log('Vehicle ID:', vehicleId);
    console.log('Vehicle Health:', vehicleHealth);
    console.log('Vehicle Info:', JSON.stringify(vehicleInfo, null, 2));
    console.log('========================================\n');
    
    const mission = await Mission.findByPk(req.params.id);
    
    if (!mission) {
      console.error('❌ Mission not found:', req.params.id);
      return res.status(404).json({
        success: false,
        error: 'Mission not found'
      });
    }
    
    console.log('✅ Mission found:', mission.name);
    
    // If vehicle info provided, add mission to vehicle's mission history
    if (vehicleId && vehicleInfo) {
      console.log('📝 Attempting to add mission to vehicle history...');
      console.log('   Looking up vehicle with ID:', vehicleId);
      
      try {
        let vehicle = await Vehicle.findByPk(vehicleId);
        
        // If not found, try extracting just the vehicle ID from uniqueId format
        if (!vehicle && vehicleId && vehicleId.includes('-')) {
          const parts = vehicleId.split('-');
          const extractedId = parts[parts.length - 1]; // Get last part (e.g., "v1086")
          console.log('   Vehicle not found with full ID, trying extracted ID:', extractedId);
          vehicle = await Vehicle.findByPk(extractedId);
        }
        
        console.log('   Vehicle lookup result:', vehicle ? 'FOUND' : 'NOT FOUND');
        console.log('   Searched with ID:', vehicleId);
        
        if (vehicle) {
          console.log('   Vehicle details:', {
            id: vehicle.id,
            brand: vehicle.brand,
            model: vehicle.model,
            hasMissionHistory: !!vehicle.missionHistory
          });
          console.log('📝 Adding mission to vehicle history...');
          
          // Parse existing mission history
          let missionHistory = [];
          if (vehicle.missionHistory) {
            if (typeof vehicle.missionHistory === 'string') {
              try {
                let parsed = JSON.parse(vehicle.missionHistory);
                if (typeof parsed === 'string') {
                  parsed = JSON.parse(parsed);
                }
                missionHistory = Array.isArray(parsed) ? parsed : [];
              } catch (e) {
                console.warn('Failed to parse missionHistory:', e);
                missionHistory = [];
              }
            } else if (Array.isArray(vehicle.missionHistory)) {
              missionHistory = vehicle.missionHistory;
            }
          }
          
          // Check if mission already exists in history
          const existingIndex = missionHistory.findIndex(m => m.missionId === mission.id);
          
          if (existingIndex === -1) {
            // Add new mission to history
            // Parse location data to get route info
            const locationData = typeof mission.locationData === 'string' 
              ? JSON.parse(mission.locationData) 
              : mission.locationData;
            
            const summary = typeof mission.summary === 'string'
              ? JSON.parse(mission.summary)
              : mission.summary;
            
            const analysisData = typeof mission.analysisData === 'string'
              ? JSON.parse(mission.analysisData)
              : mission.analysisData;
            
            // Extract distance value (remove unit)
            const distanceStr = summary?.totalDistance || '0';
            const distanceValue = parseFloat(distanceStr);
            
            // Get predicted component health from analysis
            const routeAnalysis = analysisData?.routeAnalysisData?.[0];
            const componentStress = routeAnalysis?.componentStress || {};
            
            // Get current component health or use defaults
            const currentHealth = {
              engine: componentStress.engine?.currentHealth || vehicleHealth || 100,
              brakes: componentStress.brakes?.currentHealth || vehicleHealth || 100,
              suspension: componentStress.suspension?.currentHealth || vehicleHealth || 100,
              transmission: componentStress.transmission?.currentHealth || vehicleHealth || 100
            };
            
            // Get predicted post-mission health
            const predictedHealth = {
              engine: componentStress.engine?.postMissionHealth || currentHealth.engine,
              brakes: componentStress.brakes?.postMissionHealth || currentHealth.brakes,
              suspension: componentStress.suspension?.postMissionHealth || currentHealth.suspension,
              transmission: componentStress.transmission?.postMissionHealth || currentHealth.transmission
            };
            
            // Calculate predicted wear
            const predictedWear = {
              engine: componentStress.engine?.wearRate || 0,
              brakes: componentStress.brakes?.wearRate || 0,
              suspension: componentStress.suspension?.wearRate || 0,
              transmission: componentStress.transmission?.wearRate || 0
            };
            
            // Calculate overall health
            const calculateOverall = (components) => {
              const values = Object.values(components);
              return Math.round(values.reduce((sum, val) => sum + val, 0) / values.length);
            };
            
            // Build mission history entry in format expected by MissionCard
            missionHistory.push({
              missionId: mission.id,
              missionName: mission.name,
              status: 'in-progress',
              timestamp: new Date().toISOString(),
              appliedAt: new Date().toISOString(),
              startedAt: new Date().toISOString(),
              // Route information
              route: {
                start: locationData?.startLocationName || 'Unknown',
                destination: locationData?.destinationLocationName || 'Unknown'
              },
              // Mission metrics
              distance: distanceValue, // in km
              duration: mission.duration,
              // Health tracking with predicted values
              healthChange: {
                before: {
                  overall: calculateOverall(currentHealth),
                  ...currentHealth
                },
                after: {
                  overall: calculateOverall(predictedHealth),
                  ...predictedHealth
                }
              },
              // Component wear (predicted)
              componentWear: predictedWear,
              mileageAdded: distanceValue * 0.621371, // Convert km to miles
              // Store full mission data for reference
              missionData: {
                name: mission.name,
                locationData: locationData,
                analysisData: mission.analysisData,
                summary: summary,
                vehicleInfo: mission.vehicleInfo,
                startDate: mission.startDate,
                duration: mission.duration
              }
            });
            
            console.log('✅ Mission added to vehicle history');
          } else {
            // Update existing mission status
            missionHistory[existingIndex].status = 'in-progress';
            missionHistory[existingIndex].startedAt = new Date().toISOString();
            console.log('✅ Mission status updated in vehicle history');
          }
          
          // Save updated history
          console.log('💾 Saving mission history to database...');
          console.log('   Mission history entries:', missionHistory.length);
          console.log('   Latest mission ID:', missionHistory[missionHistory.length - 1]?.missionId);
          
          // IMPORTANT: Mark the field as changed for Sequelize to save it
          vehicle.changed('missionHistory', true);
          vehicle.missionHistory = missionHistory;
          await vehicle.save();
          
          console.log('✅ Mission history saved to database');
          
          // Verify it was saved
          const verifyVehicle = await Vehicle.findByPk(vehicleId);
          const verifyHistory = typeof verifyVehicle.missionHistory === 'string' 
            ? JSON.parse(verifyVehicle.missionHistory) 
            : verifyVehicle.missionHistory;
          console.log('🔍 Verification: Mission history now has', Array.isArray(verifyHistory) ? verifyHistory.length : 0, 'entries');
        } else {
          console.warn('⚠️ Vehicle not found with ID:', vehicleId);
          console.warn('   This might be because the vehicleId format is incorrect');
          console.warn('   Expected: vehicle primary key (e.g., "v1053")');
          console.warn('   Received:', vehicleId);
        }
      } catch (vehicleError) {
        console.error('❌ Error updating vehicle history:', vehicleError);
        console.error('   Error details:', vehicleError.message);
        console.error('   Stack:', vehicleError.stack);
        // Continue with mission update even if vehicle history update fails
      }
    } else {
      console.warn('⚠️ Skipping vehicle history update');
      console.warn('   vehicleId:', vehicleId);
      console.warn('   vehicleInfo:', vehicleInfo ? 'PROVIDED' : 'MISSING');
    }
    
    // Update mission status
    await mission.update({
      status: 'in-progress',
      startedAt: new Date(),
      preMissionHealth: vehicleHealth,
      selectedVehicle: vehicleId
    });
    
    console.log('✅ Mission started successfully');
    
    res.json({ 
      success: true, 
      mission 
    });
    
  } catch (error) {
    console.error('❌ Error starting mission:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to start mission',
      message: error.message
    });
  }
});

/**
 * Complete mission
 * POST /api/missions/:id/complete
 * 
 * Simplified: Uses predicted stats from mission save (no Haversine calculations)
 */
router.post('/:id/complete', async (req, res) => {
  try {
    console.log('\n========================================');
    console.log('🏁 COMPLETE MISSION ENDPOINT CALLED');
    console.log('========================================');
    console.log('Mission ID:', req.params.id);
    console.log('========================================\n');
    
    const mission = await Mission.findByPk(req.params.id);
    
    if (!mission) {
      return res.status(404).json({
        success: false,
        error: 'Mission not found'
      });
    }
    
    console.log('✅ Mission found:', mission.name);
    
    // Parse mission data
    const summary = typeof mission.summary === 'string' 
      ? JSON.parse(mission.summary) 
      : mission.summary;
    
    const analysisData = typeof mission.analysisData === 'string'
      ? JSON.parse(mission.analysisData)
      : mission.analysisData;
    
    // Extract predicted distance from summary
    const plannedDistanceStr = summary.totalDistance || '0';
    let distanceTraveled = 0;
    
    const distanceMatch = plannedDistanceStr.match(/([\d.]+)\s*(km|mi)/i);
    if (distanceMatch) {
      const value = parseFloat(distanceMatch[1]);
      const unit = distanceMatch[2].toLowerCase();
      distanceTraveled = unit === 'mi' ? value * 1.60934 : value;
    } else {
      distanceTraveled = parseFloat(plannedDistanceStr) || 0;
    }
    
    console.log('📏 Using predicted distance:', distanceTraveled, 'km');
    
    // Update mission status
    await mission.update({
      status: 'completed',
      completedAt: new Date()
    });
    
    console.log('✅ Mission status updated to completed');
    
    // Update vehicle with predicted stats
    if (mission.selectedVehicle) {
      try {
        console.log('📝 Updating vehicle with predicted stats...');
        
        // Use the full vehicle ID (no extraction needed - it's already the correct format)
        const vehicleId = mission.selectedVehicle;
        console.log('🔍 Looking for vehicle:', vehicleId);
        
        const vehicle = await Vehicle.findByPk(vehicleId);
        
        if (!vehicle) {
          console.warn('⚠️ Vehicle not found:', vehicleId);
          return res.json({ 
            success: true, 
            mission,
            warning: 'Mission completed but vehicle not found for updates'
          });
        }
        
        // Get predicted component health from analysis
        const routeAnalysis = analysisData?.routeAnalysisData?.[0];
        const componentStress = routeAnalysis?.componentStress || {};
        
        // Extract current health
        const currentComponentHealth = vehicle.componentHealth || {};
        const extractHealth = (val) => {
          if (typeof val === 'object' && val !== null && 'health' in val) {
            return val.health;
          }
          return typeof val === 'number' ? val : 100;
        };
        
        const currentHealth = {
          engine: extractHealth(currentComponentHealth.engine),
          brakes: extractHealth(currentComponentHealth.brakes),
          suspension: extractHealth(currentComponentHealth.suspension),
          transmission: extractHealth(currentComponentHealth.transmission)
        };
        
        // Get predicted post-mission health
        const predictedHealth = {
          engine: componentStress.engine?.postMissionHealth || currentHealth.engine,
          brakes: componentStress.brakes?.postMissionHealth || currentHealth.brakes,
          suspension: componentStress.suspension?.postMissionHealth || currentHealth.suspension,
          transmission: componentStress.transmission?.postMissionHealth || currentHealth.transmission
        };
        
        console.log('📊 Predicted health:', predictedHealth);
        
        // Parse location data
        const locationData = typeof mission.locationData === 'string'
          ? JSON.parse(mission.locationData)
          : mission.locationData;
        
        // Add mission to vehicle history
        let missionHistory = [];
        if (vehicle.missionHistory) {
          if (typeof vehicle.missionHistory === 'string') {
            try {
              let parsed = JSON.parse(vehicle.missionHistory);
              if (typeof parsed === 'string') {
                parsed = JSON.parse(parsed);
              }
              missionHistory = Array.isArray(parsed) ? parsed : [];
            } catch (e) {
              console.warn('Failed to parse missionHistory:', e);
              missionHistory = [];
            }
          } else if (Array.isArray(vehicle.missionHistory)) {
            missionHistory = vehicle.missionHistory;
          }
        }
        
        // Find existing mission entry (from start)
        const existingIndex = missionHistory.findIndex(m => m.missionId === mission.id);
        
        if (existingIndex !== -1) {
          // Update existing entry
          missionHistory[existingIndex].status = 'completed';
          missionHistory[existingIndex].completedAt = new Date().toISOString();
          missionHistory[existingIndex].healthChange.after = {
            overall: Math.round(Object.values(predictedHealth).reduce((sum, val) => sum + val, 0) / Object.values(predictedHealth).length),
            ...predictedHealth
          };
        }
        
        // Update component health with enhanced structure
        const terrainAnalysisService = require('../services/terrainAnalysisService');
        const updatedComponentHealth = {};
        
        for (const [componentName, newHealth] of Object.entries(predictedHealth)) {
          const currentComponentData = currentComponentHealth[componentName];
          
          let componentData;
          if (typeof currentComponentData === 'object' && currentComponentData !== null && currentComponentData.health !== undefined) {
            componentData = { ...currentComponentData };
          } else {
            const oldHealth = extractHealth(currentComponentData);
            componentData = {
              health: oldHealth,
              distanceSinceLastService: 0,
              lastServiceDate: null,
              lastServiceMileage: vehicle.mileage || 0,
              serviceStatus: 'normal',
              serviceLevel: null
            };
          }
          
          // Calculate mission wear
          const oldHealth = componentData.health;
          componentData.health = newHealth;
          const missionWear = Math.abs(oldHealth - newHealth);
          
          // Accumulate wear
          componentData.wearSinceService = (componentData.wearSinceService || 0) + missionWear;
          componentData.lifetimeWear = (componentData.lifetimeWear || 0) + missionWear;
          componentData.totalDistanceTraveled = (componentData.totalDistanceTraveled || 0) + distanceTraveled;
          
          // Update distance since last service
          const currentMileageKm = (vehicle.mileage || 0) * 1.60934;
          const lastServiceMileageKm = (componentData.lastServiceMileage || 0) * 1.60934;
          componentData.distanceSinceLastService = currentMileageKm - lastServiceMileageKm + distanceTraveled;
          
          // Calculate service status
          const serviceStatus = terrainAnalysisService.calculateServiceStatus(
            vehicle.type || 'HMMWV',
            componentName,
            componentData.health,
            componentData.distanceSinceLastService
          );
          
          componentData.serviceStatus = serviceStatus.serviceStatus;
          componentData.serviceLevel = serviceStatus.serviceLevel;
          
          updatedComponentHealth[componentName] = componentData;
        }
        
        // Calculate new overall health and alert level
        const newOverallHealth = Math.round(Object.values(predictedHealth).reduce((sum, val) => sum + val, 0) / Object.values(predictedHealth).length);
        const minComponent = Math.min(...Object.values(predictedHealth));
        
        let newAlertLevel = 'low';
        if (minComponent < 50 || newOverallHealth < 60) {
          newAlertLevel = 'high';
        } else if (minComponent < 70 || newOverallHealth < 75) {
          newAlertLevel = 'medium';
        }
        
        // Calculate new mileage
        const currentMileage = vehicle.mileage || 0;
        const mileageToAdd = distanceTraveled * 0.621371;
        const newMileage = currentMileage + mileageToAdd;
        
        console.log('📊 Updating vehicle:', {
          oldHealth: vehicle.health,
          newHealth: newOverallHealth,
          oldMileage: currentMileage,
          newMileage: newMileage,
          oldAlertLevel: vehicle.alertLevel,
          newAlertLevel: newAlertLevel
        });
        
        // Update vehicle with explicit field updates
        await vehicle.update({
          health: newOverallHealth,
          alertLevel: newAlertLevel,
          componentHealth: updatedComponentHealth,
          mileage: newMileage,
          missionHistory: missionHistory
        });
        
        console.log('✅ Vehicle fields updated');
        
        // Verify the update worked
        const verifyVehicle = await Vehicle.findByPk(vehicleId);
        console.log('🔍 Verification - Component Health after save:', {
          engine: verifyVehicle.componentHealth.engine?.health || verifyVehicle.componentHealth.engine,
          suspension: verifyVehicle.componentHealth.suspension?.health || verifyVehicle.componentHealth.suspension,
          brakes: verifyVehicle.componentHealth.brakes?.health || verifyVehicle.componentHealth.brakes,
          transmission: verifyVehicle.componentHealth.transmission?.health || verifyVehicle.componentHealth.transmission
        });
        
        // Update Component table (legacy support)
        const componentUpdateData = {};
        for (const [componentName, componentData] of Object.entries(updatedComponentHealth)) {
          const health = typeof componentData === 'object' ? componentData.health : componentData;
          componentUpdateData[componentName] = health;
        }
        
        await Component.update(
          componentUpdateData,
          { where: { vehicleId: vehicleId } }
        );
        
        console.log('✅ Component table updated');
        console.log('✅ Vehicle update complete');
        
      } catch (vehicleError) {
        console.error('❌ Error updating vehicle:', vehicleError);
        console.error('Stack:', vehicleError.stack);
      }
    }
    
    res.json({ 
      success: true, 
      mission
    });
    
  } catch (error) {
    console.error('\n========================================');
    console.error('❌ ERROR COMPLETING MISSION');
    console.error('========================================');
    console.error('Error:', error.message);
    console.error('Stack:', error.stack);
    console.error('========================================\n');
    
    res.status(500).json({
      success: false,
      error: 'Failed to complete mission',
      message: error.message
    });
  }
});

module.exports = router;
