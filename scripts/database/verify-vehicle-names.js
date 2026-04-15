/**
 * Verification Script for Vehicle Renaming
 * 
 * Checks that all vehicle IDs follow the military standard format
 * and that all foreign key references are correct
 */

const { sequelize, Vehicle, Component, MaintenanceRecord, Mission, Base } = require('../../server/database/models');

async function verifyVehicleNames() {
  console.log('\n========================================');
  console.log('🔍 VEHICLE NAMING VERIFICATION');
  console.log('========================================\n');
  
  try {
    // Check 1: Verify all vehicles have new format IDs
    console.log('1️⃣  Checking vehicle ID format...');
    const vehicles = await Vehicle.findAll({
      include: [{
        model: Base,
        as: 'base',
        attributes: ['name']
      }]
    });
    
    const militaryFormatRegex = /^[A-Z]{3}-[A-Z0-9]+-\d{3}$/;
    const invalidVehicles = vehicles.filter(v => !militaryFormatRegex.test(v.id));
    
    if (invalidVehicles.length > 0) {
      console.log(`❌ Found ${invalidVehicles.length} vehicles with invalid format:`);
      invalidVehicles.forEach(v => console.log(`   ${v.id}`));
    } else {
      console.log(`✅ All ${vehicles.length} vehicles have correct format\n`);
    }
    
    // Check 2: Verify no orphaned components
    console.log('2️⃣  Checking component references...');
    const components = await Component.findAll();
    const vehicleIds = new Set(vehicles.map(v => v.id));
    const orphanedComponents = components.filter(c => !vehicleIds.has(c.vehicleId));
    
    if (orphanedComponents.length > 0) {
      console.log(`❌ Found ${orphanedComponents.length} orphaned components:`);
      orphanedComponents.forEach(c => console.log(`   vehicleId: ${c.vehicleId}`));
    } else {
      console.log(`✅ All ${components.length} components have valid vehicle references\n`);
    }
    
    // Check 3: Verify no orphaned maintenance records
    console.log('3️⃣  Checking maintenance record references...');
    const maintenanceRecords = await MaintenanceRecord.findAll();
    const orphanedRecords = maintenanceRecords.filter(r => !vehicleIds.has(r.vehicleId));
    
    if (orphanedRecords.length > 0) {
      console.log(`❌ Found ${orphanedRecords.length} orphaned maintenance records:`);
      orphanedRecords.forEach(r => console.log(`   vehicleId: ${r.vehicleId}`));
    } else {
      console.log(`✅ All ${maintenanceRecords.length} maintenance records have valid vehicle references\n`);
    }
    
    // Check 4: Verify mission references
    console.log('4️⃣  Checking mission references...');
    const missions = await Mission.findAll();
    const missionsWithVehicles = missions.filter(m => m.selectedVehicle);
    const invalidMissions = missionsWithVehicles.filter(m => !vehicleIds.has(m.selectedVehicle));
    
    if (invalidMissions.length > 0) {
      console.log(`❌ Found ${invalidMissions.length} missions with invalid vehicle references:`);
      invalidMissions.forEach(m => console.log(`   Mission: ${m.name}, vehicleId: ${m.selectedVehicle}`));
    } else {
      console.log(`✅ All ${missionsWithVehicles.length} missions have valid vehicle references\n`);
    }
    
    // Check 5: Display sample vehicles by base
    console.log('5️⃣  Sample vehicles by base:\n');
    const bases = await Base.findAll({
      include: [{
        model: Vehicle,
        as: 'vehicles',
        limit: 3
      }]
    });
    
    bases.forEach(base => {
      if (base.vehicles.length > 0) {
        console.log(`   ${base.name}:`);
        base.vehicles.forEach(v => {
          console.log(`      ${v.id} - ${v.type} ${v.model}`);
        });
        console.log('');
      }
    });
    
    // Summary
    console.log('========================================');
    if (invalidVehicles.length === 0 && 
        orphanedComponents.length === 0 && 
        orphanedRecords.length === 0 && 
        invalidMissions.length === 0) {
      console.log('✅ VERIFICATION PASSED');
      console.log('========================================\n');
      console.log('All vehicle IDs and references are correct!\n');
    } else {
      console.log('⚠️  VERIFICATION FOUND ISSUES');
      console.log('========================================\n');
      console.log('Please review the issues above.\n');
    }
    
  } catch (error) {
    console.error('❌ Verification failed:', error.message);
    process.exit(1);
  }
}

// Run verification
if (require.main === module) {
  verifyVehicleNames()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { verifyVehicleNames };
