/**
 * Vehicle Renaming Migration Script
 * 
 * Renames all vehicles to Military Standard format: [BASE_CODE]-[TYPE]-[NUMBER]
 * Example: BAG-MRAP-001, KAN-HMMWV-023, BAG-JLTV-007
 * 
 * This script:
 * 1. Creates a backup of the database
 * 2. Generates new IDs for all vehicles
 * 3. Updates all foreign key references (components, maintenance records, missions)
 * 4. Uses transactions for safe rollback on error
 */

const { sequelize, Vehicle, Component, MaintenanceRecord, Mission, Base } = require('../../server/database/models');
const fs = require('fs');
const path = require('path');

// Base code mapping for cleaner IDs
const BASE_CODE_MAP = {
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

// Type code mapping
const TYPE_CODE_MAP = {
  'MRAP': 'MRAP',
  'HMMWV': 'HMMWV',
  'JLTV': 'JLTV',
  'M113': 'M113',
};

/**
 * Generate new vehicle ID in military standard format
 */
function generateNewVehicleId(vehicle, baseCode, counter) {
  const typeCode = TYPE_CODE_MAP[vehicle.type] || vehicle.type;
  const number = String(counter).padStart(3, '0');
  return `${baseCode}-${typeCode}-${number}`;
}

/**
 * Create database backup
 */
async function createBackup() {
  const dbPath = path.join(__dirname, '../../server/database/fleet.db');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const backupPath = path.join(__dirname, `../../server/database/fleet.db.backup-${timestamp}`);
  
  console.log('📦 Creating database backup...');
  fs.copyFileSync(dbPath, backupPath);
  console.log(`✅ Backup created: ${backupPath}`);
  
  return backupPath;
}

/**
 * Main migration function
 */
async function migrateVehicleNames() {
  console.log('\n========================================');
  console.log('🚗 VEHICLE RENAMING MIGRATION');
  console.log('========================================\n');
  
  let backupPath;
  
  try {
    // Step 1: Create backup
    backupPath = await createBackup();
    
    // Step 2: Fetch all vehicles with their base information
    console.log('🔍 Fetching all vehicles...');
    const vehicles = await Vehicle.findAll({
      include: [{
        model: Base,
        as: 'base',
        attributes: ['id', 'name']
      }],
      order: [['baseId', 'ASC'], ['type', 'ASC']]
    });
    
    console.log(`📊 Found ${vehicles.length} vehicles to rename\n`);
    
    // Step 3: Generate ID mapping
    console.log('🔄 Generating new vehicle IDs...');
    const idMapping = {};
    const counters = {}; // Track counters per base-type combination
    
    for (const vehicle of vehicles) {
      const baseId = vehicle.baseId.toLowerCase();
      const baseCode = BASE_CODE_MAP[baseId] || baseId.toUpperCase().slice(0, 3);
      const key = `${baseCode}-${vehicle.type}`;
      
      // Initialize counter for this base-type combination
      if (!counters[key]) {
        counters[key] = 1;
      }
      
      // Generate new ID
      const newId = generateNewVehicleId(vehicle, baseCode, counters[key]);
      idMapping[vehicle.id] = newId;
      
      console.log(`  ${vehicle.id.padEnd(20)} → ${newId}`);
      counters[key]++;
    }
    
    console.log(`\n✅ Generated ${Object.keys(idMapping).length} new IDs\n`);
    
    // Step 4: Disable foreign key constraints temporarily
    console.log('🔄 Starting database migration...\n');
    console.log('⚙️  Disabling foreign key constraints...');
    await sequelize.query('PRAGMA foreign_keys = OFF');
    
    const transaction = await sequelize.transaction();
    
    try {
      // Step 4a: Update missions table (selectedVehicle field - no FK constraint)
      console.log('📝 Updating missions...');
      const missions = await Mission.findAll({ transaction });
      let missionUpdateCount = 0;
      
      for (const mission of missions) {
        if (mission.selectedVehicle && idMapping[mission.selectedVehicle]) {
          await mission.update(
            { selectedVehicle: idMapping[mission.selectedVehicle] },
            { transaction }
          );
          missionUpdateCount++;
        }
      }
      console.log(`✅ Updated ${missionUpdateCount} missions\n`);
      
      // Step 4b: Update vehicles table FIRST (before child tables)
      console.log('� Updating vehicle IDs...');
      
      // Create a temporary mapping table
      await sequelize.query(
        `CREATE TEMPORARY TABLE vehicle_id_mapping (old_id TEXT, new_id TEXT)`,
        { transaction }
      );
      
      // Insert all mappings
      for (const [oldId, newId] of Object.entries(idMapping)) {
        await sequelize.query(
          `INSERT INTO vehicle_id_mapping (old_id, new_id) VALUES (:oldId, :newId)`,
          {
            replacements: { oldId, newId },
            transaction
          }
        );
      }
      
      // Update vehicle IDs using the mapping
      for (const [oldId, newId] of Object.entries(idMapping)) {
        await sequelize.query(
          `UPDATE vehicles SET id = :newId WHERE id = :oldId`,
          {
            replacements: { oldId, newId },
            transaction
          }
        );
      }
      console.log(`✅ Updated ${Object.keys(idMapping).length} vehicle IDs\n`);
      
      // Step 4c: Update components table
      console.log('� Updating components...');
      let componentUpdateCount = 0;
      
      for (const [oldId, newId] of Object.entries(idMapping)) {
        const result = await sequelize.query(
          `UPDATE components SET vehicleId = :newId WHERE vehicleId = :oldId`,
          {
            replacements: { oldId, newId },
            transaction
          }
        );
        if (result[0].changes > 0) componentUpdateCount++;
      }
      console.log(`✅ Updated ${componentUpdateCount} components\n`);
      
      // Step 4d: Update maintenance records table
      console.log('🛠️  Updating maintenance records...');
      let maintenanceUpdateCount = 0;
      
      for (const [oldId, newId] of Object.entries(idMapping)) {
        const result = await sequelize.query(
          `UPDATE maintenance_records SET vehicleId = :newId WHERE vehicleId = :oldId`,
          {
            replacements: { oldId, newId },
            transaction
          }
        );
        if (result[0].changes > 0) maintenanceUpdateCount++;
      }
      console.log(`✅ Updated ${maintenanceUpdateCount} maintenance records\n`);
      
      // Step 5: Commit transaction
      await transaction.commit();
      console.log('✅ Transaction committed successfully\n');
      
      // Step 6: Re-enable foreign key constraints
      console.log('⚙️  Re-enabling foreign key constraints...');
      await sequelize.query('PRAGMA foreign_keys = ON');
      console.log('✅ Foreign key constraints re-enabled\n');
      
      // Step 6: Verify migration
      console.log('🔍 Verifying migration...');
      const updatedVehicles = await Vehicle.findAll({
        include: [{
          model: Base,
          as: 'base',
          attributes: ['name']
        }],
        limit: 10
      });
      
      console.log('\n📊 Sample of renamed vehicles:');
      updatedVehicles.forEach(v => {
        console.log(`  ${v.id} - ${v.type} at ${v.base.name}`);
      });
      
      console.log('\n========================================');
      console.log('✅ MIGRATION COMPLETED SUCCESSFULLY');
      console.log('========================================\n');
      console.log(`📦 Backup saved at: ${backupPath}`);
      console.log(`🚗 Renamed ${Object.keys(idMapping).length} vehicles`);
      console.log(`📝 Updated ${missionUpdateCount} missions`);
      console.log(`🔧 Updated ${componentUpdateCount} components`);
      console.log(`🛠️  Updated ${maintenanceUpdateCount} maintenance records\n`);
      
    } catch (error) {
      // Rollback on error
      await transaction.rollback();
      await sequelize.query('PRAGMA foreign_keys = ON'); // Re-enable FK constraints
      console.error('\n❌ Migration failed, rolling back...');
      throw error;
    }
    
  } catch (error) {
    console.error('\n========================================');
    console.error('❌ MIGRATION FAILED');
    console.error('========================================\n');
    console.error('Error:', error.message);
    console.error('\n📦 Database backup available at:', backupPath);
    console.error('💡 You can restore from backup if needed\n');
    process.exit(1);
  }
}

// Run migration
if (require.main === module) {
  migrateVehicleNames()
    .then(() => {
      console.log('🎉 All done! Your vehicles now use military standard naming.\n');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { migrateVehicleNames };
