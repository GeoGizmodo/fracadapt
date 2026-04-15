/**
 * ML Enhancement API
 * Handles communication with ML DEM enhancement service
 */

import axios from './axiosConfig';

// Configuration
const CONFIG = {
  API_KEY: process.env.REACT_APP_API_KEY || 'demo_key_fracadapt_phase1_2024',
  TIMEOUT_MS: 125000, // 125s (backend has 120s timeout for CPU processing)
  ML_SERVICE_TIMEOUT_MS: 120000
};

// Error message mapping
const ERROR_MESSAGES = {
  503: {
    message: 'ML service is unavailable. Please ensure the Python ML service is running.',
    canRetry: true
  },
  504: {
    message: 'Enhancement timeout. CPU processing takes longer - try a smaller area or wait for processing to complete.',
    canRetry: true
  },
  429: {
    message: 'Rate limit exceeded. Please wait before trying again.',
    canRetry: false
  },
  default: {
    message: 'Enhancement failed. Please try again.',
    canRetry: true
  }
};

/**
 * Get error details for HTTP status code
 * @private
 */
const getErrorDetails = (status, errorData) => {
  const errorConfig = ERROR_MESSAGES[status] || ERROR_MESSAGES.default;
  
  return {
    error: errorData.error || 'Enhancement failed',
    message: errorData.message || errorConfig.message,
    canRetry: errorConfig.canRetry,
    fallbackAvailable: errorData.fallback_available !== false
  };
};

/**
 * Check ML service health
 * @returns {Promise<object>} Health status
 */
export const checkMLServiceHealth = async () => {
  try {
    const response = await axios.get('/api/v1/ml-service/health', {
      headers: {
        'X-API-Key': CONFIG.API_KEY
      }
    });
    
    return {
      success: true,
      ...response.data.mlService
    };
  } catch (error) {
    console.error('❌ ML service health check failed:', error);
    return {
      success: false,
      healthy: false,
      error: error.response?.data?.message || error.message
    };
  }
};

/**
 * Enhance DEM and analyze route
 * @param {object} route - Route data
 * @param {object} elevationData - 30m elevation data
 * @param {object} vehicleData - Vehicle information
 * @returns {Promise<object>} Enhanced analysis results
 */
export const enhanceAndAnalyze = async (route, elevationData, vehicleData) => {
  try {
    console.log('🔬 Requesting ML enhancement...');
    console.log('   Route distance:', (route.distance / 1000).toFixed(1), 'km');
    
    const response = await axios.post(
      '/api/v1/terrain/enhance-and-analyze',
      {
        route,
        elevationData,
        vehicleData
      },
      {
        headers: {
          'X-API-Key': CONFIG.API_KEY,
          'Content-Type': 'application/json'
        },
        timeout: CONFIG.TIMEOUT_MS
      }
    );
    
    if (response.data.success) {
      console.log('✅ ML enhancement successful');
      console.log('   Source:', response.data.source);
      console.log('   Cache hit:', response.data.cacheHit);
      
      return {
        success: true,
        ...response.data
      };
    } else {
      throw new Error(response.data.message || 'Enhancement failed');
    }
    
  } catch (error) {
    console.error('❌ ML enhancement failed:', error);
    
    const errorData = error.response?.data || {};
    const status = error.response?.status;
    
    return {
      success: false,
      ...getErrorDetails(status, errorData)
    };
  }
};

/**
 * Get ML service metrics
 * @returns {Promise<object>} Service metrics
 */
export const getMLServiceMetrics = async () => {
  try {
    const response = await axios.get('/api/v1/ml-service/metrics', {
      headers: {
        'X-API-Key': CONFIG.API_KEY
      }
    });
    
    return {
      success: true,
      ...response.data.metrics
    };
  } catch (error) {
    console.error('❌ Failed to get ML service metrics:', error);
    return {
      success: false,
      error: error.message
    };
  }
};
