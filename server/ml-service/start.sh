#!/bin/bash
# Startup script for ML Enhancement Service

echo "🚀 Starting FracAdapt ML Enhancement Service..."

# Check if Python is installed
if ! command -v python3 &> /dev/null; then
    echo "❌ Python 3 is not installed"
    exit 1
fi

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source venv/bin/activate

# Install dependencies
echo "📥 Installing dependencies..."
pip install -r requirements.txt

# Set environment variables
export PORT=5006
export MODEL_PATH=${MODEL_PATH:-"rcan_dem_enhancement.pth"}

# Start Flask service
echo "✅ Starting Flask service on port $PORT..."
python app.py
