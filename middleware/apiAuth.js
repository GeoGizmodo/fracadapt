/**
 * API Authentication Middleware
 * Implements API key + JWT authentication for DoD-compliant access control
 */

const crypto = require('crypto');
const { jwtManager } = require('./nistCompliance');

// Generate API keys for Phase I demo
const VALID_API_KEYS = new Set([
    process.env.API_KEY_1 || 'demo_key_fracadapt_phase1_2024',
    process.env.API_KEY_2 || 'fracadapt_dod_sbir_demo_key'
]);

/**
 * Validate API key or JWT Bearer token from request
 */
const validateApiKey = (req, res, next) => {
    // Allow health checks without auth
    if (req.path === '/api/v1/health' || req.path === '/api/v1/status') {
        return next();
    }

    // Allow auth routes without API key (they handle their own auth)
    if (req.path.startsWith('/api/auth/')) {
        return next();
    }

    const authHeader = req.headers['authorization'];
    const apiKey = req.headers['x-api-key'];

    // Try JWT Bearer token first
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        try {
            const decoded = jwtManager.verifyToken(token);
            if (decoded && decoded.userId) {
                req.userId = decoded.userId;
                req.userRole = decoded.role;
                req.authMethod = 'jwt';
                return next();
            }
        } catch (err) {
            // JWT failed, fall through to API key check
        }
    }

    // Try API key (from X-API-Key header)
    const key = apiKey || (authHeader && !authHeader.startsWith('Bearer ') ? authHeader : null);

    if (key && VALID_API_KEYS.has(key)) {
        req.apiKey = key;
        req.userId = hashApiKey(key);
        req.authMethod = 'apikey';
        return next();
    }

    if (!key && !authHeader) {
        return res.status(401).json({
            type: 'https://fracadapt.mil/errors/authentication',
            title: 'Authentication Required',
            status: 401,
            detail: 'API key or Bearer token required. Include X-API-Key or Authorization header.',
            instance: req.path
        });
    }

    console.warn(`🚨 Invalid auth attempt from ${req.ip}`);
    return res.status(403).json({
        type: 'https://fracadapt.mil/errors/forbidden',
        title: 'Invalid Credentials',
        status: 403,
        detail: 'The provided API key or token is not valid.',
        instance: req.path
    });
};

/**
 * Hash API key for audit logs (don't log raw keys)
 */
function hashApiKey(apiKey) {
    return crypto.createHash('sha256').update(apiKey).digest('hex').substring(0, 8);
}

/**
 * Generate new API key (for admin use)
 */
function generateApiKey() {
    return 'frac_' + crypto.randomBytes(32).toString('hex');
}

module.exports = {
    validateApiKey,
    generateApiKey
};
