/**
 * Complete Database Reset
 * ⚠️ WARNING: This will delete ALL data and reinitialize the database
 * 
 * This will:
 * - Delete the entire database file
 * - Recreate all tables
 * - Reload initial vehicle data from mockData.json
 * - Clear all mission history
 * - Clear all saved missions
 * - Reset all maintenance records
 * 
 * Usage: node server/database/reset-database.js
 */

const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'fleet.db');

console.log('⚠️  WARNING: Complete Database Reset');
console.log('   This will delete ALL data including:');
console.log('   - All saved missions');
console.log('   - All mission history');
console.log('   - All maintenance records');
console.log('   - All vehicle modifications');
console.log('');
console.log('   The database will be recreated from mockData.json');
console.log('');

// Check if database exists
if (fs.existsSync(dbPath)) {
  console.log('🗑️  Deleting existing database...');
  fs.unlinkSync(dbPath);
  console.log('✅ Database deleted');
} else {
  console.log('ℹ️  No existing database found');
}

console.log('');
console.log('✅ Database reset complete!');
console.log('');
console.log('📝 Next steps:');
console.log('   1. Restart your server: npm start');
console.log('   2. The database will be recreated automatically');
console.log('   3. All data will be fresh from mockData.json');
