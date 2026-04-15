@echo off
REM Startup script for ML Enhancement Service (Windows)

echo Starting FracAdapt ML Enhancement Service...

REM Check if Python is installed
python --version >nul 2>&1
if errorlevel 1 (
    echo Python is not installed
    exit /b 1
)

REM Check if virtual environment exists
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
echo Activating virtual environment...
call venv\Scripts\activate.bat

REM Install dependencies
echo Installing dependencies...
pip install -r requirements.txt

REM Set environment variables
set PORT=5006
if not defined MODEL_PATH set MODEL_PATH=rcan_dem_enhancement.pth

REM Start Flask service
echo Starting Flask service on port %PORT%...
python app.py
