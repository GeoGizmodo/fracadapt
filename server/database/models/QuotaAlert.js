const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const QuotaAlert = sequelize.define('QuotaAlert', {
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
      comment: 'ORS endpoint name or null for OpenTopo'
    },
    alertLevel: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'WARNING, CRITICAL, or DANGER'
    },
    percentage: {
      type: DataTypes.FLOAT,
      allowNull: false,
      comment: 'Percentage of quota used'
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
      comment: 'Alert message'
    },
    alertDate: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      comment: 'When the alert was triggered'
    },
  }, {
    tableName: 'quota_alerts',
    timestamps: true,
    indexes: [
      {
        fields: ['service', 'alertDate']
      },
      {
        fields: ['alertLevel']
      }
    ]
  });

  return QuotaAlert;
};
