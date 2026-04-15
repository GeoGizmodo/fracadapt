const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Mission = sequelize.define('Mission', {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
    version: {
      type: DataTypes.STRING,
      defaultValue: '1.0',
    },
    // Mission Information
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    startDate: {
      type: DataTypes.STRING,
    },
    duration: {
      type: DataTypes.STRING,
    },
    selectedVehicle: {
      type: DataTypes.STRING,
    },
    vehicleInfo: {
      type: DataTypes.JSON, // Store vehicle details as JSON
    },
    additionalCargoWeight: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
    },
    routeProfile: {
      type: DataTypes.STRING,
    },
    // Location Data
    locationData: {
      type: DataTypes.JSON, // Store markers, routes, etc.
      allowNull: false,
    },
    // Weather Data
    weatherData: {
      type: DataTypes.JSON,
    },
    // Analysis Data
    analysisData: {
      type: DataTypes.JSON,
      allowNull: false,
    },
    // FracAdapt Data
    fracAdaptData: {
      type: DataTypes.JSON,
    },
    // Mission Status
    status: {
      type: DataTypes.STRING,
      defaultValue: 'planned', // 'planned', 'applied', 'in-progress', 'completed', 'cancelled'
    },
    tags: {
      type: DataTypes.JSON,
      defaultValue: [],
    },
    notes: {
      type: DataTypes.TEXT,
      defaultValue: '',
    },
    // Vehicle Health Prediction
    predictedHealth: {
      type: DataTypes.INTEGER,
    },
    // Mission Completion Data
    distanceTraveled: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
      comment: 'Distance traveled in km (from predicted stats)'
    },
    // Summary Statistics
    summary: {
      type: DataTypes.JSON,
      allowNull: false,
    },
    // Timestamps
    startedAt: {
      type: DataTypes.DATE,
    },
    completedAt: {
      type: DataTypes.DATE,
    },
    // Old fields removed from model (remain in database for SQLite compatibility):
    // - completionPercentage
    // - actualDistanceTraveled
    // - completionLocation
    // - preMissionHealth
    // - actualHealthImpact
    // - actualData
  }, {
    tableName: 'missions',
    timestamps: true, // Adds createdAt and updatedAt automatically
  });

  return Mission;
};
