# Project Reorganization - January 29, 2026

## Summary

Reorganized root directory to improve project structure and maintainability.

## Changes Made

### Root Directory
- **Before:** 26 files
- **After:** 10 files (61% reduction)

### New Folder Structure

#### `/docs/` - Documentation Hub
Created centralized documentation folder:
- `ARCHITECTURE_UPDATES.md`
- `CHANGELOG.md`
- `DATABASE_RESET_GUIDE.md`
- `DEM-SR-FracAdapt-Integration-Report.md`
- `FRACADAPT-USER-INPUT-OUTPUT-GUIDE.html`

**Subfolders:**
- `docs/architecture/` - Architecture diagrams and generation scripts
  - `FracAdapt_DoD_Architecture_Phase_I.png`
  - `FracAdapt_DoD_Architecture_Phase_I_updates.png`
  - `generate_architecture_diagram.py`
- `docs/api/` - API specifications
  - `openapi.yaml`

#### `/scripts/` - Utility Scripts
Created organized scripts folder:

**Subfolders:**
- `scripts/database/` - Active database maintenance scripts
  - `analyze_new_counts.js`
  - `calculate-service-thresholds.js`
- `scripts/deployment/` - Deployment scripts
  - `install-and-generate-diagram.ps1`
- `scripts/archive/` - Old script versions (reference only)
  - `calculate-service-thresholds-corrected.js`
  - `calculate-service-thresholds-v2.js`
  - `calculate-service-thresholds-final.js`

### Files Remaining in Root
Essential project files only:
- `.dockerignore`
- `.env`
- `.env.example`
- `.gitignore`
- `amplify.yml`
- `package.json`
- `package-lock.json`
- `railway.json`
- `README.md`
- `server.js`

### Files Deleted
- `log.txt` (temporary log file)

## Benefits

1. **Cleaner root directory** - Only essential configuration and entry point files
2. **Logical grouping** - Related files organized together
3. **Better discoverability** - New developers can find documentation easily
4. **Version control** - Old scripts archived instead of deleted
5. **Maintainability** - Clear separation between code, docs, and utilities

## Impact on Development

- **No breaking changes** - All functionality preserved
- **Path updates needed** - If any code references moved files, update paths:
  - `openapi.yaml` → `docs/api/openapi.yaml`
  - Architecture diagrams → `docs/architecture/`
  - Scripts → `scripts/database/` or `scripts/deployment/`

## Related Folders (Unchanged)

These folders remain well-organized:
- `/client/` - React frontend
- `/server/` - Node.js backend
- `/middleware/` - Express middleware
- `/infrastructure/` - Deployment configs
- `/Reports/` - Technical reports (30+ documents)
- `/Security Docs/` - Security documentation
- `/Gov Docs/` - Government research papers
- `/assets/`, `/images/` - Media files
