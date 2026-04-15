"""
DEM Processing for ML Enhancement
Handles loading, preprocessing, enhancement, and saving of DEM files
"""
import numpy as np
import torch
import time
import re

def read_asc_file(file_path):
    """
    Read ESRI ASCII Grid (.asc) DEM file
    
    Args:
        file_path: Path to .asc file
    
    Returns:
        header: Dictionary with metadata
        data: 2D numpy array with elevation values
    """
    header = {}
    data_lines = []
    
    with open(file_path, 'r') as f:
        # Read header (first 6 lines)
        for _ in range(6):
            line = f.readline().strip()
            parts = line.split()
            if len(parts) == 2:
                key = parts[0].lower()
                value = float(parts[1]) if '.' in parts[1] else int(parts[1])
                header[key] = value
        
        # Read data
        for line in f:
            values = [float(x) for x in line.strip().split()]
            data_lines.append(values)
    
    data = np.array(data_lines, dtype=np.float32)
    
    return header, data

def write_asc_file(file_path, header, data):
    """
    Write ESRI ASCII Grid (.asc) DEM file
    
    Args:
        file_path: Output file path
        header: Dictionary with metadata
        data: 2D numpy array with elevation values
    """
    with open(file_path, 'w') as f:
        # Write header
        f.write(f"ncols {int(header['ncols'])}\n")
        f.write(f"nrows {int(header['nrows'])}\n")
        f.write(f"xllcorner {header['xllcorner']}\n")
        f.write(f"yllcorner {header['yllcorner']}\n")
        f.write(f"cellsize {header['cellsize']}\n")
        f.write(f"nodata_value {int(header['nodata_value'])}\n")
        
        # Write data
        for row in data:
            line = ' '.join([f"{val:.6f}" for val in row])
            f.write(line + '\n')

def preprocess_dem(dem_data, nodata_value=-32768):
    """
    Preprocess DEM for model input
    
    Args:
        dem_data: 2D numpy array
        nodata_value: Value representing missing data
    
    Returns:
        preprocessed: Normalized tensor ready for model
        stats: Dictionary with normalization stats
    """
    # Replace nodata with NaN
    dem_data = dem_data.copy()
    dem_data[dem_data == nodata_value] = np.nan
    
    # Calculate statistics (ignoring NaN)
    valid_mask = ~np.isnan(dem_data)
    if not valid_mask.any():
        raise ValueError("DEM contains no valid data")
    
    min_val = np.nanmin(dem_data)
    max_val = np.nanmax(dem_data)
    mean_val = np.nanmean(dem_data)
    std_val = np.nanstd(dem_data)
    
    # Normalize to [0, 1]
    normalized = (dem_data - min_val) / (max_val - min_val + 1e-8)
    
    # Replace NaN with 0 (will be masked later)
    normalized = np.nan_to_num(normalized, nan=0.0)
    
    # Convert to tensor [1, 1, H, W]
    tensor = torch.from_numpy(normalized).float().unsqueeze(0).unsqueeze(0)
    
    stats = {
        'min': float(min_val),
        'max': float(max_val),
        'mean': float(mean_val),
        'std': float(std_val),
        'valid_pixels': int(valid_mask.sum()),
        'total_pixels': int(dem_data.size)
    }
    
    return tensor, stats

def postprocess_dem(enhanced_tensor, stats, nodata_value=-32768):
    """
    Postprocess model output back to elevation values
    
    Args:
        enhanced_tensor: Model output tensor [1, 1, H, W]
        stats: Normalization statistics from preprocessing
        nodata_value: Value for missing data
    
    Returns:
        dem_data: 2D numpy array with elevation values
    """
    # Convert to numpy and remove batch/channel dimensions
    enhanced = enhanced_tensor.squeeze().cpu().numpy()
    
    # Denormalize from [0, 1] to original range
    min_val = stats['min']
    max_val = stats['max']
    dem_data = enhanced * (max_val - min_val) + min_val
    
    # Clip to reasonable range (prevent extreme outliers)
    dem_data = np.clip(dem_data, min_val - 100, max_val + 100)
    
    return dem_data

def detect_nan_issues(dem_data):
    """
    Detect NaN or invalid values in DEM
    
    Returns:
        dict: Statistics about NaN values
    """
    nan_mask = np.isnan(dem_data)
    inf_mask = np.isinf(dem_data)
    
    nan_count = nan_mask.sum()
    inf_count = inf_mask.sum()
    total_pixels = dem_data.size
    
    return {
        'nan_count': int(nan_count),
        'inf_count': int(inf_count),
        'nan_percent': float(nan_count / total_pixels * 100),
        'inf_percent': float(inf_count / total_pixels * 100),
        'has_issues': nan_count > 0 or inf_count > 0
    }

def enhance_dem_file(file_path, model, device):
    """
    Enhance a DEM file from 30m to 10m resolution
    
    Args:
        file_path: Path to 30m DEM .asc file
        model: Loaded RCAN model
        device: torch device (cuda or cpu)
    
    Returns:
        enhanced_grid: 2D numpy array with 10m resolution
        stats: Dictionary with enhancement statistics
    """
    start_time = time.time()
    
    print(f"📂 Reading DEM file: {file_path}")
    header, dem_30m = read_asc_file(file_path)
    
    print(f"   Input shape: {dem_30m.shape}")
    print(f"   Input resolution: 30m")
    print(f"   Elevation range: {np.nanmin(dem_30m):.1f}m - {np.nanmax(dem_30m):.1f}m")
    
    # Preprocess
    print(f"🔧 Preprocessing DEM...")
    input_tensor, preprocess_stats = preprocess_dem(dem_30m, header.get('nodata_value', -32768))
    input_tensor = input_tensor.to(device)
    
    # Enhance with model
    print(f"🚀 Running ML enhancement (scale=3x)...")
    inference_start = time.time()
    
    with torch.no_grad():
        enhanced_tensor = model(input_tensor)
    
    inference_time = time.time() - inference_start
    print(f"   Inference time: {inference_time:.2f}s")
    
    # Postprocess
    print(f"🔧 Postprocessing enhanced DEM...")
    enhanced_grid = postprocess_dem(enhanced_tensor, preprocess_stats, header.get('nodata_value', -32768))
    
    print(f"   Output shape: {enhanced_grid.shape}")
    print(f"   Output resolution: 10m")
    print(f"   Elevation range: {np.nanmin(enhanced_grid):.1f}m - {np.nanmax(enhanced_grid):.1f}m")
    
    # Check for issues
    nan_stats = detect_nan_issues(enhanced_grid)
    if nan_stats['has_issues']:
        print(f"   ⚠️  Warning: NaN count = {nan_stats['nan_count']} ({nan_stats['nan_percent']:.2f}%)")
    else:
        print(f"   ✅ No NaN values detected")
    
    total_time = time.time() - start_time
    
    stats = {
        'input_shape': list(dem_30m.shape),
        'output_shape': list(enhanced_grid.shape),
        'min_elevation': float(np.nanmin(enhanced_grid)),
        'max_elevation': float(np.nanmax(enhanced_grid)),
        'mean_elevation': float(np.nanmean(enhanced_grid)),
        'inference_time_seconds': round(inference_time, 2),
        'total_time_seconds': round(total_time, 2),
        'device': str(device),
        **nan_stats
    }
    
    return enhanced_grid, stats

def enhance_dem_from_grid(grid_data, header, model, device):
    """
    Enhance a DEM from grid data (not file)
    
    Args:
        grid_data: 2D list or numpy array with 30m DEM
        header: Dictionary with DEM metadata
        model: Loaded RCAN model
        device: torch device
    
    Returns:
        enhanced_grid: 2D numpy array with 10m resolution
        stats: Dictionary with enhancement statistics
    """
    start_time = time.time()
    
    # Convert to numpy if needed
    if isinstance(grid_data, list):
        dem_30m = np.array(grid_data, dtype=np.float32)
    else:
        dem_30m = grid_data.astype(np.float32)
    
    print(f"📊 Processing DEM grid...")
    print(f"   Input shape: {dem_30m.shape}")
    print(f"   Elevation range: {np.nanmin(dem_30m):.1f}m - {np.nanmax(dem_30m):.1f}m")
    
    # Preprocess
    input_tensor, preprocess_stats = preprocess_dem(dem_30m, header.get('nodata_value', -32768))
    input_tensor = input_tensor.to(device)
    
    # Enhance
    inference_start = time.time()
    with torch.no_grad():
        enhanced_tensor = model(input_tensor)
    inference_time = time.time() - inference_start
    
    # Postprocess
    enhanced_grid = postprocess_dem(enhanced_tensor, preprocess_stats, header.get('nodata_value', -32768))
    
    # Check for issues
    nan_stats = detect_nan_issues(enhanced_grid)
    
    total_time = time.time() - start_time
    
    stats = {
        'input_shape': list(dem_30m.shape),
        'output_shape': list(enhanced_grid.shape),
        'min_elevation': float(np.nanmin(enhanced_grid)),
        'max_elevation': float(np.nanmax(enhanced_grid)),
        'mean_elevation': float(np.nanmean(enhanced_grid)),
        'inference_time_seconds': round(inference_time, 2),
        'total_time_seconds': round(total_time, 2),
        'device': str(device),
        **nan_stats
    }
    
    return enhanced_grid, stats
