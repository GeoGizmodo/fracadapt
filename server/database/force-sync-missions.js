/**
 * Force Sync Missions Table
 * Forces Sequelize to recognize the new column structure
 */

const { sequelize, Mission } = require('./models');

async function forceSyncMissions() {
  try {
    console.log('🔄 Force syncing missions table...');
    
    // Connect to database
    await sequelize.authenticate();
    console.log('✅ Database connection established');
    
    // Force sync the Mission model (this will recreate the table)
    console.log('⚠️  WARNING: This will recreate the missions table!');
    console.log('📊 Checking current missions...');
    
    const count = await Mission.count();
    console.log(`   Found ${count} missions`);
    
    if (count > 0) {
      console.log('');
      console.log('❌ Cannot force sync - missions exist in database');
      console.log('   Please run clear-saved-missions.js first');
      process.exit(1);
    }
    
    console.log('');
    console.log('🔄 Recreating missions table with new structure...');
    await Mission.sync({ force: true });
    
    console.log('✅ Missions table recreated successfully!');
    console.log('');
    console.log('🚀 You can now restart the server');
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Force sync failed:', error);
    process.exit(1);
  }
}

// Run force sync
forceSyncMissions();
