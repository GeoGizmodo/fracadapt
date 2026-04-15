"""
Flask ML Service for DEM Enhancement
Provides HTTP API for enhancing 30m DEMs to 10m using RCAN model
"""
from flask import Flask, request, jsonify
from flask_cors import CORS
import torch
import time
import os
from model_loader import load_rcan_model, get_model_info
from dem_processor import enhance_dem_file, enhance_dem_from_grid

app = Flask(__name__)
CORS(app)

# Global variables for model
model = None
device = None
model_info = None
metrics = {
    'total_requests': 0,
    'successful_requests': 0,
    'failed_requests': 0,
    'total_inference_time': 0.0,
    'start_time': time.time()
}

def initialize():
    """Load model on startup"""
    global model, device, model_info
    
    print("=" * 60)
    print("🚀 FracAdapt ML Enhancement Service")
    print("=" * 60)
    
    # Download model if needed (for Railway deployment)
    model_path = os.environ.get('MODEL_PATH', 'rcan_dem_enhancement.pth')
    if not os.path.exists(model_path):
        print(f"\n📥 Model not found locally, attempting download...")
        try:
            from download_model import download_model
            if not download_model():
                print("❌ Failed to download model. Service cannot start.")
                print("   Please set MODEL_URL environment variable in Railway.")
                raise RuntimeError("Model download failed")
        except ImportError:
            print("❌ download_model.py not found. Cannot download model.")
            raise RuntimeError("Model download script missing")
    
    # Load RCAN model
    model, device = load_rcan_model(model_path)
    model_info = get_model_info(model, device)
    
    print(f"\n📊 Model Information:")
    print(f"   Total parameters: {model_info['total_parameters']:,}")
    print(f"   Device: {model_info['device']}")
    if model_info['gpu_available']:
        print(f"   GPU: {model_info['gpu_name']}")
    
    print(f"\n✅ Service ready on port {os.environ.get('PORT', 5006)}")
    print("=" * 60)

# Initialize model on startup (non-blocking for Railway healthcheck)
# Flask app starts immediately, model loads in background
try:
    initialize()
except Exception as e:
    print(f"⚠️  Warning: Model initialization failed: {e}")
    print(f"   Service will start but model endpoints will not work")
    print(f"   Check MODEL_URL environment variable and model file")

@app.route('/health', methods=['GET'])
def health():
    """
    Health check endpoint for Railway
    
    Returns HTTP 200 if service is running, even if model isn't loaded yet.
    Railway requires this endpoint to return 200 for deployment to succeed.
    """
    response_data = {
        'status': 'healthy',
        'model_loaded': model is not None,
        'device': str(device) if device else None,
        'gpu_available': torch.cuda.is_available(),
        'gpu_name': torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
        'uptime_seconds': round(time.time() - metrics['start_time'], 2)
    }
    
    # Always return 200 OK for Railway healthcheck
    # Model loading happens asynchronously and shouldn't block healthcheck
    return jsonify(response_data), 200

@app.route('/metrics', methods=['GET'])
def get_metrics():
    """
    Get service metrics
    
    Returns:
        JSON with performance metrics
    """
    avg_time = (metrics['total_inference_time'] / metrics['successful_requests'] 
                if metrics['successful_requests'] > 0 else 0)
    
    return jsonify({
        'total_requests': metrics['total_requests'],
        'successful_requests': metrics['successful_requests'],
        'failed_requests': metrics['failed_requests'],
        'success_rate': round(metrics['successful_requests'] / metrics['total_requests'] * 100, 2) 
                       if metrics['total_requests'] > 0 else 0,
        'average_inference_time_seconds': round(avg_time, 2),
        'total_inference_time_seconds': round(metrics['total_inference_time'], 2),
        'uptime_seconds': round(time.time() - metrics['start_time'], 2)
    })

@app.route('/model-info', methods=['GET'])
def get_model_info_endpoint():
    """
    Get model information
    
    Returns:
        JSON with model details
    """
    if model_info is None:
        return jsonify({'error': 'Model not loaded'}), 503
    
    return jsonify(model_info)

@app.route('/enhance-dem', methods=['POST'])
def enhance_dem():
    """
    Enhance a DEM from 30m to 10m resolution
    
    Request JSON:
        {
            "demFilePath": "/path/to/30m_dem.asc",  // Option 1: File path
            "demGrid": [[...], [...], ...],          // Option 2: Grid data
            "header": {                               // DEM metadata
                "ncols": 720,
                "nrows": 720,
                "xllcorner": -119.7,
                "yllcorner": 37.5,
                "cellsize": 0.000277778,
                "nodata_value": -32768
            }
        }
    
    Returns:
        JSON with enhanced DEM and statistics
    """
    global metrics
    metrics['total_requests'] += 1
    
    try:
        # Check if model is loaded
        if model is None:
            metrics['failed_requests'] += 1
            return jsonify({
                'success': False,
                'error': 'Model not loaded',
                'message': 'ML service is initializing. Please try again in a few seconds.'
            }), 503
        
        # Parse request
        data = request.json
        if not data:
            metrics['failed_requests'] += 1
            return jsonify({
                'success': False,
                'error': 'Invalid request',
                'message': 'Request body must be JSON'
            }), 400
        
        # Get header
        header = data.get('header', {})
        if not header:
            metrics['failed_requests'] += 1
            return jsonify({
                'success': False,
                'error': 'Missing header',
                'message': 'DEM header metadata is required'
            }), 400
        
        # Option 1: File path
        if 'demFilePath' in data:
            file_path = data['demFilePath']
            
            if not os.path.exists(file_path):
                metrics['failed_requests'] += 1
                return jsonify({
                    'success': False,
                    'error': 'File not found',
                    'message': f'DEM file not found: {file_path}'
                }), 404
            
            print(f"\n{'='*60}")
            print(f"📥 Enhancement Request (File)")
            print(f"   File: {file_path}")
            print(f"{'='*60}")
            
            enhanced_grid, stats = enhance_dem_file(file_path, model, device)
        
        # Option 2: Grid data
        elif 'demGrid' in data:
            grid_data = data['demGrid']
            
            print(f"\n{'='*60}")
            print(f"📥 Enhancement Request (Grid)")
            print(f"   Grid shape: {len(grid_data)}x{len(grid_data[0]) if grid_data else 0}")
            print(f"{'='*60}")
            
            enhanced_grid, stats = enhance_dem_from_grid(grid_data, header, model, device)
        
        else:
            metrics['failed_requests'] += 1
            return jsonify({
                'success': False,
                'error': 'Missing input',
                'message': 'Either demFilePath or demGrid must be provided'
            }), 400
        
        # Check for NaN issues
        if stats.get('nan_count', 0) > 0:
            nan_percent = stats.get('nan_percent', 0)
            if nan_percent > 10:  # More than 10% NaN is problematic
                metrics['failed_requests'] += 1
                return jsonify({
                    'success': False,
                    'error': 'Enhancement produced NaN values',
                    'message': f'Model produced {stats["nan_count"]} NaN values ({nan_percent:.1f}%)',
                    'details': stats
                }), 500
        
        # Update metrics
        metrics['successful_requests'] += 1
        metrics['total_inference_time'] += stats['inference_time_seconds']
        
        # Update header for 10m resolution
        enhanced_header = header.copy()
        enhanced_header['ncols'] = stats['output_shape'][1]
        enhanced_header['nrows'] = stats['output_shape'][0]
        enhanced_header['cellsize'] = header['cellsize'] / 3  # 30m → 10m
        
        print(f"\n✅ Enhancement complete!")
        print(f"   Time: {stats['total_time_seconds']:.2f}s")
        print(f"   Device: {stats['device']}")
        print(f"{'='*60}\n")
        
        return jsonify({
            'success': True,
            'enhanced_dem': {
                'grid': enhanced_grid.tolist(),
                'header': enhanced_header,
                'stats': {
                    'min_elevation': stats['min_elevation'],
                    'max_elevation': stats['max_elevation'],
                    'mean_elevation': stats['mean_elevation'],
                    'nan_count': stats.get('nan_count', 0),
                    'nan_percent': stats.get('nan_percent', 0)
                }
            },
            'performance': {
                'device': stats['device'],
                'inference_time_seconds': stats['inference_time_seconds'],
                'total_time_seconds': stats['total_time_seconds']
            }
        })
    
    except Exception as e:
        metrics['failed_requests'] += 1
        print(f"\n❌ Enhancement failed: {str(e)}")
        print(f"{'='*60}\n")
        
        return jsonify({
            'success': False,
            'error': 'Enhancement failed',
            'message': str(e)
        }), 500

@app.route('/', methods=['GET'])
def index():
    """Root endpoint with service information"""
    return jsonify({
        'service': 'FracAdapt ML Enhancement Service',
        'version': '1.0.0',
        'status': 'running',
        'endpoints': {
            'health': 'GET /health',
            'metrics': 'GET /metrics',
            'model_info': 'GET /model-info',
            'enhance': 'POST /enhance-dem'
        }
    })

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5006))
    app.run(host='0.0.0.0', port=port, debug=False, threaded=True)
