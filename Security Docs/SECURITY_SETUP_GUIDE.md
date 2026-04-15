# FracAdapt Security Setup Guide
## NIST SP 800-171 Phase 1 Implementation

**Estimated Setup Time:** 30 minutes  
**Difficulty Level:** Intermediate

---

## Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- OpenSSL installed (for key generation)
- Git configured

---

## Step 1: Generate Security Keys

Generate required cryptographic keys for production deployment:

```bash
# Generate JWT Secret (32 bytes, base64 encoded)
JWT_SECRET=$(openssl rand -base64 32)
echo "JWT_SECRET=$JWT_SECRET"

# Generate Signing Secret (32 bytes, hex encoded)
SIGNING_SECRET=$(openssl rand -hex 32)
echo "SIGNING_SECRET=$SIGNING_SECRET"

# Generate Encryption Key (32 bytes, hex encoded)
ENCRYPTION_KEY=$(openssl rand -hex 32)
echo "ENCRYPTION_KEY=$ENCRYPTION_KEY"
```

**Save these values securely** - you'll need them for the `.env` file.

---

## Step 2: Configure Environment Variables

1. Copy the example configuration:
```bash
cp .env.example .env
```

2. Edit `.env` and add your generated keys:
```bash
# Security Configuration
JWT_SECRET=<paste_jwt_secret_here>
SIGNING_SECRET=<paste_signing_secret_here>
ENCRYPTION_KEY=<paste_encryption_key_here>

# External APIs
OPENTOPOGRAPHY_API_KEY=<your_api_key>
ORS_API_KEY=<your_api_key>
PLANET_API_KEY=<your_api_key>

# Deployment
NODE_ENV=production
FRONTEND_URL=https://your-domain.com
```

3. Verify `.env` is in `.gitignore`:
```bash
cat .gitignore | grep "\.env"
# Should output: .env
```

---

## Step 3: Install Dependencies

Remove unused packages and install required ones:

```bash
# Remove unused packages
npm uninstall aws-sdk redis node-fetch

# Install dependencies
npm install

# Verify installation
npm list | grep -E "helmet|jsonwebtoken|uuid"
```

---

## Step 4: Initialize Database

```bash
# Initialize database with security tables
node server/database/init.js

# Verify database was created
ls -lh server/database/fleet.db
```

---

## Step 5: Create Initial Admin User

Create a script to set up the first admin user:

```bash
cat > setup-admin.js << 'EOF'
const { accountManager, rbacManager } = require('./middleware/nistCompliance');

const userId = 'admin';
const password = 'ChangeMe@123456';  // Change this!
const email = 'admin@fracadapt.com';

try {
  // Create admin account
  const account = accountManager.createAccount(userId, password, {
    email,
    role: 'admin',
    createdAt: new Date()
  });

  // Assign admin role
  rbacManager.assignRole(userId, 'admin');

  console.log('✅ Admin account created successfully');
  console.log(`   User ID: ${userId}`);
  console.log(`   Email: ${email}`);
  console.log(`   Role: admin`);
  console.log('\n⚠️  IMPORTANT: Change the password immediately after first login!');
  console.log('   Use: POST /api/auth/change-password');
} catch (error) {
  console.error('❌ Failed to create admin account:', error.message);
  process.exit(1);
}
EOF

node setup-admin.js
```

---

## Step 6: Start the Server

```bash
# Development mode (with auto-reload)
npm run server

# Production mode
NODE_ENV=production npm start
```

**Expected output:**
```
🔐 Authentication & Rate Limiting: ✅ Enabled
🔐 Security Headers: ✅ Enabled (Helmet)
🔐 CORS: ✅ Enabled (Whitelist)
📡 SERVER ENDPOINTS:
   ├─ Main Server:    http://localhost:5005
   ├─ API Docs:       http://localhost:5005/api-docs
   ├─ Health Check:   http://localhost:5005/api/v1/health
   └─ Auth API:       http://localhost:5005/api/auth
```

---

## Step 7: Test Authentication

### 1. Register a new user:
```bash
curl -X POST http://localhost:5005/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "testuser",
    "password": "TestP@ssw0rd123!",
    "email": "test@example.com",
    "role": "viewer"
  }'
```

**Expected response:**
```json
{
  "success": true,
  "message": "Account created successfully",
  "userId": "testuser",
  "email": "test@example.com",
  "role": "viewer"
}
```

### 2. Login:
```bash
curl -X POST http://localhost:5005/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "testuser",
    "password": "TestP@ssw0rd123!"
  }'
```

**Expected response:**
```json
{
  "success": true,
  "message": "Login successful",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "expiresIn": 3600,
  "user": {
    "userId": "testuser",
    "email": "test@example.com",
    "role": "viewer",
    "permissions": ["fleet:read", "missions:read"]
  }
}
```

### 3. Access protected endpoint:
```bash
curl http://localhost:5005/api/fleet/data \
  -H "Authorization: Bearer <accessToken>"
```

---

## Step 8: Generate API Keys

```bash
# Generate API key for integration
curl -X POST http://localhost:5005/api/auth/api-keys \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Integration Key",
    "permissions": ["fleet:read", "missions:read"]
  }'
```

**Expected response:**
```json
{
  "success": true,
  "apiKey": "frac_abc123def456...",
  "id": "key-uuid-here",
  "expiresAt": "2026-02-24T10:30:45.123Z",
  "warning": "Store this key securely. You will not be able to see it again."
}
```

---

## Step 9: Configure CORS for Production

Update `.env` with your frontend URL:

```bash
FRONTEND_URL=https://your-frontend-domain.com
```

The server will automatically whitelist this origin.

---

## Step 10: Enable HTTPS in Production

### Using Let's Encrypt with Certbot:

```bash
# Install Certbot
sudo apt-get install certbot python3-certbot-nginx

# Generate certificate
sudo certbot certonly --standalone -d api.fracadapt.com

# Configure Node.js to use certificate
# (Or use a reverse proxy like Nginx)
```

### Using Nginx as reverse proxy:

```nginx
server {
    listen 443 ssl http2;
    server_name api.fracadapt.com;

    ssl_certificate /etc/letsencrypt/live/api.fracadapt.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.fracadapt.com/privkey.pem;
    ssl_protocols TLSv1.3 TLSv1.2;
    ssl_ciphers HIGH:!aNULL:!MD5;

    location / {
        proxy_pass http://localhost:5005;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

## Step 11: Set Up Monitoring & Alerting

### Monitor authentication failures:

```bash
# Watch for failed login attempts
curl http://localhost:5005/api/auth/audit-log?eventType=AUTHENTICATION&severity=HIGH \
  -H "Authorization: Bearer <adminToken>"
```

### Set up log aggregation:

```bash
# Example: Send logs to CloudWatch
# Configure in .env:
CLOUDWATCH_LOG_GROUP=/fracadapt/backend
CLOUDWATCH_LOG_STREAM=production
```

---

## Step 12: Security Checklist

Before deploying to production, verify:

- [ ] All environment variables are set in `.env`
- [ ] `.env` file is in `.gitignore`
- [ ] HTTPS/TLS 1.3 is enabled
- [ ] CORS whitelist is configured
- [ ] Admin account password has been changed
- [ ] API keys have been generated for integrations
- [ ] Audit logging is enabled
- [ ] Database backups are configured
- [ ] Monitoring and alerting are set up
- [ ] Security headers are verified (check with curl -I)

---

## Verification Commands

### Check security headers:
```bash
curl -I https://api.fracadapt.com/api/v1/health

# Should include:
# Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
# X-Content-Type-Options: nosniff
# X-Frame-Options: DENY
# Content-Security-Policy: ...
```

### Verify TLS version:
```bash
openssl s_client -connect api.fracadapt.com:443 -tls1_3

# Should show: Protocol: TLSv1.3
```

### Test authentication:
```bash
# Should fail without token
curl http://localhost:5005/api/fleet/data
# Response: 401 Unauthorized

# Should succeed with token
curl http://localhost:5005/api/fleet/data \
  -H "Authorization: Bearer <token>"
# Response: 200 OK
```

### Check audit logs:
```bash
curl http://localhost:5005/api/auth/audit-log \
  -H "Authorization: Bearer <adminToken>"
```

---

## Troubleshooting

### "JWT_SECRET not set" error
```bash
# Verify environment variable is set
echo $JWT_SECRET

# If empty, add to .env and restart server
JWT_SECRET=<your_secret_here>
```

### "CORS not allowed" error
```bash
# Verify FRONTEND_URL is set correctly
echo $FRONTEND_URL

# Check allowed origins in server.js
# Update FRONTEND_URL in .env if needed
```

### "HTTPS required" error in production
```bash
# Verify TLS is enabled
# Check x-forwarded-proto header if behind proxy
curl -H "X-Forwarded-Proto: https" http://localhost:5005/api/v1/health
```

### "Account locked" error
```bash
# Account is locked after 5 failed login attempts
# Wait 30 minutes or manually unlock in database
# Or reset password via admin panel
```

---

## Next Steps

1. **Deploy to staging environment**
   - Test all authentication flows
   - Verify audit logging
   - Load test with security controls

2. **Conduct security review**
   - Penetration testing
   - Vulnerability scanning
   - Code review

3. **Deploy to production**
   - Use blue-green deployment
   - Monitor for errors
   - Have rollback plan ready

4. **Ongoing maintenance**
   - Rotate API keys every 90 days
   - Review audit logs weekly
   - Update dependencies monthly
   - Conduct security audits quarterly

---

## Support

For security issues or questions:
- Review `SECURITY_IMPLEMENTATION.md` for detailed documentation
- Check `PRODUCTION_AUDIT_REPORT.md` for known issues
- Contact security team for sensitive matters

---

**Setup Guide Version:** 1.0  
**Last Updated:** November 24, 2025
