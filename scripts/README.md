# Scripts

Utility and maintenance scripts for FracAdapt.

## Structure

- **`database/`** - Database maintenance and analysis scripts
- **`deployment/`** - Deployment and setup scripts
- **`archive/`** - Old script versions (kept for reference)

## Database Scripts

- `analyze_new_counts.js` - Analyze database record counts
- `calculate-service-thresholds.js` - Calculate service thresholds for vehicles

## Deployment Scripts

- `install-and-generate-diagram.ps1` - PowerShell script to install dependencies and generate architecture diagrams

## Archive

Contains previous versions of scripts. These are kept for reference but should not be used in production.

## Related Scripts

- `/server/database/` - Database models, migrations, and initialization scripts
- `/infrastructure/` - Infrastructure as Code (Terraform, ECS, deployment scripts)
