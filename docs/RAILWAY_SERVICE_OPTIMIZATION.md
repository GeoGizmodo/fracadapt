# Railway Service Optimization - Prevent Unnecessary Rebuilds

## Problem

Currently, both services (NodeJS-Backend and ML-Service) rebuild on EVERY commit to the repository, even when changes don't affect them.

**Example:**
- You change `client/src/App.js` (frontend code)
- Both NodeJS-Backend AND ML-Service rebuild ❌
- ML-Service rebuild takes ~5 minutes and wastes resources

## Solution: Configure Watch Paths

Railway allows you to specify which paths trigger rebuilds for each service.

### Option 1: Railway Dashboard (Recommended - 2 minutes)

#### For NodeJS-Backend Service:
1. Go to: https://railway.app/dashboard
2. Select project: **Fracadapt-v01 & ML Model**
3. Click on **NodeJS-Backend** service
4. Go to **Settings** tab
5. Scroll to **Watch Paths**
6. Add these paths (one per line):
   ```
   server/**
   middleware/**
   server.js
   package.json
   package-lock.json
   railway.toml
   ```
7. Click **Save**

**Result**: NodeJS-Backend only rebuilds when backend code changes

#### For ML-Service:
1. Click on **ML-Service** service
2. Go to **Settings** tab
3. Scroll to **Watch Paths**
4. Add these paths (one per line):
   ```
   server/ml-service/**
   server/ml-service/requirements.txt
   server/ml-service/Dockerfile
   ```
5. Click **Save**

**Result**: ML-Service only rebuilds when ML code changes

### Option 2: Railway CLI

```bash
# For NodeJS-Backend
railway service
# Select: NodeJS-Backend
railway up --service NodeJS-Backend

# For ML-Service  
railway service
# Select: ML-Service
railway up --service ML-Service
```

Then configure watch paths in dashboard (CLI doesn't support this yet).

## Recommended Watch Paths

### NodeJS-Backend
```
server/**
middleware/**
server.js
package.json
package-lock.json
railway.toml
.env
```

**Ignores**: `client/**`, `docs/**`, `scripts/**`, `Reports/**`

### ML-Service
```
server/ml-service/**
```

**Ignores**: Everything else

## Benefits

| Before | After |
|--------|-------|
| Every commit triggers both services | Only affected service rebuilds |
| ML-Service rebuilds for frontend changes | ML-Service stays running |
| ~10 minutes total rebuild time | ~5 minutes (only what changed) |
| Wastes Railway build minutes | Efficient resource usage |

## Example Scenarios

### Scenario 1: Frontend Change
```bash
# You edit: client/src/App.js
# Before: NodeJS-Backend ✓ + ML-Service ✓ (both rebuild)
# After:  NodeJS-Backend ✗ + ML-Service ✗ (neither rebuilds)
```

### Scenario 2: Backend Change
```bash
# You edit: server.js
# Before: NodeJS-Backend ✓ + ML-Service ✓ (both rebuild)
# After:  NodeJS-Backend ✓ + ML-Service ✗ (only backend rebuilds)
```

### Scenario 3: ML Service Change
```bash
# You edit: server/ml-service/app.py
# Before: NodeJS-Backend ✓ + ML-Service ✓ (both rebuild)
# After:  NodeJS-Backend ✗ + ML-Service ✓ (only ML rebuilds)
```

### Scenario 4: Documentation Change
```bash
# You edit: docs/security/README.md
# Before: NodeJS-Backend ✓ + ML-Service ✓ (both rebuild)
# After:  NodeJS-Backend ✗ + ML-Service ✗ (neither rebuilds)
```

## Current Deployment Behavior

**Without watch paths:**
- Commit to `dev-v01` branch
- GitHub webhook triggers Railway
- Railway rebuilds ALL services in the project
- Each service downloads code, installs dependencies, builds, deploys

**With watch paths:**
- Commit to `dev-v01` branch
- GitHub webhook triggers Railway
- Railway checks which files changed
- Only rebuilds services with matching watch paths
- Other services keep running without interruption

## Verification

After setting watch paths:

1. **Make a frontend-only change:**
   ```bash
   # Edit client/src/App.js
   git add client/src/App.js
   git commit -m "test: frontend change"
   git push
   ```

2. **Check Railway dashboard:**
   - NodeJS-Backend: No new deployment
   - ML-Service: No new deployment
   - ✅ Success!

3. **Make a backend change:**
   ```bash
   # Edit server.js
   git add server.js
   git commit -m "test: backend change"
   git push
   ```

4. **Check Railway dashboard:**
   - NodeJS-Backend: New deployment triggered ✓
   - ML-Service: No new deployment ✓
   - ✅ Success!

## Additional Optimizations

### 1. Disable Auto-Deploy (Optional)
If you want manual control:
- Service Settings → **Auto-Deploy**
- Toggle OFF
- Deploy manually when needed

### 2. Use Railway Environments
- Create separate environments for dev/staging/prod
- Only deploy to prod when ready

### 3. Monorepo Best Practices
Since you have multiple services in one repo:
- Keep service code isolated in folders
- Use watch paths to prevent cross-contamination
- Consider splitting into separate repos (future)

## Cost Savings

Railway charges for:
- Build minutes
- Runtime hours
- Bandwidth

**Estimated savings with watch paths:**
- ~50% reduction in build minutes
- Faster deployments (only rebuild what changed)
- Less downtime (services stay running)

## Current Status

- ❌ Watch paths NOT configured
- ❌ Both services rebuild on every commit
- ❌ Wastes ~5 minutes per commit on ML-Service

**Action Required**: Configure watch paths in Railway dashboard (5 minutes)

---

**Next Step**: Go to Railway dashboard and set watch paths for both services
