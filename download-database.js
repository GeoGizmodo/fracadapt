/**
 * Download database from S3 on Railway startup
 * Downloads JSON export from S3 and imports it to SQLite database
 * This runs before the server starts to ensure data is available
 * Uses AWS credentials from environment variables
 */

const fs = require('fs');
const path = require('path');

const S3_BUCKET = process.env.S3_BUCKET || 'fracadapt-ml-models-alexza';
const S3_JSON_KEY = 'database-export.json'; // JSON export file
const S3_DB_KEY = process.env.S3_DATABASE_KEY || 'fleet.db'; // SQLite file (fallback)
// CRITICAL: Bucket is in us-west-2, do NOT use AWS_REGION env var (may be wrong)
const S3_REGION = 'us-west-2';
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'server/database/fleet.db');
const JSON_PATH = path.join(__dirname, 'temp-database-export.json');

async function downloadAndImportDatabase() {
  // Check if database already exists and has data
  if (fs.existsSync(DB_PATH)) {
    const stats = fs.statSync(DB_PATH);
    if (stats.size > 1000000) { // If > 1MB, assume it has data
      console.log('✅ Database already exists with data, skipping download');
      return;
    }
  }

  // Check if AWS credentials are available
  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    console.log('⚠️  AWS credentials not found, skipping database download');
    console.log('   Server will start with empty database');
    return;
  }

  console.log('📥 Downloading database JSON from S3...');
  console.log(`   Bucket: ${S3_BUCKET}`);
  console.log(`   Key: ${S3_JSON_KEY}`);

  try {
    // Use AWS SDK v3
    const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
    
    const client = new S3Client({
      region: S3_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
      },
      forcePathStyle: false,
      useAccelerateEndpoint: false
    });

    // Download JSON export
    const command = new GetObjectCommand({
      Bucket: S3_BUCKET,
      Key: S3_JSON_KEY
    });

    const response = await client.send(command);
    const stream = response.Body;
    const file = fs.createWriteStream(JSON_PATH);

    let downloadedSize = 0;
    const totalSize = response.ContentLength;

    stream.on('data', (chunk) => {
      downloadedSize += chunk.length;
      const percent = ((downloadedSize / totalSize) * 100).toFixed(1);
      process.stdout.write(`\r   Progress: ${percent}% (${(downloadedSize / 1024 / 1024).toFixed(2)} MB)`);
    });

    await new Promise((resolve, reject) => {
      stream.pipe(file);
      file.on('finish', resolve);
      file.on('error', reject);
      stream.on('error', reject);
    });

    console.log('\n✅ JSON download complete');

    // Now import the JSON to database
    await importJsonToDatabase(JSON_PATH);

    // Cleanup
    fs.unlinkSync(JSON_PATH);
    console.log('🧹 Cleaned up temporary files');

  } catch (error) {
    console.error('❌ Database download/import failed:', error.message);
    console.log('⚠️  Server will start with empty database');
    // Don't throw - allow server to start with empty DB
  }
}

async function importJsonToDatabase(jsonPath) {
  console.log('📥 Importing JSON to database...');
  
  const { sequelize, Country, Base, Vehicle, Component, FailureTrend, Mission, MaintenanceRecord } = require('./server/database/models');
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

  // Sync database
  await sequelize.sync({ force: false });
  console.log('✅ Database tables ready');

  // Clear existing data
  console.log('🗑️  Clearing existing data...');
  await MaintenanceRecord.destroy({ where: {}, truncate: true });
  await Component.destroy({ where: {}, truncate: true });
  await Vehicle.destroy({ where: {}, truncate: true });
  await FailureTrend.destroy({ where: {}, truncate: true });
  await Mission.destroy({ where: {}, truncate: true });
  await Base.destroy({ where: {}, truncate: true });
  await Country.destroy({ where: {}, truncate: true });

  // Import countries and their nested data
  for (const countryData of data.countries) {
    const country = await Country.create({
      id: countryData.id,
      name: countryData.name
    });

    // Import bases
    for (const baseData of countryData.bases) {
      const base = await Base.create({
        id: baseData.id,
        name: baseData.name,
        location: baseData.location,
        countryId: country.id
      });

      // Import vehicles
      for (const vehicleData of baseData.vehicles) {
        const vehicle = await Vehicle.create({
          id: vehicleData.id,
          brand: vehicleData.brand,
          type: vehicleData.type,
          model: vehicleData.model,
          health: vehicleData.health,
          mileage: vehicleData.mileage,
          lastMaintenance: vehicleData.lastMaintenance,
          alertLevel: vehicleData.alertLevel,
          year: vehicleData.year,
          cargoWeight: vehicleData.cargoWeight,
          baseId: base.id,
          generalNotes: vehicleData.generalNotes || '',
          componentNotes: vehicleData.componentNotes || {},
          missionHistory: vehicleData.missionHistory || '[]'
        });

        // Import component details
        if (vehicleData.componentDetails) {
          await Component.create({
            vehicleId: vehicle.id,
            engine: vehicleData.componentDetails.engine,
            suspension: vehicleData.componentDetails.suspension,
            brakes: vehicleData.componentDetails.brakes,
            transmission: vehicleData.componentDetails.transmission
          });
        }

        // Import maintenance history
        if (vehicleData.maintenanceHistory && vehicleData.maintenanceHistory.length > 0) {
          for (const maintenanceData of vehicleData.maintenanceHistory) {
            await MaintenanceRecord.create({
              vehicleId: vehicle.id,
              date: maintenanceData.date,
              details: maintenanceData.details,
              technicianName: maintenanceData.technicianName || 'Unknown',
              mileageAtMaintenance: maintenanceData.mileageAtMaintenance || maintenanceData.mileage || 0,
              engineHealth: maintenanceData.engineHealth,
              suspensionHealth: maintenanceData.suspensionHealth,
              brakesHealth: maintenanceData.brakesHealth,
              transmissionHealth: maintenanceData.transmissionHealth,
              componentDetails: maintenanceData.componentDetails
            });
          }
        }
      }

      // Import failure trends
      if (baseData.failureTrends) {
        for (const trendData of baseData.failureTrends) {
          await FailureTrend.create({
            baseId: base.id,
            year: trendData.year,
            engine: trendData.engine,
            suspension: trendData.suspension,
            brakes: trendData.brakes,
            transmission: trendData.transmission
          });
        }
      }
    }
  }

  // Import missions
  if (data.missions && data.missions.length > 0) {
    for (const missionData of data.missions) {
      await Mission.create({
        id: missionData.id,
        name: missionData.name,
        route: missionData.route,
        locationData: missionData.locationData || '{}',
        analysisData: missionData.analysisData || missionData.terrainAnalysis || '{}',
        summary: missionData.summary || '',
        vehicleId: missionData.vehicleId,
        status: missionData.status,
        additionalCargoWeight: missionData.additionalCargoWeight || 0
      });
    }
  }

  console.log('✅ Database import completed!');
  console.log(`📊 Imported: ${data.totalCountries} countries, ${data.totalBases} bases, ${data.totalVehicles} vehicles`);
}

// Run if called directly
if (require.main === module) {
  downloadAndImportDatabase()
    .then(() => {
      console.log('💡 Database ready for server startup');
      process.exit(0);
    })
    .catch((error) => {
      console.error('❌ Database setup failed:', error.message);
      console.log('⚠️  Server will start with empty database');
      process.exit(0); // Don't fail the deployment
    });
}

module.exports = { downloadAndImportDatabase };
