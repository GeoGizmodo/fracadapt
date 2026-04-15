# FracAdapt Security Quick Reference
## Common Tasks & Commands

---

## Authentication

### Register User
```bash
curl -X POST http://localhost:5005/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "john.doe",
    "password": "SecureP@ssw0rd123!",
    "email": "john@example.com",
    "role": "commander"
  }'
```

### Login
```bash
curl -X POST http://localhost:5005/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "john.doe",
    "password": "SecureP@ssw0rd123!"
  }'
```

### Refresh Token
```bash
curl -X POST http://localhost:5005/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken": "<refreshToken>"}'
```

### Logout
```bash
curl -X POST http://localhost:5005/api/auth/logout \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{"accessToken": "<accessToken>", "refreshToken": "<refreshToken>"}'
```

### Change Password
```bash
curl -X POST http://localhost:5005/api/auth/change-password \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "currentPassword": "OldP@ssw0rd123!",
    "newPassword": "NewP@ssw0rd456!"
  }'
```

---

## API Key Management

### Generate API Key
```bash
curl -X POST http://localhost:5005/api/auth/api-keys \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Production Integration",
    "permissions": ["fleet:read", "missions:read"]
  }'
```

### Use API Key
```bash
curl http://localhost:5005/api/fleet/data \
  -H "X-API-Key: frac_abc123def456..."
```

### Rotate API Key
```bash
curl -X POST http://localhost:5005/api/auth/api-keys/{keyId}/rotate \
  -H "Authorization: Bearer <accessToken>"
```

### Revoke API Key
```bash
curl -X DELETE http://localhost:5005/api/auth/api-keys/{keyId} \
  -H "Authorization: Bearer <accessToken>"
```

---

## Audit Logging

### View All Audit Logs
```bash
curl http://localhost:5005/api/auth/audit-log \
  -H "Authorization: Bearer <accessToken>"
```

### Filter by Event Type
```bash
curl "http://localhost:5005/api/auth/audit-log?eventType=AUTHENTICATION" \
  -H "Authorization: Bearer <accessToken>"
```

### Filter by Severity
```bash
curl "http://localhost:5005/api/auth/audit-log?severity=HIGH" \
  -H "Authorization: Bearer <accessToken>"
```

### Filter by User
```bash
curl "http://localhost:5005/api/auth/audit-log?userId=john.doe" \
  -H "Authorization: Bearer <accessToken>"
```

### Filter by Date Range
```bash
curl "http://localhost:5005/api/auth/audit-log?startDate=2025-11-01&endDate=2025-11-30" \
  -H "Authorization: Bearer <accessToken>"
```

### Limit Results
```bash
curl "http://localhost:5005/api/auth/audit-log?limit=50" \
  -H "Authorization: Bearer <accessToken>"
```

---

## Protected Endpoints

### Access Fleet Data
```bash
curl http://localhost:5005/api/fleet/data \
  -H "Authorization: Bearer <accessToken>"
```

### Add Vehicle
```bash
curl -X POST http://localhost:5005/api/fleet/vehicle \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "brand": "Prime Mover",
    "type": "MRAP",
    "model": "M1025",
    "mileage": 5000,
    "baseId": "base-001"
  }'
```

### List Missions
```bash
curl http://localhost:5005/api/missions \
  -H "Authorization: Bearer <accessToken>"
```

### Create Mission
```bash
curl -X POST http://localhost:5005/api/missions \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Route Patrol",
    "locationData": {...},
    "analysisData": {...},
    "summary": {...}
  }'
```

---

## Environment Setup

### Generate Security Keys
```bash
# JWT Secret
openssl rand -base64 32

# Signing Secret
openssl rand -hex 32

# Encryption Key
openssl rand -hex 32
```

### Create .env File
```bash
cp .env.example .env
# Edit .env and add generated keys
```

### Verify Environment
```bash
# Check if .env is in .gitignore
grep "\.env" .gitignore

# Verify environment variables are set
echo $JWT_SECRET
echo $SIGNING_SECRET
echo $ENCRYPTION_KEY
```

---

## Security Headers

### Check Security Headers
```bash
curl -I https://api.fracadapt.com/api/v1/health
```

### Expected Headers
```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Content-Security-Policy: default-src 'self'; ...
Referrer-Policy: strict-origin-when-cross-origin
```

---

## Troubleshooting

### "Authentication required" Error
```bash
# Ensure token is included
curl http://localhost:5005/api/fleet/data \
  -H "Authorization: Bearer <accessToken>"

# Or use API key
curl http://localhost:5005/api/fleet/data \
  -H "X-API-Key: <apiKey>"
```

### "Access denied" Error
```bash
# Check user permissions
curl http://localhost:5005/api/auth/audit-log \
  -H "Authorization: Bearer <accessToken>"

# Look for ACCESS_CONTROL events with DENIED result
```

### "Account locked" Error
```bash
# Account is locked after 5 failed login attempts
# Wait 30 minutes or contact admin to unlock
```

### "Token expired" Error
```bash
# Refresh the token
curl -X POST http://localhost:5005/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken": "<refreshToken>"}'
```

### "Invalid signature" Error
```bash
# Verify signing secret is correct
# Check timestamp is recent (within 5 minutes)
# Ensure request body hasn't been modified
```

---

## Password Policy

### Requirements
- Minimum 12 characters
- At least one uppercase letter (A-Z)
- At least one lowercase letter (a-z)
- At least one number (0-9)
- At least one special character (!@#$%^&*()_+-=[]{}';:"\\|,.<>/?

### Example Valid Passwords
- `SecureP@ssw0rd123!`
- `MyP@ssw0rd2025!`
- `FracAdapt#2025Secure`

### Example Invalid Passwords
- `password123` (no uppercase, no special char)
- `Pass123` (too short, no special char)
- `PASSWORD123!` (no lowercase)

---

## Role Permissions

### Admin
```
fleet:read, fleet:write, fleet:delete
missions:read, missions:write, missions:delete
users:read, users:write, users:delete
audit:read
security:manage
```

### Commander
```
fleet:read, fleet:write
missions:read, missions:write
audit:read
```

### Technician
```
fleet:read, fleet:write
missions:read
```

### Viewer
```
fleet:read
missions:read
```

---

## API Key Permissions

### Available Permissions
```
fleet:read          - Read fleet data
fleet:write         - Modify fleet data
fleet:delete        - Delete fleet data
missions:read       - Read missions
missions:write      - Create/modify missions
missions:delete     - Delete missions
users:read          - Read user accounts
users:write         - Modify user accounts
users:delete        - Delete user accounts
audit:read          - Read audit logs
security:manage     - Manage security settings
```

### Example: Read-Only API Key
```bash
curl -X POST http://localhost:5005/api/auth/api-keys \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Read-Only Integration",
    "permissions": ["fleet:read", "missions:read"]
  }'
```

---

## Request Signing (Optional)

### Generate Signature
```javascript
const crypto = require('crypto');
const timestamp = Date.now();
const body = JSON.stringify(payload);
const signingSecret = process.env.SIGNING_SECRET;

const signature = crypto
  .createHmac('sha256', signingSecret)
  .update(`${body}${timestamp}`)
  .digest('hex');
```

### Include in Request
```bash
curl -X POST http://localhost:5005/api/missions \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -H "X-Signature: <signature>" \
  -H "X-Timestamp: <timestamp>" \
  -d '<body>'
```

---

## Response Encryption (Optional)

### Request Encrypted Response
```bash
curl http://localhost:5005/api/fleet/data \
  -H "Authorization: Bearer <accessToken>" \
  -H "X-Encrypt: true"
```

### Decrypt Response
```javascript
const crypto = require('crypto');
const key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');

const decipher = crypto.createDecipheriv(
  'aes-256-gcm',
  key,
  Buffer.from(data.iv, 'hex')
);

decipher.setAuthTag(Buffer.from(data.authTag, 'hex'));

let decrypted = decipher.update(data.encryptedData, 'hex', 'utf8');
decrypted += decipher.final('utf8');

const plaintext = JSON.parse(decrypted);
```

---

## Monitoring

### Monitor Failed Logins
```bash
curl "http://localhost:5005/api/auth/audit-log?eventType=AUTHENTICATION&severity=HIGH" \
  -H "Authorization: Bearer <adminToken>"
```

### Monitor Access Denials
```bash
curl "http://localhost:5005/api/auth/audit-log?eventType=ACCESS_CONTROL&severity=HIGH" \
  -H "Authorization: Bearer <adminToken>"
```

### Monitor API Key Usage
```bash
curl "http://localhost:5005/api/auth/audit-log?eventType=API_KEY_AUTHENTICATION" \
  -H "Authorization: Bearer <adminToken>"
```

### Monitor Account Lockouts
```bash
curl "http://localhost:5005/api/auth/audit-log?eventType=ACCOUNT_CREATION&severity=HIGH" \
  -H "Authorization: Bearer <adminToken>"
```

---

## Maintenance

### Rotate API Keys
```bash
# Before expiration (90 days)
curl -X POST http://localhost:5005/api/auth/api-keys/{keyId}/rotate \
  -H "Authorization: Bearer <accessToken>"
```

### Rotate JWT Secret
```bash
# Annually or after compromise
# 1. Generate new secret: openssl rand -base64 32
# 2. Update JWT_SECRET in .env
# 3. Restart server
# 4. All existing tokens become invalid
```

### Review Audit Logs
```bash
# Weekly review
curl "http://localhost:5005/api/auth/audit-log?limit=100" \
  -H "Authorization: Bearer <adminToken>"
```

---

## Quick Checklist

### Daily
- [ ] Check failed authentication attempts
- [ ] Review access denials
- [ ] Monitor API key usage

### Weekly
- [ ] Review audit log summary
- [ ] Check for suspicious patterns
- [ ] Verify security headers

### Monthly
- [ ] Update dependencies
- [ ] Review security patches
- [ ] Conduct vulnerability scan

### Quarterly
- [ ] Security audit
- [ ] Penetration testing
- [ ] Access control review

### Annually
- [ ] Rotate JWT secret
- [ ] Full security assessment
- [ ] Update security policies

---

**Quick Reference Version:** 1.0  
**Last Updated:** November 24, 2025
