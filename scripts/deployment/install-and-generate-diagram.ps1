# FracAdapt Architecture Diagram Generator - Windows Installation Script
# This script automates the installation of dependencies and generates the diagram

Write-Host "`n╔═══════════════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  FracAdapt Architecture Diagram Generator - Installation             ║" -ForegroundColor Cyan
Write-Host "╚═══════════════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

# Step 1: Check Python
Write-Host "📋 Step 1: Checking Python installation..." -ForegroundColor Yellow
try {
    $pythonVersion = python --version 2>&1
    Write-Host "   ✅ Python installed: $pythonVersion" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Python not found! Please install Python 3.7+ from https://www.python.org/" -ForegroundColor Red
    Write-Host "   After installing, restart PowerShell and run this script again." -ForegroundColor Yellow
    exit 1
}

# Step 2: Check Graphviz
Write-Host "`n📋 Step 2: Checking Graphviz installation..." -ForegroundColor Yellow
try {
    $graphvizVersion = dot -V 2>&1
    Write-Host "   ✅ Graphviz installed: $graphvizVersion" -ForegroundColor Green
} catch {
    Write-Host "   ⚠️  Graphviz not found!" -ForegroundColor Yellow
    Write-Host "   Attempting to install via Chocolatey..." -ForegroundColor Cyan
    
    # Check if Chocolatey is installed
    try {
        choco --version | Out-Null
        Write-Host "   Installing Graphviz..." -ForegroundColor Cyan
        choco install graphviz -y
        
        # Refresh PATH
        $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
        
        Write-Host "   ✅ Graphviz installed successfully!" -ForegroundColor Green
    } catch {
        Write-Host "   ⚠️  Chocolatey not found. Manual installation required:" -ForegroundColor Yellow
        Write-Host "   1. Download Graphviz from: https://graphviz.org/download/" -ForegroundColor White
        Write-Host "   2. Install and add to PATH: C:\Program Files\Graphviz\bin" -ForegroundColor White
        Write-Host "   3. Restart PowerShell and run this script again" -ForegroundColor White
        
        $response = Read-Host "`n   Would you like to open the download page? (Y/N)"
        if ($response -eq "Y" -or $response -eq "y") {
            Start-Process "https://graphviz.org/download/"
        }
        exit 1
    }
}

# Step 3: Install Python dependencies
Write-Host "`n📋 Step 3: Installing Python dependencies..." -ForegroundColor Yellow
Write-Host "   Installing diagrams library..." -ForegroundColor Cyan

try {
    pip install diagrams graphviz --quiet --disable-pip-version-check
    Write-Host "   ✅ Python dependencies installed successfully!" -ForegroundColor Green
} catch {
    Write-Host "   ❌ Failed to install Python dependencies!" -ForegroundColor Red
    Write-Host "   Try running: pip install diagrams graphviz" -ForegroundColor Yellow
    exit 1
}

# Step 4: Generate diagram
Write-Host "`n📋 Step 4: Generating architecture diagram..." -ForegroundColor Yellow
Write-Host "   This may take 10-30 seconds..." -ForegroundColor Cyan

try {
    python generate_architecture_diagram.py
    Write-Host "`n   ✅ Diagram generated successfully!" -ForegroundColor Green
} catch {
    Write-Host "`n   ❌ Failed to generate diagram!" -ForegroundColor Red
    Write-Host "   Error: $_" -ForegroundColor Red
    exit 1
}

# Step 5: Open diagram
Write-Host "`n📋 Step 5: Opening diagram..." -ForegroundColor Yellow

$diagramFile = "FracAdapt_DoD_Architecture_Phase_I.png"

if (Test-Path $diagramFile) {
    Write-Host "   ✅ Diagram file found: $diagramFile" -ForegroundColor Green
    
    # Get file size
    $fileSize = (Get-Item $diagramFile).Length / 1KB
    Write-Host "   📊 File size: $([math]::Round($fileSize, 2)) KB" -ForegroundColor Cyan
    
    # Ask to open
    $response = Read-Host "`n   Would you like to open the diagram now? (Y/N)"
    if ($response -eq "Y" -or $response -eq "y") {
        Start-Process $diagramFile
        Write-Host "   ✅ Diagram opened in default image viewer" -ForegroundColor Green
    }
} else {
    Write-Host "   ⚠️  Diagram file not found!" -ForegroundColor Yellow
}

# Summary
Write-Host "`n╔═══════════════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  ✅ Setup Complete!                                                   ║" -ForegroundColor Cyan
Write-Host "╚═══════════════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

Write-Host "📄 Output file: $diagramFile" -ForegroundColor White
Write-Host "📍 Location: $(Get-Location)" -ForegroundColor White

Write-Host "`n🔧 To regenerate diagram with different format:" -ForegroundColor Yellow
Write-Host "   1. Edit generate_architecture_diagram.py" -ForegroundColor White
Write-Host "   2. Change OUTPUT_FORMAT = `"pdf`" (or `"png`", `"svg`")" -ForegroundColor White
Write-Host "   3. Run: python generate_architecture_diagram.py" -ForegroundColor White

Write-Host "`n📚 For more options, see: ARCHITECTURE-DIAGRAM-GUIDE.md`n" -ForegroundColor Cyan

# Pause
Read-Host "Press Enter to exit"

