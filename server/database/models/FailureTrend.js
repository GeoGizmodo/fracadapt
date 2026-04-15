const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const FailureTrend = sequelize.define('FailureTrend', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    baseId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: {
        model: 'bases',
        key: 'id',
      },
    },
    year: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1,
        max: 10,
      },
    },
    engine: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    suspension: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    brakes: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    transmission: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  }, {
    tableName: 'failure_trends',
    timestamps: false,
    indexes: [
      {
        unique: true,
        fields: ['baseId', 'year']
      }
    ]
  });

  return FailureTrend;
};