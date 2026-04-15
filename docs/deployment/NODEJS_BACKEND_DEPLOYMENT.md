# Node.js Backend Deployment Status

## ✅ Deployment Started

Your Node.js backend is currently deploying to Railway service: **Fracadapt-V01**

**Build Progress:**
- ✅ Detected Node.js project
- ✅ Using npm package manager
- ✅ Installing dependencies with `npm ci`
- ✅ Deploy command: `node server.js`
- 🔄 Building... (in progress)

## Architecture

```
Railway Project: terrific-kindness
├── Service 1: Fracadapt-V01 (Node.js Backend) ← Currently deploying
│   ├── Port: 5005
│   ├── Entry: server.js
│   └── Dependencies: Express, Sequelize, SQLite, etc.
│
└── Service 2: Fracadapt-V01 (Python ML Service) ← Already deployed
    ├── Port: 5006
    ├── Entry: app.py
    └── Model: Downloads from S3
```

## Next Steps

### 1. Wait for Build to Complete (5-10 minutes)

Monitor the build:
```bash
railway logs --follow
```

### 2. Set Environment Variables

Once deployed, you need to set these variables:

```bash
# Get ML service URL first
cd server/ml-service
railway link
railway domain
# Copy the ML service URL

# Go back to root and set variables
cd ../..
railway link
# Select: Fracadapt-V01 (Node.js service)

# Set environment variables
railway variables set PORT=5005
railway variables set NODE_ENV=production
railway variables set ML_SERVICE_URL=https://your-ml-service-url.up.railway.app
railway variables set OPENTOPOGRAPHY_API_KEY=64694260cdf37167d79129453693013b
railway variables set PLANET_API_KEY=PLAK18d013309fa84834bdb00195e9f68e7a
railway variables set PLANET_USER_ID=760375ac-5b65-4aa2-8b87-540c88bd71e5
```

### 3. Configure Database

**Option A: Use SQLite (Simpler)**
- Railway will use the local SQLite database
- Data persists in Railway's ephemeral storage
- Good for development/testing

**Option B: Use PostgreSQL (Production)**
- Add PostgreSQL service in Railway
- Update connection string in your code
- Better for production with persistent data

### 4. Get Backend URL

```bash
railway domain
```

This will give you the Node.js backend URL like:
```
https://fracadapt-v01-production.up.railway.app
```

### 5. Test Backend

```bash
# Test health endpoint
curl https://your-backend-url.up.railway.app/api/v1/health

# Test fleet data
curl https://your-backend-url.up.railway.app/api/fleet/data
```

## Environment Variables Needed

| Variable | Value | Purpose |
|----------|-------|---------|
| PORT | 5005 | Backend port |
| NODE_ENV | production | Environment |
| ML_SERVICE_URL | https://ml-service-url.up.railway.app | ML service endpoint |
| OPENTOPOGRAPHY_API_KEY | 64694260cdf37167d79129453693013b | Elevation data |
| PLANET_API_KEY | PLAK18d013309fa84834bdb00195e9f68e7a | Satellite imagery |
| PLANET_USER_ID | 760375ac-5b65-4aa2-8b87-540c88bd71e5 | Planet Labs user |

## Troubleshooting

### Build Fails

Check logs:
```bash
railway logs --tail 100
```

Common issues:
- Missing dependencies in package.json
- Database connection errors
- Port configuration issues

### Service Won't Start

1. Check if PORT is set correctly
2. Verify server.js listens on process.env.PORT
3. Check for missing environment variables

### Can't Connect to ML Service

1. Verify ML service is running
2. Check ML_SERVICE_URL is set correctly
3. Test ML service health endpoint directly

## Current Status

Run these commands to check status:

```bash
# Check deployment status
railway status

# View logs
railway logs --follow

# Get service URL
railway domain

# List environment variables
railway variables
```

## What's Deployed

Your Node.js backend includes:
- ✅ Express API server
- ✅ SQLite database with Sequelize ORM
- ✅ Fleet management endpoints
- ✅ Mission management endpoints
- ✅ Terrain analysis services
- ✅ Integration with ML service
- ✅ API authentication and rate limiting

## Next: Update Frontend

Once backend is deployed, update your AWS Amplify frontend:

1. Go to AWS Amplify Console
2. Add environment variable:
   ```
   REACT_APP_API_URL=https://your-backend-url.up.railway.app
   ```
3. Redeploy frontend

## Complete Architecture

```
AWS Amplify (Frontend)
    ↓
Railway: Node.js Backend (Port 5005)
    ↓
Railway: Python ML Service (Port 5006)
    ↓
AWS S3: ML Model Storage
```

---

**Deployment in progress... Check logs with `railway logs --follow`**
