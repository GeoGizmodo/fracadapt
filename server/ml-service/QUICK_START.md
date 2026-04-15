# ML Enhancement Service - Quick Start

Get the ML enhancement service running in 5 minutes.

## Prerequisites

- Python 3.8+
- RCAN model file: `rcan_dem_enhancement.pth`
- GPU with CUDA (optional, but recommended)

## Installation

```bash
cd server/ml-service
pip install torch numpy flask flask-cors
```

## Start Service

```bash
python app.py
```

**Expected:** Service starts on port 5006

## Verify

```bash
curl http://localhost:5006/health
```

**Expected:**
```json
{
  "status": "healthy",
  "model_loaded": true,
  "device": "cuda"
}
```

## Test Enhancement

```bash
python ../../test_ml_model_complete.py
```

**Expected:** DEM enhanced in 3-4 seconds (GPU) or 3-8 minutes (CPU)

## Troubleshooting

### Service won't start
```bash
pip install -r requirements.txt
```

### Model not found
Place `rcan_dem_enhancement.pth` in `server/ml-service/` directory

### CUDA out of memory
```bash
export CUDA_VISIBLE_DEVICES=""  # Force CPU
python app.py
```

## Next Steps

1. Start Node.js backend: `npm run server`
2. Test integration: `curl http://localhost:5005/api/v1/ml-service/health -H "X-API-Key: demo_key_fracadapt_phase1_2024"`
3. Implement frontend UI (Phase 3)

## Documentation

- Full guide: `TESTING_GUIDE.md`
- Service docs: `README.md`
- Integration: `../../docs/ML_ENHANCEMENT_INTEGRATION_FEB_2026.md`
