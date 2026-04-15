/**
 * Fix Double-Stringified Mission History
 * This script fixes the bug where mission history was double-stringified
 * 
 * Usage: node server/database/fix-double-stringified-history.js
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'fleet.db');
const db = new sqlite3.Database(dbPath);

console.log('🔧 Fixing double-stringified mission history...\n');

db.all(`SELECT id, missionHistory FROM vehicles WHERE missionHistory IS NOT NULL AND missionHistory != '[]'`, (err, rows) => {
  if (err) {
    console.error('❌ Error querying database:', err.message);
    db.close();
    return;
  }

  if (rows.length === 0) {
    console.log('✅ No vehicles with mission history found');
    db.close();
    return;
  }

  console.log(`Found ${rows.length} vehicle(s) with mission history\n`);

  let fixed = 0;
  let errors = 0;

  rows.forEach((vehicle, index) => {
    try {
      let parsed = JSON.parse(vehicle.missionHistory);
      
      // Check if it's double-stringified
      if (typeof parsed === 'string') {
        console.log(`🔧 Fixing vehicle ${vehicle.id}...`);
        console.log(`   Before: type = string (double-stringified)`);
        
        // Parse again
        parsed = JSON.parse(parsed);
        
        if (Array.isArray(parsed)) {
          console.log(`   After: type = Array, length = ${parsed.length}`);
          
          // Update the database with properly formatted JSON
          db.run(
            `UPDATE vehicles SET missionHistory = ? WHERE id = ?`,
            [JSON.stringify(parsed), vehicle.id],
            (err) => {
              if (err) {
                console.error(`   ❌ Error updating: ${err.message}`);
                errors++;
              } else {
                console.log(`   ✅ Fixed!`);
                fixed++;
              }
              
              // Check if this is the last one
              if (index === rows.length - 1) {
                setTimeout(() => {
                  console.log(`\n${'='.repeat(60)}`);
                  console.log(`✅ Fixed ${fixed} vehicle(s)`);
                  if (errors > 0) {
                    console.log(`❌ Errors: ${errors}`);
                  }
                  console.log(`\n📝 Next steps:`);
                  console.log(`   1. Restart your server`);
                  console.log(`   2. Check the vehicle page`);
                  console.log(`   3. Mission history should now display correctly`);
                  db.close();
                }, 100);
              }
            }
          );
        } else {
          console.log(`   ⚠️  Parsed value is not an array, skipping`);
        }
      } else if (Array.isArray(parsed)) {
        console.log(`✅ Vehicle ${vehicle.id} already has correct format (Array, length = ${parsed.length})`);
      } else {
        console.log(`⚠️  Vehicle ${vehicle.id} has unexpected format: ${typeof parsed}`);
      }
    } catch (e) {
      console.error(`❌ Error processing vehicle ${vehicle.id}:`, e.message);
      errors++;
    }
  });

  // If no fixes were needed
  if (fixed === 0 && errors === 0) {
    console.log('\n✅ All vehicles already have correct format!');
    db.close();
  }
});
