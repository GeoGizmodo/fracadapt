#!/bin/bash

# Railway Environment Variables Setup Script
# Run this after installing Railway CLI: npm i -g @railway/cli
# Then login: railway login
# Then link project: railway link

echo "🚂 Setting up Railway environment variables..."
echo ""

# Check if Railway CLI is installed
if ! command -v railway &> /dev/null
then
    echo "❌ Railway CLI not found"
    echo "Install it with: npm i -g @railway/cli"
    echo "Then run: railway login"
    exit 1
fi

# Set environment variables
echo "Setting API_KEY_1..."
railway variables set API_KEY_1="frac_d48567809b669980dc4fd133a106fee041784bac36b00dee6ab92a2326f9aad5"

echo "Setting JWT_SECRET..."
railway variables set JWT_SECRET="SHUWSYHcia5eI8+rUkl68MB4GQ49sjVF9QQoEVxGqbc="

echo "Setting SIGNING_SECRET..."
railway variables set SIGNING_SECRET="057cf9b15db65cd11a480f9dfefbc9be41453bdf2009c64bfeecf80f6c306bf3"

echo "Setting ENCRYPTION_KEY..."
railway variables set ENCRYPTION_KEY="88d6c2217881d14a4d5e3300e67374b5526ffa3f0a5a442b4c51d610ec7b6a04"

echo "Setting NODE_ENV..."
railway variables set NODE_ENV="production"

echo ""
echo "✅ All environment variables set!"
echo "🔄 Railway will automatically redeploy with new variables"
echo ""
