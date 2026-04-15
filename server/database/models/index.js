const { Sequelize } = require('sequelize');
const path = require('path');

// Initialize SQLite database
const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: process.env.DB_PATH || path.join(__dirname, '../fleet.db'),
  logging: false, // Set to console.log to see SQL queries
});

// Import models
const Country = require('./Country')(sequelize);
const Base = require('./Base')(sequelize);
const Vehicle = require('./Vehicle')(sequelize);
const Component = require('./Component')(sequelize);
const MaintenanceRecord = require('./MaintenanceRecord')(sequelize);
const FailureTrend = require('./FailureTrend')(sequelize);
const QuotaUsage = require('./QuotaUsage')(sequelize);
const QuotaAlert = require('./QuotaAlert')(sequelize);
const Mission = require('./Mission')(sequelize);
const User = require('./User')(sequelize);

// Define associations
Country.hasMany(Base, { foreignKey: 'countryId', as: 'bases' });
Base.belongsTo(Country, { foreignKey: 'countryId', as: 'country' });

Base.hasMany(Vehicle, { foreignKey: 'baseId', as: 'vehicles' });
Vehicle.belongsTo(Base, { foreignKey: 'baseId', as: 'base' });

Base.hasMany(FailureTrend, { foreignKey: 'baseId', as: 'failureTrends' });
FailureTrend.belongsTo(Base, { foreignKey: 'baseId', as: 'base' });

Vehicle.hasOne(Component, { foreignKey: 'vehicleId', as: 'componentDetails' });
Component.belongsTo(Vehicle, { foreignKey: 'vehicleId', as: 'vehicle' });

Vehicle.hasMany(MaintenanceRecord, { foreignKey: 'vehicleId', as: 'maintenanceHistory' });
MaintenanceRecord.belongsTo(Vehicle, { foreignKey: 'vehicleId', as: 'vehicle' });

module.exports = {
  sequelize,
  Country,
  Base,
  Vehicle,
  Component,
  MaintenanceRecord,
  FailureTrend,
  QuotaUsage,
  QuotaAlert,
  Mission,
  User,
};