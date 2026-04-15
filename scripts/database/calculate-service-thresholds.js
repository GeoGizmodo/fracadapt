/**
 * Calculate Service Due Thresholds Based on Maintenance Intervals and Wear Rates
 * 
 * Logic:
 * 1. Get maintenance interval from technical manuals (e.g., HMMWV transmission: 19,300 km)
 * 2. Get realistic wear rate per 100km (from Report 19)
 * 3. Calculate: At maintenance interval, how much health would be lost?
 * 4. Set service due threshold = 100% - (wear at maintenance interval)
 * 
 * Example:
 * - HMMWV Transmission: 19,300 km maintenance interval
 * - Wear rate: 0.17% per 100km (normal) or 0.33% per 100km (severe)
 * - At 19,300 km: 19,300 / 100 * 0.17% = 32.8% wear
 * - Service due threshold: 100% - 32.8% = 67.2% (round to 67%)
 */

// Maintenance intervals from technical manuals (Report 20)
const maintenanceIntervals = {
  HMMWV: {
    suspension: 10000,  // Semi-annual inspection suggests ~10,000 km
    brakes: 20000,      // Annual inspection suggests ~20,000 km
    engine: 12000,      // Standard oil change intervals (12,000-15,000 km)
    transmission: 19300  // From TM: 12,000 miles (19,300 km)
  },
  MRAP: {
    suspension: 8000,   // More frequent due to heavy-duty operations
    brakes: 15000,      // Annual service kits suggest ~10,000-15,000 km
    engine: 10000,      // Annual service kits suggest ~10,000-15,000 km
    transmission: 15000 // Estimated from annual service intervals
  },
  JLTV: {
    suspension: 12000,   // Modern maintenance systems allow longer intervals
    brakes: 20000,      // Brake fluid: 2-year interval suggests ~20,000-30,000 km
    engine: 15000,      // Modern maintenance systems
    transmission: 20000 // Modern maintenance systems
  },
  M113: {
    suspension: 8000,    // Tracked vehicle - more frequent maintenance
    brakes: 12000,      // Tracked vehicle maintenance
    engine: 15000,      // Engine tune-up at 160,000 km (very long), but regular PMCS more frequent
    transmission: 12000 // Tracked vehicle maintenance
  }
};

// Realistic wear rates per 100km (from Report 19)
// Using moderate conditions (between normal and severe)
const wearRatesPer100km = {
  suspension: 0.75,    // Normal: 0.5%, Severe: 1.0% → Use 0.75% (moderate)
  brakes: 0.375,       // Normal: 0.25%, Severe: 0.5% → Use 0.375% (moderate)
  engine: 1.25,        // Normal: 0.83%, Severe: 1.67% → Use 1.25% (moderate)
  transmission: 0.25   // Normal: 0.17%, Severe: 0.33% → Use 0.25% (moderate)
};

// Calculate service due thresholds
console.log('📊 Calculating Service Due Thresholds Based on Maintenance Intervals\n');
console.log('='.repeat(80));

const calculatedThresholds = {};

for (const [vehicleType, intervals] of Object.entries(maintenanceIntervals)) {
  console.log(`\n🚗 ${vehicleType}`);
  console.log('-'.repeat(80));
  
  calculatedThresholds[vehicleType] = {};
  
  for (const [component, intervalKm] of Object.entries(intervals)) {
    const wearRate = wearRatesPer100km[component];
    const wearAtInterval = (intervalKm / 100) * wearRate;
    const serviceDueHealth = Math.round(100 - wearAtInterval);
    
    // Service required: 1.5× the maintenance interval (more wear)
    const serviceRequiredInterval = intervalKm * 1.5;
    const wearAtRequired = (serviceRequiredInterval / 100) * wearRate;
    const serviceRequiredHealth = Math.round(100 - wearAtRequired);
    
    // Failure risk: 2× the maintenance interval (significant wear)
    const failureRiskHealth = Math.max(30, Math.round(100 - (wearAtInterval * 2)));
    
    calculatedThresholds[vehicleType][component] = {
      serviceDueHealth,
      serviceDueDistance: intervalKm,
      serviceRequiredHealth,
      serviceRequiredDistance: Math.round(serviceRequiredInterval),
      failureRiskHealth
    };
    
    console.log(`\n${component.toUpperCase()}:`);
    console.log(`   Maintenance Interval: ${intervalKm} km`);
    console.log(`   Wear Rate: ${wearRate}% per 100km`);
    console.log(`   Wear at Interval: ${wearAtInterval.toFixed(2)}%`);
    console.log(`   Service Due Health: ${serviceDueHealth}% (at ${intervalKm} km)`);
    console.log(`   Service Required Health: ${serviceRequiredHealth}% (at ${Math.round(serviceRequiredInterval)} km)`);
    console.log(`   Failure Risk Health: ${failureRiskHealth}%`);
  }
}

console.log('\n' + '='.repeat(80));
console.log('\n📋 Calculated Thresholds (JSON):\n');
console.log(JSON.stringify(calculatedThresholds, null, 2));

console.log('\n' + '='.repeat(80));
console.log('\n💡 Comparison: Current vs. Calculated\n');

// Compare with current thresholds
const currentThresholds = require('./server/config/serviceThresholds.json');

for (const vehicleType of Object.keys(calculatedThresholds)) {
  console.log(`\n${vehicleType}:`);
  for (const component of ['suspension', 'brakes', 'engine', 'transmission']) {
    const current = currentThresholds[vehicleType][component];
    const calculated = calculatedThresholds[vehicleType][component];
    
    console.log(`\n  ${component}:`);
    console.log(`    Service Due Health: ${current.serviceDueHealth}% → ${calculated.serviceDueHealth}% (${calculated.serviceDueHealth - current.serviceDueHealth > 0 ? '+' : ''}${calculated.serviceDueHealth - current.serviceDueHealth})`);
    console.log(`    Service Required Health: ${current.serviceRequiredHealth}% → ${calculated.serviceRequiredHealth}% (${calculated.serviceRequiredHealth - current.serviceRequiredHealth > 0 ? '+' : ''}${calculated.serviceRequiredHealth - current.serviceRequiredHealth})`);
  }
}
