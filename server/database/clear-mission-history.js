/**
 * Clear Mission History from All Vehicles
 * This script safely removes all mission history while keeping vehicle data intact
 * 
 * Usage: node server/database/clear-mission-history.js
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'fleet.db');
const db = new sqlite3.Database(dbPath);

console.log('🧹 Clearing mission history from all vehicles...');

// Update all vehicles to have empty mission history
db.run(`UPDATE vehicles SET missionHistory = '[]'`, function(err) {
  if (err) {
    console.error('❌ Error clearing mission history:', err.message);
  } else {
    console.log(`✅ Cleared mission history from ${this.changes} vehicle(s)`);
  }
  
  // Also remove mission-related maintenance records
  db.run(`DELETE FROM maintenanceRecords WHERE details LIKE 'Mission Applied:%'`, function(err) {
    if (err) {
      console.error('❌ Error removing mission maintenance records:', err.message);
    } else {
      console.log(`✅ Removed ${this.changes} mission maintenance record(s)`);
    }
    
    console.log('✅ Mission history cleared successfully!');
    console.log('   All vehicles now have empty mission history');
    console.log('   Vehicle health and components remain unchanged');
    
    db.close();
  });
});
