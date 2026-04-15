/**
 * Manual script to add missionHistory column to vehicles table
 * Run this if the automatic migration didn't work
 * 
 * Usage: node server/database/add-mission-history-column.js
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'fleet.db');
const db = new sqlite3.Database(dbPath);

console.log('🔧 Adding missionHistory column to vehicles table...');

db.run(`ALTER TABLE vehicles ADD COLUMN missionHistory TEXT DEFAULT '[]'`, (err) => {
  if (err) {
    if (err.message.includes('duplicate column name')) {
      console.log('✅ Column already exists - no action needed');
    } else {
      console.error('❌ Error adding column:', err.message);
    }
  } else {
    console.log('✅ Successfully added missionHistory column');
  }
  
  // Verify the column was added
  db.all(`PRAGMA table_info(vehicles)`, (err, rows) => {
    if (err) {
      console.error('❌ Error checking table:', err.message);
    } else {
      const missionHistoryColumn = rows.find(row => row.name === 'missionHistory');
      if (missionHistoryColumn) {
        console.log('✅ Verified: missionHistory column exists');
        console.log('   Type:', missionHistoryColumn.type);
        console.log('   Default:', missionHistoryColumn.dflt_value);
      } else {
        console.log('❌ Column not found in table');
      }
    }
    
    db.close();
  });
});
