# Railway Deployment Guide - ML Enhancement Service

Complete guide for deploying the FracAdapt ML Enhancement Service to Railway with sleep mode and S3 model storage.

## Prerequisites

1. Railway account (https://railway.app)
2. ML model uploaded to S3 or accessible URL
3. Git repository with ML service code

## Part 1: Upload Model to S3

### Option A: AWS S3 (Recommended)

1. **Create S3 Bucket**
   ```bash
   aws s3 mb s3://fracadapt-ml-models
   ```

2. **Upload Model**
   ```bash
   aws s3 cp server/ml-service/rcan_dem_enhancement.pth s3://fracadapt-ml-models/models/rcan_dem_enhancement.pth
   ```

3. **Make Public (or use presigned URL)**
   ```bash
   # Option 1: Make public
   aws s3api put-object-acl --bucket fracadapt-ml-models --key models/rcan_dem_enhancement.pth --acl public-read
   
   # Option 2: Generate presigned URL (expires in 7 days)
   aws s3 presign s3://fracadapt-ml-models/models/rcan_dem_enhancement.pth --expires-in 604800
   ```

4. **Get Model URL**
   ```
   https://fracadapt-ml-models.s3.amazonaws.com/models/rcan_dem_enhancement.pth
   ```

### Option B: Alternative Storage

- **Google Cloud Storage**: Similar process, get public URL
- **Azure Blob Storage**: Upload and get public URL
- **Direct URL**: Any publicly accessible HTTPS URL

## Part 2: Deploy to Railway

### Step 1: Create New Project

1. Go to https://railway.app
2. Click "New Project"
3. Select "Deploy from GitHub repo"
4. Connect your GitHub account
5. Select your FracAdapt repository
6. Choose the `dev-v01` branch

### Step 2: Configure Service

1. **Set Root Directory**
   - In project settings, set root directory to: `server/ml-service`
   - This tells Railway to deploy only the ML service

2. **Set Environment Variables**
   Click "Variables" tab and add:
   
   ```
   MODEL_URL=https://fracadapt-ml-models.s3.amazonaws.com/models/rcan_dem_enhancement.pth
   PORT=5006
   PYTHONUNBUFFERED=1
   ```

3. **Configure Build**
   - Railway will auto-detect Python and use `requirements.txt`
   - Build command: `pip install -r requirements.txt`
   - Start command: `python app.py`

### Step 3: Enable Sleep Mode (Cost Optimization)

1. Go to project "Settings"
2. Scroll to "Sleep Mode"
3. Enable sleep mode
4. Set inactivity timeout: **5 minutes**

**Sleep Mode Behavior:**
- Service sleeps after 5 minutes of no requests
- First request after sleep: 40-80 second cold start
- Subsequent requests: Instant response
- Cost: ~$2-5/month (vs ~$10-15/month always-on)

### Step 4: Deploy

1. Click "Deploy"
2. Watch build logs for:
   ```
   📥 Downloading model from: https://...
   Progress: 100.0% (180.7/180.7 MB)
   ✅ Model downloaded successfully: 180.71 MB
   🚀 FracAdapt ML Enhancement Service
   ✅ Service ready on port 5006
   ```

3. Railway will provide a public URL:
   ```
   https://your-service.up.railway.app
   ```

## Part 3: Update Frontend

Update your frontend to use the Railway URL:

### File: `client/.env.production`

```env
REACT_APP_ML_SERVICE_URL=https://your-service.up.railway.app
```

### File: `client/src/utils/mlEnhancementAPI.js`

```javascript
const ML_SERVICE_URL = process.env.REACT_APP_ML_SERVICE_URL || 'http://localhost:5006';

// Add loading state for cold starts
export const enhanceDEM = async (demData, header) => {
  try {
    // Show loading message for potential cold start
    console.log('🔄 Requesting ML enhancement (may take 40-80s on first request)...');
    
    const response = await axios.post(`${ML_SERVICE_URL}/enhance-dem`, {
      demGrid: demData,
      header: header
    }, {
      timeout: 120000  // 2 minute timeout for cold starts
    });
    
    return response.data;
  } catch (error) {
    if (error.code === 'ECONNABORTED') {
      throw new Error('ML service timeout - service may be waking up, please try again');
    }
    throw error;
  }
};
```

## Part 4: Testing

### Test Health Endpoint

```bash
curl https://your-service.up.railway.app/health
```

Expected response:
```json
{
  "status": "healthy",
  "model_loaded": true,
  "device": "cpu",
  "gpu_available": false,
  "uptime_seconds": 123.45
}
```

### Test Enhancement

```bash
curl -X POST https://your-service.up.railway.app/enhance-dem \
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

## Part 5: Monitoring

### View Logs

1. Go to Railway project
2. Click "Deployments"
3. Click latest deployment
4. View real-time logs

### Check Metrics

```bash
curl https://your-service.up.railway.app/metrics
```

Response:
```json
{
  "total_requests": 42,
  "successful_requests": 40,
  "failed_requests": 2,
  "success_rate": 95.24,
  "average_inference_time_seconds": 2.34,
  "uptime_seconds": 3600
}
```

## Cost Breakdown

### With Sleep Mode (Recommended)

- **Compute**: ~$2-5/month
  - Sleeps after 5 min inactivity
  - Only charged for active time
  - Typical usage: 2-4 hours/month = $2-5

- **Bandwidth**: Included (100 GB/month free)

- **Total**: ~$2-5/month

### Without Sleep Mode

- **Compute**: ~$10-15/month
  - Always running 24/7
  - 720 hours/month × $0.02/hour = $14.40

- **Total**: ~$10-15/month

## Troubleshooting

### Issue: Model Download Fails

**Symptoms:**
```
❌ MODEL_URL environment variable not set!
```

**Solution:**
1. Check Railway environment variables
2. Ensure MODEL_URL is set correctly
3. Test URL in browser (should download file)

### Issue: Cold Start Timeout

**Symptoms:**
```
ML service timeout - service may be waking up
```

**Solution:**
1. Increase frontend timeout to 120 seconds
2. Show loading message: "Service waking up (40-80s)..."
3. Retry request after timeout

### Issue: Out of Memory

**Symptoms:**
```
RuntimeError: CUDA out of memory
```

**Solution:**
1. Railway uses CPU (no GPU)
2. Check model is loading on CPU: `device='cpu'`
3. Reduce batch size if processing large DEMs

### Issue: Service Keeps Sleeping

**Symptoms:**
- Every request takes 40-80 seconds

**Solution:**
1. Disable sleep mode for testing
2. Or: Keep service warm with periodic health checks
   ```bash
   # Cron job every 4 minutes
   */4 * * * * curl https://your-service.up.railway.app/health
   ```

## Production Checklist

- [ ] Model uploaded to S3 with public access
- [ ] MODEL_URL environment variable set in Railway
- [ ] Sleep mode enabled (5 min timeout)
- [ ] Frontend updated with Railway URL
- [ ] Frontend timeout increased to 120s
- [ ] Loading indicator shows cold start message
- [ ] Health endpoint returns 200 OK
- [ ] Test enhancement request succeeds
- [ ] Logs show successful model download
- [ ] Metrics endpoint accessible

## Next Steps

1. **Monitor Usage**: Check Railway dashboard for usage patterns
2. **Optimize Costs**: Adjust sleep timeout based on usage
3. **Add Caching**: Cache enhanced DEMs to reduce requests
4. **Set Up Alerts**: Railway can notify on errors
5. **Version Models**: Use versioned S3 URLs for model updates

## Support

- Railway Docs: https://docs.railway.app
- Railway Discord: https://discord.gg/railway
- FracAdapt Issues: [Your GitHub Issues URL]
