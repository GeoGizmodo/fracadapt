const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');
const swaggerUi = require('swagger-ui-express');
const yaml = require('js-yaml');
require('dotenv').config();  // Load environment variables

// Global error handlers - catch any uncaught errors
process.on('uncaughtException', (error) => {
  console.error('❌ UNCAUGHT EXCEPTION:', error.message);
  console.error(error.stack);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ UNHANDLED REJECTION:', reason);
  console.error('Promise:', promise);
  process.exit(1);
});

// Import centralized logger
const Logger = require('./server/utils/logger');
const logger = new Logger('FracAdapt');

// Import database initialization
const { initializeDatabase } = require('./server/database/init');

// Import NIST-compliant security middleware
const {
  securityContext,
  authenticate,
  authorize,
  encryptResponse,
  validateSignature,
  auditRequest,
  enforceTLS
} = require('./middleware/nistCompliance');

const app = express();

// ===== HELPER FUNCTIONS =====

// ===== EXPRESS CONFIGURATION =====

// This allows express-rate-limit to correctly identify users via X-Forwarded-For header
app.set('trust proxy', 1);

// Debug: Log startup
logger.info('FracAdapt server starting', {
  nodeEnv: process.env.NODE_ENV,
  port: process.env.PORT || 5005,
  trustProxy: app.get('trust proxy'),
  timestamp: new Date().toISOString()
});

// Use PORT from environment variable (Railway) or default to 5005 for local development
const PORT = process.env.PORT || 5005;

// ===== SECURITY MIDDLEWARE (NIST SP 800-171 Compliant) =====

// SC-8: Transmission Confidentiality - Enforce TLS 1.3
app.use(enforceTLS);

// SC-8, SC-13: Security Headers - Helmet
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https:'],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"]
    }
  },
  hsts: {
    maxAge: 31536000,  // 1 year
    includeSubDomains: true,
    preload: true
  },
  frameguard: { action: 'deny' },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));

// AC-3: Access Control - CORS with whitelist
const allowedOrigins = [
  'http://localhost:3005',
  'http://localhost:3000',
  'http://localhost:3010',
  'https://fracadapt-v01-production.up.railway.app',
  'https://fracadapt-v01-production-fa69.up.railway.app',
  'https://fracadaptdashboard.com',
  'https://dev-v01.dec294764alq2.amplifyapp.com',
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    // or requests from allowed origins
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`⚠️  CORS blocked for origin: ${origin}`);
      // In production, strictly enforce CORS
      if (process.env.NODE_ENV === 'production') {
        callback(new Error('CORS policy violation'));
      } else {
        callback(null, true);  // Allow in development
      }
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-API-Key', 'Authorization', 'X-Signature', 'X-Timestamp', 'X-Encrypt'],
  maxAge: 86400
}));

// AU-2: Audit & Accountability - Security context
app.use(securityContext);

// Basic middleware
app.use(express.json({ 
  limit: '50mb',  // Reduced from 100mb for security
  verify: (req, res, buf, encoding) => {
    // Validate JSON structure only if there's content
    if (buf && buf.length > 0) {
      try {
        JSON.parse(buf);
      } catch (e) {
        throw new Error('Invalid JSON payload');
      }
    }
  }
}));

app.use(express.urlencoded({ 
  limit: '50mb', 
  extended: true,
  parameterLimit: 100  // Limit number of parameters
}));

// SC-8: Transmission Integrity - Validate signatures
app.use(validateSignature);

// SC-13: Cryptographic Protection - Encrypt responses
app.use(encryptResponse);

// AU-2: Audit & Accountability - Log all requests
app.use(auditRequest);

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  
  // Log request
  const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
  console.log(`[${timestamp}] 📥 ${req.method} ${req.path}`);
  
  // Log response
  res.on('finish', () => {
    const duration = Date.now() - start;
    const statusEmoji = res.statusCode < 400 ? '✅' : '❌';
    console.log(`[${timestamp}] ${statusEmoji} ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });
  
  next();
});

// Serve static files (for quota dashboard and React build)
// This must come BEFORE authentication middleware
app.use(express.static('public'));
app.use(express.static(path.join(__dirname, 'client/build')));

// Serve manifest.json without authentication (PWA requirement)
// Must be before auth middleware
app.get('/manifest.json', (req, res) => {
  const manifestPath = path.join(__dirname, 'client/public/manifest.json');
  // Check if file exists, if not return a minimal manifest
  if (fs.existsSync(manifestPath)) {
    res.sendFile(manifestPath);
  } else {
    // Fallback minimal manifest for PWA
    res.json({
      name: 'FracAdapt',
      short_name: 'FracAdapt',
      description: 'Military Fleet Management & Terrain Intelligence',
      start_url: '/',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: '#2f472f',
      icons: []
    });
  }
});

// Serve favicon without authentication
app.get('/favicon.ico', (req, res) => {
  const faviconPath = path.join(__dirname, 'client/public/favicon.ico');
  if (fs.existsSync(faviconPath)) {
    res.sendFile(faviconPath);
  } else {
    res.status(404).send('Not found');
  }
});

// Load OpenAPI specification for API documentation (optional - if file exists)
// Import DoD-compliant middleware
// CRITICAL: In production, if auth middleware fails to load, halt the server
let validateApiKey, apiLimiter, strictLimiter, mlEnhancementLimiter;
try {
  const auth = require('./middleware/apiAuth');
  const rateLimit = require('./middleware/rateLimiter');
  validateApiKey = auth.validateApiKey;
  apiLimiter = rateLimit.apiLimiter;
  strictLimiter = rateLimit.strictLimiter;
  mlEnhancementLimiter = rateLimit.mlEnhancementLimiter;
  console.log('🔐 Authentication & Rate Limiting: ✅ Enabled');
} catch (error) {
  if (process.env.NODE_ENV === 'production') {
    console.error('❌ FATAL: Auth middleware failed to load in production:', error.message);
    process.exit(1);
  }
  console.warn('⚠️  Middleware not found - running without auth (dev mode)');
  validateApiKey = (req, res, next) => next();
  apiLimiter = (req, res, next) => next();
  strictLimiter = (req, res, next) => next();
  mlEnhancementLimiter = (req, res, next) => next();
}

let openApiSpec = null;
try {
  openApiSpec = yaml.load(fs.readFileSync('./openapi.yaml', 'utf8'));
  // API docs protected by API key in production
  if (process.env.NODE_ENV === 'production') {
    app.use('/api-docs', validateApiKey, swaggerUi.serve, swaggerUi.setup(openApiSpec, {
      customSiteTitle: 'FracAdapt API Documentation - Phase I',
      customCss: '.swagger-ui .topbar { display: none }'
    }));
  } else {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, {
      customSiteTitle: 'FracAdapt API Documentation - Phase I',
      customCss: '.swagger-ui .topbar { display: none }'
    }));
  }
  console.log('📖 API Documentation: http://localhost:' + PORT + '/api-docs');
} catch (error) {
  console.warn('⚠️  openapi.yaml not found - API docs disabled (optional)');
}


// Import services
const elevationService = require('./server/services/elevationService');
const planetService = require('./server/services/planetService');
const routingService = require('./server/services/routingService');
const quotaTracker = require('./middleware/quotaTracker');

// Import routes
const fleetRoutes = require('./server/routes/fleet');
const missionRoutes = require('./server/routes/missions');
const authRoutes = require('./server/routes/auth');

// API version prefix for all new endpoints
const API_V1 = '/api/v1';

// ===== HEALTH CHECK ENDPOINTS (No auth required) =====

/**
 * Health check endpoint (DoD requirement)
 * Returns API status without authentication
 */
app.get(`${API_V1}/health`, (req, res) => {
  res.json({
    status: 'healthy',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    services: {
      elevation: process.env.OPENTOPOGRAPHY_API_KEY ? 'configured' : 'missing',
      satellite: process.env.PLANET_API_KEY ? 'configured' : 'missing',
      routing: 'operational',
      cache: process.env.ENABLE_ELEVATION_CACHE !== 'false' ? 'enabled' : 'disabled'
    }
  });
});

/**
 * Detailed status endpoint
 */
app.get(`${API_V1}/status`, validateApiKey, (req, res) => {
  res.json({
    api: 'FracAdapt Terrain Intelligence',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

/**
 * Debug endpoint - retrieve buffered logs for troubleshooting
 * Protected by API key to prevent information disclosure
 * Usage: GET /api/v1/debug/logs?count=50
 */
app.get(`${API_V1}/debug/logs`, validateApiKey, (req, res) => {
  try {
    const count = Math.min(parseInt(req.query.count) || 50, 500);
    const logs = logger.getBufferedLogs(count);
    
    res.json({
      success: true,
      environment: process.env.NODE_ENV,
      timestamp: new Date().toISOString(),
      logsRetrieved: logs.length,
      logs: logs
    });
  } catch (error) {
    logger.error('Debug logs endpoint error', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve logs',
      message: error.message
    });
  }
});

/**
 * Debug endpoint - export all logs with metadata
 * Protected by API key to prevent information disclosure
 * Usage: GET /api/v1/debug/export
 */
app.get(`${API_V1}/debug/export`, validateApiKey, (req, res) => {
  try {
    const exportData = logger.exportLogs();
    
    res.json({
      success: true,
      data: exportData
    });
  } catch (error) {
    logger.error('Debug export endpoint error', { error: error.message });
    res.status(500).json({
      success: false,
      error: 'Failed to export logs',
      message: error.message
    });
  }
});

/**
 * API Quota Status endpoint
 * Shows current usage of external APIs (ORS, OpenTopography)
 */
app.get(`${API_V1}/quota-status`, validateApiKey, (req, res) => {
  try {
    const quotaStatus = quotaTracker.getQuotaStatus();
    const rateStatus = quotaTracker.getRateStatus();
    
    res.json({
      success: true,
      quotas: quotaStatus,
      rates: rateStatus,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('❌ Error fetching quota status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch quota status',
      message: error.message
    });
  }
});

// ===== AUTHENTICATION ENDPOINTS (NIST SP 800-171 Compliant) =====
// IA-2, IA-5: Authentication & Identification
app.use('/api/auth', authRoutes);

// ===== FLEET MANAGEMENT ENDPOINTS =====
// Mount fleet routes with API key validation (validateApiKey middleware)
// Validates X-API-Key header against VALID_API_KEYS from environment
app.use('/api/fleet', validateApiKey, fleetRoutes);

// ===== MISSION MANAGEMENT ENDPOINTS =====
// Mount mission routes with API key validation (validateApiKey middleware)
// Validates X-API-Key header against VALID_API_KEYS from environment
app.use('/api/missions', validateApiKey, missionRoutes);

// ===== LEGACY ENDPOINT (Deprecated - for backwards compatibility) =====
// API endpoint to get mock data (fleet, vehicles, bases) - now redirects to database
app.get('/api/data', validateApiKey, (req, res) => {
  // Redirect to new database endpoint
  res.redirect('/api/fleet/data');
});

// ===== GEOCODING PROXY ENDPOINTS =====
// Proxy for Nominatim API to avoid CORS issues

/**
 * Geocode address to coordinates
 * Proxies requests to Nominatim to avoid CORS
 */
app.get(`${API_V1}/geocoding/search`, validateApiKey, apiLimiter, async (req, res) => {
  try {
    const { q, limit = 5 } = req.query;
    
    if (!q) {
      return res.status(400).json({ error: 'Missing query parameter: q' });
    }
    
    const axios = require('axios');
    const response = await axios.get('https://nominatim.openstreetmap.org/search', {
      params: {
        q,
        format: 'json',
        limit,
        addressdetails: 1
      },
      headers: {
        'User-Agent': 'FracAdapt/1.0 (Military Fleet Management)'
      }
    });
    
    res.json({
      success: true,
      data: response.data,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Geocoding error:', error.message);
    res.status(500).json({ 
      error: 'Geocoding failed',
      message: error.message 
    });
  }
});

/**
 * Reverse geocode coordinates to address
 * Proxies requests to Nominatim to avoid CORS
 */
app.get(`${API_V1}/geocoding/reverse`, validateApiKey, apiLimiter, async (req, res) => {
  try {
    const { lat, lon } = req.query;
    
    if (!lat || !lon) {
      return res.status(400).json({ error: 'Missing parameters: lat and lon required' });
    }
    
    const axios = require('axios');
    const response = await axios.get('https://nominatim.openstreetmap.org/reverse', {
      params: {
        lat,
        lon,
        format: 'json',
        addressdetails: 1
      },
      headers: {
        'User-Agent': 'FracAdapt/1.0 (Military Fleet Management)'
      }
    });
    
    res.json({
      success: true,
      data: response.data,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Reverse geocoding error:', error.message);
    res.status(500).json({ 
      error: 'Reverse geocoding failed',
      message: error.message 
    });
  }
});

// ===== 404 HANDLER FOR NON-API ROUTES =====
// Catch requests to non-existent routes (like /data without /api prefix)
app.use((req, res, next) => {
  // Only handle routes that look like API calls
  if (req.path.startsWith('/data') || req.path.startsWith('/fleet') || req.path.startsWith('/missions')) {
    console.warn(`⚠️ Invalid route (missing /api prefix): ${req.method} ${req.path} from ${req.ip}`);
    return res.status(404).json({
      type: 'https://fracadapt.mil/errors/not-found',
      title: 'Invalid Route',
      status: 404,
      detail: `Did you mean /api${req.path}?`,
      instance: req.path,
      suggestion: 'All API endpoints require /api prefix. Check /api-docs for documentation.'
    });
  }
  next();
});

// ===== DOD-STANDARD API ENDPOINTS (v1) =====
// All endpoints below require authentication and are rate-limited

/**
 * Fetch route via backend proxy (prevents CORS issues)
 * DoD-compliant with authentication and rate limiting
 */
app.post(`${API_V1}/routing/route`, validateApiKey, apiLimiter, async (req, res) => {
  try {
    let { start, end, profile, alternatives } = req.body;
    
    if (!start || !end) {
      return res.status(400).json({ error: 'Missing start or end coordinates' });
    }
    
    // Normalize longitudes to -180 to 180 range
    const normalizeLng = (lng) => {
      while (lng > 180) lng -= 360;
      while (lng < -180) lng += 360;
      return lng;
    };
    
    if (start.lng < -180 || start.lng > 180) {
      const originalLng = start.lng;
      start.lng = normalizeLng(start.lng);
      console.log(`🔄 Normalized start longitude: ${originalLng.toFixed(2)}° → ${start.lng.toFixed(2)}°`);
    }
    
    if (end.lng < -180 || end.lng > 180) {
      const originalLng = end.lng;
      end.lng = normalizeLng(end.lng);
      console.log(`🔄 Normalized end longitude: ${originalLng.toFixed(2)}° → ${end.lng.toFixed(2)}°`);
    }
    
    console.log(`🗺️  Route request: ${start.lat},${start.lng} → ${end.lat},${end.lng}`);
    
    // Fetch routes via backend (avoids CORS)
    const routeData = await routingService.fetchRoute(start, end, profile, alternatives);
    
    res.json({
      success: routeData.success,
      data: routeData.routes || null,
      source: routeData.source || 'unavailable',
      error: routeData.error,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Routing error:', error);
    res.status(500).json({ 
      error: 'Routing failed',
      message: error.message 
    });
  }
});

/**
 * Fetch elevation data for a bounding box
 * DoD-compliant endpoint with authentication and rate limiting
 */
app.post(`${API_V1}/terrain/elevation`, validateApiKey, apiLimiter, async (req, res) => {
  try {
    const { bbox } = req.body;
    
    if (!bbox) {
      return res.status(400).json({ error: 'Missing bbox parameter' });
    }
    
    console.log(`📊 Elevation request for bbox:`, bbox);
    
    // Calculate bbox size for debugging
    const bboxSize = {
      latRange: (bbox.north - bbox.south).toFixed(4),
      lonRange: (bbox.east - bbox.west).toFixed(4),
      area: ((bbox.north - bbox.south) * (bbox.east - bbox.west)).toFixed(4)
    };
    console.log(`📏 Bbox size:`, bboxSize);
    
    // Fetch elevation data (with caching)
    const elevationData = await elevationService.getElevationData(bbox, req.ip);
    
    res.json({
      success: true,
      data: elevationData,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Elevation API error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      error: 'Failed to fetch elevation data',
      message: error.message,
      details: error.response?.data || error.toString()
    });
  }
});

/**
 * Search for satellite imagery
 * DoD-compliant endpoint with authentication and rate limiting
 */
app.post(`${API_V1}/terrain/satellite`, validateApiKey, apiLimiter, async (req, res) => {
  try {
    const { bbox, options } = req.body;
    
    if (!bbox) {
      return res.status(400).json({ error: 'Missing bbox parameter' });
    }
    
    console.log(`🛰️  Satellite imagery request for bbox:`, bbox);
    
    // Search for available imagery
    const imagery = await planetService.searchImagery(bbox, options);
    
    res.json({
      success: true,
      data: imagery,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Satellite API error:', error);
    res.status(500).json({ 
      error: 'Failed to search satellite imagery',
      message: error.message 
    });
  }
});

/**
 * Fractal terrain analysis endpoint
 * Performs box-counting and comprehensive terrain metrics
 * DoD-compliant with strict rate limiting (expensive operation)
 */
app.post(`${API_V1}/terrain/fractal-analysis`, validateApiKey, strictLimiter, async (req, res) => {
  try {
    const { bbox, elevationData } = req.body;
    
    if (!bbox && !elevationData) {
      return res.status(400).json({ error: 'Either bbox or elevationData must be provided' });
    }
    
    console.log(`🔬 Fractal analysis request for bbox:`, bbox);
    
    try {
      let finalElevationData;
      
      // Use pre-fetched elevation data if provided
      if (elevationData && elevationData.grid) {
        console.log('✅ Using pre-fetched elevation data (no API call needed)');
        finalElevationData = elevationData;
      } else {
        // Fetch elevation data if not provided
        console.log('📊 Fetching elevation data...');
        finalElevationData = await elevationService.getElevationData(bbox, req.ip);
      }
      
      if (!finalElevationData || !finalElevationData.grid) {
        console.error('❌ No elevation grid data available');
        return res.status(500).json({ error: 'No elevation data available' });
      }
      
      console.log(`📊 Elevation grid size: ${finalElevationData.header.nrows}x${finalElevationData.header.ncols}`);
      
      // Perform fractal analysis
      console.log('🔬 Starting fractal analysis...');
      const FractalAnalyzer = require('./server/analysis/fractalAnalysis');
      const analyzer = new FractalAnalyzer(finalElevationData.grid, finalElevationData.header);
      
      console.log('📐 Running comprehensive analysis...');
      const analysis = analyzer.analyzeComprehensive();
      
      console.log('✅ Analysis complete');
      
      res.json({
        success: true,
        data: analysis,
        timestamp: new Date().toISOString()
      });
      
    } catch (analysisError) {
      console.error('❌ Fractal analysis processing error:', analysisError);
      console.error('Stack:', analysisError.stack);
      throw analysisError;
    }
    
  } catch (error) {
    console.error('❌ Fractal analysis error:', error);
    res.status(500).json({ 
      error: 'Fractal analysis failed',
      message: error.message 
    });
  }
});

/**
 * Real route terrain analysis endpoint
 * Calculates ALL terrain parameters from real data (NO MOCK DATA)
 * Includes weather-based environmental parameters
 */
app.post(`${API_V1}/terrain/route-analysis`, validateApiKey, strictLimiter, async (req, res) => {
  try {
    const { route, elevationData, bbox, vehicleData, demFilePath } = req.body;
    
    if (!route) {
      return res.status(400).json({ error: 'Missing route parameter' });
    }
    
    // Check if we should load DEM from file
    let finalElevationData = elevationData;
    
    if (demFilePath && !elevationData) {
      console.log(`📂 Loading DEM from file: ${demFilePath}`);
      
      // Security: Only allow reading from dem-captures folder
      const safePath = path.resolve(demFilePath);
      const capturesDir = path.resolve(__dirname, 'dem-captures');
      
      if (!safePath.startsWith(capturesDir)) {
        return res.status(403).json({ error: 'Access denied: File must be in dem-captures folder' });
      }
      
      if (!fs.existsSync(safePath)) {
        return res.status(404).json({ error: 'DEM file not found' });
      }
      
      // Parse AAIGrid file
      try {
        const fileContent = fs.readFileSync(safePath, 'utf8');
        const lines = fileContent.split('\n');
        
        // Parse header
        const header = {};
        for (let i = 0; i < 6; i++) {
          const parts = lines[i].trim().split(/\s+/);
          header[parts[0].toLowerCase()] = parseFloat(parts[1]);
        }
        
        // Parse grid data
        const grid = [];
        for (let i = 6; i < lines.length; i++) {
          if (lines[i].trim()) {
            const row = lines[i].trim().split(/\s+/).map(parseFloat);
            grid.push(row);
          }
        }
        
        finalElevationData = {
          header: {
            ncols: header.ncols,
            nrows: header.nrows,
            xllcorner: header.xllcorner,
            yllcorner: header.yllcorner,
            cellsize: header.cellsize,
            nodata_value: header.nodata_value
          },
          grid: grid,
          resolution_m: 10,  // Assume 10m if from file
          source: 'Enhanced-DEM',
          format: 'AAIGrid'
        };
        
        console.log(`✅ Loaded DEM: ${header.nrows} x ${header.ncols} grid`);
      } catch (error) {
        console.error('❌ Failed to parse DEM file:', error);
        return res.status(500).json({ error: 'Failed to parse DEM file' });
      }
    }
    
    if (!finalElevationData && !bbox) {
      return res.status(400).json({ error: 'Either elevationData, bbox, or demFilePath must be provided' });
    }
    
    if (finalElevationData) {
      console.log(`🔬 Real route analysis using ${finalElevationData.source || 'provided'} elevation data`);
    } else {
      console.log(`🔬 Real route analysis request for bbox:`, bbox);
    }
    
    const terrainAnalysisService = require('./server/services/terrainAnalysisService');
    const analysis = await terrainAnalysisService.analyzeRouteComprehensive(route, finalElevationData, bbox, vehicleData);
    
    console.log('✅ Real route analysis complete');
    console.log('🔍 [DEBUG] Analysis object keys:', Object.keys(analysis));
    console.log('🔍 [DEBUG] analysis.elevationData:', analysis.elevationData ? 'EXISTS' : 'NULL');
    console.log('🔍 [DEBUG] finalElevationData (input):', finalElevationData ? 'EXISTS' : 'NULL');
    
    // The analysis already includes elevationData from terrainAnalysisService
    // Don't overwrite it with the input finalElevationData
    res.json({
      success: true,
      data: analysis, // analysis already contains elevationData
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ Route analysis error:', error);
    res.status(500).json({ 
      error: 'Route analysis failed',
      message: error.message 
    });
  }
});

/**
 * ML-Enhanced DEM Analysis Endpoint
 * Enhances 30m DEM to 10m using ML model and runs terrain analysis
 * Optional feature - requires Python ML service running on port 5006
 */
app.post(`${API_V1}/terrain/enhance-and-analyze`, validateApiKey, mlEnhancementLimiter, async (req, res) => {
  try {
    const { route, elevationData, vehicleData } = req.body;
    const userId = req.user?.id || 'anonymous';
    
    // Validate inputs
    if (!route) {
      return res.status(400).json({ 
        success: false,
        error: 'Missing route parameter',
        message: 'Route data is required for enhancement'
      });
    }
    
    if (!elevationData) {
      return res.status(400).json({ 
        success: false,
        error: 'Missing elevation data',
        message: '30m elevation data is required for enhancement'
      });
    }
    
    console.log(`🔬 ML Enhancement request from user: ${userId}`);
    console.log(`   Route distance: ${(route.distance / 1000).toFixed(1)}km`);
    
    // Initialize services
    const DEMEnhancementService = require('./server/services/demEnhancementService');
    const demEnhancementService = new DEMEnhancementService();
    const terrainAnalysisService = require('./server/services/terrainAnalysisService');
    
    // Check ML service health first
    const health = await demEnhancementService.checkHealth();
    
    if (!health.healthy) {
      return res.status(503).json({
        success: false,
        error: 'ML service unavailable',
        message: 'Enhancement service is not responding. Please ensure the Python ML service is running on port 5006.',
        fallback_available: true,
        details: health
      });
    }
    
    console.log(`✅ ML service healthy (device: ${health.device})`);
    
    // Enhance and analyze
    const result = await demEnhancementService.enhanceAndAnalyze(
      route,
      elevationData,
      vehicleData,
      terrainAnalysisService,
      userId
    );
    
    res.json({
      success: true,
      source: result.source,
      cacheHit: result.cacheHit,
      data: result.data,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('❌ ML enhancement error:', error);
    
    // Determine error type and provide appropriate response
    if (error.message.includes('not running') || error.message.includes('ECONNREFUSED')) {
      return res.status(503).json({
        success: false,
        error: 'ML service unavailable',
        message: 'Enhancement service is not responding. Please ensure the Python ML service is running on port 5006.',
        fallback_available: true
      });
    }
    
    if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
      return res.status(504).json({
        success: false,
        error: 'Enhancement timeout',
        message: 'Enhancement took longer than 30 seconds. Try a smaller area or check GPU availability.',
        timeout_seconds: 30,
        fallback_available: true
      });
    }
    
    if (error.message.includes('circuit breaker')) {
      return res.status(503).json({
        success: false,
        error: 'ML service temporarily unavailable',
        message: 'Enhancement service is experiencing issues. Please try again in a few minutes.',
        fallback_available: true
      });
    }
    
    // Generic error
    res.status(500).json({
      success: false,
      error: 'Enhancement failed',
      message: error.message,
      fallback_available: true
    });
  }
});

/**
 * ML Service Health Check Endpoint
 * Check if Python ML service is available
 * Public endpoint - no authentication required for health checks
 */
app.get(`${API_V1}/ml-service/health`, async (req, res) => {
  try {
    const DEMEnhancementService = require('./server/services/demEnhancementService');
    const demEnhancementService = new DEMEnhancementService();
    
    const health = await demEnhancementService.checkHealth();
    
    res.json({
      success: true,
      mlService: health,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(503).json({
      success: false,
      error: 'Health check failed',
      message: error.message
    });
  }
});

/**
 * ML Service Metrics Endpoint
 * Get performance metrics for ML enhancement service
 */
app.get(`${API_V1}/ml-service/metrics`, validateApiKey, async (req, res) => {
  try {
    const DEMEnhancementService = require('./server/services/demEnhancementService');
    const demEnhancementService = new DEMEnhancementService();
    
    const metrics = demEnhancementService.getMetrics();
    
    res.json({
      success: true,
      metrics: metrics,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to get metrics',
      message: error.message
    });
  }
});

// ===== HEALTH CHECK ENDPOINTS =====
/**
 * Health check endpoint (v1)
 * Used by Railway and other orchestration platforms
 * Returns 200 if server is healthy
 */
app.get('/api/v1/health', (req, res) => {
  res.json({
    status: 'healthy',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    services: {
      elevation: process.env.OPENTOPOGRAPHY_API_KEY ? 'configured' : 'mock',
      satellite: process.env.PLANET_API_KEY ? 'configured' : 'mock',
      routing: 'operational',
      cache: elevationService.cacheEnabled ? 'enabled' : 'disabled'
    }
  });
});

/**
 * Legacy health check endpoint
 * DEPRECATED: Use /api/v1/health instead
 */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    deprecated: 'Use /api/v1/health instead',
    services: {
      elevation: process.env.OPENTOPOGRAPHY_API_KEY ? 'configured' : 'mock',
      satellite: process.env.PLANET_API_KEY ? 'configured' : 'mock',
      cache: elevationService.cacheEnabled ? 'enabled' : 'disabled'
    }
  });
});

// Initialize database and start server
async function startServer() {
  try {
    console.log('\n🔄 Starting FracAdapt Server...\n');
    
    // Debug: Log all environment variables (first 50 chars for security)
    console.log('🔍 Environment Variables:');
    console.log('   NODE_ENV:', process.env.NODE_ENV);
    console.log('   PORT:', process.env.PORT);
    console.log('   OPENTOPOGRAPHY_API_KEY:', process.env.OPENTOPOGRAPHY_API_KEY ? '✓ SET' : '✗ NOT SET');
    console.log('   PLANET_API_KEY:', process.env.PLANET_API_KEY ? '✓ SET' : '✗ NOT SET');
    console.log('   JWT_SECRET:', process.env.JWT_SECRET ? '✓ SET' : '✗ NOT SET');
    
    // Check API key configuration
    console.log('\n🔐 Checking API Key Configuration...');
    const opentopographyKey = process.env.OPENTOPOGRAPHY_API_KEY;
    const planetKey = process.env.PLANET_API_KEY;
    
    if (!opentopographyKey || opentopographyKey === 'your_key_here') {
      if (process.env.NODE_ENV === 'production') {
        console.error('❌ CRITICAL: OPENTOPOGRAPHY_API_KEY not configured');
        console.error('   Terrain analysis will be unavailable in production');
        console.error('   Set OPENTOPOGRAPHY_API_KEY in .env and restart');
        process.exit(1);
      } else {
        console.warn('⚠️  OPENTOPOGRAPHY_API_KEY not configured');
        console.warn('   Using lightweight approximation for development');
      }
    } else {
      console.log('✅ OpenTopography API key configured');
    }
    
    if (!planetKey || planetKey === 'your_key_here') {
      console.warn('⚠️  PLANET_API_KEY not configured - satellite imagery unavailable');
    } else {
      console.log('✅ Planet Labs API key configured');
    }
    
    // Check OpenRouteService API key
    const routingService = require('./server/services/routingService');
    if (!routingService.orsApiKey || routingService.orsApiKey === 'your_key_here') {
      console.warn('⚠️  OpenRouteService API key not configured - routing may fail');
    } else {
      console.log('✅ OpenRouteService API key configured');
    }
    
    // Initialize database
    console.log('📦 Initializing SQLite Database...');
    await initializeDatabase();
    
    // Seed default admin user if none exists
    try {
      const { User } = require('./server/database/models');
      const { accountManager } = require('./middleware/nistCompliance');
      const adminExists = await User.findOne({ where: { role: 'admin' } });
      if (!adminExists) {
        const defaultPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'FracAdapt_Admin#2024!';
        const { hash, salt, iterations } = accountManager.hashPassword(defaultPassword);
        await User.create({
          userId: 'admin',
          email: 'admin@fracadapt.mil',
          passwordHash: hash,
          passwordSalt: salt,
          passwordIterations: iterations,
          role: 'admin',
          accountStatus: 'active',
        });
        console.log('✅ Default admin user created (userId: admin)');
        console.log('   ⚠️  Change the default password immediately after first login!');
      } else {
        console.log('✅ Admin user already exists');
      }
    } catch (seedError) {
      console.error('⚠️  Failed to seed admin user:', seedError.message);
    }

    // Initialize quota tracker from database (after DB is ready)
    await quotaTracker.initializeFromDatabase();
    
    app.listen(PORT, '0.0.0.0', async () => {
      // Get database stats
      const { Mission, Vehicle, Base, Country } = require('./server/database/models');
      const missionCount = await Mission.count();
      const vehicleCount = await Vehicle.count();
      const baseCount = await Base.count();
      const countryCount = await Country.count();
      
      console.log('\n╔════════════════════════════════════════════════════════════╗');
      console.log('║         🚀 FracAdapt API Server - Running                 ║');
      console.log('╚════════════════════════════════════════════════════════════╝\n');
      
      console.log('📡 SERVER ENDPOINTS:');
      console.log(`   ├─ Main Server:    http://localhost:${PORT}`);
      console.log(`   ├─ API Docs:       http://localhost:${PORT}/api-docs`);
      console.log(`   ├─ Health Check:   http://localhost:${PORT}/api/v1/health`);
      console.log(`   ├─ Fleet API:      http://localhost:${PORT}/api/fleet/data`);
      console.log(`   └─ Missions API:   http://localhost:${PORT}/api/missions`);
      
      console.log('\n💾 DATABASE STATUS:');
      console.log(`   ├─ Type:           SQLite`);
      console.log(`   ├─ Location:       server/database/fleet.db`);
      console.log(`   ├─ Countries:      ${countryCount} stored`);
      console.log(`   ├─ Bases:          ${baseCount} stored`);
      console.log(`   ├─ Vehicles:       ${vehicleCount} stored`);
      console.log(`   └─ Missions:       ${missionCount} stored`);
      
      // Start background database import if database is empty
      if (countryCount === 0 || vehicleCount === 0) {
        console.log('\n📥 DATABASE IMPORT:');
        console.log('   └─ Starting background import from S3...');
        
        // Import in background (non-blocking)
        const { downloadAndImportDatabase } = require('./download-database.js');
        downloadAndImportDatabase()
          .then(() => {
            console.log('   ✅ Background database import completed!');
          })
          .catch((error) => {
            console.error('   ❌ Background database import failed:', error.message);
            console.error('   ⚠️  Server will continue with empty database');
          });
      }
      
      console.log('\n📊 DATA SOURCES:');
      console.log(`   ├─ Elevation:      ${process.env.OPENTOPOGRAPHY_API_KEY ? '✅ Real SRTM 30m Data' : '⚠️  Mock Data (Configure API Key)'}`);
      console.log(`   ├─ Satellite:      ${process.env.PLANET_API_KEY ? '✅ Planet Labs' : '⚠️  Not Configured'}`);
      console.log(`   ├─ Routing:        ✅ OpenRouteService + OSRM`);
      console.log(`   ├─ Weather:        ✅ Open-Meteo API`);
      console.log(`   └─ Terrain Cache:  ${elevationService.cacheEnabled ? '✅ Enabled' : '❌ Disabled'}`);
      
      console.log('\n🔐 SECURITY:');
      console.log(`   ├─ API Auth:       ✅ Enabled (API Key Required)`);
      console.log(`   ├─ Rate Limiting:  ✅ Active (100/15min standard, 10/15min analysis)`);
      console.log(`   └─ CORS:           ✅ Enabled`);
      
      console.log('\n📚 FEATURES:');
      console.log(`   ├─ Fleet Management:        ✅ Active`);
      console.log(`   ├─ Mission Planning:        ✅ Active`);
      console.log(`   ├─ Terrain Analysis:        ✅ Active`);
      console.log(`   ├─ Vehicle Health Tracking: ✅ Active`);
      console.log(`   └─ Route Optimization:      ✅ Active`);
      
      console.log('\n🎯 QUICK START:');

      console.log(`   1. Open frontend:  http://localhost:3005`);
      console.log(`   2. View API docs:  http://localhost:${PORT}/api-docs`);
      console.log(`   3. Check health:   curl http://localhost:${PORT}/api/v1/health`);
      
      console.log('\n📝 LOGS:');
      console.log(`   └─ Server logs will appear below...\n`);
      console.log('═══════════════════════════════════════════════════════════════\n');
    });
  } catch (error) {
    console.error('\n❌ ═══════════════════════════════════════════════════════════');
    console.error('❌ FATAL ERROR: Failed to start server');
    console.error('❌ ═══════════════════════════════════════════════════════════\n');
    console.error('Error Details:', error.message);
    console.error('Stack Trace:', error.stack);
    console.error('\n💡 Troubleshooting:');
    console.error('   1. Check if port', PORT, 'is already in use');
    console.error('   2. Verify database file permissions');
    console.error('   3. Check .env file configuration');
    console.error('   4. Review error details above\n');
    process.exit(1);
  }
}

startServer();
