# ML Service Deployment to Railway with Sleep Mode

## Overview

This guide explains how to deploy the FracAdapt ML Enhancement Service to Railway.app with sleep mode enabled for cost optimization.

**Deployment Type**: CPU-based inference (no GPU required)
**Cost**: ~$2-5/month with sleep mode
**Cold Start**: 40-80 seconds (first request after sleep)
**Warm Response**: 1-2 seconds (subsequent requests)

---

## Prerequisites

- Railway.app account (free to start)
- GitHub repository with FracAdapt code
- Trained RCAN model at `server/ml-service/rcan_dem_enhancement.pth`

---

## Step 1: Prepare ML Service for Deployment

### 1.1 Create Railway Configuration File

Create `server/ml-service/railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build": {
    "builder": "NIXPACKS"
  },
  "deploy": {
    "startCommand": "python app.py",
    "healthcheckPath": "/health",
    "healthcheckTimeout": 300,
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 3
  }
}
```

### 1.2 Update requirements.txt (CPU-Optimized)

Ensure `server/ml-service/requirements.txt` uses CPU-only PyTorch:

```txt
flask==3.0.0
flask-cors==4.0.0
torch==2.1.0
torchvision==0.16.0
numpy==1.24.3
Pillow==10.1.0
```

**Note**: Railway will automatically install CPU version of PyTorch.

### 1.3 Verify Model File Size

```bash
# Check model size (should be ~189MB)
ls -lh server/ml-service/rcan_dem_enhancement.pth
```

If model is too large (>500MB), consider using Git LFS or uploading separately.

---

## Step 2: Deploy to Railway

### 2.1 Create New Service

1. Go to [Railway Dashboard](https://railway.app/dashboard)
2. Click **"New Project"** → **"Deploy from GitHub repo"**
3. Select your FracAdapt repository
4. Click **"Add variables later"** (we'll configure next)

### 2.2 Configure Service

1. **Service Name**: `fracadapt-ml-service`
2. **Root Directory**: `server/ml-service`
3. **Build Command**: (Auto-detected from requirements.txt)
4. **Start Command**: `python app.py`

### 2.3 Set Environment Variables

In Railway dashboard → Your service → **Variables** tab:

```bash
PORT=5006
MODEL_PATH=rcan_dem_enhancement.pth
FLASK_ENV=production
```

**Note**: Railway will override PORT with their internal port, but Flask needs it defined.

### 2.4 Deploy

1. Click **"Deploy"**
2. Railway will:
   - Install Python dependencies (~3-5 minutes)
   - Download PyTorch CPU (~500MB)
   - Load your model
   - Start Flask server

3. Wait for **"Deployed"** status (green checkmark)

### 2.5 Get Public URL

1. Go to **Settings** tab
2. Scroll to **Networking** section
3. Click **"Generate Domain"**
4. Copy the URL (e.g., `https://fracadapt-ml-service.up.railway.app`)

---

## Step 3: Enable Sleep Mode (Cost Optimization)

### 3.1 Configure Sleep Settings

1. In Railway dashboard → Your ML service
2. Go to **Settings** tab
3. Scroll to **Sleep Mode** section
4. Enable **"Sleep after inactivity"**
5. Set **Inactivity timeout**: `5 minutes` (default)

### 3.2 How Sleep Mode Works

**Active State** (Service Running):
- Model loaded in memory (189MB RAM)
- Responds to requests instantly
- Billing: ~$0.01/hour

**Sleep State** (Service Stopped):
- No resources used
- No billing
- Triggered after 5 minutes of no requests

**Wake-Up Process** (First Request After Sleep):
1. Railway detects incoming request
2. Starts container (~20 seconds)
3. Installs dependencies (cached, ~10 seconds)
4. Loads model into memory (~20 seconds)
5. Processes request (~2 seconds)
6. **Total**: 40-80 seconds

**Subsequent Requests** (While Awake):
- Instant response (~1-2 seconds)
- Service stays awake for 5 minutes after last request

---

## Step 4: Update Backend to Use Railway ML Service

### 4.1 Add Environment Variable to Node.js Backend

In your Node.js backend `.env` (or Railway environment variables):

```bash
ML_SERVICE_URL=https://fracadapt-ml-service.up.railway.app
```

### 4.2 Update demEnhancementService.js

The service already uses `process.env.ML_SERVICE_URL`, so no code changes needed!

Verify in `server/services/demEnhancementService.js`:

```javascript
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:5006';
```

### 4.3 Test Connection

```bash
# Test health endpoint
curl https://fracadapt-ml-service.up.railway.app/health

# Expected response:
{
  "status": "healthy",
  "model_loaded": true,
  "device": "cpu",
  "gpu_available": false
}
```

---

## Step 5: Add Loading Indicator for Cold Starts

### 5.1 Update Frontend API Call

Modify `client/src/utils/mlEnhancementAPI.js`:

```javascript
export const enhanceDEM = async (elevationData, header) => {
  try {
    console.log('🚀 Requesting ML enhancement...');
    console.log('⏳ Note: First request may take 40-80 seconds (cold start)');
    
    const response = await axios.post(
      `${API_BASE_URL}/enhance-dem`,
      {
        demGrid: elevationData,
        header: header
      },
      {
        timeout: 120000, // 2 minutes timeout for cold starts
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );
    
    console.log('✅ ML enhancement complete');
    return response.data;
  } catch (error) {
    console.error('❌ ML enhancement failed:', error);
    throw error;
  }
};
```

### 5.2 Update TerrainIntelligence.jsx Loading Message

Add cold start warning in the loading state:

```javascript
{isEnhancing && (
  <div className="text-center py-8">
    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto mb-4"></div>
    <p className="text-gray-300">Enhancing terrain data with ML model...</p>
    <p className="text-sm text-yellow-400 mt-2">
      First enhancement may take up to 60 seconds (initializing service)
    </p>
  </div>
)}
```

---

## Step 6: Monitor and Optimize

### 6.1 View Logs

Railway Dashboard → Your service → **Logs** tab

Watch for:
- `✅ Model ready for inference` (service started)
- `📥 Enhancement Request` (incoming requests)
- `✅ Enhancement complete` (successful processing)

### 6.2 Monitor Costs

Railway Dashboard → **Usage** tab

Track:
- **Active hours**: Time service was running
- **Estimated cost**: Current month spending
- **Request count**: Number of enhancements

### 6.3 Optimize Sleep Settings

If users complain about cold starts:
- Increase timeout to 10-15 minutes
- Trade-off: Higher cost but fewer cold starts

If cost is too high:
- Decrease timeout to 3 minutes
- Trade-off: More cold starts but lower cost

---

## Cost Breakdown

### With Sleep Mode (Recommended)

**Assumptions**:
- 50 route analyses per day
- Each analysis triggers 1 ML enhancement
- Service sleeps between uses

**Calculation**:
```
Active time per request: 2 seconds (warm) or 60 seconds (cold)
Average active time: ~10 seconds per request
Daily active time: 50 requests × 10 seconds = 500 seconds = 8.3 minutes
Monthly active time: 8.3 min/day × 30 days = 250 minutes = 4.2 hours

Cost: 4.2 hours × $0.01/hour = $0.042/month
Railway minimum: $5/month (includes all services)

Total: ~$5/month (Railway base plan)
```

### Without Sleep Mode

**Calculation**:
```
Active time: 24 hours/day × 30 days = 720 hours
Cost: 720 hours × $0.01/hour = $7.20/month
Railway minimum: $5/month

Total: ~$7-10/month
```

**Savings with Sleep Mode**: ~$2-5/month

---

## Troubleshooting

### Issue: Service Won't Start

**Symptoms**: Deployment fails, logs show errors

**Solutions**:
1. Check `requirements.txt` has correct versions
2. Verify model file exists at `server/ml-service/rcan_dem_enhancement.pth`
3. Check Railway logs for specific error messages
4. Ensure Python version is 3.10+ (Railway default)

### Issue: Cold Start Takes Too Long (>2 minutes)

**Symptoms**: First request times out

**Solutions**:
1. Increase timeout in frontend API call to 180 seconds
2. Check Railway logs for slow model loading
3. Consider reducing model size or using model quantization
4. Verify Railway instance has enough memory (should auto-scale)

### Issue: Model Not Found Error

**Symptoms**: `Model weights not found at rcan_dem_enhancement.pth`

**Solutions**:
1. Verify model file is committed to Git (not in .gitignore)
2. Check file size (<100MB for GitHub, use Git LFS if larger)
3. Ensure `MODEL_PATH` environment variable is correct
4. Check Railway build logs for file copy errors

### Issue: Out of Memory Error

**Symptoms**: Service crashes during inference

**Solutions**:
1. Railway auto-scales memory, but check instance size
2. Reduce batch size in `dem_processor.py` if processing large DEMs
3. Consider upgrading Railway plan for more memory
4. Implement DEM chunking for very large areas

### Issue: High Costs Despite Sleep Mode

**Symptoms**: Monthly bill higher than expected

**Solutions**:
1. Check Railway usage dashboard for active hours
2. Verify sleep mode is enabled (Settings → Sleep Mode)
3. Reduce inactivity timeout to 3 minutes
4. Check for health check pings keeping service awake
5. Disable health checks if not needed (Settings → Health Checks)

---

## Production Checklist

Before going live:

- [ ] Sleep mode enabled (5-minute timeout)
- [ ] Environment variables set (PORT, MODEL_PATH)
- [ ] Public domain generated and tested
- [ ] Backend updated with Railway URL
- [ ] Frontend timeout increased to 120 seconds
- [ ] Loading indicator shows cold start warning
- [ ] Health endpoint tested (`/health`)
- [ ] Test enhancement endpoint (`/enhance-dem`)
- [ ] Monitor logs for first 24 hours
- [ ] Set up Railway usage alerts (optional)

---

## Alternative: Keep Service Always Warm

If cold starts are unacceptable, disable sleep mode:

1. Railway Dashboard → Your service → Settings
2. **Sleep Mode** → Disable
3. Service will run 24/7
4. Cost: ~$7-10/month
5. All requests instant (no cold starts)

**When to use**:
- Production environment with frequent use
- Users expect instant responses
- Cost is not a concern
- SLA requirements for uptime

---

## Next Steps

1. **Deploy to Railway** following steps above
2. **Test cold start** behavior with first request
3. **Monitor costs** for first week
4. **Adjust sleep timeout** based on usage patterns
5. **Consider GPU upgrade** if CPU is too slow (Railway supports GPU instances)

---

## Additional Resources

- [Railway Documentation](https://docs.railway.app/)
- [Railway Pricing](https://railway.app/pricing)
- [Railway Sleep Mode Guide](https://docs.railway.app/reference/sleep-mode)
- [PyTorch CPU vs GPU Performance](https://pytorch.org/docs/stable/notes/cpu_threading_torchscript_inference.html)

---

## Summary

**Deployment**: 10-15 minutes
**Cost**: $2-5/month with sleep mode
**Performance**: 40-80s cold start, 1-2s warm requests
**Maintenance**: Zero (Railway handles everything)

Railway with sleep mode is the optimal balance of cost, simplicity, and performance for FracAdapt's ML enhancement feature.
