# Railway NodeJS-Backend Configuration Fix

## Problem

The NodeJS-Backend service in Railway is showing ML service logs instead of Node.js backend logs. This indicates the service is pointing to the wrong directory.

## Root Cause

Railway's NodeJS-Backend service is configured with:
- **Wrong Root Directory**: `/server/ml-service` (ML service directory)
- **Should Be**: `/` (project root)

## Solution

### Step 1: Check Current Configuration

1. Go to Railway dashboard: https://railway.app
2. Select project "terrific-kindness"
3. Click on "NodeJS-Backend" service
4. Go to "Settings" tab
5. Check "Root Directory" setting

### Step 2: Fix Root Directory

**Current (WRONG):**
```
Root Directory: server/ml-service
```

**Should Be (CORRECT):**
```
Root Directory: /
```

Or leave it blank (defaults to root).

### Step 3: Verify Other Settings

Ensure these settings are correct:

**Build Settings:**
- Build Command: (leave empty, uses package.json)
- Start Command: `npm start`

**Environment Variables:**
```
PORT=5005
NODE_ENV=production
JWT_SECRET=<your-secret>
OPENTOPOGRAPHY_API_KEY=<your-key>
PLANET_API_KEY=<your-key>
PLANET_USER_ID=<your-id>
```

**GitHub Integration:**
- Repository: `Allexzaa/Fracadapt-V01`
- Branch: `dev-v01`
- Root Directory: `/` (or blank)

### Step 4: Redeploy

After fixing the root directory:
1. Click "Deploy" button to trigger a new deployment
2. Watch the logs to confirm Node.js backend starts correctly
3. Look for these log messages:
   ```
   🔄 Starting FracAdapt Server...
   🔐 Checking API Key Configuration...
   📖 API Documentation: http://localhost:5005/api-docs
   ✅ Database initialized successfully
   🚀 Server running on port 5005
   ```

### Step 5: Test Health Endpoint

Once deployed, test the health endpoint:

```bash
curl https://nodejs-backend-production-1424.up.railway.app/api/v1/health
```

Expected response:
```json
{
  "status": "healthy",
  "version": "1.0.0",
  "timestamp": "2026-02-11T...",
  "services": {
    "elevation": "configured",
    "satellite": "configured",
    "routing": "operational",
    "cache": "enabled"
  }
}
```

## Why This Happened

Railway allows multiple services from the same Git repository by specifying different root directories. The ML-Service correctly uses `server/ml-service` as its root directory, but the NodeJS-Backend should use the project root (`/`).

## Verification Checklist

- [ ] Root directory is `/` or blank
- [ ] Start command is `npm start`
- [ ] Environment variables are set
- [ ] GitHub integration points to correct repo and branch
- [ ] Health endpoint returns 200 OK
- [ ] Logs show Node.js/Express startup messages (not Flask)
- [ ] Database initializes successfully

## Current Service URLs

- **NodeJS-Backend**: https://nodejs-backend-production-1424.up.railway.app
- **ML-Service**: https://ml-service-production-57e3.up.railway.app

## Next Steps After Fix

1. Update frontend `REACT_APP_API_URL` to point to NodeJS-Backend URL
2. Update frontend `REACT_APP_ML_SERVICE_URL` to point to ML-Service URL
3. Test all API endpoints from frontend
4. Deploy frontend to AWS Amplify

## Railway Configuration File

A `railway.toml` file has been added to the project root to ensure correct configuration:

```toml
[build]
builder = "NIXPACKS"

[deploy]
startCommand = "npm start"
restartPolicyType = "ON_FAILURE"
restartPolicyMaxRetries = 10

healthcheckPath = "/api/v1/health"
healthcheckTimeout = 100

[env]
NODE_ENV = "production"
```

This file will be automatically detected by Railway and used for the NodeJS-Backend service.
