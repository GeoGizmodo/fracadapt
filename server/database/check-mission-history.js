/**
 * Check Mission History Data
 * Diagnostic script to see what's actually stored in the database
 * 
 * Usage: node server/database/check-mission-history.js
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'fleet.db');
const db = new sqlite3.Database(dbPath);

console.log('🔍 Checking mission history data...\n');

// Find the vehicle with HUMVEE 2-CT SECM
db.all(`SELECT id, brand, model, missionHistory FROM vehicles WHERE model LIKE '%2-CT SECM%'`, (err, rows) => {
  if (err) {
    console.error('❌ Error querying database:', err.message);
    db.close();
    return;
  }

  if (rows.length === 0) {
    console.log('❌ No vehicles found matching "2-CT SECM"');
    db.close();
    return;
  }

  rows.forEach(vehicle => {
    console.log('📋 Vehicle:', vehicle.id, '-', vehicle.brand, vehicle.model);
    console.log('   Raw missionHistory type:', typeof vehicle.missionHistory);
    console.log('   Raw missionHistory length:', vehicle.missionHistory ? vehicle.missionHistory.length : 0);
    
    if (vehicle.missionHistory) {
      try {
        const parsed = JSON.parse(vehicle.missionHistory);
        console.log('   Parsed type:', Array.isArray(parsed) ? 'Array' : typeof parsed);
        console.log('   Number of missions:', Array.isArray(parsed) ? parsed.length : 'N/A');
        
        if (Array.isArray(parsed) && parsed.length > 0) {
          console.log('\n   First mission entry:');
          console.log('   ', JSON.stringify(parsed[0], null, 2).split('\n').join('\n    '));
          
          if (parsed.length > 1) {
            console.log('\n   Second mission entry:');
            console.log('   ', JSON.stringify(parsed[1], null, 2).split('\n').join('\n    '));
          }
          
          // Check for duplicates
          const uniqueIds = new Set(parsed.map(m => m.id));
          if (uniqueIds.size !== parsed.length) {
            console.log('\n   ⚠️  WARNING: Duplicate mission IDs detected!');
            console.log('   Total missions:', parsed.length);
            console.log('   Unique missions:', uniqueIds.size);
            console.log('   Duplicates:', parsed.length - uniqueIds.size);
          }
        }
      } catch (e) {
        console.error('   ❌ Failed to parse:', e.message);
        console.log('   Raw value (first 200 chars):', vehicle.missionHistory.substring(0, 200));
      }
    } else {
      console.log('   No mission history');
    }
    console.log('\n' + '='.repeat(80) + '\n');
  });

  db.close();
});
