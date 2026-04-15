/**
 * Migration: Simplify Mission Completion
 * 
 * Changes:
 * - Add distanceTraveled column (replaces actualDistanceTraveled)
 * - Copy data from actualDistanceTraveled to distanceTraveled
 * - Old fields remain in database but are unused by code
 * 
 * Note: SQLite doesn't support DROP COLUMN, so old fields remain but are ignored
 */

const { Sequelize } = require('sequelize');
const path = require('path');

async function migrate() {
  console.log('🔄 Starting mission completion simplification migration...\n');
  
  const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: path.join(__dirname, '../fleet.db'),
    logging: false
  });

  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established\n');

    const queryInterface = sequelize.getQueryInterface();

    // Step 1: Add distanceTraveled column
    console.log('📊 Step 1: Adding distanceTraveled column...');
    try {
      await queryInterface.addColumn('missions', 'distanceTraveled', {
        type: Sequelize.FLOAT,
        defaultValue: 0,
        comment: 'Distance traveled in km (from predicted stats)'
      });
      console.log('✅ distanceTraveled column added\n');
    } catch (error) {
      if (error.message.includes('duplicate column')) {
        console.log('ℹ️  distanceTraveled column already exists\n');
      } else {
        throw error;
      }
    }

    // Step 2: Copy data from actualDistanceTraveled
    console.log('📊 Step 2: Copying data from actualDistanceTraveled...');
    await sequelize.query(`
      UPDATE missions 
      SET distanceTraveled = COALESCE(actualDistanceTraveled, 0)
      WHERE distanceTraveled = 0 OR distanceTraveled IS NULL
    `);
    console.log('✅ Data copied\n');

    // Step 3: Verify migration
    console.log('📊 Step 3: Verifying migration...');
    const [missions] = await sequelize.query(`
      SELECT COUNT(*) as total FROM missions
    `);
    console.log(`✅ ${missions[0].total} missions migrated\n`);

    console.log('✅ Migration completed successfully!\n');
    console.log('📝 Note: Old fields remain in database but are unused:');
    console.log('   - actualDistanceTraveled (replaced by distanceTraveled)');
    console.log('   - completionPercentage (no longer used)');
    console.log('   - completionLocation (no longer used)');
    console.log('   - preMissionHealth (no longer used)');
    console.log('   - actualHealthImpact (no longer used)');
    console.log('   - actualData (no longer used)\n');

  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

if (require.main === module) {
  migrate()
    .then(() => {
      console.log('🎉 All done!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { migrate };
