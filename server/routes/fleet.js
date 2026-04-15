const express = require('express');
const { Country, Base, Vehicle, Component, MaintenanceRecord, FailureTrend } = require('../database/models');
const router = express.Router();

// Environment-based logging
const LOG_LEVEL = process.env.LOG_LEVEL || 'info'; // debug, info, warn, error
const isDevelopment = process.env.NODE_ENV !== 'production';

const log = {
  debug: (...args) => {
    if (LOG_LEVEL === 'debug' || isDevelopment) {
      console.log(...args);
    }
  },
  info: (...args) => {
    if (['debug', 'info'].includes(LOG_LEVEL) || isDevelopment) {
      console.log(...args);
    }
  },
  warn: (...args) => console.warn(...args),
  error: (...args) => console.error(...args)
};

// Get all fleet data (replacement for /api/data)
router.get('/data', async (req, res) => {
  // Prevent caching of fleet data to ensure fresh data after mission completion
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0',
    'Surrogate-Control': 'no-store'
  });
  
  try {
    const countries = await Country.findAll({
      include: [
        {
          model: Base,
          as: 'bases',
          include: [
            {
              model: Vehicle,
              as: 'vehicles',
              include: [
                {
                  model: Component,
                  as: 'componentDetails',
                },
                {
                  model: MaintenanceRecord,
                  as: 'maintenanceHistory',
                  order: [['date', 'DESC']],
                },
              ],
            },
            {
              model: FailureTrend,
              as: 'failureTrends',
            },
          ],
        },
      ],
    });

    // Transform data to match frontend expectations
    const transformedData = {
      countries: countries.map(country => ({
        id: country.id,
        name: country.name,
        bases: country.bases.map(base => {
          // Transform failure trends
          const failureTrends = {
            componentFailures: {}
          };
          
          if (base.failureTrends && base.failureTrends.length > 0) {
            for (let year = 1; year <= 10; year++) {
              const yearKey = `year${year}`;
              const trendData = base.failureTrends.find(trend => trend.year === year);
              failureTrends.componentFailures[yearKey] = trendData ? {
                engine: trendData.engine,
                suspension: trendData.suspension,
                brakes: trendData.brakes,
                transmission: trendData.transmission,
              } : {
                engine: 0,
                suspension: 0,
                brakes: 0,
                transmission: 0,
              };
            }
          } else {
            // Default failure trends if none exist
            for (let year = 1; year <= 10; year++) {
              failureTrends.componentFailures[`year${year}`] = {
                engine: 0,
                suspension: 0,
                brakes: 0,
                transmission: 0,
              };
            }
          }

          // Calculate base-level component averages
          const baseComponents = {
            engine: 0,
            suspension: 0,
            brakes: 0,
            transmission: 0,
          };
          
          if (base.vehicles.length > 0) {
            base.vehicles.forEach(vehicle => {
              if (vehicle.components) {
                baseComponents.engine += vehicle.components.engine || 0;
                baseComponents.suspension += vehicle.components.suspension || 0;
                baseComponents.brakes += vehicle.components.brakes || 0;
                baseComponents.transmission += vehicle.components.transmission || 0;
              }
            });
            
            Object.keys(baseComponents).forEach(key => {
              baseComponents[key] = Math.round(baseComponents[key] / base.vehicles.length);
            });
          }

          return {
            id: base.id,
            name: base.name,
            location: base.location,
            country: country.id,
            alerts: base.vehicles.filter(v => v.alertLevel !== 'low').length,
            components: baseComponents,
            failureTrends: failureTrends,
            vehicles: base.vehicles.map(vehicle => {
              // Parse missionHistory if it's a string
              let missionHistory = [];
              if (vehicle.missionHistory) {
                if (typeof vehicle.missionHistory === 'string') {
                  try {
                    let parsed = JSON.parse(vehicle.missionHistory);
                    // Handle double-stringification
                    if (typeof parsed === 'string') {
                      parsed = JSON.parse(parsed);
                    }
                    missionHistory = Array.isArray(parsed) ? parsed : [];
                  } catch (e) {
                    console.warn('Failed to parse missionHistory for vehicle', vehicle.id, ':', e);
                    missionHistory = [];
                  }
                } else if (Array.isArray(vehicle.missionHistory)) {
                  missionHistory = vehicle.missionHistory;
                }
              }

              // CRITICAL: Always use componentHealth JSON field as the source of truth
              let components = { engine: 100, suspension: 100, brakes: 100, transmission: 100 };
              
              // Parse componentHealth if it's a string
              let componentHealthData = vehicle.componentHealth;
              if (typeof componentHealthData === 'string') {
                try {
                  componentHealthData = JSON.parse(componentHealthData);
                } catch (e) {
                  componentHealthData = null;
                }
              }
              
              if (componentHealthData && typeof componentHealthData === 'object') {
                components = componentHealthData;
              } else if (vehicle.componentDetails) {
                components = {
                  engine: vehicle.componentDetails.engine,
                  suspension: vehicle.componentDetails.suspension,
                  brakes: vehicle.componentDetails.brakes,
                  transmission: vehicle.componentDetails.transmission,
                };
              } else if (vehicle.components) {
                components = vehicle.components;
              }
              
              // ============================================================================
              // PHASE 4: Calculate Service Due and Lifespan Alarms
              // ============================================================================
              
              const TerrainAnalysisService = require('../services/terrainAnalysisService').TerrainAnalysisService;
              
              // Calculate Service Due Alarms (maintenance cycle tracking)
              const serviceDueAlarms = {};
              let worstServiceDueAlarm = 0;
              
              if (componentHealthData && typeof componentHealthData === 'object') {
                for (const [componentName, componentData] of Object.entries(componentHealthData)) {
                  if (typeof componentData === 'object' && componentData.wearSinceService !== undefined) {
                    const alarm = TerrainAnalysisService.calculateServiceDueAlarm(
                      vehicle.type,
                      componentName,
                      componentData.wearSinceService
                    );
                    serviceDueAlarms[componentName] = alarm;
                    worstServiceDueAlarm = Math.max(worstServiceDueAlarm, alarm.alarmLevel);
                  }
                }
              }
              
              // Calculate Lifespan Alarms (component replacement tracking - DUAL THRESHOLD)
              const lifespanAlarms = {};
              let worstLifespanAlarm = 0;
              
              if (componentHealthData && typeof componentHealthData === 'object') {
                for (const [componentName, componentData] of Object.entries(componentHealthData)) {
                  if (typeof componentData === 'object' && componentData.lifetimeWear !== undefined) {
                    const lifetimeWear = componentData.lifetimeWear || 0;
                    const totalDistance = componentData.totalDistanceTraveled || 0;
                    
                    const alarm = TerrainAnalysisService.calculateLifespanAlarm(
                      vehicle.type,
                      componentName,
                      lifetimeWear,
                      totalDistance  // Dual-threshold: wear % OR distance
                    );
                    lifespanAlarms[componentName] = alarm;
                    worstLifespanAlarm = Math.max(worstLifespanAlarm, alarm.alarmLevel);
                  }
                }
              }
              
              return {
                id: vehicle.id,
                brand: vehicle.brand,
                type: vehicle.type,
                model: vehicle.model,
                health: vehicle.health,
                mileage: vehicle.mileage,
                lastMaintenance: vehicle.lastMaintenance,

                alertLevel: vehicle.alertLevel,
                year: vehicle.year,
                cargoWeight: vehicle.cargoWeight,
                generalNotes: vehicle.generalNotes,
                componentNotes: vehicle.componentNotes || {
                  suspension: '',
                  brakes: '',
                  engine: '',
                  transmission: '',
                },
                missionHistory: missionHistory,
                components: components,
                componentHealth: componentHealthData, // Include full componentHealth data
                maintenanceHistory: vehicle.maintenanceHistory.map(record => ({
                  date: record.date,
                  details: record.details,
                  technicianId: record.technicianName,
                  mileageAtMaintenance: record.mileageAtMaintenance,
                  operationalHours: 0, // Removed as requested
                  componentDetails: record.componentDetails, // Include component details
                })),
                // Additional fields for vehicle cards
                region: country.name,
                regionId: country.id,
                baseName: base.name,
                baseId: base.id,
                baseLocation: base.location,
                // NEW: Service Due and Lifespan Alarms (Phase 4)
                serviceDueAlarms: serviceDueAlarms,
                worstServiceDueAlarm: worstServiceDueAlarm,
                lifespanAlarms: lifespanAlarms,
                worstLifespanAlarm: worstLifespanAlarm,
              };
            }),
          };
        }),
      })),
    };

    res.json(transformedData);
  } catch (error) {
    console.error('❌ Error fetching fleet data:', error);
    res.status(500).json({ error: 'Failed to fetch fleet data' });
  }
});

// Get all bases for dropdown
router.get('/bases', async (req, res) => {
  try {
    const bases = await Base.findAll({
      include: [
        {
          model: Country,
          as: 'country',
        },
      ],
    });

    const basesData = bases.map(base => ({
      id: base.id,
      name: base.name,
      location: base.location,
      countryId: base.countryId,
      countryName: base.country.name,
    }));

    res.json(basesData);
  } catch (error) {
    console.error('❌ Error fetching bases:', error);
    res.status(500).json({ error: 'Failed to fetch bases' });
  }
});

// Add new vehicle
router.post('/vehicle', async (req, res) => {
  try {
    console.log('🚗 Vehicle creation request:', req.body);
    const { brand, type, model, mileage, baseId } = req.body;

    // Validate required fields
    if (!brand || !type || !model || mileage === undefined || !baseId) {
      console.log('❌ Missing required fields');
      return res.status(400).json({ 
        success: false,
        error: 'Missing required fields',
        details: {
          required: ['brand', 'type', 'model', 'mileage', 'baseId'],
          received: { brand, type, model, mileage, baseId }
        }
      });
    }

    // Validate ENUM values
    const validBrands = ['Prime Mover', 'Armament Carrier'];
    const validTypes = ['MRAP', 'HMMWV', 'JLTV', 'M113'];
    
    if (!validBrands.includes(brand)) {
      console.log('❌ Invalid brand:', brand);
      return res.status(400).json({
        success: false,
        error: 'Invalid brand value',
        details: {
          field: 'brand',
          value: brand,
          allowedValues: validBrands
        }
      });
    }
    
    if (!validTypes.includes(type)) {
      console.log('❌ Invalid type:', type);
      return res.status(400).json({
        success: false,
        error: 'Invalid type value',
        details: {
          field: 'type',
          value: type,
          allowedValues: validTypes
        }
      });
    }

    // Validate base exists
    console.log('🔍 Looking for base:', baseId);
    const base = await Base.findByPk(baseId);
    if (!base) {
      console.log('❌ Base not found:', baseId);
      return res.status(400).json({ 
        success: false,
        error: 'Invalid base ID',
        details: {
          field: 'baseId',
          value: baseId,
          message: 'Base not found. Use /api/fleet/bases to get valid base IDs'
        }
      });
    }
    console.log('✅ Base found:', base.name);

    // Generate unique vehicle ID using military standard format
    // Format: [BASE_CODE]-[TYPE]-[NUMBER]
    const baseCodeMap = {
      'bagram': 'BAG',
      'kandahar': 'KAN',
      'kabul': 'KAB',
      'baghdad': 'BGD',
      'mosul': 'MOS',
      'basra': 'BAS',
      'erbil': 'ERB',
      'fort-bragg': 'FBG',
      'fort-hood': 'FHD',
      'fort-campbell': 'FCB',
      'camp-pendleton': 'CPD',
      'camp-lejeune': 'CLJ',
    };
    
    const baseCode = baseCodeMap[baseId.toLowerCase()] || baseId.toUpperCase().slice(0, 3);
    
    // Find the next available number for this base-type combination
    const existingVehicles = await Vehicle.findAll({
      where: {
        baseId: baseId,
        type: type
      },
      attributes: ['id']
    });
    
    // Extract numbers from existing IDs and find the max
    const existingNumbers = existingVehicles
      .map(v => {
        const match = v.id.match(/-(\d{3})$/);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter(n => !isNaN(n));
    
    const nextNumber = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;
    const vehicleId = `${baseCode}-${type}-${String(nextNumber).padStart(3, '0')}`;
    
    console.log(`🆔 Generated vehicle ID: ${vehicleId}`);

    // Determine cargo weight based on vehicle type (from vehiclePhysicsParameters.json payload_kg)
    const cargoWeights = {
      'HMMWV': 3999,  // 1,814 kg payload - TM 9-2320-280-10
      'MRAP': 3651,   // 1,656 kg payload - TM 9-2355-335-23-2
      'JLTV': 5099,   // 2,313 kg payload - TM 9-2320-452-23&P
      'M113': 3818    // 1,732 kg payload - TM 9-2350-261-20-1
    };
    const cargoWeight = cargoWeights[type] || 3999;

    // Create vehicle with default values
    const vehicle = await Vehicle.create({
      id: vehicleId,
      brand,
      type,
      model,
      mileage,
      baseId,
      health: 0, // Start with 0% health until maintenance is performed
      alertLevel: 'high', // High alert for new vehicles needing maintenance
      year: new Date().getFullYear(),
      cargoWeight: cargoWeight,
      lastMaintenance: null, // No maintenance performed yet
    });

    // Create default components (0% health - no maintenance performed yet)
    await Component.create({
      vehicleId: vehicleId,
      engine: 0,
      suspension: 0,
      brakes: 0,
      transmission: 0,
    });

    // Fetch the complete vehicle data with associations
    const completeVehicle = await Vehicle.findByPk(vehicleId, {
      include: [
        {
          model: Component,
          as: 'componentDetails',
        },
        {
          model: Base,
          as: 'base',
          include: [
            {
              model: Country,
              as: 'country',
            },
          ],
        },
      ],
    });

    // Transform response to match frontend expectations
    const responseData = {
      id: completeVehicle.id,
      brand: completeVehicle.brand,
      type: completeVehicle.type,
      model: completeVehicle.model,
      health: completeVehicle.health,
      mileage: completeVehicle.mileage,
      lastMaintenance: completeVehicle.lastMaintenance,

      alertLevel: completeVehicle.alertLevel,
      year: completeVehicle.year,
      cargoWeight: completeVehicle.cargoWeight,
      components: {
        engine: completeVehicle.componentDetails?.engine || 0,
        suspension: completeVehicle.componentDetails?.suspension || 0,
        brakes: completeVehicle.componentDetails?.brakes || 0,
        transmission: completeVehicle.componentDetails?.transmission || 0,
      },
      maintenanceHistory: [],
      // Additional info for frontend
      region: completeVehicle.base.country.name,
      regionId: completeVehicle.base.country.id,
      baseName: completeVehicle.base.name,
      baseId: completeVehicle.base.id,
      baseLocation: completeVehicle.base.location,
    };

    res.status(201).json({
      success: true,
      message: 'Vehicle added successfully',
      vehicle: responseData,
    });

  } catch (error) {
    console.error('❌ Error adding vehicle:', error);
    
    // Handle Sequelize validation errors
    if (error.name === 'SequelizeValidationError') {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        message: error.message,
        details: error.errors.map(e => ({
          field: e.path,
          message: e.message,
          value: e.value,
          validatorKey: e.validatorKey
        }))
      });
    }
    
    // Handle Sequelize unique constraint errors
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({
        success: false,
        error: 'Duplicate entry',
        message: 'A vehicle with this ID already exists',
        details: error.errors.map(e => ({
          field: e.path,
          value: e.value
        }))
      });
    }
    
    res.status(500).json({ 
      success: false,
      error: 'Failed to add vehicle',
      message: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
});

// Debug endpoint to check raw vehicle data
router.get('/vehicles/:id/debug', async (req, res) => {
  try {
    const { id } = req.params;
    const vehicle = await Vehicle.findByPk(id, {
      include: [{ model: Component, as: 'componentDetails' }]
    });
    
    res.json({
      id: vehicle.id,
      health: vehicle.health,
      componentHealth: vehicle.componentHealth,
      componentDetails: vehicle.componentDetails,
      components_alias: vehicle.components,
      dataValues: vehicle.dataValues
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get single vehicle by ID
router.get('/vehicles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    log.info('🔍 GET /vehicles/:id called for:', id);

    // Find the vehicle with all associations
    const vehicle = await Vehicle.findByPk(id, {
      attributes: { include: ['componentHealth'] },
      include: [
        {
          model: Component,
          as: 'componentDetails',
        },
        {
          model: Base,
          as: 'base',
          include: [
            {
              model: Country,
              as: 'country',
            },
          ],
        },
        {
          model: MaintenanceRecord,
          as: 'maintenanceHistory',
          order: [['date', 'DESC']],
        },
      ],
    });
    
    // Only log detailed data in debug mode
    log.debug('📦 Vehicle data from DB:', {
      id: vehicle?.id,
      health: vehicle?.health,
      hasComponentHealth: !!vehicle?.componentHealth,
      hasComponentDetails: !!vehicle?.componentDetails
    });

    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    // Parse missionHistory if it's a string
    let missionHistory = [];
    if (vehicle.missionHistory) {
      if (typeof vehicle.missionHistory === 'string') {
        try {
          let parsed = JSON.parse(vehicle.missionHistory);
          // Handle double-stringification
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

    // Transform response to match frontend expectations
    // CRITICAL: Always use componentHealth JSON field as the source of truth
    // The Component table is kept in sync but componentHealth is the primary storage
    let components = { engine: 100, suspension: 100, brakes: 100, transmission: 100 };
    
    // Parse componentHealth if it's a string
    let componentHealthData = vehicle.componentHealth;
    if (typeof componentHealthData === 'string') {
      try {
        componentHealthData = JSON.parse(componentHealthData);
        log.debug('📊 Parsed componentHealth from string');
      } catch (e) {
        log.warn('⚠️ Failed to parse componentHealth:', e.message);
        componentHealthData = null;
      }
    }
    
    // Ensure componentHealthData exists for alarm calculations
    if (!componentHealthData || typeof componentHealthData !== 'object') {
      log.warn(`⚠️ No valid componentHealth for vehicle ${vehicle.id}, using fallback`);
      // Create fallback structure
      componentHealthData = {
        engine: { health: vehicle.health || 100, wearSinceService: 0, lifetimeWear: 0, totalDistanceTraveled: 0 },
        suspension: { health: vehicle.health || 100, wearSinceService: 0, lifetimeWear: 0, totalDistanceTraveled: 0 },
        brakes: { health: vehicle.health || 100, wearSinceService: 0, lifetimeWear: 0, totalDistanceTraveled: 0 },
        transmission: { health: vehicle.health || 100, wearSinceService: 0, lifetimeWear: 0, totalDistanceTraveled: 0 }
      };
    }
    
    // Create backward-compatible components object (simple health values only)
    if (componentHealthData && typeof componentHealthData === 'object') {
      components = {};
      for (const [name, data] of Object.entries(componentHealthData)) {
        if (typeof data === 'object' && data.health !== undefined) {
          components[name] = data.health;
        } else if (typeof data === 'number') {
          components[name] = data;
        }
      }
      log.debug('📊 Using componentHealth from JSON field');
    } else if (vehicle.componentDetails) {
      components = {
        engine: vehicle.componentDetails.engine,
        suspension: vehicle.componentDetails.suspension,
        brakes: vehicle.componentDetails.brakes,
        transmission: vehicle.componentDetails.transmission,
      };
      log.debug('📊 Using componentDetails from table');
    } else if (vehicle.components) {
      components = vehicle.components;
      log.debug('📊 Using components alias');
    }
    
    // ============================================================================
    // PHASE 4: Calculate Service Due and Lifespan Alarms
    // ============================================================================
    
    log.info('🔧 Starting alarm calculations for vehicle:', vehicle.id);
    log.debug('   componentHealthData type:', typeof componentHealthData);
    log.debug('   componentHealthData keys:', componentHealthData ? Object.keys(componentHealthData) : 'null');
    
    const TerrainAnalysisService = require('../services/terrainAnalysisService').TerrainAnalysisService;
    
    // Calculate Service Due Alarms (maintenance cycle tracking)
    const serviceDueAlarms = {};
    let worstServiceDueAlarm = 0;
    
    if (componentHealthData && typeof componentHealthData === 'object') {
      log.info('   ✅ componentHealthData is valid, calculating service due alarms...');
      for (const [componentName, componentData] of Object.entries(componentHealthData)) {
        const wearSinceService = typeof componentData === 'object' && componentData !== null
          ? (componentData.wearSinceService ?? 0)
          : 0;
        const alarm = TerrainAnalysisService.calculateServiceDueAlarm(
          vehicle.type,
          componentName,
          wearSinceService
        );
        serviceDueAlarms[componentName] = alarm;
        worstServiceDueAlarm = Math.max(worstServiceDueAlarm, alarm.alarmLevel);
        log.debug(`      ${componentName}: wear=${wearSinceService}%, alarm=${alarm.alarmLevel}`);
      }
      log.info(`   ✅ Service due alarms calculated: ${Object.keys(serviceDueAlarms).length} components`);
    } else {
      log.warn('   ❌ componentHealthData is invalid, skipping service due alarms');
    }
    
    // Calculate Lifespan Alarms (component replacement tracking - DUAL THRESHOLD)
    const lifespanAlarms = {};
    let worstLifespanAlarm = 0;
    
    if (componentHealthData && typeof componentHealthData === 'object') {
      log.info('   ✅ componentHealthData is valid, calculating lifespan alarms...');
      for (const [componentName, componentData] of Object.entries(componentHealthData)) {
        const lifetimeWear = typeof componentData === 'object' && componentData !== null
          ? (componentData.lifetimeWear ?? 0)
          : 0;
        const totalDistance = typeof componentData === 'object' && componentData !== null
          ? (componentData.totalDistanceTraveled ?? 0)
          : 0;
        const alarm = TerrainAnalysisService.calculateLifespanAlarm(
          vehicle.type,
          componentName,
          lifetimeWear,
          totalDistance  // Dual-threshold: wear % OR distance
        );
        lifespanAlarms[componentName] = alarm;
        worstLifespanAlarm = Math.max(worstLifespanAlarm, alarm.alarmLevel);
        log.debug(`      ${componentName}: wear=${lifetimeWear}%, distance=${totalDistance}km, alarm=${alarm.alarmLevel}`);
      }
      log.info(`   ✅ Lifespan alarms calculated: ${Object.keys(lifespanAlarms).length} components`);
    } else {
      log.warn('   ❌ componentHealthData is invalid, skipping lifespan alarms');
    }
    
    log.info('🔧 Alarm calculations complete');
    log.debug('   serviceDueAlarms keys:', Object.keys(serviceDueAlarms));
    log.debug('   lifespanAlarms keys:', Object.keys(lifespanAlarms));
    
    const responseData = {
      id: vehicle.id,
      brand: vehicle.brand,
      type: vehicle.type,
      model: vehicle.model,
      health: vehicle.health,
      mileage: vehicle.mileage,
      lastMaintenance: vehicle.lastMaintenance,

      alertLevel: vehicle.alertLevel,
      year: vehicle.year,
      cargoWeight: vehicle.cargoWeight,
      generalNotes: vehicle.generalNotes,
      componentNotes: vehicle.componentNotes,
      missionHistory: missionHistory,
      components: components,
      componentHealth: componentHealthData, // Include full componentHealth data
      maintenanceHistory: vehicle.maintenanceHistory.map(record => ({
        date: record.date,
        details: record.details,
        technicianId: record.technicianName,
        mileageAtMaintenance: record.mileageAtMaintenance,
        componentDetails: record.componentDetails,
      })),
      // Additional info for frontend
      region: vehicle.base.country.name,
      regionId: vehicle.base.country.id,
      baseName: vehicle.base.name,
      baseId: vehicle.base.id,
      baseLocation: vehicle.base.location,
      // NEW: Service Due and Lifespan Alarms (Phase 4)
      serviceDueAlarms: serviceDueAlarms,
      worstServiceDueAlarm: worstServiceDueAlarm,
      lifespanAlarms: lifespanAlarms,
      worstLifespanAlarm: worstLifespanAlarm,
    };

    res.json(responseData);

  } catch (error) {
    console.error('❌ Error fetching vehicle:', error);
    res.status(500).json({ error: 'Failed to fetch vehicle' });
  }
});

// Update existing vehicle
router.put('/vehicles/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      type, 
      year,
      mileage, 
      regionId, 
      baseId
    } = req.body;

    // Find the vehicle
    const vehicle = await Vehicle.findByPk(id);
    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    // Validate base exists if baseId is being updated
    if (baseId) {
      const base = await Base.findByPk(baseId);
      if (!base) {
        return res.status(400).json({ error: 'Invalid base ID' });
      }
    }

    // Update vehicle fields
    const updateData = {};
    if (type) updateData.type = type;
    if (year !== undefined) updateData.year = parseInt(year);
    if (mileage !== undefined) updateData.mileage = mileage;
    if (baseId) updateData.baseId = baseId;

    // Update the vehicle
    await vehicle.update(updateData);

    // Fetch the updated vehicle with all associations
    const updatedVehicle = await Vehicle.findByPk(id, {
      include: [
        {
          model: Component,
          as: 'componentDetails',
        },
        {
          model: Base,
          as: 'base',
          include: [
            {
              model: Country,
              as: 'country',
            },
          ],
        },
        {
          model: MaintenanceRecord,
          as: 'maintenanceHistory',
          order: [['date', 'DESC']],
        },
      ],
    });

    // Transform response to match frontend expectations
    const responseData = {
      id: updatedVehicle.id,
      brand: updatedVehicle.brand,
      type: updatedVehicle.type,
      model: updatedVehicle.model,
      health: updatedVehicle.health,
      mileage: updatedVehicle.mileage,
      lastMaintenance: updatedVehicle.lastMaintenance,

      alertLevel: updatedVehicle.alertLevel,
      year: updatedVehicle.year,
      cargoWeight: updatedVehicle.cargoWeight,
      generalNotes: updatedVehicle.generalNotes,
      componentNotes: updatedVehicle.componentNotes,
      components: updatedVehicle.componentHealth || updatedVehicle.componentDetails || updatedVehicle.components || {
        engine: 100,
        suspension: 100,
        brakes: 100,
        transmission: 100,
      },
      maintenanceHistory: updatedVehicle.maintenanceHistory.map(record => ({
        date: record.date,
        details: record.details,
        technicianId: record.technicianName,
        mileageAtMaintenance: record.mileageAtMaintenance,
        componentDetails: record.componentDetails, // Include component details
      })),
      // Additional info for frontend
      region: updatedVehicle.base.country.name,
      regionId: updatedVehicle.base.country.id,
      baseName: updatedVehicle.base.name,
      baseId: updatedVehicle.base.id,
      baseLocation: updatedVehicle.base.location,
    };

    res.json({
      success: true,
      message: 'Vehicle updated successfully',
      vehicle: responseData,
    });

  } catch (error) {
    console.error('❌ Error updating vehicle:', error);
    res.status(500).json({ error: 'Failed to update vehicle' });
  }
});

// Add maintenance record
router.post('/maintenance', async (req, res) => {
  try {
    console.log('🔧 Maintenance request received:', req.body);
    
    const { 
      vehicleId, 
      date, 
      technicianId, 
      generalNotes, 
      components, 
      newMileage 
    } = req.body;

    console.log('🔧 Extracted data:', { vehicleId, date, technicianId, components, newMileage });

    // Validate required fields
    if (!vehicleId || !date || !technicianId) {
      console.log('❌ Missing required fields');
      return res.status(400).json({ 
        error: 'Missing required fields: vehicleId, date, technicianId' 
      });
    }

    // Find the vehicle with components
    console.log('🔍 Looking for vehicle with ID:', vehicleId);
    const vehicle = await Vehicle.findByPk(vehicleId, {
      include: [
        {
          model: Component,
          as: 'componentDetails',
        }
      ]
    });
    if (!vehicle) {
      console.log('❌ Vehicle not found');
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    console.log('✅ Vehicle found:', vehicle.id, vehicle.model);
    console.log('🔧 Vehicle components:', vehicle.components);

    // Create maintenance record
    const maintenanceRecord = await MaintenanceRecord.create({
      vehicleId: vehicleId,
      date: new Date(date),
      details: generalNotes || 'Routine maintenance',
      technicianName: technicianId,
      mileageAtMaintenance: newMileage || vehicle.mileage,
      // Component health values
      engineHealth: components?.engine?.health || vehicle.components?.engine || 100,
      suspensionHealth: components?.suspension?.health || vehicle.components?.suspension || 100,
      brakesHealth: components?.brakes?.health || vehicle.components?.brakes || 100,
      transmissionHealth: components?.transmission?.health || vehicle.components?.transmission || 100,
      // Component details (stored as JSON in details field for now)
      componentDetails: JSON.stringify(components),
    });

    // Update vehicle's last maintenance date and mileage
    const updateData = {
      lastMaintenance: new Date(date),
    };
    
    if (newMileage && newMileage > vehicle.mileage) {
      updateData.mileage = newMileage;
    }

    await vehicle.update(updateData);

    // Update component health if provided (with enhanced structure support)
    if (components) {
      // Get terrain service for service status calculation
      const terrainAnalysisService = require('../services/terrainAnalysisService');
      
      // Get current component health (handle both old and new format)
      const currentComponentHealth = vehicle.componentHealth || {};
      const updatedComponentHealth = { ...currentComponentHealth };
      
      // Convert mileage from miles to km
      const currentMileageKm = (newMileage || vehicle.mileage || 0) * 1.60934;
      
      // Component update data for Component table (backward compatibility)
      const componentUpdateData = {};
      
      for (const [componentName, componentInfo] of Object.entries(components)) {
        if (componentInfo?.health !== undefined) {
          // Get current component data (handle both old and new format)
          const currentComponentData = currentComponentHealth[componentName];
          
          let componentData;
          if (typeof currentComponentData === 'object' && currentComponentData !== null && currentComponentData.health !== undefined) {
            // Already migrated (new format)
            componentData = { ...currentComponentData };
          } else {
            // Old format (number) - initialize structure
            const oldHealth = typeof currentComponentData === 'number' ? currentComponentData : (currentComponentData?.health || 100);
            componentData = {
              health: oldHealth,
              distanceSinceLastService: 0,
              lastServiceDate: null,
              lastServiceMileage: vehicle.mileage || 0,
              serviceStatus: 'normal',
              serviceLevel: null
            };
          }
          
          // Update health (allow partial repairs)
          const oldHealth = componentData.health;
          componentData.health = componentInfo.health;
          
          // ============================================================================
          // PHASE 5: Reset wearSinceService when health improves (maintenance performed)
          // Preserve lifetimeWear and totalDistanceTraveled (never reset except on replacement)
          // ============================================================================
          
          if (componentInfo.health > oldHealth) {
            // Health improved - maintenance was performed
            console.log(`🔧 Maintenance performed on ${componentName}: ${oldHealth}% → ${componentInfo.health}%`);
            
            // Reset wearSinceService (maintenance cycle tracking)
            componentData.wearSinceService = 0;
            
            // Preserve lifetimeWear (cumulative wear tracking - never reset)
            // componentData.lifetimeWear stays unchanged
            
            // Preserve totalDistanceTraveled (cumulative distance - never reset)
            // componentData.totalDistanceTraveled stays unchanged
            
            // Update service tracking fields (old system - keep for backward compatibility)
            componentData.distanceSinceLastService = 0;
            componentData.lastServiceDate = new Date(date);
            componentData.lastServiceMileage = newMileage || vehicle.mileage || 0;
            
            console.log(`   wearSinceService reset to 0`);
            console.log(`   lifetimeWear preserved: ${componentData.lifetimeWear || 0}%`);
            console.log(`   totalDistanceTraveled preserved: ${(componentData.totalDistanceTraveled || 0).toFixed(2)} km`);
          } else {
            // Health didn't improve or stayed same - no maintenance performed
            // Don't reset any accumulators
            console.log(`ℹ️  No maintenance on ${componentName}: health unchanged at ${oldHealth}%`);
            
            // Update lastServiceMileage for future calculations (old system)
            componentData.lastServiceMileage = newMileage || vehicle.mileage || 0;
          }
          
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
          
          // For Component table (backward compatibility)
          componentUpdateData[componentName] = componentData.health;
        }
      }
      
      console.log('🔧 Updating component health (enhanced structure):', updatedComponentHealth);
      
      // Update vehicle componentHealth JSON field
      vehicle.componentHealth = updatedComponentHealth;
      vehicle.changed('componentHealth', true);
      await vehicle.save();
      
      // Update Component table (keep in sync)
      if (Object.keys(componentUpdateData).length > 0) {
        if (vehicle.components) {
          // Update existing components
          await Component.update(componentUpdateData, {
            where: { vehicleId: vehicleId }
          });
          console.log('✅ Component health updated in database');
        } else {
          // Create components if they don't exist
          await Component.create({
            vehicleId: vehicleId,
            engine: componentUpdateData.engine || 100,
            suspension: componentUpdateData.suspension || 100,
            brakes: componentUpdateData.brakes || 100,
            transmission: componentUpdateData.transmission || 100,
          });
          console.log('✅ Component health created in database');
        }
      }
    }

    // Calculate new overall vehicle health from updated componentHealth
    if (vehicle.componentHealth) {
      const componentValues = [];
      for (const [componentName, componentData] of Object.entries(vehicle.componentHealth)) {
        const health = typeof componentData === 'object' ? componentData.health : componentData;
        componentValues.push(health);
      }
      
      if (componentValues.length > 0) {
        const avgHealth = Math.round(componentValues.reduce((sum, val) => sum + val, 0) / componentValues.length);
        const minComponent = Math.min(...componentValues);
        
        console.log('📊 Calculated average health:', avgHealth);
        
        // Update alert level based on new health
        let alertLevel = 'low';
        if (minComponent < 50 || avgHealth < 60) alertLevel = 'high';
        else if (minComponent < 70 || avgHealth < 75) alertLevel = 'medium';
        
        await vehicle.update({ 
          health: avgHealth,
          alertLevel: alertLevel 
        });
        
        console.log('✅ Vehicle health updated:', { health: avgHealth, alertLevel });
      }
    } else {
      // Fallback to Component table if componentHealth not available
      const updatedComponents = await Component.findOne({ where: { vehicleId: vehicleId } });
      if (updatedComponents) {
        const avgHealth = Math.round(
          (updatedComponents.engine + updatedComponents.suspension + 
           updatedComponents.brakes + updatedComponents.transmission) / 4
        );
        
        let alertLevel = 'low';
        if (avgHealth < 50) alertLevel = 'high';
        else if (avgHealth < 75) alertLevel = 'medium';
        
        await vehicle.update({ 
          health: avgHealth,
          alertLevel: alertLevel 
        });
        
        console.log('✅ Vehicle health updated (from Component table):', { health: avgHealth, alertLevel });
      }
    }

    // Return the maintenance record with formatted data
    const responseData = {
      id: maintenanceRecord.id,
      date: maintenanceRecord.date.toISOString().split('T')[0], // Format date consistently
      details: maintenanceRecord.details,
      technicianId: maintenanceRecord.technicianName,
      mileageAtMaintenance: maintenanceRecord.mileageAtMaintenance,
      operationalHours: 0, // Default value
      componentDetails: JSON.stringify(components), // Store as JSON string to match database format
    };

    res.status(201).json({
      success: true,
      message: 'Maintenance record added successfully',
      maintenanceRecord: responseData,
    });

  } catch (error) {
    console.error('❌ Error adding maintenance record:', error);
    res.status(500).json({ error: 'Failed to add maintenance record' });
  }
});

// Update vehicle health from mission analysis (Predictive Maintenance)
router.put('/vehicles/:countryId/:baseId/:vehicleId', async (req, res) => {
  try {
    const { countryId, baseId, vehicleId } = req.params;
    const { vehicle: updatedVehicleData, missionHistory } = req.body;

    console.log('🔄 Updating vehicle health from mission:', { countryId, baseId, vehicleId });

    // Find the vehicle
    const vehicle = await Vehicle.findByPk(vehicleId, {
      include: [
        {
          model: Component,
          as: 'componentDetails',
        },
        {
          model: Base,
          as: 'base',
        },
      ],
    });

    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    // Verify the vehicle belongs to the correct base
    if (vehicle.baseId !== baseId) {
      return res.status(400).json({ error: 'Vehicle does not belong to specified base' });
    }

    // Update vehicle health and alert level
    await vehicle.update({
      health: updatedVehicleData.health,
      alertLevel: updatedVehicleData.alertLevel,
      mileage: updatedVehicleData.mileage || vehicle.mileage,
      lastMaintenance: updatedVehicleData.lastMaintenance || vehicle.lastMaintenance,
    });

    // Update component health
    if (updatedVehicleData.components) {
      await Component.update(
        {
          engine: updatedVehicleData.components.engine,
          suspension: updatedVehicleData.components.suspension,
          brakes: updatedVehicleData.components.brakes,
          transmission: updatedVehicleData.components.transmission,
        },
        {
          where: { vehicleId: vehicleId }
        }
      );
    }

    // Add mission history to vehicle
    if (missionHistory) {
      try {
        console.log('📋 Processing mission history...');
        console.log('   Current missionHistory type:', typeof vehicle.missionHistory);
        console.log('   Current missionHistory value:', vehicle.missionHistory);
        
        // Get existing mission history (handle both null and string cases)
        let existingHistory = [];
        
        if (vehicle.missionHistory) {
          // If it's a string, parse it (handle double-stringification)
          if (typeof vehicle.missionHistory === 'string') {
            try {
              let parsed = JSON.parse(vehicle.missionHistory);
              
              // Handle double-stringification bug
              if (typeof parsed === 'string') {
                console.warn('Detected double-stringified data, parsing again...');
                parsed = JSON.parse(parsed);
              }
              
              // Ensure parsed value is an array
              if (Array.isArray(parsed)) {
                existingHistory = parsed;
              } else {
                console.warn('Parsed missionHistory is not an array, starting fresh');
                existingHistory = [];
              }
            } catch (e) {
              console.warn('Failed to parse missionHistory, starting fresh:', e);
              existingHistory = [];
            }
          } else if (Array.isArray(vehicle.missionHistory)) {
            existingHistory = vehicle.missionHistory;
          } else {
            console.warn('missionHistory is neither string nor array, starting fresh');
            existingHistory = [];
          }
        }
        
        // Double-check existingHistory is an array before using unshift
        if (!Array.isArray(existingHistory)) {
          console.warn('existingHistory is not an array after processing, resetting to []');
          existingHistory = [];
        }
        
        console.log('   Existing history length:', existingHistory.length);
        
        // Add new mission history entry at the beginning (most recent first)
        existingHistory.unshift(missionHistory);
        
        console.log('   New history length:', existingHistory.length);
        
        // Update vehicle with mission history (Sequelize will handle JSON conversion)
        await vehicle.update({
          missionHistory: existingHistory  // Don't stringify - let Sequelize do it
        });
        
        console.log('✅ Mission history entry added to vehicle');
      } catch (historyError) {
        console.error('❌ Error updating mission history:', historyError);
        console.error('   Error stack:', historyError.stack);
        // Don't fail the entire request if mission history fails
      }
    }

    // REMOVED: Automatic maintenance record creation for missions
    // Missions are tracked in vehicle.missionHistory, not maintenance records
    // Maintenance records should only be created by actual maintenance work
    // (via the "Add Maintenance" button on vehicle page)

    console.log('✅ Vehicle health updated successfully');

    res.json({
      success: true,
      message: 'Vehicle health updated successfully',
      vehicle: updatedVehicleData,
    });

  } catch (error) {
    console.error('❌ Error updating vehicle health:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    res.status(500).json({ 
      error: 'Failed to update vehicle health',
      details: error.message 
    });
  }
});

// Update mission history status
router.patch('/vehicles/:countryId/:baseId/:vehicleId/mission-history/:missionId/status', async (req, res) => {
  try {
    const { countryId, baseId, vehicleId, missionId } = req.params;
    const { status, actualData } = req.body;

    console.log('🔄 ===== UPDATE MISSION HISTORY STATUS =====');
    console.log('   Route params:', { countryId, baseId, vehicleId, missionId });
    console.log('   Request body:', { status, actualData });
    console.log('==========================================');

    // Validate status
    const validStatuses = ['planned', 'applied', 'in-progress', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    // Find the vehicle
    const vehicle = await Vehicle.findByPk(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    // Get mission history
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

    // Find and update the mission entry
    console.log('🔍 Searching for mission in history...');
    console.log('   Looking for missionId:', missionId);
    console.log('   Mission history entries:', missionHistory.length);
    console.log('   Mission IDs in history:', missionHistory.map(m => m.missionId));
    
    const missionIndex = missionHistory.findIndex(m => m.missionId === missionId);
    if (missionIndex === -1) {
      console.log('❌ Mission not found in vehicle history');
      console.log('   Available missions:', JSON.stringify(missionHistory.map(m => ({ id: m.id, missionId: m.missionId, name: m.missionName })), null, 2));
      return res.status(404).json({ 
        error: 'Mission not found in vehicle history',
        details: {
          searchedFor: missionId,
          availableMissions: missionHistory.map(m => m.missionId)
        }
      });
    }

    // Update status
    missionHistory[missionIndex].status = status;
    missionHistory[missionIndex].statusUpdatedAt = new Date().toISOString();
    
    // If completing mission, store actualData
    if (status === 'completed' && actualData) {
      missionHistory[missionIndex].actualData = actualData;
      console.log('📊 Storing actual mission data:', actualData);
    }

    // Save back to vehicle
    await vehicle.update({
      missionHistory: missionHistory
    });

    console.log('✅ Mission history status updated');

    res.json({
      success: true,
      message: 'Mission history status updated',
      missionHistory: missionHistory[missionIndex]
    });

  } catch (error) {
    console.error('❌ Error updating mission history status:', error);
    res.status(500).json({ 
      error: 'Failed to update mission history status',
      details: error.message 
    });
  }
});

// Undo mission application (restore previous health)
router.post('/vehicles/:countryId/:baseId/:vehicleId/undo/:missionHistoryId', async (req, res) => {
  try {
    const { countryId, baseId, vehicleId, missionHistoryId } = req.params;

    console.log('↩️  Undoing mission application:', { vehicleId, missionHistoryId });

    // Find the maintenance record (mission history)
    const maintenanceRecord = await MaintenanceRecord.findOne({
      where: {
        vehicleId: vehicleId,
        componentDetails: {
          [require('sequelize').Op.like]: `%${missionHistoryId}%`
        }
      },
      order: [['date', 'DESC']],
    });

    if (!maintenanceRecord) {
      return res.status(404).json({ error: 'Mission history not found' });
    }

    // Parse the mission history to get previous health values
    const missionHistory = JSON.parse(maintenanceRecord.componentDetails);
    
    if (!missionHistory.healthChange || !missionHistory.healthChange.before) {
      return res.status(400).json({ error: 'Cannot undo: previous health data not found' });
    }

    const previousHealth = missionHistory.healthChange.before;

    // Find the vehicle
    const vehicle = await Vehicle.findByPk(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    // Restore previous health values
    await vehicle.update({
      health: previousHealth.health,
      alertLevel: previousHealth.alertLevel,
      mileage: previousHealth.mileage,
    });

    // Restore previous component health
    await Component.update(
      {
        engine: previousHealth.components.engine,
        suspension: previousHealth.components.suspension,
        brakes: previousHealth.components.brakes,
        transmission: previousHealth.components.transmission,
      },
      {
        where: { vehicleId: vehicleId }
      }
    );

    // Mark the mission history as undone (update the record)
    missionHistory.canUndo = false;
    missionHistory.undoneAt = new Date().toISOString();
    await maintenanceRecord.update({
      componentDetails: JSON.stringify(missionHistory),
      details: `${maintenanceRecord.details} (UNDONE)`,
    });

    console.log('✅ Mission application undone successfully');

    res.json({
      success: true,
      message: 'Mission application undone successfully',
      previousHealth: previousHealth,
    });

  } catch (error) {
    console.error('❌ Error undoing mission application:', error);
    res.status(500).json({ error: 'Failed to undo mission application' });
  }
});

// ============================================================================
// PHASE 6: Component Replacement Endpoint
// ============================================================================
// Replace a component (resets ALL wear accumulators - complete component replacement)
router.post('/vehicles/:id/replace-component', async (req, res) => {
  try {
    const { id } = req.params;
    const { componentName, technicianId, notes } = req.body;

    console.log('🔧 Component replacement request:', { vehicleId: id, componentName, technicianId });

    // Validate required fields
    if (!componentName || !technicianId) {
      return res.status(400).json({ 
        error: 'Missing required fields: componentName, technicianId' 
      });
    }

    // Validate component name
    const validComponents = ['engine', 'suspension', 'brakes', 'transmission'];
    if (!validComponents.includes(componentName)) {
      return res.status(400).json({ 
        error: 'Invalid component name',
        validComponents 
      });
    }

    // Find the vehicle
    const vehicle = await Vehicle.findByPk(id, {
      include: [
        {
          model: Component,
          as: 'componentDetails',
        }
      ]
    });

    if (!vehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }

    // Parse componentHealth
    let componentHealth = vehicle.componentHealth;
    if (typeof componentHealth === 'string') {
      try {
        componentHealth = JSON.parse(componentHealth);
        if (typeof componentHealth === 'string') {
          componentHealth = JSON.parse(componentHealth);
        }
      } catch (e) {
        console.error('Failed to parse componentHealth:', e);
        componentHealth = {};
      }
    }

    // Get current component data
    const currentComponent = componentHealth[componentName];
    if (!currentComponent || typeof currentComponent !== 'object') {
      return res.status(400).json({ 
        error: 'Component data not found or invalid format' 
      });
    }

    console.log('📊 Current component state:', {
      health: currentComponent.health,
      wearSinceService: currentComponent.wearSinceService,
      lifetimeWear: currentComponent.lifetimeWear,
      totalDistanceTraveled: currentComponent.totalDistanceTraveled
    });

    // Store old values for maintenance record
    const oldHealth = currentComponent.health;
    const oldWearSinceService = currentComponent.wearSinceService || 0;
    const oldLifetimeWear = currentComponent.lifetimeWear || 0;
    const oldTotalDistance = currentComponent.totalDistanceTraveled || 0;

    // Convert vehicle mileage to km for componentBirthMileage
    const currentMileageKm = (vehicle.mileage || 0) * 1.60934;

    // ============================================================================
    // RESET ALL WEAR ACCUMULATORS (Component Replacement)
    // ============================================================================
    componentHealth[componentName] = {
      health: 100,                              // New component = 100% health
      wearSinceService: 0,                      // Reset maintenance cycle tracking
      lifetimeWear: 0,                          // Reset cumulative wear (NEW component)
      totalDistanceTraveled: 0,                 // Reset cumulative distance (NEW component)
      componentBirthDate: new Date().toISOString(), // Record when component was installed
      componentBirthMileage: currentMileageKm,  // Record vehicle mileage at installation
      // Old system fields (backward compatibility)
      distanceSinceLastService: 0,
      lastServiceDate: new Date(),
      lastServiceMileage: vehicle.mileage || 0,
      serviceStatus: 'normal',
      serviceLevel: null
    };

    console.log('✅ Component replaced - all accumulators reset:', {
      health: 100,
      wearSinceService: 0,
      lifetimeWear: 0,
      totalDistanceTraveled: 0,
      componentBirthDate: componentHealth[componentName].componentBirthDate,
      componentBirthMileage: currentMileageKm.toFixed(2) + ' km'
    });

    // Update vehicle componentHealth
    vehicle.componentHealth = componentHealth;
    vehicle.changed('componentHealth', true);
    await vehicle.save();

    // Update Component table (backward compatibility)
    const componentUpdateData = {};
    componentUpdateData[componentName] = 100;
    await Component.update(componentUpdateData, {
      where: { vehicleId: id }
    });

    // Recalculate overall vehicle health
    const componentValues = Object.values(componentHealth).map(c => 
      typeof c === 'object' ? c.health : c
    );
    const avgHealth = Math.round(componentValues.reduce((sum, val) => sum + val, 0) / componentValues.length);
    const minComponent = Math.min(...componentValues);

    let alertLevel = 'low';
    if (minComponent < 50 || avgHealth < 60) alertLevel = 'high';
    else if (minComponent < 70 || avgHealth < 75) alertLevel = 'medium';

    await vehicle.update({ 
      health: avgHealth,
      alertLevel: alertLevel,
      lastMaintenance: new Date()
    });

    console.log('✅ Vehicle health updated:', { health: avgHealth, alertLevel });

    // Create maintenance record for component replacement
    const maintenanceDetails = {
      type: 'component_replacement',
      componentName,
      oldHealth,
      newHealth: 100,
      oldWearSinceService,
      oldLifetimeWear,
      oldTotalDistance,
      notes: notes || `${componentName} component replaced`,
      componentBirthDate: componentHealth[componentName].componentBirthDate,
      componentBirthMileage: currentMileageKm
    };

    const maintenanceRecord = await MaintenanceRecord.create({
      vehicleId: id,
      date: new Date(),
      details: `Component Replacement: ${componentName}`,
      technicianName: technicianId,
      mileageAtMaintenance: vehicle.mileage || 0,
      engineHealth: componentName === 'engine' ? 100 : (componentHealth.engine?.health || 100),
      suspensionHealth: componentName === 'suspension' ? 100 : (componentHealth.suspension?.health || 100),
      brakesHealth: componentName === 'brakes' ? 100 : (componentHealth.brakes?.health || 100),
      transmissionHealth: componentName === 'transmission' ? 100 : (componentHealth.transmission?.health || 100),
      componentDetails: JSON.stringify(maintenanceDetails)
    });

    console.log('✅ Maintenance record created for component replacement');

    res.status(201).json({
      success: true,
      message: `${componentName} component replaced successfully`,
      component: {
        name: componentName,
        health: 100,
        wearSinceService: 0,
        lifetimeWear: 0,
        totalDistanceTraveled: 0,
        componentBirthDate: componentHealth[componentName].componentBirthDate,
        componentBirthMileage: currentMileageKm
      },
      vehicle: {
        health: avgHealth,
        alertLevel: alertLevel
      },
      maintenanceRecord: {
        id: maintenanceRecord.id,
        date: maintenanceRecord.date,
        details: maintenanceRecord.details
      }
    });

  } catch (error) {
    console.error('❌ Error replacing component:', error);
    res.status(500).json({ 
      error: 'Failed to replace component',
      details: error.message 
    });
  }
});

module.exports = router;
