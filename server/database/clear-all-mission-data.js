/**
 * Clear All Mission-Related Data
 * 
 * This script clears:
 * - All saved missions
 * - All mission history from vehicles
 * - All maintenance records
 * 
 * Keeps:
 * - Vehicles (but clears their mission history)
 * - Bases, Countries, Components, FailureTrends
 */

const { Sequelize } = require('sequelize');
const path = require('path');

async function clearAllMissionData() {
  console.log('\n========================================');
  console.log('🗑️  CLEAR ALL MISSION DATA');
  console.log('========================================\n');
  
  const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: path.join(__dirname, 'fleet.db'),
    logging: false
  });

  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established\n');

    // Step 1: Clear all saved missions
    console.log('📊 Step 1: Clearing saved missions...');
    const [missions] = await sequelize.query('SELECT COUNT(*) as count FROM missions');
    const missionCount = missions[0].count;
    
    await sequelize.query('DELETE FROM missions');
    console.log(`✅ Deleted ${missionCount} saved missions\n`);

    // Step 2: Clear mission history from all vehicles
    console.log('📊 Step 2: Clearing mission history from vehicles...');
    const [vehicles] = await sequelize.query(`
      SELECT COUNT(*) as count 
      FROM vehicles 
      WHERE missionHistory IS NOT NULL 
      AND missionHistory != '[]'
    `);
    const vehiclesWithHistory = vehicles[0].count;
    
    await sequelize.query(`
      UPDATE vehicles 
      SET missionHistory = '[]'
      WHERE missionHistory IS NOT NULL
    `);
    console.log(`✅ Cleared mission history from ${vehiclesWithHistory} vehicles\n`);

    // Step 3: Clear all maintenance records
    console.log('📊 Step 3: Clearing maintenance records...');
    const [maintenance] = await sequelize.query('SELECT COUNT(*) as count FROM maintenance_records');
    const maintenanceCount = maintenance[0].count;
    
    await sequelize.query('DELETE FROM maintenance_records');
    console.log(`✅ Deleted ${maintenanceCount} maintenance records\n`);

    // Step 4: Verify clearing
    console.log('📊 Step 4: Verifying data cleared...');
    const [verifyMissions] = await sequelize.query('SELECT COUNT(*) as count FROM missions');
    const [verifyMaintenance] = await sequelize.query('SELECT COUNT(*) as count FROM maintenance_records');
    const [verifyHistory] = await sequelize.query(`
      SELECT COUNT(*) as count 
      FROM vehicles 
      WHERE missionHistory IS NOT NULL 
      AND missionHistory != '[]'
    `);
    
    console.log('📊 Final counts:');
    console.log(`   - Missions: ${verifyMissions[0].count}`);
    console.log(`   - Maintenance records: ${verifyMaintenance[0].count}`);
    console.log(`   - Vehicles with mission history: ${verifyHistory[0].count}`);
    
    if (verifyMissions[0].count === 0 && 
        verifyMaintenance[0].count === 0 && 
        verifyHistory[0].count === 0) {
      console.log('\n✅ All mission data cleared successfully!\n');
    } else {
      console.log('\n⚠️  Warning: Some data may not have been cleared\n');
    }

    console.log('========================================');
    console.log('Summary:');
    console.log(`  - ${missionCount} missions deleted`);
    console.log(`  - ${vehiclesWithHistory} vehicles cleared`);
    console.log(`  - ${maintenanceCount} maintenance records deleted`);
    console.log('========================================\n');

  } catch (error) {
    console.error('❌ Error clearing data:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

// Run if called directly
if (require.main === module) {
  clearAllMissionData()
    .then(() => {
      console.log('✅ Script completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { clearAllMissionData };
