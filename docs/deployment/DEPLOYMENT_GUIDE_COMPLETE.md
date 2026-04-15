# Complete FracAdapt Deployment Guide

Step-by-step guide to deploy your full stack application.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│ AWS Amplify (Frontend)                                       │
│ - React Application                                          │
│ - Calls Node.js Backend API                                  │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ Railway Service #1: Node.js Backend                          │
│ - Express API (server.js)                                    │
│ - Port 5005                                                  │
│ - Fleet management, missions, terrain analysis               │
│ - Calls ML service when enhancement needed                   │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ Railway Service #2: Python ML Service (NEW)                  │
│ - Flask API (app.py)                                         │
│ - Port 5006                                                  │
│ - DEM enhancement using RCAN model                           │
│ - Downloads model from S3 on startup                         │
└─────────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────────┐
│ AWS S3 Bucket                                                │
│ - Stores ML model (rcan_dem_enhancement.pth - 180 MB)        │
│ - Public URL for Railway to download                         │
└─────────────────────────────────────────────────────────────┘
```

---

# Part 1: Upload ML Model to S3 (15 minutes)

## Step 1.1: Install AWS CLI (if not installed)

**Check if installed:**
```bash
aws --version
```

**If not installed, download from:**
https://aws.amazon.com/cli/

**Or install via PowerShell:**
```powershell
msiexec.exe /i https://awscli.amazonaws.com/AWSCLIV2.msi
```

## Step 1.2: Configure AWS CLI

```bash
aws configure
```

Enter:
- **AWS Access Key ID**: [Your AWS access key]
- **AWS Secret Access Key**: [Your AWS secret key]
- **Default region**: us-east-1 (or your preferred region)
- **Default output format**: json

**Get credentials from:**
AWS Console → IAM → Users → Your User → Security Credentials → Create Access Key

## Step 1.3: Create S3 Bucket

```bash
# Create bucket (use a unique name)
aws s3 mb s3://fracadapt-ml-models

# Verify bucket created
aws s3 ls
```

**Note:** Bucket names must be globally unique. If "fracadapt-ml-models" is taken, try:
- `fracadapt-ml-models-[your-name]`
- `fracadapt-ml-[random-number]`

## Step 1.4: Upload ML Model to S3

```bash
# Navigate to your project
cd "C:\Users\aniss\Desktop\Website Files\Aneesh\FracAdapt-main (2)\FracAdapt-main"

# Upload model
aws s3 cp server/ml-service/rcan_dem_enhancement.pth s3://fracadapt-ml-models/models/rcan_dem_enhancement.pth

# Verify upload
aws s3 ls s3://fracadapt-ml-models/models/
```

## Step 1.5: Make Model Publicly Accessible

**Option A: Make entire bucket public (simpler)**
```bash
# Remove block public access
aws s3api put-public-access-block --bucket fracadapt-ml-models --public-access-block-configuration "BlockPublicAcls=false,IgnorePublicAcls=false,BlockPublicPolicy=false,RestrictPublicBuckets=false"

# Add bucket policy for public read
aws s3api put-bucket-policy --bucket fracadapt-ml-models --policy '{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::fracadapt-ml-models/*"
    }
  ]
}'
```

**Option B: Make only the model file public**
```bash
aws s3api put-object-acl --bucket fracadapt-ml-models --key models/rcan_dem_enhancement.pth --acl public-read
```

## Step 1.6: Get Model URL

Your model URL will be:
```
https://fracadapt-ml-models.s3.amazonaws.com/models/rcan_dem_enhancement.pth
```

**Test the URL:**
```bash
curl -I https://fracadapt-ml-models.s3.amazonaws.com/models/rcan_dem_enhancement.pth
```

Should return `HTTP/1.1 200 OK`

**✅ CHECKPOINT:** Copy this URL - you'll need it for Railway!

---

# Part 2: Create Railway ML Service (20 minutes)

## Step 2.1: Prepare ML Service for Deployment

First, let's make sure all files are ready:

```bash
cd server/ml-service

# Check files exist
ls
```

You should see:
- `app.py`
- `model_loader.py`
- `dem_processor.py`
- `requirements.txt`
- `download_model.py`
- `Procfile`
- `railway.json`
- `nixpacks.toml`

## Step 2.2: Create New Railway Service via CLI

```bash
# Make sure you're in ml-service directory
cd server/ml-service

# Create new service
railway up
```

This will:
1. Create a new deployment
2. Upload your code
3. Build and deploy

**Wait for build to complete...**

## Step 2.3: Set Environment Variables

```bash
# Set MODEL_URL (use your S3 URL from Step 1.6)
railway variables set MODEL_URL=https://fracadapt-ml-models.s3.amazonaws.com/models/rcan_dem_enhancement.pth

# Set PORT
railway variables set PORT=5006

# Set Python unbuffered output
railway variables set PYTHONUNBUFFERED=1

# Verify variables
railway variables
```

## Step 2.4: Configure Service Settings

```bash
# Open Railway dashboard
railway open
```

In the Railway dashboard:

1. **Click on your new service**
2. **Go to Settings**
3. **Set Service Name:** "ML-Enhancement-Service"
4. **Healthcheck Configuration:**
   - Path: `/health`
   - Timeout: 300 seconds
5. **Sleep Mode (Optional - for cost savings):**
   - Enable sleep mode
   - Timeout: 5 minutes
6. **Click "Save"**

## Step 2.5: Get ML Service URL

```bash
# Generate domain
railway domain

# Copy the URL (something like):
# https://ml-enhancement-service-production.up.railway.app
```

**✅ CHECKPOINT:** Copy this URL - you'll need it for the Node.js backend!

## Step 2.6: Test ML Service

```bash
# Test health endpoint
curl https://your-ml-service-url.up.railway.app/health

# Should return:
# {
#   "status": "healthy",
#   "model_loaded": true,
#   "device": "cpu",
#   ...
# }
```

## Step 2.7: View Logs

```bash
# Watch logs in real-time
railway logs --follow
```

Look for:
```
📥 Downloading model from: https://...
✅ Model downloaded successfully: 180.71 MB
🚀 FracAdapt ML Enhancement Service
✅ Service ready on port 5006
```

---

# Part 3: Update Node.js Backend (5 minutes)

## Step 3.1: Add ML Service URL to Node.js Backend

Your Node.js backend needs to know where the ML service is.

**Option A: Environment Variable (Recommended)**

In Railway dashboard for your Node.js service:
```bash
# Switch to Node.js service
railway link

# Set ML service URL
railway variables set ML_SERVICE_URL=https://your-ml-service-url.up.railway.app
```

**Option B: Update Code Directly**

Edit `server/services/demEnhancementService.js`:
```javascript
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:5006';
```

## Step 3.2: Verify Node.js Backend Can Call ML Service

The Node.js backend should already have code to call the ML service. Check:

```bash
# View the DEM enhancement service
cat server/services/demEnhancementService.js
```

It should have something like:
```javascript
const response = await axios.post(`${ML_SERVICE_URL}/enhance-dem`, {
  demGrid: demData,
  header: header
});
```

---

# Part 4: Update Frontend (AWS Amplify) (10 minutes)

## Step 4.1: Update Frontend Environment Variables

Your frontend needs to know the Node.js backend URL (not the ML service - it calls backend, backend calls ML).

**In AWS Amplify Console:**

1. Go to AWS Amplify Console
2. Select your app
3. Go to "Environment variables"
4. Add/Update:
   ```
   REACT_APP_API_URL=https://your-nodejs-backend.up.railway.app
   ```

## Step 4.2: Update Frontend Code (if needed)

Check `client/src/utils/mlEnhancementAPI.js`:

```javascript
const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5005';

// Frontend calls Node.js backend
// Node.js backend calls ML service
export const enhanceDEM = async (demData, header) => {
  const response = await axios.post(`${API_URL}/api/v1/terrain/enhance-dem`, {
    demGrid: demData,
    header: header
  });
  return response.data;
};
```

## Step 4.3: Redeploy Frontend

```bash
# Commit changes
git add .
git commit -m "Update API URLs for production"
git push origin main

# AWS Amplify will auto-deploy
```

---

# Part 5: Testing End-to-End (10 minutes)

## Step 5.1: Test ML Service Directly

```bash
curl -X POST https://your-ml-service-url.up.railway.app/enhance-dem \
  -H "Content-Type: application/json" \
  -d '{
    "demGrid": [[100, 101], [102, 103]],
    "header": {
      "ncols": 2,
      "nrows": 2,
      "xllcorner": -119.7,
      "yllcorner": 37.5,
      "cellsize": 0.000833333,
      "nodata_value": -32768
    }
  }'
```

## Step 5.2: Test Node.js Backend

```bash
curl https://your-nodejs-backend.up.railway.app/api/v1/health
```

## Step 5.3: Test Frontend

1. Open your Amplify URL in browser
2. Navigate to Terrain Intelligence
3. Create a route
4. Click "Enhance with ML"
5. Should see enhanced 10m DEM data

---

# Troubleshooting

## ML Service Issues

**Model download fails:**
```bash
# Check MODEL_URL is set
railway variables

# Test S3 URL directly
curl -I https://your-s3-url.com/model.pth
```

**Health check fails:**
```bash
# View logs
railway logs --follow

# Check if app is listening on PORT
# Should see: "Service ready on port 5006"
```

**Out of memory:**
- ML service needs at least 2GB RAM
- Check Railway plan limits
- Consider upgrading Railway plan

## Node.js Backend Issues

**Can't reach ML service:**
```bash
# Check ML_SERVICE_URL is set
railway variables

# Test ML service health
curl https://your-ml-service-url.up.railway.app/health
```

## Frontend Issues

**API calls fail:**
- Check REACT_APP_API_URL in Amplify
- Check CORS settings in Node.js backend
- Check browser console for errors

---

# Cost Estimate

## With Sleep Mode (Recommended)

- **ML Service**: $2-5/month (sleeps after 5 min)
- **Node.js Backend**: $5-10/month (always on)
- **S3 Storage**: $0.50/month (180 MB model)
- **S3 Bandwidth**: $0.10/month (minimal downloads)
- **AWS Amplify**: $0-5/month (depends on traffic)

**Total: ~$8-20/month**

## Without Sleep Mode

- **ML Service**: $10-15/month (always on)
- **Node.js Backend**: $5-10/month
- **S3**: $0.60/month
- **Amplify**: $0-5/month

**Total: ~$16-30/month**

---

# Quick Reference Commands

```bash
# S3 Commands
aws s3 ls s3://fracadapt-ml-models/models/
aws s3 cp local-file.pth s3://bucket/path/file.pth

# Railway Commands
railway login
railway link
railway status
railway logs --follow
railway variables
railway domain
railway open

# Test Endpoints
curl https://ml-service.up.railway.app/health
curl https://backend.up.railway.app/api/v1/health
```

---

# Next Steps After Deployment

1. ✅ Monitor Railway logs for errors
2. ✅ Test ML enhancement in production
3. ✅ Set up monitoring/alerts in Railway
4. ✅ Consider adding caching for enhanced DEMs
5. ✅ Document API endpoints for team
6. ✅ Set up CI/CD for automated deployments

---

# Support

- Railway Docs: https://docs.railway.app
- AWS S3 Docs: https://docs.aws.amazon.com/s3/
- AWS Amplify Docs: https://docs.amplify.aws/

**You're all set! 🚀**
