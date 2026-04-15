const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const QuotaUsage = sequelize.define('QuotaUsage', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    service: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Service name: ors or opentopo'
    },
    endpoint: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: 'ORS endpoint name (directionsV2, etc) or null for OpenTopo'
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      comment: 'Date of usage (YYYY-MM-DD)'
    },
    calls: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: 'Number of API calls'
    },
    dataDownloaded: {
      type: DataTypes.BIGINT,
      defaultValue: 0,
      comment: 'Bytes downloaded'
    },
    areaRequested: {
      type: DataTypes.FLOAT,
      defaultValue: 0,
      comment: 'Area requested in km² (OpenTopo only)'
    },
    cacheHits: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: 'Cache hits (OpenTopo only)'
    },
    cacheMisses: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      comment: 'Cache misses (OpenTopo only)'
    },
  }, {
    tableName: 'quota_usage',
    timestamps: true,
    indexes: [
      {
        unique: true,
        fields: ['service', 'endpoint', 'date']
      },
      {
        fields: ['date']
      },
      {
        fields: ['service']
      }
    ]
  });

  return QuotaUsage;
};
