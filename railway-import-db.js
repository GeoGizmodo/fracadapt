/**
 * Railway Database Import Script
 * Downloads database from S3 and imports it to Railway
 * Run on Railway: node railway-import-db.js
 */

const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { sequelize, Country, Base, Vehicle, Component, FailureTrend, Mission, MaintenanceRecord } = require('./server/database/models');
const fs = require('fs');
const path = require('path');

const S3_BUCKET = 'fracadapt-ml-models-alexza';
const S3_KEY = 'database-export.json';
const S3_REGION = 'us-west-2';
const TEMP_FILE = path.join(__dirname, 'temp-export.json');

async function downloadFromS3() {
  console.log('📥 Downloading database export from S3...');
  
  const client = new S3Client({
    region: S3_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
  });

  const command = new GetObjectCommand({
    Bucket: S3_BUCKET,
    Key: S3_KEY
  });

  const response = await client.send(command);
  const stream = response.Body;
  const file = fs.createWriteStream(TEMP_FILE);

  await new Promise((resolve, reject) => {
    stream.pipe(file);
    file.on('finish', resolve);
    file.on('error', reject);
    stream.on('error', reject);
  });

  console.log('✅ Download complete');
  return TEMP_FILE;
}

async function importDatabase(filename) {
  console.log(`📥 Importing database from ${filename}...`);
  
  const data = JSON.parse(fs.readFileSync(filename, 'utf8'));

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

  console.log('✅ Database import completed successfully!');
  console.log(`📊 Imported: ${data.totalCountries} countries, ${data.totalBases} bases, ${data.totalVehicles} vehicles`);
}

async function main() {
  try {
    // Check if AWS credentials are available
    if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
      console.error('❌ AWS credentials not found');
      process.exit(1);
    }

    // Download from S3
    const filename = await downloadFromS3();

    // Import to database
    await importDatabase(filename);

    // Cleanup
    fs.unlinkSync(filename);
    console.log('🧹 Cleaned up temporary files');

    process.exit(0);
  } catch (error) {
    console.error('❌ Import failed:', error);
    process.exit(1);
  }
}

main();
