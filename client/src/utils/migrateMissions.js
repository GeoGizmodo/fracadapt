/**
 * Migration utility to move missions from localStorage to SQLite database
 * Run this once to migrate existing missions
 */

import { getSavedMissions as getLocalMissions } from './missionStorage';
import { saveMission as saveToDatabase } from './missionStorageAPI';

export const migrateMissionsToDatabase = async () => {
  try {
    console.log('🔄 Starting mission migration from localStorage to database...');
    
    // Get missions from localStorage
    const localMissions = getLocalMissions();
    
    if (localMissions.length === 0) {
      console.log('✅ No missions to migrate');
      return {
        success: true,
        migrated: 0,
        message: 'No missions found in localStorage'
      };
    }
    
    console.log(`📊 Found ${localMissions.length} missions in localStorage`);
    
    // Migrate each mission
    let successCount = 0;
    let failCount = 0;
    const errors = [];
    
    for (const mission of localMissions) {
      try {
        // Remove localStorage-specific fields
        const missionData = { ...mission };
        delete missionData.id; // Let database generate new ID
        
        const result = await saveToDatabase(missionData);
        
        if (result.success) {
          successCount++;
          console.log(`✅ Migrated: ${mission.missionInfo?.name || mission.name}`);
        } else {
          failCount++;
          errors.push({ mission: mission.missionInfo?.name || mission.name, error: result.error });
          console.error(`❌ Failed to migrate: ${mission.missionInfo?.name || mission.name}`, result.error);
        }
      } catch (error) {
        failCount++;
        errors.push({ mission: mission.missionInfo?.name || mission.name, error: error.message });
        console.error(`❌ Error migrating mission:`, error);
      }
    }
    
    console.log(`\n📊 Migration Summary:`);
    console.log(`   ✅ Successful: ${successCount}`);
    console.log(`   ❌ Failed: ${failCount}`);
    console.log(`   📦 Total: ${localMissions.length}`);
    
    if (successCount > 0) {
      console.log(`\n⚠️  IMPORTANT: ${successCount} missions have been migrated to the database.`);
      console.log(`   You can now safely clear localStorage if desired.`);
      console.log(`   The app will automatically use the database going forward.`);
    }
    
    return {
      success: true,
      migrated: successCount,
      failed: failCount,
      total: localMissions.length,
      errors: errors
    };
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Check if migration is needed
 */
export const checkMigrationNeeded = () => {
  try {
    const localMissions = getLocalMissions();
    return localMissions.length > 0;
  } catch (error) {
    return false;
  }
};

/**
 * Clear localStorage missions after successful migration
 * WARNING: This will delete all missions from localStorage
 */
export const clearLocalStorageMissions = () => {
  try {
    const confirmed = window.confirm(
      '⚠️ WARNING: This will permanently delete all missions from localStorage.\n\n' +
      'Make sure you have successfully migrated to the database first!\n\n' +
      'Continue?'
    );
    
    if (confirmed) {
      localStorage.removeItem('fracadapt_saved_missions');
      console.log('✅ localStorage missions cleared');
      return { success: true };
    }
    
    return { success: false, message: 'Cancelled by user' };
  } catch (error) {
    console.error('Failed to clear localStorage:', error);
    return { success: false, error: error.message };
  }
};
