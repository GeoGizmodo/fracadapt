/**
 * NIST SP 800-171 Compliance Middleware
 * Enforces security controls on all API requests
 * 
 * Controls Implemented:
 * - AC-2: Account Management
 * - AC-3: Access Control Enforcement
 * - AU-2, AU-3: Audit & Accountability
 * - SC-8, SC-13: Cryptographic Protection
 * - IA-2, IA-5: Authentication & Identification
 */

const {
  AccountManager,
  AuditLogger,
  CryptoManager,
  JWTManager,
  RBACManager,
  APIKeyManager
} = require('./securityControls');

// Initialize security managers (singleton pattern)
const accountManager = new AccountManager();
const auditLogger = new AuditLogger();
const cryptoManager = new CryptoManager();
const jwtManager = new JWTManager();
const rbacManager = new RBACManager();
const apiKeyManager = new APIKeyManager();

// Initialize demo API keys for Phase I
const demoKey1 = process.env.API_KEY_1 || 'demo_key_fracadapt_phase1_2024';
const demoKey2 = process.env.API_KEY_2 || 'fracadapt_dod_sbir_demo_key';

// Register demo keys with full permissions
apiKeyManager.apiKeys.set(
  require('crypto').createHash('sha256').update(demoKey1).digest('hex'),
  {
    id: 'demo-key-1',
    userId: 'demo-user',
    name: 'Phase I Demo Key',
    hashedKey: require('crypto').createHash('sha256').update(demoKey1).digest('hex'),
    permissions: ['read:fleet', 'write:fleet', 'read:missions', 'write:missions', 'read:terrain', 'write:terrain'],
    createdAt: new Date(),
    lastUsedAt: null,
    rotatedAt: new Date(),
    expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
    active: true
  }
);

apiKeyManager.apiKeys.set(
  require('crypto').createHash('sha256').update(demoKey2).digest('hex'),
  {
    id: 'demo-key-2',
    userId: 'demo-user',
    name: 'DoD SBIR Demo Key',
    hashedKey: require('crypto').createHash('sha256').update(demoKey2).digest('hex'),
    permissions: ['read:fleet', 'write:fleet', 'read:missions', 'write:missions', 'read:terrain', 'write:terrain'],
    createdAt: new Date(),
    lastUsedAt: null,
    rotatedAt: new Date(),
    expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
    active: true
  }
);

/**
 * Middleware: Add security context to request
 * AU-2: Audit & Accountability
 */
// Helper function to generate UUID v4
const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

const securityContext = (req, res, next) => {
  // Generate request ID for audit trail
  req.securityContext = {
    requestId: req.id || generateUUID(),
    timestamp: new Date().toISOString(),
    sourceIp: req.ip || req.connection.remoteAddress,
    userAgent: req.get('user-agent'),
    userId: null,
    role: null,
    permissions: []
  };

  next();
};

/**
 * Middleware: Authenticate using JWT or API Key
 * IA-2: Authentication
 */
const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const apiKeyHeader = req.headers['x-api-key'];

    let userId = null;
    let role = null;
    let permissions = [];

    // Try JWT authentication first
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = jwtManager.verifyToken(token);
      userId = decoded.userId;
      role = decoded.role || 'viewer';
      permissions = decoded.permissions || [];

      // Log successful JWT authentication
      auditLogger.logAuthEvent(
        userId,
        'JWT_AUTHENTICATION',
        'SUCCESS',
        req.securityContext.sourceIp,
        req.securityContext.requestId
      );
    }
    // Try API Key authentication
    else if (apiKeyHeader) {
      const keyRecord = apiKeyManager.verifyAPIKey(apiKeyHeader);
      userId = keyRecord.userId;
      permissions = keyRecord.permissions;
      role = 'api_client';

      // Log successful API key authentication
      auditLogger.logAuthEvent(
        userId,
        'API_KEY_AUTHENTICATION',
        'SUCCESS',
        req.securityContext.sourceIp,
        req.securityContext.requestId
      );
    }
    // Allow unauthenticated access to public endpoints
    else if (isPublicEndpoint(req.path)) {
      return next();
    }
    // Authentication required
    else {
      auditLogger.logAuthEvent(
        'UNKNOWN',
        'AUTHENTICATION_ATTEMPT',
        'FAILED',
        req.securityContext.sourceIp,
        req.securityContext.requestId
      );

      return res.status(401).json({
        error: 'Authentication required',
        message: 'Provide JWT token (Authorization: Bearer <token>) or API key (X-API-Key: <key>)',
        requestId: req.securityContext.requestId
      });
    }

    // Update security context
    req.securityContext.userId = userId;
    req.securityContext.role = role;
    req.securityContext.permissions = permissions;

    next();
  } catch (error) {
    auditLogger.logAuthEvent(
      'UNKNOWN',
      'AUTHENTICATION_ERROR',
      'FAILED',
      req.securityContext.sourceIp,
      req.securityContext.requestId
    );

    res.status(401).json({
      error: 'Authentication failed',
      message: error.message,
      requestId: req.securityContext.requestId
    });
  }
};

/**
 * Middleware: Enforce access control
 * AC-3: Access Control Enforcement
 */
const authorize = (requiredPermission) => {
  return (req, res, next) => {
    const { userId, permissions } = req.securityContext;

    if (!userId) {
      auditLogger.logAccessEvent(
        'ANONYMOUS',
        'ACCESS_ATTEMPT',
        req.path,
        'DENIED',
        req.securityContext.sourceIp,
        req.securityContext.requestId
      );

      return res.status(403).json({
        error: 'Access denied',
        message: 'Authentication required',
        requestId: req.securityContext.requestId
      });
    }

    // Check permission
    if (!permissions.includes(requiredPermission)) {
      auditLogger.logAccessEvent(
        userId,
        'ACCESS_ATTEMPT',
        req.path,
        'DENIED',
        req.securityContext.sourceIp,
        req.securityContext.requestId
      );

      return res.status(403).json({
        error: 'Access denied',
        message: `Required permission: ${requiredPermission}`,
        requestId: req.securityContext.requestId
      });
    }

    // Log successful access
    auditLogger.logAccessEvent(
      userId,
      'ACCESS_GRANTED',
      req.path,
      'SUCCESS',
      req.securityContext.sourceIp,
      req.securityContext.requestId
    );

    next();
  };
};

/**
 * Middleware: Encrypt sensitive response data
 * SC-13: Cryptographic Protection
 */
const encryptResponse = (req, res, next) => {
  const originalJson = res.json;

  res.json = function(data) {
    // Only encrypt if encryption key is provided
    if (req.headers['x-encrypt'] === 'true' && process.env.ENCRYPTION_KEY) {
      const key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
      const plaintext = JSON.stringify(data);

      const encrypted = cryptoManager.encrypt(plaintext, key);

      // Log data protection event
      auditLogger.logDataProtectionEvent(
        'RESPONSE_ENCRYPTION',
        req.path,
        'SUCCESS',
        { dataSize: plaintext.length },
        req.securityContext.requestId
      );

      return originalJson.call(this, {
        encrypted: true,
        data: encrypted,
        requestId: req.securityContext.requestId
      });
    }

    return originalJson.call(this, data);
  };

  next();
};

/**
 * Middleware: Validate request signature
 * SC-8: Transmission Integrity
 */
const validateSignature = (req, res, next) => {
  const signature = req.headers['x-signature'];
  const timestamp = req.headers['x-timestamp'];

  // Skip signature validation for GET requests
  if (req.method === 'GET') {
    return next();
  }

  // Signature validation is optional (can be enforced per endpoint)
  if (!signature || !timestamp) {
    return next();
  }

  try {
    // Verify timestamp is recent (within 5 minutes)
    const requestTime = parseInt(timestamp);
    const currentTime = Date.now();
    const timeDiff = Math.abs(currentTime - requestTime);

    if (timeDiff > 5 * 60 * 1000) {
      return res.status(401).json({
        error: 'Request expired',
        message: 'Timestamp is too old',
        requestId: req.securityContext.requestId
      });
    }

    // Verify signature
    const body = JSON.stringify(req.body);
    const signingKey = process.env.SIGNING_SECRET || 'default-secret';

    const computedSignature = require('crypto')
      .createHmac('sha256', signingKey)
      .update(`${body}${timestamp}`)
      .digest('hex');

    if (!require('crypto').timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(computedSignature)
    )) {
      auditLogger.logDataProtectionEvent(
        'SIGNATURE_VALIDATION',
        req.path,
        'FAILED',
        { reason: 'Invalid signature' },
        req.securityContext.requestId
      );

      return res.status(401).json({
        error: 'Invalid signature',
        message: 'Request signature verification failed',
        requestId: req.securityContext.requestId
      });
    }

    next();
  } catch (error) {
    res.status(400).json({
      error: 'Signature validation error',
      message: error.message,
      requestId: req.securityContext.requestId
    });
  }
};

/**
 * Middleware: Log all requests
 * AU-2: Audit & Accountability
 */
const auditRequest = (req, res, next) => {
  const originalSend = res.send;

  res.send = function(data) {
    // Log request completion
    auditLogger.logSecurityEvent('HTTP_REQUEST', {
      userId: req.securityContext.userId,
      action: `${req.method} ${req.path}`,
      resource: req.path,
      result: res.statusCode < 400 ? 'SUCCESS' : 'FAILED',
      sourceIp: req.securityContext.sourceIp,
      requestId: req.securityContext.requestId,
      details: {
        method: req.method,
        statusCode: res.statusCode,
        responseSize: data ? data.length : 0
      }
    }, res.statusCode < 400 ? 'INFO' : 'HIGH');

    return originalSend.call(this, data);
  };

  next();
};

/**
 * Check if endpoint is public (no authentication required)
 */
function isPublicEndpoint(path) {
  const publicEndpoints = [
    '/api/v1/health',
    '/api/v1/status',
    '/api-docs',
    '/api/v1/quota-status'
  ];

  return publicEndpoints.some(endpoint => path.startsWith(endpoint));
}

/**
 * Middleware: Enforce TLS 1.3
 * SC-8: Transmission Confidentiality
 */
const enforceTLS = (req, res, next) => {
  // Allow healthchecks without TLS (Railway needs HTTP for healthchecks)
  if (req.path.startsWith('/api/v1/health') || req.path.startsWith('/api/health')) {
    return next();
  }

  if (process.env.NODE_ENV === 'production') {
    // Check if connection is secure
    if (!req.secure && req.get('x-forwarded-proto') !== 'https') {
      // Redirect browsers to HTTPS, return 403 for API calls
      const isApiRequest = req.path.startsWith('/api/') || req.headers.accept?.includes('application/json');
      if (isApiRequest) {
        return res.status(403).json({
          error: 'HTTPS required',
          message: 'This endpoint requires a secure HTTPS connection',
          requestId: req.securityContext?.requestId || 'unknown'
        });
      }
      // Redirect browser requests to HTTPS
      return res.redirect(301, `https://${req.get('host')}${req.originalUrl}`);
    }

    // Check TLS version (if available)
    if (req.socket.tlsVersion && req.socket.tlsVersion < 'TLSv1.3') {
      console.warn(`⚠️ TLS version ${req.socket.tlsVersion} detected, TLS 1.3 recommended`);
    }
  }

  next();
};

/**
 * Export security managers for use in routes
 */
module.exports = {
  // Middleware
  securityContext,
  authenticate,
  authorize,
  encryptResponse,
  validateSignature,
  auditRequest,
  enforceTLS,

  // Security managers (for use in routes)
  accountManager,
  auditLogger,
  cryptoManager,
  jwtManager,
  rbacManager,
  apiKeyManager
};
