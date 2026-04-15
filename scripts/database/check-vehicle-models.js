/**
 * Check Current Vehicle Models
 * Lists all vehicles with their current model names
 */

const { Vehicle, Base } = require('../../server/database/models');

async function checkVehicleModels() {
  console.log('\n========================================');
  console.log('🚗 CURRENT VEHICLE MODELS');
  console.log('========================================\n');
  
  try {
    const vehicles = await Vehicle.findAll({
      include: [{
        model: Base,
        as: 'base',
        attributes: ['name']
      }],
      order: [['id', 'ASC']]
    });
    
    console.log('ID                   | Type     | Brand            | Model                          | Base');
    console.log('---------------------|----------|------------------|--------------------------------|---------------------------');
    
    vehicles.forEach(v => {
      console.log(
        `${v.id.padEnd(20)} | ${v.type.padEnd(8)} | ${v.brand.padEnd(16)} | ${v.model.padEnd(30)} | ${v.base.name}`
      );
    });
    
    console.log(`\n📊 Total vehicles: ${vehicles.length}\n`);
    
    // Group by model to see duplicates
    const modelCounts = {};
    vehicles.forEach(v => {
      modelCounts[v.model] = (modelCounts[v.model] || 0) + 1;
    });
    
    console.log('📋 Model Distribution:');
    Object.entries(modelCounts)
      .sort((a, b) => b[1] - a[1])
      .forEach(([model, count]) => {
        console.log(`  ${count}x ${model}`);
      });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  checkVehicleModels()
    .then(() => process.exit(0))
    .catch(error => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

module.exports = { checkVehicleModels };
