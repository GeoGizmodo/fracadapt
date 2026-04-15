/**
 * Export local database to JSON format for Railway import
 */

const { sequelize, Country, Base, Vehicle, Component, FailureTrend, Mission, MaintenanceRecord } = require('./server/database/models');
const fs = require('fs');

async function exportDatabase() {
  try {
    console.log('📤 Exporting local database...');

    // Fetch all data
    const countries = await Country.findAll({
      include: [{
        model: Base,
        as: 'bases',
        include: [{
          model: Vehicle,
          as: 'vehicles',
          include: [
            { model: Component, as: 'componentDetails' },
            { model: MaintenanceRecord, as: 'maintenanceHistory' }
          ]
        }, {
          model: FailureTrend,
          as: 'failureTrends'
        }]
      }]
    });

    const missions = await Mission.findAll();

    const exportData = {
      countries: countries.map(c => c.toJSON()),
      missions: missions.map(m => m.toJSON()),
      exportDate: new Date().toISOString(),
      totalVehicles: await Vehicle.count(),
      totalBases: await Base.count(),
      totalCountries: await Country.count()
    };

    // Write to file
    fs.writeFileSync('database-export.json', JSON.stringify(exportData, null, 2));

    console.log('✅ Database exported successfully!');
    console.log(`📊 Exported: ${exportData.totalCountries} countries, ${exportData.totalBases} bases, ${exportData.totalVehicles} vehicles`);
    console.log('📁 File: database-export.json');

    process.exit(0);
  } catch (error) {
    console.error('❌ Export failed:', error);
    process.exit(1);
  }
}

exportDatabase();
