# 🚨 FracAdapt Backend - Pre-Production Audit Report

**Audit Date:** November 24, 2025  
**Status:** ⚠️ **BLOCKED - CRITICAL ISSUES FOUND**  
**Deployment Confidence:** 25%

---

## Executive Summary

The FracAdapt backend has **significant security and operational issues** that must be resolved before production deployment. While the codebase demonstrates good architectural patterns and comprehensive error handling, there are **3 critical security vulnerabilities**, **4 high-priority issues**, and several medium-priority concerns that pose real risks in a production environment.

**Key Findings:**
- ✅ Good: Proper async/await usage, comprehensive error handling, rate limiting
- ✅ Good: Input validation on critical endpoints, proper database associations
- ✅ Good: Structured logging with emoji prefixes for clarity
- ❌ Critical: Hardcoded API keys in source code (exposed in git)
- ❌ Critical: Open CORS policy (`*`) - allows any origin
- ❌ Critical: Sensitive data in environment file (committed to repo)
- ❌ High: Unused npm packages (security surface area)
- ❌ High: Missing helmet security headers
- ⚠️ Medium: Verification queries causing N+1 patterns
- ⚠️ Medium: Large JSON payloads (100MB limit) without validation

---

## 1. 🔴 CRITICAL ISSUES (Must Fix Before Deploy)

### 1.1 Hardcoded API Key in Source Code

**File:** `server/services/routingService.js` (Line 11)  
**Severity:** CRITICAL  
**Risk:** API key exposed in git history, can be used by attackers to exhaust quotas

```javascript
// ❌ VULNERABLE
this.orsApiKey = 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjFjZmYzMGIzMDFiYzRlMjRhNjJmOTFjZDVhMjJkOWM1IiwiaCI6Im11cm11cjY0In0=';
```

**Fix:**
```javascript
// ✅ SECURE
this.orsApiKey = process.env.ORS_API_KEY;
if (!this.orsApiKey) {
  throw new Error('ORS_API_KEY environment variable not set');
}
```

**Action Items:**
1. Move API key to `.env` file
2. Rotate the exposed API key immediately
3. Add `.env` to `.gitignore` (verify it's there)
4. Scrub git history: `git filter-branch --tree-filter 'rm -f server/services/routingService.js' HEAD`
5. Force push to remove from history

---

### 1.2 Exposed Secrets in `.env` File

**File:** `.env` (Lines 7-13)  
**Severity:** CRITICAL → ✅ PARTIALLY RESOLVED (Feb 4, 2026)  
**Risk:** Real API keys and credentials committed to repository

```properties
# ❌ VULNERABLE - These are real credentials (OLD - ROTATED)
OPENTOPOGRAPHY_API_KEY=944ff94b9d8178966dcf6078c06d042e  # ✅ ROTATED to new key
PLANET_API_KEY=PLAK68de33f7d60648ed8162fd2388f90092
PLANET_USER_ID=760375ac-5b65-4aa2-8b87-540c88bd71e5
API_KEY_1=demo_key_fracadapt_phase1_2024
API_KEY_2=fracadapt_dod_sbir_demo_key
```

**Status Update (Feb 4, 2026):**
- ✅ OpenTopography API key rotated to new key: `64694260cdf37167d79129453693013b`
- ⚠️ Old key should be revoked at OpenTopography portal if still active
- ⚠️ Planet API credentials still exposed and need rotation
- ⚠️ `.env` file still tracked in git - needs to be removed

**Fix:**
1. ✅ DONE: Rotate OpenTopography API key
2. TODO: Revoke old OpenTopography key at provider
3. TODO: Rotate Planet API credentials
4. TODO: Create `.env.example` with placeholder values
5. TODO: Remove `.env` from git: `git rm --cached .env`
3. Rotate ALL exposed API keys immediately
4. Use AWS Secrets Manager or Azure Key Vault for production
5. Implement secret rotation policy

**Production Setup:**
```bash
# Use environment variables from deployment platform
# Railway: Set via dashboard
# AWS: Use Secrets Manager
# Azure: Use Key Vault
```

---

### 1.3 Open CORS Policy

**File:** `server.js` (Line 17)  
**Severity:** CRITICAL  
**Risk:** Allows any origin to access API, enables CSRF attacks

```javascript
// ❌ VULNERABLE - Allows all origins
app.use(cors());
```

**Fix:**
```javascript
// ✅ SECURE - Whitelist specific origins
const allowedOrigins = [
  'https://fracadapt.example.com',
  'https://app.fracadapt.example.com',
  process.env.FRONTEND_URL
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('CORS not allowed'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-API-Key', 'Authorization']
}));
```

---

## 2. 🟠 HIGH PRIORITY ISSUES (Should Fix)

### 2.1 Missing Helmet Security Headers

**File:** `server.js`  
**Severity:** HIGH  
**Risk:** Missing HTTP security headers (X-Frame-Options, X-Content-Type-Options, etc.)

**Current State:** Helmet is imported but NOT used

```javascript
// ❌ VULNERABLE - Helmet imported but not applied
const helmet = require('helmet');
// ... but never called with app.use(helmet())
```

**Fix:**
```javascript
// ✅ SECURE
const helmet = require('helmet');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
    },
  },
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true
  },
  frameguard: { action: 'deny' },
  noSniff: true,
  xssFilter: true,
}));
```

**Location:** Add after CORS middleware in `server.js` (line 18)

---

### 2.2 Unused npm Packages (Security Surface Area)

**Severity:** HIGH  
**Risk:** Unused packages increase attack surface and maintenance burden

**Unused Packages:**
- `aws-sdk` (v2.1692.0) - Not used anywhere
- `redis` (v5.9.0) - Not used anywhere
- `node-fetch` (v3.3.2) - Not used anywhere
- `jsonwebtoken` (v9.0.2) - Not used anywhere

**Fix:**
```bash
npm uninstall aws-sdk redis node-fetch jsonwebtoken
npm install --save-dev npm-check-updates
npx ncu -u  # Check for outdated packages
```

**Updated package.json:**
```json
{
  "dependencies": {
    "axios": "^1.13.1",
    "cors": "^2.8.5",
    "dotenv": "^17.2.3",
    "express": "^5.1.0",
    "express-rate-limit": "^8.2.1",
    "helmet": "^8.1.0",
    "js-yaml": "^4.1.0",
    "sequelize": "^6.37.7",
    "sqlite3": "^5.1.7",
    "swagger-ui-express": "^5.0.1",
    "uuid": "^13.0.0"
  }
}
```

---

### 2.3 Missing `.env.example` File

**Severity:** HIGH  
**Risk:** Developers don't know what environment variables are required

**Fix:** Create `.env.example`:
```properties
# Server Configuration
PORT=5005
NODE_ENV=development

# External APIs (get from respective services)
OPENTOPOGRAPHY_API_KEY=your_key_here
PLANET_API_KEY=your_key_here
PLANET_USER_ID=your_user_id_here
ORS_API_KEY=your_key_here

# Cache Settings
ENABLE_ELEVATION_CACHE=true
ENABLE_SATELLITE_CACHE=true

# API Authentication (generate new keys for production)
API_KEY_1=your_api_key_here
API_KEY_2=your_api_key_here

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:3005
```

---

### 2.4 Missing Input Validation on Large Payloads

**File:** `server.js` (Lines 19-20)  
**Severity:** HIGH  
**Risk:** 100MB payload limit without validation allows DoS attacks

```javascript
// ⚠️ RISKY - No validation on payload size
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));
```

**Fix:**
```javascript
// ✅ SECURE - Validate payload content
app.use(express.json({ 
  limit: '50mb',  // Reduced from 100mb
  verify: (req, res, buf, encoding) => {
    // Validate JSON structure
    try {
      JSON.parse(buf);
    } catch (e) {
      throw new Error('Invalid JSON payload');
    }
  }
}));

app.use(express.urlencoded({ 
  limit: '50mb', 
  extended: true,
  parameterLimit: 100  // Limit number of parameters
}));
```

---

## 3. 🟡 MEDIUM PRIORITY ISSUES (Recommended)

### 3.1 N+1 Query Pattern in Mission Completion

**File:** `server/routes/missions.js` (Lines 816, 825)  
**Severity:** MEDIUM  
**Risk:** Fetches vehicle twice after save, causing unnecessary database queries

```javascript
// ❌ N+1 PATTERN
await vehicle.save();

// Verify the save worked by fetching fresh from database
const verifyVehicle = await Vehicle.findByPk(vehicleId);  // ← Extra query

// Later...
await Component.update(...);  // ← Another query
```

**Fix:**
```javascript
// ✅ OPTIMIZED
await vehicle.save();

// Skip verification query in production
if (process.env.NODE_ENV === 'development') {
  const verifyVehicle = await Vehicle.findByPk(vehicleId);
  console.log('🔍 Verification:', verifyVehicle.health);
}

// Batch update components
await Component.update(
  { engine, suspension, brakes, transmission },
  { where: { vehicleId } }
);
```

---

### 3.2 Verification Queries After Saves

**File:** `server/routes/missions.js` (Lines 438, 816)  
**Severity:** MEDIUM  
**Risk:** Multiple verification queries add latency

**Locations:**
- Line 438: `const verifyVehicle = await Vehicle.findByPk(vehicleId);`
- Line 816: `const verifyVehicle = await Vehicle.findByPk(vehicleId);`

**Fix:** Remove verification queries or move to debug-only logging:
```javascript
if (process.env.DEBUG_QUERIES === 'true') {
  const verify = await Vehicle.findByPk(vehicleId);
  console.log('🔍 Debug verification:', verify.health);
}
```

---

### 3.3 Missing Request ID / Correlation Tracking

**Severity:** MEDIUM  
**Risk:** Cannot trace requests through logs in production

**Fix:** Add correlation ID middleware:
```javascript
const { v4: uuidv4 } = require('uuid');

app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  res.setHeader('X-Request-ID', req.id);
  
  // Add to all logs
  const originalLog = console.log;
  console.log = (...args) => {
    originalLog(`[${req.id}]`, ...args);
  };
  
  next();
});
```

---

### 3.4 Missing Rate Limit on Health Check Endpoint

**File:** `server.js` (Line 107)  
**Severity:** MEDIUM  
**Risk:** Health check endpoint not rate-limited, can be used for reconnaissance

```javascript
// ⚠️ NO RATE LIMIT
app.get(`${API_V1}/health`, (req, res) => {
  res.json({ status: 'healthy', ... });
});
```

**Fix:**
```javascript
const healthLimiter = rateLimit({
  windowMs: 60 * 1000,  // 1 minute
  max: 30,  // 30 requests per minute
  skip: (req) => req.ip === '127.0.0.1'  // Skip localhost
});

app.get(`${API_V1}/health`, healthLimiter, (req, res) => {
  res.json({ status: 'healthy', ... });
});
```

---

### 3.5 Sensitive Data in Error Responses

**File:** `server.js` (Line 252)  
**Severity:** MEDIUM  
**Risk:** Exposes internal error details to clients

```javascript
// ⚠️ RISKY - Exposes error details
res.status(500).json({ 
  error: 'Failed to fetch elevation data',
  message: error.message,
  details: error.response?.data || error.toString()  // ← Exposes internals
});
```

**Fix:**
```javascript
// ✅ SECURE - Hide internals in production
res.status(500).json({ 
  error: 'Failed to fetch elevation data',
  message: process.env.NODE_ENV === 'production' 
    ? 'Internal server error' 
    : error.message,
  requestId: req.id  // For support tickets
});
```

---

## 4. 🔵 LOW PRIORITY / CLEANUP

### 4.1 Unused Database Migration Files

**Files:**
- `server/database/add-mission-history-column.js`
- `server/database/check-mission-history.js`
- `server/database/clear-mission-history.js`
- `server/database/clear-saved-missions.js`
- `server/database/fix-double-stringified-history.js`
- `server/database/force-sync-missions.js`
- `server/database/migrate-missions-table.js`
- `server/database/reset-database.js`

**Recommendation:** Archive these in a `migrations/archive/` folder or document their purpose

---

### 4.2 Emoji Logging in Production

**Severity:** LOW  
**Issue:** Emoji prefixes in logs may cause issues with log aggregation services

**Current:**
```javascript
console.log(`📊 Elevation request for bbox:`, bbox);
```

**Recommendation:** Use structured logging for production:
```javascript
const logger = {
  info: (msg, data) => console.log(JSON.stringify({ level: 'info', msg, data, timestamp: new Date() })),
  error: (msg, data) => console.error(JSON.stringify({ level: 'error', msg, data, timestamp: new Date() })),
};

logger.info('Elevation request', { bbox });
```

---

### 4.3 Missing API Documentation for New Endpoints

**Severity:** LOW  
**Issue:** `/api/v1/terrain/fractal-analysis` and `/api/v1/terrain/route-analysis` not documented in OpenAPI spec

**Fix:** Update `openapi.yaml` with these endpoints

---

## 5. 🗑 SAFE TO DELETE

These files are safe to remove:

- `server/database/add-mission-history-column.js` - One-time migration
- `server/database/check-mission-history.js` - Debug utility
- `server/database/clear-mission-history.js` - Debug utility
- `server/database/clear-saved-missions.js` - Debug utility
- `server/database/fix-double-stringified-history.js` - One-time fix
- `server/database/force-sync-missions.js` - One-time sync
- `server/database/migrate-missions-table.js` - One-time migration
- `server/database/reset-database.js` - Dev-only utility

**Action:** Archive to `server/database/archive/` for reference

---

## 6. ⚡ PERFORMANCE IMPROVEMENTS

### 6.1 Add Database Query Caching

**Recommendation:** Cache frequently accessed data (countries, bases)

```javascript
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 600 });  // 10 minute TTL

router.get('/bases', async (req, res) => {
  const cached = cache.get('bases');
  if (cached) return res.json(cached);
  
  const bases = await Base.findAll({ include: [...] });
  cache.set('bases', bases);
  res.json(bases);
});
```

---

### 6.2 Implement Pagination on Large Queries

**Current Issue:** `/api/fleet/data` returns ALL vehicles without pagination

```javascript
// ⚠️ RISKY - No pagination
const countries = await Country.findAll({ include: [...] });
```

**Fix:**
```javascript
// ✅ OPTIMIZED
const { page = 1, limit = 100 } = req.query;
const offset = (page - 1) * limit;

const { count, rows } = await Country.findAndCountAll({
  include: [...],
  limit,
  offset,
  order: [['name', 'ASC']]
});

res.json({
  data: rows,
  pagination: { page, limit, total: count, pages: Math.ceil(count / limit) }
});
```

---

### 6.3 Add Response Compression

**Fix:**
```javascript
const compression = require('compression');
app.use(compression());  // Add before routes
```

---

## 7. 🔐 SECURITY HARDENING

### 7.1 Implement API Key Rotation

**Recommendation:** Rotate API keys every 90 days

```javascript
// In middleware/apiAuth.js
const VALID_API_KEYS = new Map([
  ['key_v1_2024', { active: true, rotatedAt: '2024-01-01' }],
  ['key_v2_2024', { active: false, rotatedAt: '2024-04-01' }],
]);

const validateApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  const keyInfo = VALID_API_KEYS.get(apiKey);
  
  if (!keyInfo || !keyInfo.active) {
    return res.status(403).json({ error: 'Invalid or expired API key' });
  }
  
  next();
};
```

---

### 7.2 Add Request Signing for Critical Operations

**Recommendation:** Sign requests with HMAC for mission completion

```javascript
const crypto = require('crypto');

function verifySignature(req, secret) {
  const signature = req.headers['x-signature'];
  const body = JSON.stringify(req.body);
  const hash = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return hash === signature;
}

router.post('/:id/complete', (req, res, next) => {
  if (!verifySignature(req, process.env.SIGNING_SECRET)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  next();
});
```

---

### 7.3 Add SQL Injection Protection

**Current State:** Using Sequelize ORM (good), but verify all queries

**Recommendation:** Audit all raw queries:
```javascript
// ❌ VULNERABLE - Raw query
await sequelize.query(`SELECT * FROM vehicles WHERE id = '${vehicleId}'`);

// ✅ SECURE - Parameterized
await sequelize.query('SELECT * FROM vehicles WHERE id = ?', {
  replacements: [vehicleId],
  type: QueryTypes.SELECT
});
```

---

### 7.4 Implement Rate Limiting on Authentication

**Current:** No rate limiting on API key validation

**Fix:** Already implemented in `middleware/rateLimiter.js` but not used on auth endpoint

```javascript
const { authLimiter } = require('./middleware/rateLimiter');

app.post('/api/auth/validate', authLimiter, validateApiKey, (req, res) => {
  res.json({ valid: true });
});
```

---

## 8. ✅ FINAL GO/NO-GO SUMMARY

### Status: 🔴 **BLOCKED - DO NOT DEPLOY**

**Blockers:**
1. ❌ Hardcoded API key in `routingService.js` (CRITICAL)
2. ❌ Exposed secrets in `.env` file (CRITICAL)
3. ❌ Open CORS policy allowing all origins (CRITICAL)
4. ❌ Missing Helmet security headers (HIGH)
5. ❌ Unused npm packages increasing attack surface (HIGH)

**Deployment Confidence:** 25%

**Top 3 Risks Remaining:**
1. **API Key Exposure** - Attackers can use hardcoded key to exhaust quotas and incur costs
2. **CORS Misconfiguration** - Enables CSRF attacks and unauthorized API access
3. **Missing Security Headers** - Vulnerable to clickjacking, XSS, and other header-based attacks

---

## 9. 📋 REMEDIATION CHECKLIST

### Phase 1: Critical Fixes (Before Any Deployment)
- [ ] Remove hardcoded API key from `routingService.js`
- [ ] Move all secrets to `.env` and rotate exposed keys
- [ ] Implement CORS whitelist
- [ ] Add Helmet security headers
- [ ] Remove unused npm packages
- [ ] Create `.env.example` file
- [ ] Verify `.env` is in `.gitignore`
- [ ] Scrub git history of exposed secrets

### Phase 2: High Priority (Before Production)
- [ ] Add request ID correlation tracking
- [ ] Implement rate limiting on health check
- [ ] Hide error details in production responses
- [ ] Add database query caching
- [ ] Implement pagination on large queries
- [ ] Add response compression

### Phase 3: Medium Priority (Before GA)
- [ ] Remove verification queries
- [ ] Archive migration files
- [ ] Implement structured logging
- [ ] Add API key rotation mechanism
- [ ] Implement request signing for critical operations
- [ ] Audit all raw SQL queries

### Phase 4: Low Priority (Ongoing)
- [ ] Update OpenAPI documentation
- [ ] Add integration tests
- [ ] Set up security scanning in CI/CD
- [ ] Implement centralized logging (ELK, Datadog, etc.)

---

## 10. 🚀 DEPLOYMENT READINESS TIMELINE

**Estimated Time to Production Ready:** 2-3 weeks

| Phase | Tasks | Effort | Timeline |
|-------|-------|--------|----------|
| Critical Fixes | 8 items | 4-6 hours | Day 1-2 |
| High Priority | 6 items | 6-8 hours | Day 3-4 |
| Medium Priority | 6 items | 8-10 hours | Day 5-7 |
| Testing & QA | Integration tests, security scan | 16-20 hours | Week 2 |
| Deployment | Staging → Production | 4-6 hours | Week 3 |

---

## 11. 📞 NEXT STEPS

1. **Immediate (Today):**
   - [ ] Rotate all exposed API keys
   - [ ] Remove hardcoded secrets from code
   - [ ] Implement CORS whitelist

2. **This Week:**
   - [ ] Complete all critical and high-priority fixes
   - [ ] Run security audit again
   - [ ] Deploy to staging environment

3. **Next Week:**
   - [ ] Penetration testing
   - [ ] Load testing
   - [ ] Final security review

4. **Production Deployment:**
   - [ ] Blue-green deployment strategy
   - [ ] Monitoring and alerting setup
   - [ ] Incident response plan

---

**Report Generated:** November 24, 2025  
**Auditor:** Kiro AI Security Audit  
**Status:** Ready for remediation
