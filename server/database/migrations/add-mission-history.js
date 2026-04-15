/**
 * Migration: Add missionHistory field to vehicles table
 * Date: 2025-11-19
 * Purpose: Store mission history entries for each vehicle
 */

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('vehicles', 'missionHistory', {
      type: Sequelize.JSON,
      allowNull: true,
      defaultValue: [],
      comment: 'Array of mission history entries',
    });
    
    console.log('✅ Added missionHistory column to vehicles table');
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('vehicles', 'missionHistory');
    console.log('✅ Removed missionHistory column from vehicles table');
  },
};
