# FracAdapt ML Enhancement Service

Python Flask microservice for enhancing 30m DEMs to 10m resolution using RCAN neural network.

## Quick Start

### Prerequisites

- Python 3.8+
- CUDA 11.8+ (optional, for GPU acceleration)
- 4GB RAM minimum (8GB recommended)
- 2GB disk space (for model)

### Installation

```bash
# Navigate to ml-service directory
cd server/ml-service

# Install dependencies
pip install -r requirements.txt

# Start service
python app.py
```

Or use the startup script:

```bash
# Linux/Mac
chmod +x start.sh
./start.sh

# Windows
start.bat
```

The service will start on **port 5006**.

## API Endpoints

### Health Check

```bash
GET http://localhost:5006/health

Response:
{
  "status": "healthy",
  "model_loaded": true,
  "device": "cuda",
  "gpu_available": true,
  "gpu_name": "NVIDIA GeForce RTX 2070 Super",
  "uptime_seconds": 120.5
}
```

### Enhance DEM

```bash
POST http://localhost:5006/enhance-dem
Content-Type: application/json

Request (Option 1 - File Path):
{
  "demFilePath": "/path/to/30m_dem.asc",
  "header": {
    "ncols": 720,
    "nrows": 720,
    "xllcorner": -119.7,
    "yllcorner": 37.5,
    "cellsize": 0.000277778,
    "nodata_value": -32768
  }
}

Request (Option 2 - Grid Data):
{
  "demGrid": [[1234.5, 1235.2, ...], [1236.1, 1237.8, ...], ...],
  "header": { ... }
}

Response (Success):
{
  "success": true,
  "enhanced_dem": {
    "grid": [[...], [...], ...],
    "header": {
      "ncols": 2160,
      "nrows": 2160,
      "xllcorner": -119.7,
      "yllcorner": 37.5,
      "cellsize": 0.000092593,
      "nodata_value": -32768
    },
    "stats": {
      "min_elevation": 1089.6,
      "max_elevation": 2970.1,
      "mean_elevation": 1850.3,
      "nan_count": 0,
      "nan_percent": 0.0
    }
  },
  "performance": {
    "device": "cuda",
    "inference_time_seconds": 3.01,
    "total_time_seconds": 3.15
  }
}

Response (Error):
{
  "success": false,
  "error": "Enhancement failed",
  "message": "Model produced NaN values"
}
```

### Metrics

```bash
GET http://localhost:5006/metrics

Response:
{
  "total_requests": 42,
  "successful_requests": 40,
  "failed_requests": 2,
  "success_rate": 95.24,
  "average_inference_time_seconds": 3.2,
  "total_inference_time_seconds": 128.0,
  "uptime_seconds": 3600
}
```

### Model Info

```bash
GET http://localhost:5006/model-info

Response:
{
  "total_parameters": 15592321,
  "trainable_parameters": 15592321,
  "device": "cuda",
  "gpu_available": true,
  "gpu_name": "NVIDIA GeForce RTX 2070 Super"
}
```

## Testing

### Test with curl

```bash
# Health check
curl http://localhost:5006/health

# Enhance DEM (file path)
curl -X POST http://localhost:5006/enhance-dem \
  -H "Content-Type: application/json" \
  -d '{
    "demFilePath": "/path/to/30m_dem.asc",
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

### Test with Python

```python
import requests

# Health check
response = requests.get('http://localhost:5006/health')
print(response.json())

# Enhance DEM
response = requests.post('http://localhost:5006/enhance-dem', json={
    'demFilePath': '/path/to/30m_dem.asc',
    'header': {
        'ncols': 720,
        'nrows': 720,
        'xllcorner': -119.7,
        'yllcorner': 37.5,
        'cellsize': 0.000277778,
        'nodata_value': -32768
    }
})
print(response.json())
```

## Performance

### GPU (NVIDIA RTX 2070 Super)
- Inference time: 3-4 seconds
- Total time: 4-5 seconds (including I/O)

### CPU (Intel i7)
- Inference time: 3-8 minutes
- Total time: 3-8 minutes

## Model

The service uses a **Residual Channel Attention Network (RCAN)** trained for DEM super-resolution:

- **Input:** 30m resolution DEM (1 channel)
- **Output:** 10m resolution DEM (3× upscaling)
- **Architecture:** 10 residual groups, 20 residual blocks per group
- **Parameters:** ~15.6M
- **Model file:** `rcan_dem_enhancement.pth` (place in this directory)

## Deployment

### Development (Same Machine)

```bash
# Terminal 1: Start ML service
cd server/ml-service
python app.py

# Terminal 2: Start Node.js backend
npm run server

# Terminal 3: Start React frontend
cd client
npm start
```

### Production (PM2)

```bash
# Install PM2
npm install -g pm2

# Start ML service
pm2 start app.py --name fracadapt-ml --interpreter python3

# Start Node.js backend
pm2 start server.js --name fracadapt-backend

# Save PM2 configuration
pm2 save
pm2 startup
```

### Production (Separate GPU Server)

1. Deploy ML service on GPU server (AWS EC2 g4dn.xlarge)
2. Update Node.js backend `mlServiceUrl` to point to GPU server
3. Configure firewall to allow port 5006

## Troubleshooting

### Model not found

```
⚠️  Model weights not found at rcan_dem_enhancement.pth
Using randomly initialized weights (for testing only)
```

**Solution:** Place the trained model file `rcan_dem_enhancement.pth` in the `server/ml-service/` directory.

### CUDA out of memory

```
RuntimeError: CUDA out of memory
```

**Solution:** 
- Reduce DEM size (limit to 1000×1000 max)
- Use CPU instead: `export CUDA_VISIBLE_DEVICES=""`
- Upgrade GPU memory

### Service not responding

```
Error: connect ECONNREFUSED 127.0.0.1:5006
```

**Solution:**
- Check if service is running: `curl http://localhost:5006/health`
- Check logs for errors
- Restart service

## Environment Variables

- `PORT` - Service port (default: 5006)
- `MODEL_PATH` - Path to model weights (default: rcan_dem_enhancement.pth)
- `CUDA_VISIBLE_DEVICES` - GPU device ID (default: 0, set to "" for CPU)

## Architecture

```
Flask App (app.py)
  ├── Model Loader (model_loader.py)
  │   └── RCAN Model
  └── DEM Processor (dem_processor.py)
      ├── Read ASC file
      ├── Preprocess (normalize)
      ├── Enhance (model inference)
      ├── Postprocess (denormalize)
      └── Write ASC file
```

## License

Part of FracAdapt project.
