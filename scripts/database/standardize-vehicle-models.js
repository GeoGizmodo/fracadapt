/**
 * Standardize Vehicle Models
 * Updates all vehicle models to proper military designations
 */

const { sequelize, Vehicle } = require('../../server/database/models');
const fs = require('fs');
const path = require('path');

// Standard military model names by vehicle type
const STANDARD_MODELS = {
  'MRAP': {
    'Prime Mover': 'M-ATV',           // MRAP All-Terrain Vehicle
    'Armament Carrier': 'MaxxPro'     // MRAP MaxxPro
  },
  'HMMWV': {
    'Prime Mover': 'M1151',           // Up-Armored HMMWV
    'Armament Carrier': 'M1114',      // Armored HMMWV
    'Test': 'M1151',                  // Default for test vehicles
    'Test Brand': 'M1151'             // Default for test vehicles
  },
  'JLTV': {
    'Prime Mover': 'L-ATV',           // Light Combat Tactical All-Terrain Vehicle
    'Armament Carrier': 'L-ATV'
  },
  'M113': {
    'Prime Mover': 'M113A3',          // Armored Personnel Carrier
    'Armament Carrier': 'M113A3'
  }
};

/**
 * Get standard model name based on type and brand
 */
function getStandardModel(type, brand) {
  if (STANDARD_MODELS[type] && STANDARD_MODELS[type][brand]) {
    return STANDARD_MODELS[type][brand];
  }
  
  // Fallback defaults by type
  const defaults = {
    'MRAP': 'M-ATV',
    'HMMWV': 'M1151',
    'JLTV': 'L-ATV',
    'M113': 'M113A3'
  };
  
  return defaults[type] || type;
}

/**
 * Create database backup
 */
function createBackup() {
  const dbPath = path.join(__dirname, '../../server/database/fleet.db');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const backupPath = path.join(__dirname, `../../server/database/fleet.db.backup-models-${timestamp}`);
  
  console.log('📦 Creating database backup...');
  fs.copyFileSync(dbPath, backupPath);
  console.log(`✅ Backup created: ${backupPath}\n`);
  
  return backupPath;
}

/**
 * Main standardization function
 */
async function standardizeVehicleModels() {
  console.log('\n========================================');
  console.log('🔧 VEHICLE MODEL STANDARDIZATION');
  console.log('========================================\n');
  
  let backupPath;
  
  try {
    // Create backup
    backupPath = createBackup();
    
    // Fetch all vehicles
    console.log('🔍 Fetching all vehicles...');
    const vehicles = await Vehicle.findAll({
      order: [['id', 'ASC']]
    });
    
    console.log(`📊 Found ${vehicles.length} vehicles\n`);
    
    // Start transaction
    console.log('🔄 Starting model standardization...\n');
    const transaction = await sequelize.transaction();
    
    try {
      const updates = [];
      
      for (const vehicle of vehicles) {
        const standardModel = getStandardModel(vehicle.type, vehicle.brand);
        
        if (vehicle.model !== standardModel) {
          updates.push({
            id: vehicle.id,
            oldModel: vehicle.model,
            newModel: standardModel,
            type: vehicle.type,
            brand: vehicle.brand
          });
          
          await vehicle.update(
            { model: standardModel },
            { transaction }
          );
        }
      }
      
      // Commit transaction
      await transaction.commit();
      
      console.log('✅ Standardization complete!\n');
      
      // Display changes
      if (updates.length > 0) {
        console.log('📝 Updated Models:\n');
        console.log('ID                   | Type     | Old Model                      | New Model');
        console.log('---------------------|----------|--------------------------------|----------');
        
        updates.forEach(u => {
          console.log(
            `${u.id.padEnd(20)} | ${u.type.padEnd(8)} | ${u.oldModel.padEnd(30)} | ${u.newModel}`
          );
        });
        
        console.log(`\n✅ Updated ${updates.length} vehicle models`);
      } else {
        console.log('ℹ️  All models already standardized');
      }
      
      // Show final distribution
      console.log('\n📋 Final Model Distribution:');
      const finalVehicles = await Vehicle.findAll();
      const modelCounts = {};
      
      finalVehicles.forEach(v => {
        const key = `${v.type} - ${v.model}`;
        modelCounts[key] = (modelCounts[key] || 0) + 1;
      });
      
      Object.entries(modelCounts)
        .sort((a, b) => b[1] - a[1])
        .forEach(([model, count]) => {
          console.log(`  ${count}x ${model}`);
        });
      
      console.log('\n========================================');
      console.log('✅ STANDARDIZATION COMPLETED');
      console.log('========================================\n');
      console.log(`📦 Backup saved at: ${backupPath}`);
      console.log(`🔧 Updated ${updates.length} vehicle models\n`);
      
    } catch (error) {
      await transaction.rollback();
      console.error('\n❌ Standardization failed, rolling back...');
      throw error;
    }
    
  } catch (error) {
    console.error('\n========================================');
    console.error('❌ STANDARDIZATION FAILED');
    console.error('========================================\n');
    console.error('Error:', error.message);
    console.error('\n📦 Database backup available at:', backupPath);
    process.exit(1);
  }
}

// Run standardization
if (require.main === module) {
  standardizeVehicleModels()
    .then(() => {
      console.log('🎉 All done! Vehicle models are now standardized.\n');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { standardizeVehicleModels };
