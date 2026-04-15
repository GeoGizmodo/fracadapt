# Railway Manual Setup Guide

Since I cannot directly access Railway, here are your options:

## Option 1: Use Railway CLI (Recommended - 2 minutes)

### Step 1: Install Railway CLI
```bash
npm i -g @railway/cli
```

### Step 2: Login to Railway
```bash
railway login
```
This will open your browser to authenticate.

### Step 3: Link Your Project
```bash
railway link
```
Select your project: `nodejs-backend-production-1424`

### Step 4: Run the Setup Script
**On Windows (PowerShell):**
```powershell
.\scripts\setup-railway.ps1
```

**On Mac/Linux:**
```bash
chmod +x scripts/setup-railway.sh
./scripts/setup-railway.sh
```

Done! Railway will automatically redeploy.

---

## Option 2: Manual Web Interface (5 minutes)

### Step 1: Open Railway Dashboard
Go to: https://railway.app/dashboard

### Step 2: Select Your Project
Click on: `nodejs-backend-production-1424`

### Step 3: Open Variables Tab
Click on the **Variables** tab in the left sidebar

### Step 4: Add Each Variable
Click **+ New Variable** for each of these:

**Variable 1:**
```
Name: API_KEY_1
Value: frac_d48567809b669980dc4fd133a106fee041784bac36b00dee6ab92a2326f9aad5
```

**Variable 2:**
```
Name: JWT_SECRET
Value: SHUWSYHcia5eI8+rUkl68MB4GQ49sjVF9QQoEVxGqbc=
```

**Variable 3:**
```
Name: SIGNING_SECRET
Value: 057cf9b15db65cd11a480f9dfefbc9be41453bdf2009c64bfeecf80f6c306bf3
```

**Variable 4:**
```
Name: ENCRYPTION_KEY
Value: 88d6c2217881d14a4d5e3300e67374b5526ffa3f0a5a442b4c51d610ec7b6a04
```

**Variable 5:**
```
Name: NODE_ENV
Value: production
```

### Step 5: Deploy
Click the **Deploy** button at the top right

---

## Option 3: Copy-Paste All at Once

If Railway supports bulk import:

1. Click **Variables** tab
2. Look for "Import" or "Bulk Add" option
3. Paste this:

```
API_KEY_1=frac_d48567809b669980dc4fd133a106fee041784bac36b00dee6ab92a2326f9aad5
JWT_SECRET=SHUWSYHcia5eI8+rUkl68MB4GQ49sjVF9QQoEVxGqbc=
SIGNING_SECRET=057cf9b15db65cd11a480f9dfefbc9be41453bdf2009c64bfeecf80f6c306bf3
ENCRYPTION_KEY=88d6c2217881d14a4d5e3300e67374b5526ffa3f0a5a442b4c51d610ec7b6a04
NODE_ENV=production
```

---

## Verification

After Railway redeploys (2-3 minutes):

### Check Deployment Status
```bash
railway status
```

### Check Variables Were Set
```bash
railway variables
```

### Check Logs
```bash
railway logs
```

Look for: `🔐 Authentication & Rate Limiting: ✅ Enabled`

---

## Troubleshooting

**"railway: command not found"**
- Install CLI: `npm i -g @railway/cli`

**"Not logged in"**
- Run: `railway login`

**"No project linked"**
- Run: `railway link` and select your project

**Variables not showing up**
- Wait 2-3 minutes for deployment
- Check Railway dashboard for deployment status

**Deployment failed**
- Check Railway logs for errors
- Verify all variable values are correct (no extra spaces)

---

## Why I Can't Do This For You

I'm an AI assistant that runs in your IDE. I can:
- ✅ Read and write files in your workspace
- ✅ Run commands on your local machine
- ✅ Generate scripts and guides

I cannot:
- ❌ Access external websites (Railway, Amplify, etc.)
- ❌ Use your login credentials
- ❌ Make API calls to external services
- ❌ Open web browsers

This is by design for security - I only have access to your local development environment.
