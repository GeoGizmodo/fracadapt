/**
 * Migration: Add Wear Accumulators to Component Health
 * 
 * Adds new fields to existing vehicles' componentHealth:
 * - wearSinceService: Tracks wear since last maintenance (resets on service)
 * - lifetimeWear: Tracks total wear from component birth (never resets)
 * - totalDistanceTraveled: Tracks total km traveled by component
 * - componentBirthDate: When component was installed/replaced
 * - componentBirthMileage: Vehicle mileage when component installed
 * 
 * Run: node server/database/migrations/add-wear-accumulators.js
 */

const { Vehicle } = require('../models');

async function migrateWearAccumulators() {
    console.log('========================================');
    console.log('MIGRATION: Add Wear Accumulators');
    console.log('========================================\n');
    
    try {
        // Get all vehicles
        const vehicles = await Vehicle.findAll();
        console.log(`📊 Found ${vehicles.length} vehicles to migrate\n`);
        
        let migratedCount = 0;
        let skippedCount = 0;
        
        for (const vehicle of vehicles) {
            let componentHealth = vehicle.componentHealth || {};
            let updated = false;
            
            // Parse componentHealth if it's a string (handle double-stringification)
            if (typeof componentHealth === 'string') {
                try {
                    componentHealth = JSON.parse(componentHealth);
                    // Handle double-stringification
                    if (typeof componentHealth === 'string') {
                        componentHealth = JSON.parse(componentHealth);
                    }
                } catch (e) {
                    console.log(`⚠️  Vehicle ${vehicle.id}: Failed to parse componentHealth, skipping`);
                    skippedCount++;
                    continue;
                }
            }
            
            // Check if vehicle has componentHealth
            if (!componentHealth || Object.keys(componentHealth).length === 0) {
                console.log(`⚠️  Vehicle ${vehicle.id}: No componentHealth, skipping`);
                skippedCount++;
                continue;
            }
            
            console.log(`🔄 Migrating vehicle ${vehicle.id} (${vehicle.type})...`);
            
            for (const [componentName, componentData] of Object.entries(componentHealth)) {
                // Skip if not an object (old format or invalid)
                if (typeof componentData !== 'object' || componentData === null) {
                    console.log(`   ⚠️  ${componentName}: Not an object, converting...`);
                    // Convert old format (number) to new format
                    const health = typeof componentData === 'number' ? componentData : 100;
                    componentHealth[componentName] = {
                        health: health,
                        distanceSinceLastService: 0,
                        lastServiceDate: vehicle.lastMaintenance || vehicle.createdAt || new Date(),
                        lastServiceMileage: vehicle.mileage || 0,
                        serviceStatus: 'normal',
                        serviceLevel: null,
                        wearSinceService: 0,
                        lifetimeWear: 0,
                        totalDistanceTraveled: (vehicle.mileage || 0) * 1.60934, // Convert miles to km
                        componentBirthDate: vehicle.createdAt || new Date(),
                        componentBirthMileage: 0
                    };
                    updated = true;
                    continue;
                }
                
                // Add new fields if missing
                let componentUpdated = false;
                
                if (componentData.wearSinceService === undefined) {
                    componentData.wearSinceService = 0;
                    componentUpdated = true;
                }
                
                if (componentData.lifetimeWear === undefined) {
                    componentData.lifetimeWear = 0;
                    componentUpdated = true;
                }
                
                if (componentData.totalDistanceTraveled === undefined) {
                    // Estimate from vehicle mileage (convert miles to km)
                    componentData.totalDistanceTraveled = (vehicle.mileage || 0) * 1.60934;
                    componentUpdated = true;
                }
                
                if (componentData.componentBirthDate === undefined) {
                    componentData.componentBirthDate = vehicle.createdAt || new Date();
                    componentUpdated = true;
                }
                
                if (componentData.componentBirthMileage === undefined) {
                    componentData.componentBirthMileage = 0; // Unknown for existing vehicles
                    componentUpdated = true;
                }
                
                if (componentUpdated) {
                    console.log(`   ✅ ${componentName}: Added new fields`);
                    updated = true;
                }
            }
            
            if (updated) {
                // Mark field as changed for Sequelize
                vehicle.changed('componentHealth', true);
                vehicle.componentHealth = componentHealth;
                await vehicle.save();
                
                console.log(`   💾 Saved vehicle ${vehicle.id}\n`);
                migratedCount++;
            } else {
                console.log(`   ⏭️  Already migrated, skipping\n`);
                skippedCount++;
            }
        }
        
        console.log('========================================');
        console.log('MIGRATION COMPLETE');
        console.log('========================================');
        console.log(`✅ Migrated: ${migratedCount} vehicles`);
        console.log(`⏭️  Skipped: ${skippedCount} vehicles (already migrated)`);
        console.log(`📊 Total: ${vehicles.length} vehicles\n`);
        
        // Verify migration by checking a sample vehicle
        if (vehicles.length > 0) {
            const sampleVehicle = await Vehicle.findByPk(vehicles[0].id);
            console.log('========================================');
            console.log('VERIFICATION: Sample Vehicle');
            console.log('========================================');
            console.log(`Vehicle ID: ${sampleVehicle.id}`);
            console.log(`Type: ${sampleVehicle.type}`);
            console.log('\nComponent Health Structure:');
            
            const sampleComponent = Object.keys(sampleVehicle.componentHealth)[0];
            console.log(`\n${sampleComponent}:`, JSON.stringify(sampleVehicle.componentHealth[sampleComponent], null, 2));
            
            // Check for new fields
            const hasWearSinceService = sampleVehicle.componentHealth[sampleComponent]?.wearSinceService !== undefined;
            const hasLifetimeWear = sampleVehicle.componentHealth[sampleComponent]?.lifetimeWear !== undefined;
            const hasTotalDistance = sampleVehicle.componentHealth[sampleComponent]?.totalDistanceTraveled !== undefined;
            const hasBirthDate = sampleVehicle.componentHealth[sampleComponent]?.componentBirthDate !== undefined;
            
            console.log('\n✅ Verification:');
            console.log(`   wearSinceService: ${hasWearSinceService ? '✅' : '❌'}`);
            console.log(`   lifetimeWear: ${hasLifetimeWear ? '✅' : '❌'}`);
            console.log(`   totalDistanceTraveled: ${hasTotalDistance ? '✅' : '❌'}`);
            console.log(`   componentBirthDate: ${hasBirthDate ? '✅' : '❌'}`);
            
            if (hasWearSinceService && hasLifetimeWear && hasTotalDistance && hasBirthDate) {
                console.log('\n🎉 Migration successful! All new fields present.\n');
            } else {
                console.log('\n⚠️  Warning: Some fields missing. Check migration logic.\n');
            }
        }
        
        process.exit(0);
        
    } catch (error) {
        console.error('\n❌ Migration failed:', error);
        console.error('Stack:', error.stack);
        process.exit(1);
    }
}

// Run migration
console.log('\n🚀 Starting migration...\n');
migrateWearAccumulators();
