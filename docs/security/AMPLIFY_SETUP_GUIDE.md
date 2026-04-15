# AWS Amplify Environment Variable Setup

## Your Amplify App
- **App Name**: FracAdapt
- **Branch**: dev-v01
- **URL**: https://dev-v01.dec294764alq2.amplifyapp.com

## Set Environment Variable (AWS Console)

Since Amplify CLI doesn't support setting build-time environment variables, you need to use the AWS Console:

### Step 1: Open AWS Amplify Console
Go to: https://console.aws.amazon.com/amplify/home

### Step 2: Select Your App
Click on your FracAdapt app

### Step 3: Open Environment Variables
1. In the left sidebar, click **App settings**
2. Click **Environment variables**

### Step 4: Add the API Key Variable
1. Click **Manage variables** button
2. Click **Add variable**
3. Enter:
   ```
   Variable: REACT_APP_API_KEY
   Value: frac_d48567809b669980dc4fd133a106fee041784bac36b00dee6ab92a2326f9aad5
   ```
4. Click **Save**

### Step 5: Trigger Rebuild
1. Go to **App settings** → **Build settings**
2. Click **Redeploy this version** on the dev-v01 branch
3. Or push a new commit to trigger automatic build

---

## Alternative: Use AWS CLI

If you have AWS CLI configured, you can set it via command line:

```bash
aws amplify update-app \
  --app-id <your-app-id> \
  --environment-variables REACT_APP_API_KEY=frac_d48567809b669980dc4fd133a106fee041784bac36b00dee6ab92a2326f9aad5
```

To find your app ID:
```bash
aws amplify list-apps
```

---

## Verification

After the build completes (5-10 minutes):

1. Open: https://dev-v01.dec294764alq2.amplifyapp.com
2. Press F12 (Developer Tools)
3. Go to Console tab - should be no errors
4. Go to Network tab - API calls should return 200 OK
5. Go to Sources tab - search for "demo_key" - should NOT find it

---

## Current Status

✅ **Railway Backend**: All environment variables set
- API_KEY_1 ✅
- JWT_SECRET ✅
- SIGNING_SECRET ✅
- ENCRYPTION_KEY ✅
- NODE_ENV=production ✅

⏳ **Amplify Frontend**: Needs manual setup
- REACT_APP_API_KEY (needs to be set in AWS Console)

---

## Why Manual Setup?

The Amplify CLI (`amplify env`) manages backend resources (API, Auth, Storage, etc.), but build-time environment variables for the React app must be set through:
1. AWS Amplify Console (web interface)
2. AWS CLI (`aws amplify` commands)
3. Amplify Hosting API

The `amplify` CLI doesn't have commands for managing these frontend build variables.
