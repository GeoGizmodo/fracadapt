const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const MaintenanceRecord = sequelize.define('MaintenanceRecord', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    vehicleId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: {
        model: 'vehicles',
        key: 'id',
      },
    },
    date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    details: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    technicianName: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    mileageAtMaintenance: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    engineHealth: {
      type: DataTypes.INTEGER,
      validate: {
        min: 0,
        max: 100,
      },
    },
    suspensionHealth: {
      type: DataTypes.INTEGER,
      validate: {
        min: 0,
        max: 100,
      },
    },
    brakesHealth: {
      type: DataTypes.INTEGER,
      validate: {
        min: 0,
        max: 100,
      },
    },
    transmissionHealth: {
      type: DataTypes.INTEGER,
      validate: {
        min: 0,
        max: 100,
      },
    },
    componentDetails: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Detailed component information including notes, measurements, etc.',
    },
  }, {
    tableName: 'maintenance_records',
    timestamps: true,
  });

  return MaintenanceRecord;
};