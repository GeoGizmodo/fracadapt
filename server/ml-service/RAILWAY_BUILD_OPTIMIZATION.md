# Railway ML Service Build Optimization

## Problem
ML service build was taking too long and failing with timeout/EOF errors during the "exporting to image" phase (3m 11s).

## Root Cause
- **PyTorch full package** (~800MB-1GB) was being installed
- Large Docker image size exceeded Railway's build limits
- Memory exhaustion during dependency installation

## Solution Applied

### 1. PyTorch CPU-Only Installation
**File: `requirements.txt`**

Changed from:
```txt
torch>=2.0.0
```

To:
```txt
--index-url https://download.pytorch.org/whl/cpu
torch==2.0.1
```

**Benefits:**
- Reduces package size by ~60%
- Faster download and installation
- Appropriate for Railway (CPU-only environment)
- Pinned version enables better caching

### 2. Pinned All Dependencies
```txt
--index-url https://download.pytorch.org/whl/cpu
torch==2.0.1
numpy==1.24.3
flask==2.3.2
flask-cors==4.0.0
pillow==10.0.1
boto3==1.28.85
```

**Benefits:**
- Railway can cache dependencies between builds
- Reproducible builds
- Faster subsequent deployments

### 3. Added .dockerignore
**File: `.dockerignore`**

Excludes:
- Python cache files (`__pycache__/`, `*.pyc`)
- Documentation files (`*.md` except README)
- Training artifacts (`training/models/`, `*.pth`)
- Development files (`.vscode/`, `.git/`)

**Benefits:**
- Smaller build context
- Faster file transfer to build environment
- Reduced image size

## Code Verification

### CPU Compliance ✅
All code is already CPU-compliant:

1. **model_loader.py**: Auto-detects device with fallback
   ```python
   device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
   ```

2. **dem_processor.py**: Device-agnostic tensor operations
   ```python
   input_tensor = input_tensor.to(device)  # Works with CPU or CUDA
   ```

3. **app.py**: Graceful CUDA checks
   ```python
   'gpu_available': torch.cuda.is_available(),
   'gpu_name': torch.cuda.get_device_name(0) if torch.cuda.is_available() else None
   ```

## Expected Results

### Build Time Improvement
- **Before**: 3m 11s + timeout/failure
- **Expected**: 1m 30s - 2m 30s (successful)

### Image Size Reduction
- **Before**: ~1.5GB - 2GB
- **Expected**: ~600MB - 800MB

### Deployment Success
- Build should complete without EOF errors
- Faster cold starts (smaller image to load)
- Same runtime performance (already CPU-only on Railway)

## Testing Checklist

After deploying to Railway:

- [ ] Build completes successfully (no timeout)
- [ ] Build time < 3 minutes
- [ ] Service starts and responds to `/health`
- [ ] Model loads correctly on CPU
- [ ] `/enhance-dem` endpoint works
- [ ] Performance metrics are acceptable

## Monitoring

Check Railway logs for:
```
🔧 Loading RCAN model...
   Device: cpu
   ✅ Model weights loaded successfully
   ✅ Model ready for inference
✅ Service ready on port 5006
```

## Additional Optimizations (Future)

If build is still slow:

1. **Use Railway Nixpacks config** - Add `nixpacks.toml` for build optimization
2. **Pre-bake model** - Include model in Docker image (trade build time for startup time)
3. **Multi-stage build** - Separate build and runtime dependencies
4. **Persistent volumes** - Cache model downloads between deployments

## Rollback Plan

If issues occur, revert `requirements.txt`:
```bash
cd server/ml-service
git checkout HEAD~1 requirements.txt
git push
```

## Related Files
- `server/ml-service/requirements.txt` - Updated dependencies
- `server/ml-service/.dockerignore` - New file for build optimization
- `server/ml-service/model_loader.py` - Already CPU-compliant
- `server/ml-service/dem_processor.py` - Already CPU-compliant
- `server/ml-service/app.py` - Already CPU-compliant

## Date
February 11, 2026
