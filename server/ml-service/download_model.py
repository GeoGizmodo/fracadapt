#!/usr/bin/env python3
"""
Download ML model from private S3 bucket using AWS credentials.
This script runs before the Flask app starts on Railway.
"""

import os
import sys
from pathlib import Path

# Configuration
MODEL_FILENAME = "rcan_dem_enhancement.pth"
S3_BUCKET = os.environ.get("S3_BUCKET", "fracadapt-ml-models-alexza")
S3_KEY = os.environ.get("S3_KEY", "models/rcan_dem_enhancement.pth")

def download_model():
    """Download model from private S3 bucket if it doesn't exist locally."""
    model_path = Path(__file__).parent / MODEL_FILENAME
    
    # Check if model already exists
    if model_path.exists():
        file_size_mb = model_path.stat().st_size / (1024 * 1024)
        print(f"✅ Model already exists: {MODEL_FILENAME} ({file_size_mb:.2f} MB)")
        return True
    
    # Check if AWS credentials are set
    aws_access_key = os.environ.get("AWS_ACCESS_KEY_ID")
    aws_secret_key = os.environ.get("AWS_SECRET_ACCESS_KEY")
    aws_region = os.environ.get("AWS_REGION", "us-east-1")
    
    if not aws_access_key or not aws_secret_key:
        print("❌ AWS credentials not set!")
        print("   Please set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in Railway")
        return False
    
    print(f"📥 Downloading model from S3: s3://{S3_BUCKET}/{S3_KEY}")
    print(f"   Destination: {model_path}")
    
    try:
        import boto3
        from botocore.exceptions import ClientError
        
        # Create S3 client
        s3_client = boto3.client(
            's3',
            aws_access_key_id=aws_access_key,
            aws_secret_access_key=aws_secret_key,
            region_name=aws_region
        )
        
        # Download with progress
        def progress_callback(bytes_transferred):
            mb_transferred = bytes_transferred / (1024 * 1024)
            print(f"\r   Downloaded: {mb_transferred:.1f} MB", end="")
        
        # Get file size first
        response = s3_client.head_object(Bucket=S3_BUCKET, Key=S3_KEY)
        file_size = response['ContentLength']
        file_size_mb = file_size / (1024 * 1024)
        print(f"   File size: {file_size_mb:.2f} MB")
        
        # Download file
        s3_client.download_file(
            S3_BUCKET, 
            S3_KEY, 
            str(model_path),
            Callback=progress_callback
        )
        print()  # New line after progress
        
        # Verify download
        if model_path.exists():
            downloaded_size_mb = model_path.stat().st_size / (1024 * 1024)
            print(f"✅ Model downloaded successfully: {downloaded_size_mb:.2f} MB")
            return True
        else:
            print("❌ Model download failed: File not found after download")
            return False
            
    except ImportError:
        print("❌ boto3 not installed. Installing...")
        import subprocess
        subprocess.check_call([sys.executable, "-m", "pip", "install", "boto3"])
        print("✅ boto3 installed. Please restart the service.")
        return False
    except ClientError as e:
        print(f"❌ AWS S3 error: {e}")
        print("   Check your AWS credentials and S3 bucket permissions")
        return False
    except Exception as e:
        print(f"❌ Error downloading model: {e}")
        return False

if __name__ == "__main__":
    success = download_model()
    sys.exit(0 if success else 1)
