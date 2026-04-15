/**
 * Rate Limiting Middleware
 * Prevents API abuse and ensures fair usage
 * DoD Requirement: Protect against denial-of-service attacks
 * Access Limits: (daily / per minute)
    Directions V2 (2000 / 40) 
    Export V2 (100 / 5) 
    Isochrones V2 (500 / 20) 
    Matrix V2 (500 / 40) 
    Snap V2 (2000 / 100) 
    Elevation Line (200 / 40) 
    Elevation Point (2000 / 100) 
    Geocode Autocomplete (1000 / 100) 
    Geocode Reverse (1000 / 100) 
    Geocode Search (1000 / 100) 
    Optimization (500 / 40) 
    POIs (500 / 60) 
*/

const rateLimit = require('express-rate-limit');

/**
 * General API rate limiter
 * 100 requests per 15 minutes per IP
 */
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests per window
    message: {
        type: 'https://fracadapt.mil/errors/rate-limit',
        title: 'Rate Limit Exceeded',
        status: 429,
        detail: 'Too many requests. Limit: 100 requests per 15 minutes.',
        retryAfter: '15 minutes'
    },
    standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
    legacyHeaders: false, // Disable `X-RateLimit-*` headers
    skip: (req) => {
        // Skip rate limiting for health checks
        return req.path === '/api/v1/health' || req.path === '/api/v1/status';
    },
    handler: (req, res) => {
        console.warn(`⚠️  Rate limit exceeded from ${req.ip}`);
        res.status(429).json({
            type: 'https://fracadapt.mil/errors/rate-limit',
            title: 'Rate Limit Exceeded',
            status: 429,
            detail: 'Too many requests. Please wait before retrying.',
            instance: req.path
        });
    }
});

/**
 * Strict rate limiter for expensive operations
 * 10 requests per 15 minutes (fractal analysis, large terrain queries)
 */
const strictLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: {
        type: 'https://fracadapt.mil/errors/rate-limit-strict',
        title: 'Analysis Rate Limit Exceeded',
        status: 429,
        detail: 'Too many analysis requests. Limit: 10 per 15 minutes.',
        retryAfter: '15 minutes'
    },
    standardHeaders: true,
    legacyHeaders: false
});

/**
 * Authentication rate limiter
 * Prevent brute-force attacks
 */
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5, // 5 failed auth attempts
    skipSuccessfulRequests: true,
    message: {
        type: 'https://fracadapt.mil/errors/auth-rate-limit',
        title: 'Too Many Authentication Attempts',
        status: 429,
        detail: 'Too many failed authentication attempts. Please wait 15 minutes.',
        retryAfter: '15 minutes'
    }
});

/**
 * ML Enhancement rate limiter
 * Limit expensive ML enhancement operations
 * 5 requests per 15 minutes (GPU-intensive operations)
 */
const mlEnhancementLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: {
        type: 'https://fracadapt.mil/errors/ml-rate-limit',
        title: 'ML Enhancement Rate Limit Exceeded',
        status: 429,
        detail: 'Too many ML enhancement requests. Limit: 5 per 15 minutes.',
        retryAfter: '15 minutes'
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        console.warn(`⚠️  ML enhancement rate limit exceeded from ${req.ip}`);
        res.status(429).json({
            type: 'https://fracadapt.mil/errors/ml-rate-limit',
            title: 'ML Enhancement Rate Limit Exceeded',
            status: 429,
            detail: 'ML enhancement is limited to 5 requests per 15 minutes. Please try again later.',
            instance: req.path
        });
    }
});

module.exports = {
    apiLimiter,
    strictLimiter,
    authLimiter,
    mlEnhancementLimiter
};

