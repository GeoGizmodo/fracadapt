const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Vehicle = sequelize.define('Vehicle', {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
    brand: {
      type: DataTypes.ENUM('Prime Mover', 'Armament Carrier'),
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('MRAP', 'HMMWV', 'JLTV', 'M113'),
      allowNull: false,
    },
    model: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    health: {
      type: DataTypes.INTEGER,
      defaultValue: 100,
      validate: {
        min: 0,
        max: 100,
      },
    },
    mileage: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    lastMaintenance: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },

    alertLevel: {
      type: DataTypes.ENUM('low', 'medium', 'high'),
      defaultValue: 'low',
    },
    year: {
      type: DataTypes.INTEGER,
      defaultValue: new Date().getFullYear(),
    },
    cargoWeight: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Cargo weight capacity in pounds',
    },
    baseId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: {
        model: 'bases',
        key: 'id',
      },
    },
    generalNotes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    componentHealth: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: {
        engine: 100,
        brakes: 100,
        suspension: 100,
        transmission: 100,
      },
      comment: 'Component health percentages',
    },
    componentNotes: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: {
        suspension: '',
        brakes: '',
        engine: '',
        transmission: '',
      },
    },
    missionHistory: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: [],
      comment: 'Array of mission history entries',
    },
  }, {
    tableName: 'vehicles',
    timestamps: true,
    hooks: {
      beforeUpdate: (vehicle, options) => {
        // Auto-sync overall health when componentHealth changes
        if (vehicle.changed('componentHealth')) {
          let componentHealth = vehicle.componentHealth;
          
          // Parse if string
          if (typeof componentHealth === 'string') {
            try {
              componentHealth = JSON.parse(componentHealth);
            } catch (e) {
              console.error('Failed to parse componentHealth in beforeUpdate:', e.message);
              return;
            }
          }
          
          if (componentHealth && typeof componentHealth === 'object') {
            // Calculate average from components
            const components = ['engine', 'suspension', 'brakes', 'transmission'];
            const healthValues = [];
            
            for (const comp of components) {
              const compData = componentHealth[comp];
              if (compData) {
                const health = typeof compData === 'object' ? compData.health : compData;
                if (typeof health === 'number') {
                  healthValues.push(health);
                }
              }
            }
            
            if (healthValues.length > 0) {
              // Calculate average and min
              const avgHealth = Math.round(healthValues.reduce((sum, val) => sum + val, 0) / healthValues.length);
              const minComponent = Math.min(...healthValues);
              
              // Update overall health
              vehicle.health = avgHealth;
              
              // Update alert level
              let alertLevel = 'low';
              if (minComponent < 50 || avgHealth < 60) {
                alertLevel = 'high';
              } else if (minComponent < 70 || avgHealth < 75) {
                alertLevel = 'medium';
              }
              vehicle.alertLevel = alertLevel;
              
              console.log(`🔄 Auto-synced ${vehicle.id}: health=${avgHealth}%, alertLevel=${alertLevel}`);
            }
          }
        }
      },
      afterFind: (instances) => {
        // Helper function to process a single instance
        const processInstance = (instance) => {
          if (!instance) return;
          
          // Parse componentHealth if it's a string
          let componentHealth = instance.getDataValue('componentHealth');
          
          if (typeof componentHealth === 'string') {
            try {
              componentHealth = JSON.parse(componentHealth);
              // Set the parsed value back
              instance.setDataValue('componentHealth', componentHealth);
            } catch (e) {
              console.error('Failed to parse componentHealth for', instance.id, ':', e.message);
              componentHealth = {};
            }
          }
          
          // Create backward-compatible 'components' field
          if (componentHealth && typeof componentHealth === 'object') {
            const components = {};
            for (const [name, data] of Object.entries(componentHealth)) {
              if (typeof data === 'object' && data.health !== undefined) {
                components[name] = data.health;
              } else if (typeof data === 'number') {
                components[name] = data;
              }
            }
            instance.dataValues.components = components;
          }
        };
        
        // Process array or single instance
        if (Array.isArray(instances)) {
          instances.forEach(processInstance);
        } else if (instances) {
          processInstance(instances);
        }
      }
    }
  });

  return Vehicle;
};