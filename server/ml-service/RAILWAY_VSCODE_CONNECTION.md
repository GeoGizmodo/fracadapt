# Connecting to Railway from VS Code

Guide for connecting to your Railway deployment from VS Code for debugging, monitoring, and management.

## Method 1: Railway CLI (Recommended)

The Railway CLI allows you to interact with your deployment directly from VS Code's terminal.

### Step 1: Install Railway CLI

**Windows (PowerShell):**
```powershell
iwr https://railway.app/install.ps1 | iex
```

**macOS/Linux:**
```bash
curl -fsSL https://railway.app/install.sh | sh
```

**Alternative (npm):**
```bash
npm i -g @railway/cli
```

### Step 2: Login to Railway

```bash
railway login
```

This opens a browser window to authenticate. Once logged in, you're ready to use the CLI.

### Step 3: Link Your Project

Navigate to your ML service directory:
```bash
cd server/ml-service
railway link
```

Select your project from the list.

### Step 4: Common Commands

**View Logs (Real-time):**
```bash
railway logs
```

**View Logs (Follow):**
```bash
railway logs --follow
```

**Run Commands on Railway:**
```bash
railway run python --version
railway run pip list
```

**Open Railway Dashboard:**
```bash
railway open
```

**Check Status:**
```bash
railway status
```

**View Environment Variables:**
```bash
railway variables
```

**Set Environment Variable:**
```bash
railway variables set MODEL_URL=https://your-url.com/model.pth
```

**SSH into Container (if enabled):**
```bash
railway shell
```

## Method 2: VS Code Extensions

### Railway Extension (Community)

1. **Install Extension:**
   - Open VS Code
   - Go to Extensions (Ctrl+Shift+X)
   - Search for "Railway"
   - Install the Railway extension

2. **Connect:**
   - Click Railway icon in sidebar
   - Login with your Railway account
   - Select your project
   - View logs, variables, and deployments

### Remote - SSH Extension (For SSH Access)

If Railway enables SSH for your service:

1. **Install Extension:**
   - Search for "Remote - SSH" in VS Code extensions
   - Install it

2. **Configure SSH:**
   ```bash
   # Get SSH connection string from Railway
   railway ssh-config
   ```

3. **Connect:**
   - Press F1 → "Remote-SSH: Connect to Host"
   - Enter Railway SSH connection string

## Method 3: VS Code Integrated Terminal

Use Railway CLI directly in VS Code's integrated terminal.

### Setup:

1. **Open Integrated Terminal:**
   - Press `` Ctrl+` `` or View → Terminal

2. **Navigate to ML Service:**
   ```bash
   cd server/ml-service
   ```

3. **Link Project:**
   ```bash
   railway link
   ```

### Useful Terminal Commands:

**Monitor Logs:**
```bash
# In one terminal
railway logs --follow
```

**Test Endpoints:**
```bash
# In another terminal
curl https://your-service.up.railway.app/health
```

**Deploy Changes:**
```bash
git add .
git commit -m "Update ML service"
git push origin dev-v01
# Railway auto-deploys from GitHub
```

## Method 4: VS Code Tasks

Create automated tasks for common Railway operations.

### Create `.vscode/tasks.json`:

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "Railway: View Logs",
      "type": "shell",
      "command": "railway logs --follow",
      "options": {
        "cwd": "${workspaceFolder}/server/ml-service"
      },
      "problemMatcher": [],
      "presentation": {
        "reveal": "always",
        "panel": "new"
      }
    },
    {
      "label": "Railway: Check Status",
      "type": "shell",
      "command": "railway status",
      "options": {
        "cwd": "${workspaceFolder}/server/ml-service"
      },
      "problemMatcher": []
    },
    {
      "label": "Railway: Open Dashboard",
      "type": "shell",
      "command": "railway open",
      "options": {
        "cwd": "${workspaceFolder}/server/ml-service"
      },
      "problemMatcher": []
    },
    {
      "label": "Railway: Test Health Endpoint",
      "type": "shell",
      "command": "curl https://your-service.up.railway.app/health",
      "problemMatcher": []
    },
    {
      "label": "Railway: View Variables",
      "type": "shell",
      "command": "railway variables",
      "options": {
        "cwd": "${workspaceFolder}/server/ml-service"
      },
      "problemMatcher": []
    }
  ]
}
```

### Run Tasks:

- Press `Ctrl+Shift+P`
- Type "Tasks: Run Task"
- Select a Railway task

## Method 5: REST Client Extension

Test your Railway API directly from VS Code.

### Step 1: Install REST Client Extension

- Search for "REST Client" in VS Code extensions
- Install by Huachao Mao

### Step 2: Create Test File

Create `server/ml-service/railway-api-tests.http`:

```http
### Variables
@baseUrl = https://your-service.up.railway.app

### Health Check
GET {{baseUrl}}/health

### Model Info
GET {{baseUrl}}/model-info

### Metrics
GET {{baseUrl}}/metrics

### Test Enhancement (Small DEM)
POST {{baseUrl}}/enhance-dem
Content-Type: application/json

{
  "demGrid": [
    [100, 101, 102],
    [103, 104, 105],
    [106, 107, 108]
  ],
  "header": {
    "ncols": 3,
    "nrows": 3,
    "xllcorner": -119.7,
    "yllcorner": 37.5,
    "cellsize": 0.000833333,
    "nodata_value": -32768
  }
}
```

### Step 3: Send Requests

- Click "Send Request" above any request
- View response in split pane

## Method 6: Debug Locally, Deploy to Railway

Develop and debug locally, then deploy to Railway.

### Local Development:

1. **Run ML Service Locally:**
   ```bash
   cd server/ml-service
   python app.py
   ```

2. **Test Locally:**
   ```bash
   curl http://localhost:5006/health
   ```

3. **Debug in VS Code:**
   - Set breakpoints in `app.py`
   - Press F5 to start debugging
   - Use VS Code debugger

### Deploy to Railway:

```bash
git add .
git commit -m "Update ML service"
git push origin dev-v01
# Railway auto-deploys
```

## Quick Reference Commands

### Railway CLI Cheat Sheet

```bash
# Authentication
railway login                    # Login to Railway
railway logout                   # Logout

# Project Management
railway link                     # Link to existing project
railway unlink                   # Unlink project
railway status                   # Show project status
railway open                     # Open project in browser

# Logs & Monitoring
railway logs                     # View recent logs
railway logs --follow            # Stream logs in real-time
railway logs --tail 100          # View last 100 lines

# Environment Variables
railway variables                # List all variables
railway variables set KEY=VALUE  # Set variable
railway variables delete KEY     # Delete variable

# Deployment
railway up                       # Deploy current directory
railway down                     # Stop service

# Shell Access
railway shell                    # SSH into container
railway run <command>            # Run command in Railway environment

# Database (if using Railway DB)
railway connect                  # Connect to database
```

## Troubleshooting

### Issue: Railway CLI Not Found

**Solution:**
```bash
# Verify installation
railway --version

# Reinstall if needed
npm i -g @railway/cli
```

### Issue: Not Linked to Project

**Solution:**
```bash
cd server/ml-service
railway link
# Select your project from the list
```

### Issue: Authentication Failed

**Solution:**
```bash
railway logout
railway login
# Complete browser authentication
```

### Issue: Can't See Logs

**Solution:**
```bash
# Make sure you're in the right directory
cd server/ml-service

# Check if linked
railway status

# Try viewing logs
railway logs --follow
```

## Best Practices

1. **Use Railway CLI for Logs**: Real-time monitoring during development
2. **Use REST Client for API Testing**: Quick endpoint testing without leaving VS Code
3. **Use VS Code Tasks**: Automate common operations
4. **Debug Locally First**: Faster iteration than deploying to Railway
5. **Monitor Deployments**: Watch logs during deployment to catch errors early

## VS Code Workspace Settings

Add to `.vscode/settings.json`:

```json
{
  "terminal.integrated.env.windows": {
    "RAILWAY_PROJECT": "your-project-id"
  },
  "terminal.integrated.env.linux": {
    "RAILWAY_PROJECT": "your-project-id"
  },
  "terminal.integrated.env.osx": {
    "RAILWAY_PROJECT": "your-project-id"
  }
}
```

## Summary

**For Monitoring**: Use Railway CLI (`railway logs --follow`)
**For Testing**: Use REST Client extension
**For Debugging**: Debug locally, deploy to Railway
**For Management**: Use Railway CLI or web dashboard

The Railway CLI is the most powerful tool for VS Code integration, giving you full control over your deployment from the terminal.
