# Railway Environment Variables Setup Script (PowerShell)
# Run this after installing Railway CLI: npm i -g @railway/cli
# Then login: railway login
# Then link project: railway link

Write-Host "🚂 Setting up Railway environment variables..." -ForegroundColor Cyan
Write-Host ""

# Check if Railway CLI is installed
$railwayExists = Get-Command railway -ErrorAction SilentlyContinue
if (-not $railwayExists) {
    Write-Host "❌ Railway CLI not found" -ForegroundColor Red
    Write-Host "Install it with: npm i -g @railway/cli"
    Write-Host "Then run: railway login"
    exit 1
}

# Set environment variables
Write-Host "Setting API_KEY_1..." -ForegroundColor Yellow
railway variables set API_KEY_1="frac_d48567809b669980dc4fd133a106fee041784bac36b00dee6ab92a2326f9aad5"

Write-Host "Setting JWT_SECRET..." -ForegroundColor Yellow
railway variables set JWT_SECRET="SHUWSYHcia5eI8+rUkl68MB4GQ49sjVF9QQoEVxGqbc="

Write-Host "Setting SIGNING_SECRET..." -ForegroundColor Yellow
railway variables set SIGNING_SECRET="057cf9b15db65cd11a480f9dfefbc9be41453bdf2009c64bfeecf80f6c306bf3"

Write-Host "Setting ENCRYPTION_KEY..." -ForegroundColor Yellow
railway variables set ENCRYPTION_KEY="88d6c2217881d14a4d5e3300e67374b5526ffa3f0a5a442b4c51d610ec7b6a04"

Write-Host "Setting NODE_ENV..." -ForegroundColor Yellow
railway variables set NODE_ENV="production"

Write-Host ""
Write-Host "✅ All environment variables set!" -ForegroundColor Green
Write-Host "🔄 Railway will automatically redeploy with new variables" -ForegroundColor Cyan
Write-Host ""
