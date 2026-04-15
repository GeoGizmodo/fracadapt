const { sequelize, Country, Base, Vehicle, Component, FailureTrend, QuotaUsage, QuotaAlert, Mission, MaintenanceRecord } = require('./models');
const fs = require('fs');
const path = require('path');

// Backfill missing wear accumulator fields on existing vehicles.
// Runs on every startup — safe to re-run (skips already-migrated vehicles).
async function backfillWearAccumulators() {
  const COMPONENT_NAMES = ['engine', 'suspension', 'brakes', 'transmission'];
  const vehicles = await Vehicle.findAll();
  let updated = 0;

  for (const vehicle of vehicles) {
    let componentHealth = vehicle.componentHealth;

    if (typeof componentHealth === 'string') {
      try { componentHealth = JSON.parse(componentHealth); } catch { componentHealth = null; }
    }

    // Nothing to backfill if no componentHealth object exists
    if (!componentHealth || typeof componentHealth !== 'object') continue;

    let needsUpdate = false;

    for (const name of COMPONENT_NAMES) {
      const data = componentHealth[name];

      if (typeof data !== 'object' || data === null) {
        // Old simple-number format e.g. { engine: 85 } — convert to full object
        const health = typeof data === 'number' ? data : 100;
        componentHealth[name] = {
          health,
          wearSinceService: 0,
          lifetimeWear: 0,
          totalDistanceTraveled: (vehicle.mileage || 0) * 1.60934,
          componentBirthDate: vehicle.createdAt || new Date(),
          componentBirthMileage: 0,
          distanceSinceLastService: 0,
          lastServiceDate: vehicle.lastMaintenance || vehicle.createdAt || new Date(),
          lastServiceMileage: vehicle.mileage || 0,
          serviceStatus: 'normal',
          serviceLevel: null,
        };
        needsUpdate = true;
      } else {
        // Object exists — add any missing fields
        if (data.wearSinceService === undefined)      { data.wearSinceService = 0; needsUpdate = true; }
        if (data.lifetimeWear === undefined)          { data.lifetimeWear = 0; needsUpdate = true; }
        if (data.totalDistanceTraveled === undefined) { data.totalDistanceTraveled = (vehicle.mileage || 0) * 1.60934; needsUpdate = true; }
        if (data.componentBirthDate === undefined)    { data.componentBirthDate = vehicle.createdAt || new Date(); needsUpdate = true; }
        if (data.componentBirthMileage === undefined) { data.componentBirthMileage = 0; needsUpdate = true; }
      }
    }

    if (needsUpdate) {
      vehicle.changed('componentHealth', true);
      vehicle.componentHealth = componentHealth;
      await vehicle.save();
      updated++;
    }
  }

  if (updated > 0) {
    console.log(`✅ Backfilled wear accumulators for ${updated} vehicle(s)`);
  } else {
    console.log('ℹ️  Wear accumulator backfill: all vehicles up to date');
  }
}

// Initialize database and migrate existing data
async function initializeDatabase() {
  try {
    console.log('🔄 Initializing database...');
    
    // Create tables (only if they don't exist)
    await sequelize.sync({ force: false }); // Don't recreate existing tables
    console.log('✅ Database tables synchronized');
    
    // Manually add additionalCargoWeight column to missions table if it doesn't exist
    try {
      await sequelize.query(`
        ALTER TABLE missions ADD COLUMN additionalCargoWeight REAL DEFAULT 0;
      `);
      console.log('✅ Added additionalCargoWeight column to missions table');
    } catch (error) {
      // Column already exists or other error - ignore
      if (error.message.includes('duplicate column name')) {
        console.log('ℹ️  additionalCargoWeight column already exists');
      } else {
        console.log('ℹ️  Skipping column addition (may already exist)');
      }
    }

    // Manually add missionHistory column to vehicles table if it doesn't exist
    try {
      await sequelize.query(`
        ALTER TABLE vehicles ADD COLUMN missionHistory TEXT DEFAULT '[]';
      `);
      console.log('✅ Added missionHistory column to vehicles table');
    } catch (error) {
      // Column already exists or other error - ignore
      if (error.message.includes('duplicate column name')) {
        console.log('ℹ️  missionHistory column already exists');
      } else {
        console.log('ℹ️  Skipping column addition (may already exist)');
      }
    }

    // Check if database already has data
    const existingCountries = await Country.count();
    if (existingCountries > 0) {
      console.log('📊 Database already contains data, skipping migration');
      await backfillWearAccumulators();
      return;
    }

    // Try to load from database-export.json if it exists
    const exportPath = path.join(__dirname, '../../database-export.json');
    if (fs.existsSync(exportPath)) {
      console.log('📥 Found database-export.json, importing data...');
      const exportData = JSON.parse(fs.readFileSync(exportPath, 'utf8'));
      
      // Import from export file
      for (const countryData of exportData.countries) {
        const country = await Country.create({
          id: countryData.id,
          name: countryData.name
        });

        for (const baseData of countryData.bases) {
          const base = await Base.create({
            id: baseData.id,
            name: baseData.name,
            location: baseData.location,
            countryId: country.id
          });

          for (const vehicleData of baseData.vehicles) {
            const vehicle = await Vehicle.create({
              id: vehicleData.id,
              brand: vehicleData.brand,
              type: vehicleData.type,
              model: vehicleData.model,
              health: vehicleData.health,
              mileage: vehicleData.mileage,
              lastMaintenance: vehicleData.lastMaintenance,
              alertLevel: vehicleData.alertLevel,
              year: vehicleData.year,
              cargoWeight: vehicleData.cargoWeight,
              baseId: base.id,
              generalNotes: vehicleData.generalNotes || '',
              componentNotes: vehicleData.componentNotes || {},
              missionHistory: vehicleData.missionHistory || '[]'
            });

            if (vehicleData.componentDetails) {
              await Component.create({
                vehicleId: vehicle.id,
                engine: vehicleData.componentDetails.engine,
                suspension: vehicleData.componentDetails.suspension,
                brakes: vehicleData.componentDetails.brakes,
                transmission: vehicleData.componentDetails.transmission
              });
            }
          }

          if (baseData.failureTrends) {
            for (const trendData of baseData.failureTrends) {
              await FailureTrend.create({
                baseId: base.id,
                year: trendData.year,
                engine: trendData.engine,
                suspension: trendData.suspension,
                brakes: trendData.brakes,
                transmission: trendData.transmission
              });
            }
          }
        }
      }
      
      console.log('✅ Data imported from database-export.json');
      console.log(`📊 Imported: ${exportData.totalCountries} countries, ${exportData.totalBases} bases, ${exportData.totalVehicles} vehicles`);
      await backfillWearAccumulators();
      return;
    }

    // Load existing data from mockData.json (first time setup only)
    const mockDataPath = path.join(__dirname, '../../data/mockData.json');
    
    // Check if mockData.json exists (optional for production deployments)
    if (!fs.existsSync(mockDataPath)) {
      console.log('ℹ️  mockData.json not found - starting with empty database');
      console.log('💡 You can populate the database through the API or by uploading mockData.json');
      return;
    }

    const mockData = JSON.parse(fs.readFileSync(mockDataPath, 'utf8'));

    console.log('🔄 Migrating initial data (first time setup)...');

    // Global ID tracker to handle duplicates across all bases
    const globalUsedIds = new Set();

    // Migrate countries
    for (const country of mockData.countries) {
      await Country.create({
        id: country.id,
        name: country.name,
      });

      // Migrate bases
      for (const base of country.bases) {
        await Base.create({
          id: base.id,
          name: base.name,
          location: base.location,
          countryId: country.id,
        });

        // Migrate vehicles
        for (let i = 0; i < base.vehicles.length; i++) {
          const vehicle = base.vehicles[i];
          
          // Handle duplicate IDs by generating new ones
          let vehicleId = vehicle.id;
          let counter = 1;
          while (globalUsedIds.has(vehicleId)) {
            vehicleId = `${vehicle.id}_dup${counter}`;
            counter++;
          }
          globalUsedIds.add(vehicleId);
          
          // Set all components to 0% health (no maintenance performed yet)
          const componentHealth = { engine: 0, suspension: 0, brakes: 0, transmission: 0 };
          const avgHealth = 0; // No maintenance = 0% health

          // Set alert level to high since 0% health requires immediate attention
          let alertLevel = 'high';

          // Determine cargo weight based on vehicle type (from vehiclePhysicsParameters.json payload_kg)
          const cargoWeights = {
            'HMMWV': 3999,  // 1,814 kg payload - TM 9-2320-280-10
            'MRAP': 3651,   // 1,656 kg payload - TM 9-2355-335-23-2
            'JLTV': 5099,   // 2,313 kg payload - TM 9-2320-452-23&P
            'M113': 3818    // 1,732 kg payload - TM 9-2350-261-20-1
          };
          const cargoWeight = cargoWeights[vehicle.type] || 3999;

          // Create vehicle
          const newVehicle = await Vehicle.create({
            id: vehicleId,
            brand: vehicle.brand,
            type: vehicle.type,
            model: vehicle.model,
            health: 0, // Start with 0% health until maintenance is performed
            mileage: vehicle.mileage,
            lastMaintenance: vehicle.lastMaintenance,

            alertLevel: 'high', // High alert for 0% health
            year: vehicle.year,
            cargoWeight: cargoWeight,
            baseId: base.id,
            generalNotes: vehicle.generalNotes || '',
            componentNotes: vehicle.componentNotes || {
              suspension: '',
              brakes: '',
              engine: '',
              transmission: '',
            },
          });

          // Create components with 0% health
          await Component.create({
            vehicleId: vehicleId,
            engine: 0,
            suspension: 0,
            brakes: 0,
            transmission: 0,
          });

          // Skip maintenance history migration - let users add their own maintenance records
        }

        // Migrate failure trends if they exist
        if (base.failureTrends && base.failureTrends.componentFailures) {
          for (let year = 1; year <= 10; year++) {
            const yearKey = `year${year}`;
            const yearData = base.failureTrends.componentFailures[yearKey];
            if (yearData) {
              await FailureTrend.create({
                baseId: base.id,
                year: year,
                engine: yearData.engine || 0,
                suspension: yearData.suspension || 0,
                brakes: yearData.brakes || 0,
                transmission: yearData.transmission || 0,
              });
            }
          }
        }
      }
    }

    console.log('✅ Data migration completed');
    console.log(`📊 Migrated: ${mockData.countries.length} countries, ${mockData.countries.reduce((total, c) => total + c.bases.length, 0)} bases, ${mockData.countries.reduce((total, c) => total + c.bases.reduce((baseTotal, b) => baseTotal + b.vehicles.length, 0), 0)} vehicles`);
    await backfillWearAccumulators();
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    throw error;
  }
}

module.exports = { initializeDatabase };

// Run initialization if called directly
if (require.main === module) {
  initializeDatabase()
    .then(() => {
      console.log('✅ Database initialization complete');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Database initialization failed:', error);
      process.exit(1);
    });
}
