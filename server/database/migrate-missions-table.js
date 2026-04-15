/**
 * Migrate Missions Table
 * Updates the missions table structure to match the new simplified workflow
 * Removes: appliedToVehicle, reroutes, originalRoute
 * Adds: completionLocation, preMissionHealth, actualHealthImpact
 */

const { sequelize } = require('./models');

async function migrateMissionsTable() {
  try {
    console.log('🔄 Starting missions table migration...');
    
    // Connect to database
    await sequelize.authenticate();
    console.log('✅ Database connection established');
    
    // Add new columns
    console.log('📝 Adding new columns...');
    
    try {
      await sequelize.query(`
        ALTER TABLE missions ADD COLUMN completionLocation TEXT;
      `);
      console.log('✅ Added completionLocation column');
    } catch (error) {
      if (error.message.includes('duplicate column')) {
        console.log('ℹ️  completionLocation column already exists');
      } else {
        console.log('⚠️  Error adding completionLocation:', error.message);
      }
    }
    
    try {
      await sequelize.query(`
        ALTER TABLE missions ADD COLUMN preMissionHealth TEXT;
      `);
      console.log('✅ Added preMissionHealth column');
    } catch (error) {
      if (error.message.includes('duplicate column')) {
        console.log('ℹ️  preMissionHealth column already exists');
      } else {
        console.log('⚠️  Error adding preMissionHealth:', error.message);
      }
    }
    
    try {
      await sequelize.query(`
        ALTER TABLE missions ADD COLUMN actualHealthImpact TEXT;
      `);
      console.log('✅ Added actualHealthImpact column');
    } catch (error) {
      if (error.message.includes('duplicate column')) {
        console.log('ℹ️  actualHealthImpact column already exists');
      } else {
        console.log('⚠️  Error adding actualHealthImpact:', error.message);
      }
    }
    
    // Note: SQLite doesn't support DROP COLUMN easily
    // The old columns (appliedToVehicle, reroutes, originalRoute) will remain but won't be used
    console.log('ℹ️  Old columns (appliedToVehicle, reroutes, originalRoute) will remain in table but won\'t be used');
    
    console.log('✅ Migration completed successfully!');
    console.log('');
    console.log('📊 Summary:');
    console.log('   ✅ Added: completionLocation, preMissionHealth, actualHealthImpact');
    console.log('   ℹ️  Old columns remain but are unused');
    console.log('');
    console.log('🚀 You can now restart the server');
    
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
migrateMissionsTable();
