const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Base = sequelize.define('Base', {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    location: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    countryId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: {
        model: 'countries',
        key: 'id',
      },
    },
  }, {
    tableName: 'bases',
    timestamps: false,
  });

  return Base;
};