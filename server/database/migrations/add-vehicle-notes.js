const { sequelize } = require('../models');

async function addVehicleNotesColumns() {
  try {
    console.log('🔄 Adding generalNotes and componentNotes columns to vehicles table...');
    
    // Add generalNotes column
    await sequelize.query(`
      ALTER TABLE vehicles 
      ADD COLUMN generalNotes TEXT;
    `);
    
    // Add componentNotes column
    await sequelize.query(`
      ALTER TABLE vehicles 
      ADD COLUMN componentNotes TEXT;
    `);
    
    // Set default componentNotes for existing vehicles
    await sequelize.query(`
      UPDATE vehicles 
      SET componentNotes = '{"suspension":"","brakes":"","engine":"","transmission":""}' 
      WHERE componentNotes IS NULL;
    `);
    
    console.log('✅ Successfully added vehicle notes columns');
    
  } catch (error) {
    console.error('❌ Error adding vehicle notes columns:', error);
    throw error;
  }
}

module.exports = { addVehicleNotesColumns };

// Run migration if this file is executed directly
if (require.main === module) {
  addVehicleNotesColumns()
    .then(() => {
      console.log('Migration completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Migration failed:', error);
      process.exit(1);
    });
}