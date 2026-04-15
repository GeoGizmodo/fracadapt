/**
 * Migration: Convert componentHealth from simple numbers to enhanced structure
 * Adds distance tracking and service status to component health
 * 
 * Usage: node server/database/migrations/migrate-component-health-structure.js
 */

const path = require('path');
const { sequelize } = require('../models');
const Vehicle = require('../models/Vehicle')(sequelize);
const terrainService = require('../../services/terrainAnalysisService');

async function migrateComponentHealth() {
  try {
    console.log('🔄 Starting componentHealth structure migration...');
    
    const vehicles = await Vehicle.findAll();
    console.log(`   Found ${vehicles.length} vehicles to migrate`);
    
    let migrated = 0;
    let skipped = 0;
    
    for (const vehicle of vehicles) {
      const componentHealth = vehicle.componentHealth;
      
      // Check if already migrated (has structure)
      if (componentHealth && typeof componentHealth.engine === 'object' && componentHealth.engine.health !== undefined) {
        console.log(`   ⏭️  Vehicle ${vehicle.id} already migrated, skipping`);
        skipped++;
        continue;
      }
      
      // Convert from numbers to objects
      const newComponentHealth = {
        engine: {
          health: typeof componentHealth?.engine === 'number' ? componentHealth.engine : (componentHealth?.engine?.health || 100),
          distanceSinceLastService: 0,
          lastServiceDate: null,
          lastServiceMileage: vehicle.mileage || 0,
          serviceStatus: 'normal',
          serviceLevel: null
        },
        suspension: {
          health: typeof componentHealth?.suspension === 'number' ? componentHealth.suspension : (componentHealth?.suspension?.health || 100),
          distanceSinceLastService: 0,
          lastServiceDate: null,
          lastServiceMileage: vehicle.mileage || 0,
          serviceStatus: 'normal',
          serviceLevel: null
        },
        brakes: {
          health: typeof componentHealth?.brakes === 'number' ? componentHealth.brakes : (componentHealth?.brakes?.health || 100),
          distanceSinceLastService: 0,
          lastServiceDate: null,
          lastServiceMileage: vehicle.mileage || 0,
          serviceStatus: 'normal',
          serviceLevel: null
        },
        transmission: {
          health: typeof componentHealth?.transmission === 'number' ? componentHealth.transmission : (componentHealth?.transmission?.health || 100),
          distanceSinceLastService: 0,
          lastServiceDate: null,
          lastServiceMileage: vehicle.mileage || 0,
          serviceStatus: 'normal',
          serviceLevel: null
        }
      };
      
      // Calculate service status for each component
      for (const [componentName, componentData] of Object.entries(newComponentHealth)) {
        const serviceStatus = terrainService.calculateServiceStatus(
          vehicle.type || 'HMMWV',
          componentName,
          componentData.health,
          componentData.distanceSinceLastService
        );
        componentData.serviceStatus = serviceStatus.serviceStatus;
        componentData.serviceLevel = serviceStatus.serviceLevel;
      }
      
      // Update vehicle
      vehicle.componentHealth = newComponentHealth;
      vehicle.changed('componentHealth', true);
      await vehicle.save();
      
      migrated++;
      console.log(`   ✅ Migrated vehicle ${vehicle.id} (${vehicle.type || 'HMMWV'})`);
    }
    
    console.log(`✅ Migration complete: ${migrated} vehicles migrated, ${skipped} already migrated`);
    
  } catch (error) {
    console.error('❌ Migration error:', error);
    throw error;
  }
}

// Run migration if called directly
if (require.main === module) {
  migrateComponentHealth()
    .then(() => {
      console.log('✅ Migration completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Migration failed:', error);
      process.exit(1);
    });
}

module.exports = migrateComponentHealth;
