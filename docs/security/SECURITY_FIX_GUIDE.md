# FracAdapt Security Fix Guide

## CRITICAL: Complete This Before Allowing User Logins

### Current Security Issues
1. ✗ API key exposed in frontend JavaScript bundle
2. ✗ CORS policy too permissive
3. ✗ Authentication system exists but not integrated
4. ✗ Amplify URL not in CORS whitelist

---

## Step 1: Generate New API Key

Run this command in your terminal:

```bash
node -e "console.log('frac_' + require('crypto').randomBytes(32).toString('hex'))"
```

**Copy the output** - you'll need it for Steps 2 and 3.

---

## Step 2: Configure Railway (Backend)

1. Go to: https://railway.app/dashboard
2. Select your `nodejs-backend-production-1424` project
3. Click on **Variables** tab
4. Add/Update these environment variables:

```
API_KEY_1=<paste the key you generated in Step 1>
NODE_ENV=production
JWT_SECRET=<generate another key using the same command>
SIGNING_SECRET=<generate another key using the same command>
ENCRYPTION_KEY=<generate another key using the same command>
```

5. Click **Deploy** to restart with new variables

---

## Step 3: Configure AWS Amplify (Frontend)

1. Go to: https://console.aws.amazon.com/amplify/
2. Select your FracAdapt app
3. Click **Environment variables** in left sidebar
4. Add this variable:

```
REACT_APP_API_KEY=<paste the SAME key from Step 1>
```

5. Click **Save**
6. Go to **App settings** → **Rewrites and redirects**
7. Note your app URL (e.g., `https://dev-v01.dec294764alq2.amplifyapp.com`)

---

## Step 4: Update CORS Whitelist

1. Open `server.js` in your code editor
2. Find the `allowedOrigins` array (around line 90)
3. Add your Amplify URL:

```javascript
const allowedOrigins = [
  'http://localhost:3005',
  'http://localhost:3000',
  'http://localhost:3010',
  'https://fracadapt-v01-production.up.railway.app',
  'https://fracadapt-v01-production-fa69.up.railway.app',
  'https://fracadaptdashboard.com',
  'https://dev-v01.dec294764alq2.amplifyapp.com',  // ← Your Amplify URL
  process.env.FRONTEND_URL
].filter(Boolean);
```

4. Commit and push to trigger Amplify rebuild:

```bash
git add server.js
git commit -m "security: Add Amplify URL to CORS whitelist"
git push
```

---

## Step 5: Verify Security

After deployment completes (5-10 minutes):

1. Open your Amplify app URL in browser
2. Open Developer Tools (F12)
3. Go to **Network** tab
4. Refresh the page
5. Check API requests - they should succeed with 200 status
6. Go to **Console** tab - no CORS errors should appear

---

## Step 6: Test API Key Security

1. In Developer Tools, go to **Sources** tab
2. Search for "demo_key" in files
3. You should NOT find the actual key - only `process.env.REACT_APP_API_KEY`

---

## Optional: Enable Full JWT Authentication

If you want users to login with username/password instead of API keys, run:

```bash
npm run setup-auth
```

This will create login/register pages and integrate the JWT system.

---

## Emergency Rollback

If something breaks:

1. In Railway, remove the new `API_KEY_1` variable
2. In Amplify, remove `REACT_APP_API_KEY` variable
3. Both will fall back to demo key (insecure but functional)

---

## Questions?

- Railway not deploying? Check the **Deployments** tab for errors
- Amplify build failing? Check **Build logs** in Amplify console
- CORS errors? Verify the Amplify URL matches exactly (including https://)
- API key not working? Ensure it's identical in both Railway and Amplify

---

## Security Checklist

- [ ] Generated new API key
- [ ] Added API_KEY_1 to Railway
- [ ] Added REACT_APP_API_KEY to Amplify
- [ ] Added Amplify URL to CORS whitelist
- [ ] Committed and pushed changes
- [ ] Verified app works in production
- [ ] Verified API key not visible in browser
- [ ] No CORS errors in console

