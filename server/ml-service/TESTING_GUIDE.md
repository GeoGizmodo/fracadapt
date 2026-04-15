# ML Enhancement Service - Testing Guide

Quick guide to test the ML enhancement integration.

## Prerequisites

1. **Python 3.8+** installed
2. **RCAN model weights** file: `rcan_dem_enhancement.pth`
3. **Node.js backend** running
4. **Sample DEM file** for testing

---

## Step 1: Install Python Dependencies

```bash
cd server/ml-service

# Create virtual environment (optional but recommended)
python -m venv venv
source venv/bin/activate  # Linux/Mac
# OR
venv\Scripts\activate  # Windows

# Install dependencies
pip install -r requirements.txt
```

**Expected output:**
```
Successfully installed torch-2.x.x numpy-1.x.x flask-2.x.x flask-cors-4.x.x
```

---

## Step 2: Place Model Weights

Copy your trained RCAN model to the ml-service directory:

```bash
# Model file should be here:
server/ml-service/rcan_dem_enhancement.pth
```

**Note:** If you don't have the model yet, the service will start with randomly initialized weights (for testing structure only).

---

## Step 3: Start ML Service

```bash
# From server/ml-service directory
python app.py
```

**Expected output:**
```
============================================================
🚀 FracAdapt ML Enhancement Service
============================================================
🔧 Loading RCAN model...
   Device: cuda
   GPU: NVIDIA GeForce RTX 2070 Super
   Loading weights from: rcan_dem_enhancement.pth
   ✅ Model weights loaded successfully
   ✅ Model ready for inference

📊 Model Information:
   Total parameters: 15,592,321
   Device: cuda

✅ Service ready on port 5006
============================================================
 * Running on http://0.0.0.0:5006
```

**If no GPU:**
```
   Device: cpu
   ⚠️  GPU not available, using CPU (inference will be slower)
```

---

## Step 4: Test ML Service Health

Open a new terminal:

```bash
curl http://localhost:5006/health
```

**Expected response:**
```json
{
  "status": "healthy",
  "model_loaded": true,
  "device": "cuda",
  "gpu_available": true,
  "gpu_name": "NVIDIA GeForce RTX 2070 Super",
  "uptime_seconds": 5.2
}
```

---

## Step 5: Test Enhancement with Sample DEM

### Option A: Use Existing DEM Capture

If you have a DEM file in `dem-captures/`:

```bash
curl -X POST http://localhost:5006/enhance-dem \
  -H "Content-Type: application/json" \
  -d '{
    "demFilePath": "dem-captures/sample_30m_dem.asc",
    "header": {
      "ncols": 720,
      "nrows": 720,
      "xllcorner": -119.7,
      "yllcorner": 37.5,
      "cellsize": 0.000277778,
      "nodata_value": -32768
    }
  }'
```

### Option B: Use Python Test Script

```bash
# From project root
python test_ml_model_complete.py
```

This will:
1. Load a 30m DEM sample
2. Enhance it to 10m using ML service
3. Run terrain analysis on both
4. Display comparison results

**Expected output:**
```
============================================================
📥 Enhancement Request (File)
   File: dem-captures/sample_30m_dem.asc
============================================================
📂 Reading DEM file: dem-captures/sample_30m_dem.asc
   Input shape: (720, 720)
   Input resolution: 30m
   Elevation range: 1081.2m - 2958.4m
🔧 Preprocessing DEM...
🚀 Running ML enhancement (scale=3x)...
   Inference time: 3.01s
🔧 Postprocessing enhanced DEM...
   Output shape: (2160, 2160)
   Output resolution: 10m
   Elevation range: 1089.6m - 2970.1m
   ✅ No NaN values detected

✅ Enhancement complete!
   Time: 3.15s
   Device: cuda
============================================================
```

---

## Step 6: Start Node.js Backend

In another terminal:

```bash
# From project root
npm run server
```

**Expected output:**
```
🔧 DEM Enhancement Service initialized
   ML Service URL: http://localhost:5006
   Cache enabled: true
   Timeout: 30000ms
```

---

## Step 7: Test Backend Integration

### Test ML Service Health via Backend

```bash
curl http://localhost:5005/api/v1/ml-service/health \
  -H "X-API-Key: demo_key_fracadapt_phase1_2024"
```

**Expected response:**
```json
{
  "success": true,
  "mlService": {
    "healthy": true,
    "modelLoaded": true,
    "device": "cuda",
    "gpuAvailable": true,
    "gpuName": "NVIDIA GeForce RTX 2070 Super"
  },
  "timestamp": "2026-02-10T..."
}
```

### Test Enhancement Endpoint

This requires a route with elevation data. Use the frontend or create a test script:

```bash
# Example with curl (requires valid route data)
curl -X POST http://localhost:5005/api/v1/terrain/enhance-and-analyze \
  -H "X-API-Key: demo_key_fracadapt_phase1_2024" \
  -H "Content-Type: application/json" \
  -d @test_route_data.json
```

---

## Step 8: Test Frontend (Optional)

If frontend is implemented:

```bash
# Start React frontend
cd client
npm start
```

1. Navigate to Terrain Intelligence tab
2. Plan a route
3. Wait for 30m analysis to complete
4. Click "Enhance to 10m Resolution" button
5. View side-by-side comparison

---

## Troubleshooting

### ML Service Won't Start

**Error:** `ModuleNotFoundError: No module named 'torch'`

**Solution:**
```bash
pip install -r requirements.txt
```

---

### Model Not Found Warning

**Warning:** `⚠️  Model weights not found at rcan_dem_enhancement.pth`

**Solution:** Place the trained model file in `server/ml-service/` directory. The service will work but produce random output without the trained weights.

---

### CUDA Out of Memory

**Error:** `RuntimeError: CUDA out of memory`

**Solution 1:** Use smaller DEM (reduce grid size)
**Solution 2:** Force CPU mode:
```bash
export CUDA_VISIBLE_DEVICES=""
python app.py
```

---

### Backend Can't Connect to ML Service

**Error:** `ML service is not running`

**Solution:** Ensure Python ML service is running on port 5006:
```bash
curl http://localhost:5006/health
```

---

### Enhancement Takes Too Long

**Symptom:** Timeout after 30 seconds

**Cause:** Running on CPU instead of GPU

**Solution:** Check device in health endpoint. If CPU, consider:
1. Using GPU-enabled machine
2. Reducing DEM size
3. Increasing timeout in `demEnhancementService.js`

---

## Performance Benchmarks

### GPU (NVIDIA RTX 2070 Super)
- **720×720 → 2160×2160:** 3-4 seconds
- **1000×1000 → 3000×3000:** 5-7 seconds

### CPU (Intel i7)
- **720×720 → 2160×2160:** 3-5 minutes
- **1000×1000 → 3000×3000:** 8-12 minutes

---

## Next Steps

Once testing is complete:

1. **Frontend Integration:** Implement enhancement button and comparison view
2. **Production Deployment:** Deploy ML service on GPU server
3. **Monitoring:** Set up logging and metrics collection
4. **Optimization:** Fine-tune caching and rate limits

---

## Quick Commands Reference

```bash
# Start ML service
cd server/ml-service && python app.py

# Start backend
npm run server

# Start frontend
cd client && npm start

# Health check
curl http://localhost:5006/health

# Backend health check
curl http://localhost:5005/api/v1/ml-service/health \
  -H "X-API-Key: demo_key_fracadapt_phase1_2024"

# Test enhancement
python test_ml_model_complete.py
```

---

## Support

For issues or questions:
1. Check logs in terminal where services are running
2. Review `docs/ML_ENHANCEMENT_INTEGRATION_FEB_2026.md`
3. Check `.kiro/specs/ml-dem-enhancement/requirements.md`
