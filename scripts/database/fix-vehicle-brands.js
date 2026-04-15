/**
 * Fix Vehicle Brands
 * Updates test/invalid brands to proper military designations
 */

const { sequelize, Vehicle } = require('../../server/database/models');
const fs = require('fs');
const path = require('path');

/**
 * Create database backup
 */
function createBackup() {
  const dbPath = path.join(__dirname, '../../server/database/fleet.db');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const backupPath = path.join(__dirname, `../../server/database/fleet.db.backup-brands-${timestamp}`);
  
  console.log('📦 Creating database backup...');
  fs.copyFileSync(dbPath, backupPath);
  console.log(`✅ Backup created: ${backupPath}\n`);
  
  return backupPath;
}

/**
 * Main fix function
 */
async function fixVehicleBrands() {
  console.log('\n========================================');
  console.log('🔧 FIX VEHICLE BRANDS');
  console.log('========================================\n');
  
  let backupPath;
  
  try {
    // Create backup
    backupPath = createBackup();
    
    // Fetch all vehicles
    console.log('🔍 Fetching all vehicles...');
    const vehicles = await Vehicle.findAll({
      order: [['id', 'ASC']]
    });
    
    console.log(`📊 Found ${vehicles.length} vehicles\n`);
    
    // Find vehicles with invalid brands
    const invalidBrands = ['Test', 'Test Brand'];
    const vehiclesToFix = vehicles.filter(v => invalidBrands.includes(v.brand));
    
    if (vehiclesToFix.length === 0) {
      console.log('✅ No invalid brands found!\n');
      return;
    }
    
    console.log(`🔍 Found ${vehiclesToFix.length} vehicles with invalid brands:\n`);
    vehiclesToFix.forEach(v => {
      console.log(`  ${v.id} - Brand: "${v.brand}" Type: ${v.type}`);
    });
    
    // Start transaction
    console.log('\n🔄 Fixing brands...\n');
    const transaction = await sequelize.transaction();
    
    try {
      const updates = [];
      
      for (const vehicle of vehiclesToFix) {
        // Set to Prime Mover as default
        const newBrand = 'Prime Mover';
        
        updates.push({
          id: vehicle.id,
          oldBrand: vehicle.brand,
          newBrand: newBrand,
          type: vehicle.type
        });
        
        await vehicle.update(
          { brand: newBrand },
          { transaction }
        );
      }
      
      // Commit transaction
      await transaction.commit();
      
      console.log('✅ Brand fixes complete!\n');
      
      // Display changes
      console.log('📝 Updated Brands:\n');
      console.log('ID                   | Type     | Old Brand        | New Brand');
      console.log('---------------------|----------|------------------|------------------');
      
      updates.forEach(u => {
        console.log(
          `${u.id.padEnd(20)} | ${u.type.padEnd(8)} | ${u.oldBrand.padEnd(16)} | ${u.newBrand}`
        );
      });
      
      console.log(`\n✅ Updated ${updates.length} vehicle brands`);
      
      // Show final distribution
      console.log('\n📋 Final Brand Distribution:');
      const finalVehicles = await Vehicle.findAll();
      const brandCounts = {};
      
      finalVehicles.forEach(v => {
        brandCounts[v.brand] = (brandCounts[v.brand] || 0) + 1;
      });
      
      Object.entries(brandCounts)
        .sort((a, b) => b[1] - a[1])
        .forEach(([brand, count]) => {
          console.log(`  ${count}x ${brand}`);
        });
      
      console.log('\n========================================');
      console.log('✅ BRAND FIXES COMPLETED');
      console.log('========================================\n');
      console.log(`📦 Backup saved at: ${backupPath}`);
      console.log(`🔧 Updated ${updates.length} vehicle brands\n`);
      
    } catch (error) {
      await transaction.rollback();
      console.error('\n❌ Fix failed, rolling back...');
      throw error;
    }
    
  } catch (error) {
    console.error('\n========================================');
    console.error('❌ FIX FAILED');
    console.error('========================================\n');
    console.error('Error:', error.message);
    console.error('\n📦 Database backup available at:', backupPath);
    process.exit(1);
  }
}

// Run fix
if (require.main === module) {
  fixVehicleBrands()
    .then(() => {
      console.log('🎉 All done! Vehicle brands are now fixed.\n');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { fixVehicleBrands };
