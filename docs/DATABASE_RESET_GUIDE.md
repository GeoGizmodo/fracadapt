# Database Reset Guide

## 🎯 Choose Your Reset Method

### Option 1: Clear Mission History Only (Recommended)
**What it does:**
- ✅ Removes all mission history from vehicles
- ✅ Removes mission-related maintenance records
- ✅ Keeps all vehicle data (health, components, mileage)
- ✅ Keeps all saved missions
- ✅ Keeps all other maintenance records

**When to use:** You want to clear mission history but keep everything else.

**How to run:**
```bash
# Stop the server first (Ctrl+C)
node server/database/clear-mission-history.js
# Then restart: npm start
```

---

### Option 2: Clear Saved Missions (Mission Plans)
**What it does:**
- ✅ Removes all saved mission plans from the Saved Missions tab
- ✅ Deletes all missions from the database (planned, in-progress, completed)
- ✅ Keeps all vehicle data (health, components, mileage)
- ✅ Keeps mission history on vehicles (the record of completed missions)
- ✅ Keeps all maintenance records

**When to use:** You want to delete all mission plans but keep the vehicle's mission history intact.

**How to run:**
```bash
# Stop the server first (Ctrl+C)
node clear-mission-data.js
# Then restart: npm start
```

**Alternative using SQL:**
```sql
-- Delete all missions from database
DELETE FROM missions;
```

---

### Option 3: Clear Both Mission History AND Saved Missions
**What it does:**
- ✅ Removes all mission history from vehicles (clears the history tab on each vehicle)
- ✅ Removes all saved mission plans (clears the Saved Missions tab)
- ✅ Removes mission-related maintenance records
- ✅ Keeps all vehicle data (health, components, mileage)
- ✅ Keeps non-mission maintenance records

**When to use:** You want a complete clean slate for all mission data but keep vehicle health/mileage.

**How to run:**
```bash
# Stop the server first (Ctrl+C)
node clear-mission-maintenance-only.js
node clear-mission-data.js
# Then restart: npm start
```

**Alternative - Run both operations:**
```bash
# Stop the server first (Ctrl+C)
node clear-mission-maintenance-only.js && node clear-mission-data.js
# Then restart: npm start
```

---

### Option 4: Complete Database Reset (Nuclear Option)
**⚠️ WARNING: This deletes EVERYTHING!**

**What it does:**
- ❌ Deletes entire database
- ❌ Removes ALL saved missions
- ❌ Removes ALL mission history
- ❌ Removes ALL maintenance records
- ❌ Resets ALL vehicle health to 0%
- ❌ Resets ALL vehicle components to 0%
- ✅ Recreates database from mockData.json (if file exists)
- ℹ️ If mockData.json is missing, database starts empty

**When to use:** You want to start completely fresh (like first install).

**How to run:**
```bash
# Stop the server first (Ctrl+C)
node server/database/reset-database.js
# Then restart: npm start
```

---

## 📋 Step-by-Step Instructions

### Before You Start:
1. **Stop the server** (Press Ctrl+C in the terminal)
2. **Backup your database** (optional but recommended):
   ```bash
   # Copy the database file
   copy server\database\fleet.db server\database\fleet.backup.db
   ```

### Run Database Migrations (If Needed):
```bash
# Run wear accumulator migration (adds service due tracking fields)
node server/database/migrations/add-wear-accumulators.js
```

### Run Your Chosen Script:
```bash
# From project root directory:
node server/database/[script-name].js
```

### After Running:
1. **Restart the server:**
   ```bash
   npm start
   ```

2. **Verify in browser:**
   - Go to Fleet Health tab
   - Click on a vehicle
   - Check if mission history is cleared

---

## 🔍 Verification

### Check Mission History is Cleared:
1. Open Fleet Health tab
2. Click on any vehicle
3. Scroll to Mission History section
4. Should show: "No missions have been applied to this vehicle yet"

### Check Saved Missions:
1. Open Saved Missions tab
2. Should show empty or only non-applied missions

---

## 🆘 Troubleshooting

### Script Doesn't Run:
```bash
# Make sure you're in the project root directory
cd C:\Users\aniss\Desktop\Website Files\Aneesh\FracAdapt-main (2)\FracAdapt-main

# Then run the script
node server/database/clear-mission-history.js
```

### Database Locked Error:
- Make sure the server is stopped (Ctrl+C)
- Close any database browser tools
- Wait a few seconds and try again

### Script Runs But Data Still There:
- Make sure you restarted the server after running the script
- Clear browser cache (Ctrl+Shift+R)
- Check server console for errors

---

## 📊 What Each Script Does

| Script | Mission History | Saved Missions | Vehicle Health | Maintenance Records |
|--------|----------------|----------------|----------------|---------------------|
| `clear-mission-maintenance-only.js` | ❌ Cleared | ✅ Kept | ✅ Kept | ⚠️ Mission records removed |
| `clear-mission-data.js` | ✅ Kept | ❌ Cleared | ✅ Kept | ✅ Kept |
| Both scripts | ❌ Cleared | ❌ Cleared | ✅ Kept | ⚠️ Mission records removed |
| `reset-database.js` | ❌ Cleared | ❌ Cleared | ❌ Reset to 0% | ❌ Cleared |

---

## 💡 Recommendations

**For Testing:**
- Use **Option 1** (clear-mission-maintenance-only.js)
- Quick and safe, clears mission history only

**For Clearing Saved Mission Plans:**
- Use **Option 2** (clear-mission-data.js)
- Removes all saved missions from the Saved Missions tab

**For Complete Mission Reset:**
- Use **Option 3** (both scripts)
- Clean slate for all mission data, keeps vehicle health/mileage

**For Fresh Start:**
- Use **Option 4** (reset-database.js)
- Complete reset, like new installation

---

## 🔐 Safety Tips

1. **Always stop the server first**
2. **Backup database before major resets** (Option 4)
3. **Test on a single vehicle first** if unsure
4. **Document what you're doing** for future reference
5. **Don't run scripts while server is running**

---

## 📝 Manual SQL Alternative

If you prefer to run SQL directly:

```sql
-- Clear mission history from vehicles only
UPDATE vehicles SET missionHistory = '[]';

-- Clear all saved missions (mission plans)
DELETE FROM missions;

-- Clear mission maintenance records
DELETE FROM maintenanceRecords WHERE details LIKE 'Mission Applied:%';

-- Complete mission reset (both history and saved missions)
UPDATE vehicles SET missionHistory = '[]';
DELETE FROM missions;
DELETE FROM maintenanceRecords WHERE details LIKE 'Mission Applied:%';
```

You can run these in any SQLite browser tool (like DB Browser for SQLite).

**To access the database:**
1. Download [DB Browser for SQLite](https://sqlitebrowser.org/)
2. Open `server/database/fleet.db`
3. Go to "Execute SQL" tab
4. Paste and run the SQL commands above

---

**Created:** November 19, 2025  
**Database Location:** `server/database/fleet.db`  
**Backup Location:** `server/database/fleet.backup.db` (if you create one)
