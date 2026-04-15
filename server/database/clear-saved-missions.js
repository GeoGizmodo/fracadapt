/**
 * Clear Saved Missions Script
 * Removes all saved mission plans from the database
 * Useful after model changes or for testing
 */

const { sequelize, Mission } = require('./models');

async function clearSavedMissions() {
  try {
    console.log('🗑️  Starting to clear saved missions...');
    
    // Connect to database
    await sequelize.authenticate();
    console.log('✅ Database connection established');
    
    // Count missions before deletion
    const countBefore = await Mission.count();
    console.log(`📊 Found ${countBefore} saved missions`);
    
    if (countBefore === 0) {
      console.log('ℹ️  No missions to delete');
      process.exit(0);
    }
    
    // Delete all missions
    const deleted = await Mission.destroy({
      where: {},
      truncate: true
    });
    
    console.log(`✅ Successfully deleted ${deleted} missions`);
    
    // Verify deletion
    const countAfter = await Mission.count();
    console.log(`📊 Missions remaining: ${countAfter}`);
    
    if (countAfter === 0) {
      console.log('✅ All saved missions cleared successfully!');
    } else {
      console.log('⚠️  Warning: Some missions may still remain');
    }
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Error clearing saved missions:', error);
    process.exit(1);
  }
}

// Run the script
clearSavedMissions();
