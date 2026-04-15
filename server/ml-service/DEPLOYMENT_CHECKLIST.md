# Railway Deployment Checklist

Quick reference for deploying ML service to Railway.

## Pre-Deployment

- [ ] ML model file exists: `server/ml-service/rcan_dem_enhancement.pth` (180 MB)
- [ ] AWS CLI installed and configured
- [ ] Railway account created
- [ ] GitHub repository connected to Railway

## Step 1: Upload Model to S3 (5 minutes)

```bash
# Create bucket
aws s3 mb s3://fracadapt-ml-models

# Upload model
aws s3 cp server/ml-service/rcan_dem_enhancement.pth \
  s3://fracadapt-ml-models/models/rcan_dem_enhancement.pth

# Make public
aws s3api put-object-acl \
  --bucket fracadapt-ml-models \
  --key models/rcan_dem_enhancement.pth \
  --acl public-read

# Get URL
echo "https://fracadapt-ml-models.s3.amazonaws.com/models/rcan_dem_enhancement.pth"
```

- [ ] Model uploaded to S3
- [ ] Model URL copied

## Step 2: Deploy to Railway (10 minutes)

1. **Create Project**
   - [ ] Go to https://railway.app
   - [ ] Click "New Project" → "Deploy from GitHub repo"
   - [ ] Select FracAdapt repository
   - [ ] Choose `dev-v01` branch

2. **Configure Service**
   - [ ] Set root directory: `server/ml-service`
   - [ ] Add environment variables:
     ```
     MODEL_URL=https://fracadapt-ml-models.s3.amazonaws.com/models/rcan_dem_enhancement.pth
     PORT=5006
     PYTHONUNBUFFERED=1
     ```

3. **Enable Sleep Mode**
   - [ ] Go to Settings → Sleep Mode
   - [ ] Enable sleep mode
   - [ ] Set timeout: 5 minutes

4. **Deploy**
   - [ ] Click "Deploy"
   - [ ] Wait for build to complete
   - [ ] Copy public URL: `https://your-service.up.railway.app`

## Step 3: Update Frontend (2 minutes)

Edit `client/.env.production`:
```env
REACT_APP_ML_SERVICE_URL=https://your-service.up.railway.app
```

- [ ] Frontend environment variable updated
- [ ] Frontend rebuilt with new URL

## Step 4: Test (3 minutes)

```bash
# Test health
curl https://your-service.up.railway.app/health

# Test enhancement (small DEM)
curl -X POST https://your-service.up.railway.app/enhance-dem \
  -H "Content-Type: application/json" \
  -d '{"demGrid":[[100,101],[102,103]],"header":{"ncols":2,"nrows":2,"xllcorner":-119.7,"yllcorner":37.5,"cellsize":0.000833333,"nodata_value":-32768}}'
```

- [ ] Health endpoint returns 200 OK
- [ ] Enhancement request succeeds
- [ ] Logs show model downloaded successfully

## Verification

- [ ] Service URL accessible
- [ ] Model loads on startup
- [ ] Enhancement requests work
- [ ] Sleep mode activates after 5 min
- [ ] Cold start takes 40-80 seconds
- [ ] Subsequent requests are instant

## Cost Estimate

- **With sleep mode**: $2-5/month
- **Without sleep mode**: $10-15/month

## Troubleshooting

**Model download fails?**
- Check MODEL_URL is set in Railway
- Test URL in browser (should download file)

**Cold start timeout?**
- Increase frontend timeout to 120 seconds
- Show loading message

**Service keeps sleeping?**
- Normal behavior with sleep mode
- First request wakes service (40-80s)
- Disable sleep mode if needed

## Done!

Your ML service is now deployed and ready to use. 🎉

**Next Steps:**
- Monitor usage in Railway dashboard
- Set up alerts for errors
- Consider caching enhanced DEMs
