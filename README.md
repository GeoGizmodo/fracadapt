# FracAdapt Dashboard

<div align="center">
  <div style="background-color: #000000; padding: 30px 0; margin: 0 -50vw; padding-left: 50vw; padding-right: 50vw;">
    <img src="assets/animated-logo.gif" alt="FracAdapt Logo" width="200" height="200">
  </div>
  
  **Advanced Military Fleet Management & Terrain Intelligence System**
  
  Terrain-aware predictive maintenance for military vehicle fleets with ML-enhanced DEM analysis
  
  [![Version](https://img.shields.io/badge/version-2.1.0-blue.svg)](https://github.com/Allexzaa/Fracadapt-V01)
  [![License](https://img.shields.io/badge/license-Proprietary-red.svg)](LICENSE)
  [![Node](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen.svg)](https://nodejs.org)
  [![React](https://img.shields.io/badge/react-19.2.0-61dafb.svg)](https://reactjs.org)
</div>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/list/v1/24px.svg"> Table of Contents

<details>
<summary>Click to expand</summary>

- [Features](#-features)
- [Technology Stack](#-technology-stack)
- [Installation](#-installation)
- [Usage Guide](#-usage-guide)
- [ML Enhancement Service](#-ml-enhancement-service)
- [Security & Compliance](#-security--compliance)
- [Deployment](#-deployment)
- [Version History](#-version-history)
- [Support](#-support)

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/rocket_launch/v1/24px.svg"> Features

<details>
<summary><strong><img src="https://fonts.gstatic.com/s/i/materialicons/dashboard/v1/24px.svg"> Fleet Health Management</strong></summary>

### Real-Time Vehicle Monitoring
- **382+ vehicles** across 12 operational bases in 3 regions (US, Afghanistan, Iraq)
- Component-level health tracking (engine, suspension, brakes, transmission)
- Three-tier alert system (Low, Medium, High)
- Search and filter by alert level, region, and base
- Grid/List view toggle for flexible display

### Vehicle Management
- Individual vehicle detail pages with full specifications
- Maintenance history with dates, mileage, and operational hours
- Component health visualization with radar charts
- Real-time health percentage calculations
- Mission history tracking per vehicle

### Predictive Maintenance
- Service due tracking with TM-based intervals
- Cumulative wear monitoring since last service
- Four-level alarm system (Normal, Caution, Warning, Critical)
- Dual-threshold component lifespan monitoring (wear % OR distance)
- Automated maintenance scheduling recommendations

</details>

<details>
<summary><strong><img src="https://fonts.gstatic.com/s/i/materialicons/map/v1/24px.svg"> Terrain Intelligence</strong></summary>

### Interactive Route Planning
- Advanced mapping with Leaflet/React Leaflet
- Start/end point selection with marker placement
- Real-time route calculation with OpenRouteService
- Multiple routing profiles (driving, maintenance-optimized)
- High-resolution path sampling (100m spacing for 5-10× accuracy)

### Comprehensive Terrain Analysis
- **30m SRTM elevation data** from OpenTopography API
- **10m ML-enhanced elevation** using RCAN deep learning model
- Elevation profiles with gain/descent calculations
- Slope analysis (average, maximum, distribution)
- Surface roughness and traversability indices
- Terrain complexity scoring with fractal analysis

### ML-Enhanced DEM Analysis ⭐ NEW
- **RCAN (Residual Channel Attention Network)** for 3× super-resolution
- Enhances 30m SRTM data to 10m resolution
- CPU-optimized PyTorch inference (120s timeout)
- Comparison view showing 30m vs 10m analysis
- Physics-based and calibrated wear models for both resolutions

### Environmental Parameters
- Geological properties and soil analysis
- Real-time weather integration (Open-Meteo)
- Temperature and moisture conditions
- Operational factors (cargo weight, vehicle type)

### Predictive Component Wear
- Physics-based models for all four components
- Suspension: Quarter-car dynamics with fatigue analysis
- Brakes: Thermal model with temperature rise calculations
- Engine: Power demand with altitude/temperature corrections
- Transmission: Shift frequency using fractal terrain complexity
- Calibrated models tuned for realistic predictions (0.5-3% per 100km)

</details>

<details>
<summary><strong><img src="https://fonts.gstatic.com/s/i/materialicons/save/v1/24px.svg"> Mission Planning & Management</strong></summary>

### Mission Features
- Save missions with complete route and analysis data
- Mission status tracking (Planned, In Progress, Completed, Cancelled)
- Export/import functionality for mission sharing
- Mission completion workflow with component health updates
- Vehicle assignment and cargo weight tracking

### Mission Analytics
- Distance, time, and fuel estimates
- Component wear predictions for mission planning
- Maintenance priority scoring
- Route comparison with advantages/disadvantages
- Post-mission component health synchronization

</details>

<details>
<summary><strong><img src="https://fonts.gstatic.com/s/i/materialicons/show_chart/v1/24px.svg"> Data Visualization</strong></summary>

### Interactive Charts
- **Radar Chart**: Component health analysis (4 systems)
- **Bar Chart**: 10-year failure trends by component
- **Pie Chart**: Alert level distribution
- **Radial Chart**: Individual vehicle component health
- **Line Chart**: Elevation profiles along routes
- All charts with hover tooltips and responsive design

### Dashboard Metrics
- Operational bases count
- Total vehicles and active alerts
- Average fleet health percentage
- Operational readiness (vehicles ≥70% health + low alert)
- Regional performance comparisons

</details>

<details>
<summary><strong><img src="https://fonts.gstatic.com/s/i/materialicons/security/v1/24px.svg"> Security & Compliance</strong></summary>

### DoD-Compliant Security
- **NIST SP 800-171** security controls
- **DFARS 252.204-7012** CUI protection
- JWT-based authentication with rotation
- Role-Based Access Control (RBAC)
- AES-256-GCM encryption
- API key authentication for all protected endpoints
- Rate limiting (100 req/15min standard, 10 req/15min analysis)
- Comprehensive audit logging

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/build/v1/24px.svg"> Technology Stack

<details>
<summary><strong>Frontend Technologies</strong></summary>

### Core Framework
- **React 19.2.0** - Modern component-based UI with hooks
- **React Context API** - Global state management
- **React Router** - Client-side routing

### Styling & UI
- **Tailwind CSS 3.4.0** - Utility-first CSS with custom military theme
- **PostCSS** - CSS processing and optimization
- **Lucide React 0.545.0** - Icon library (20+ icons)

### Data Visualization
- **Recharts 3.2.1** - Responsive charts (Radar, Bar, Pie, Radial)
- **React Leaflet 5.0.0** - Interactive mapping
- **Leaflet 1.9.4** - Open-source mapping platform

### HTTP & API
- **Axios 1.12.2** - HTTP client with interceptors
- Custom API clients for terrain, routing, and ML services

</details>

<details>
<summary><strong>Backend Technologies</strong></summary>

### Core Framework
- **Node.js** - JavaScript runtime
- **Express.js 5.1.0** - Web application framework
- **Nodemon 3.1.10** - Development hot-reload

### Database
- **SQLite3 5.1.7** - Lightweight relational database
- **Sequelize 6.37.7** - ORM with migrations
- Database models: Country, Base, Vehicle, Component, Mission, MaintenanceRecord

### Security & Middleware
- **Helmet 8.1.0** - Security headers
- **CORS 2.8.5** - Cross-origin resource sharing
- **Express Rate Limit 8.2.1** - API rate limiting
- **JWT (jsonwebtoken)** - Token-based authentication

### External APIs
- **OpenRouteService** - Route calculation and optimization
- **OpenTopography** - SRTM 30m elevation data
- **Open-Meteo** - Weather data integration
- **Planet Labs** - Satellite imagery (optional)

</details>

<details>
<summary><strong>ML Enhancement Service ⭐ NEW</strong></summary>

### ML Framework
- **Python 3.10+** - ML service runtime
- **Flask 2.3.2** - Lightweight web framework
- **PyTorch 2.0.1 (CPU)** - Deep learning framework
- **NumPy 1.24.3** - Numerical computing

### ML Model
- **RCAN (Residual Channel Attention Network)**
- 15.6M parameters (10 residual groups, 20 RCAB blocks)
- 3× super-resolution (30m → 10m)
- CPU-optimized for Railway deployment
- 180MB model file stored in S3

### Deployment
- **Railway** - ML service hosting with auto-scaling
- **AWS S3** - Model storage with IAM access
- **CPU inference** - 30-60 seconds per request (618x1260 grid)
- **120-second timeout** - Accommodates CPU processing time

</details>

<details>
<summary><strong>Development Tools</strong></summary>

- **Git** - Version control
- **npm** - Package management
- **ES6+** - Modern JavaScript (async/await, destructuring, hooks)
- **Swagger UI** - API documentation
- **Railway CLI** - Deployment and debugging
- **AWS CLI** - S3 model management

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/inventory_2/v1/24px.svg"> Installation

<details>
<summary><strong>Prerequisites</strong></summary>

### Required Software
- **Node.js** v14.0.0 or higher
- **npm** v6.0.0 or higher
- **Git** for version control

### Optional (for ML service)
- **Python** 3.10+ (if running ML service locally)
- **pip** for Python package management

### API Keys (Required for Full Functionality)
- **OpenTopography API Key** - Required for terrain analysis
- **OpenRouteService API Key** - Required for route calculation

</details>

<details>
<summary><strong>Quick Start</strong></summary>

### 1. Clone Repository
```bash
git clone https://github.com/Allexzaa/Fracadapt-V01.git
cd Fracadapt-V01
```

### 2. Install Dependencies
```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd client
npm install
cd ..
```

### 3. Configure Environment Variables
```bash
# Copy example environment files
cp .env.example .env
cp client/.env.example client/.env

# Edit .env files with your API keys
```

### 4. Initialize Database
```bash
node server/database/init.js
```

### 5. Start Application
```bash
# Terminal 1: Start backend (port 5005)
npm run server

# Terminal 2: Start frontend (port 3005)
cd client
npm start
```

### 6. Access Application
- **Frontend**: http://localhost:3005
- **Backend API**: http://localhost:5005
- **API Docs**: http://localhost:5005/api-docs

</details>

---


## <img src="https://fonts.gstatic.com/s/i/materialicons/menu_book/v1/24px.svg"> Usage Guide

<details>
<summary><strong>Dashboard Navigation</strong></summary>

### Global View
- Comprehensive overview of all operational bases
- Aggregated metrics across all regions
- Total fleet health and alert statistics
- Operational readiness percentage
- 10-year failure trend analysis

### Country Selection
- Filter by country (US, Afghanistan, Iraq)
- View country-specific operational bases
- Access detailed regional analytics
- Monitor country-level fleet performance

### Base-Level Analysis
- Drill down to individual bases
- View base-specific vehicle counts and health
- Monitor local alert levels
- Access component health data
- View failure trends per component

</details>

<details>
<summary><strong>Fleet Health Tab</strong></summary>

### Vehicle Management
- Search vehicles by model, brand, or location
- Filter by alert level, region, and base
- Toggle between grid and list view
- Click vehicle cards for detailed information
- View comprehensive maintenance history

### Vehicle Details
- Full specifications (model, type, mileage, location)
- Component health radar chart
- Alert status with health percentage
- Maintenance schedule and history
- Mission history for the vehicle
- Service due alarms with wear accumulation

</details>

<details>
<summary><strong>Terrain Intelligence Tab</strong></summary>

### Route Planning
1. Click map to set start point (green marker)
2. Click again to set end point (red marker)
3. Route calculates automatically
4. View terrain analysis results

### ML Enhancement
- Click "Enhance with ML" button for 10m analysis
- Wait 30-120 seconds for CPU processing
- View comparison between 30m and 10m results
- Analyze component wear predictions for both resolutions

### Mission Management
- Save missions with route and analysis data
- Assign vehicles and set cargo weight
- Track mission status (Planned, In Progress, Completed)
- Complete missions to update vehicle health

</details>

<details>
<summary><strong>Saved Missions Tab</strong></summary>

### Mission Operations
- View all saved missions
- Filter by status (All, Planned, In Progress, Completed)
- Start missions to change status to "In Progress"
- Complete missions to update vehicle component health
- Delete missions no longer needed
- Export/import missions for sharing

### Mission Completion Flow
1. Click "Complete Mission" button
2. System calculates component wear from terrain analysis
3. Vehicle health updated automatically
4. Mission status changed to "Completed"
5. Changes reflected in Dashboard and Fleet Health tabs

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/psychology/v1/24px.svg"> ML Enhancement Service

<details>
<summary><strong>Overview</strong></summary>

### What is ML Enhancement?
The ML Enhancement Service uses a deep learning model (RCAN) to enhance 30m SRTM elevation data to 10m resolution, providing 3× higher detail for terrain analysis.

### Key Features
- **3× Super-Resolution**: 30m → 10m elevation data
- **RCAN Architecture**: 15.6M parameters, 10 residual groups
- **CPU-Optimized**: PyTorch CPU-only for Railway deployment
- **Auto-Scaling**: Railway handles traffic spikes automatically
- **S3 Model Storage**: 180MB model downloaded on startup

</details>

<details>
<summary><strong>Architecture</strong></summary>

### Model Details
- **Input**: 30m SRTM DEM grid (any size)
- **Output**: 10m enhanced DEM grid (3× larger)
- **Processing Time**: 30-60 seconds (CPU), 5-10 seconds (GPU)
- **Accuracy**: Trained on high-resolution terrain data
- **Limitations**: May smooth some terrain features

### Service Endpoints
- `GET /health` - Health check
- `GET /metrics` - Performance metrics
- `GET /model-info` - Model details
- `POST /enhance-dem` - Enhance DEM grid

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/security/v1/24px.svg"> Security & Compliance

<details>
<summary><strong>Security Features</strong></summary>

### Authentication & Authorization
- **JWT Tokens**: Automatic rotation every 24 hours
- **API Keys**: Secure key generation and rotation
- **RBAC**: 4 roles (Admin, Commander, Technician, Viewer)
- **MFA Support**: Two-factor authentication ready

### Encryption
- **AES-256-GCM**: Data encryption at rest and in transit
- **PBKDF2-SHA256**: Password hashing (100,000 iterations)
- **TLS 1.3**: Secure HTTPS connections

### Account Security
- **Password Policies**: Minimum 12 characters, complexity requirements
- **Account Lockout**: 5 failed attempts trigger 15-minute lockout
- **Session Management**: Automatic timeout after 30 minutes inactivity

### Audit Logging
- Comprehensive security event logging
- Filterable by severity, user, action
- Tamper-evident log storage
- Retention policy: 90 days minimum

</details>

<details>
<summary><strong>Compliance Standards</strong></summary>

### NIST SP 800-171
- Access Control (AC)
- Awareness and Training (AT)
- Audit and Accountability (AU)
- Configuration Management (CM)
- Identification and Authentication (IA)
- Incident Response (IR)
- Maintenance (MA)
- Media Protection (MP)
- Personnel Security (PS)
- Physical Protection (PE)
- Risk Assessment (RA)
- Security Assessment (CA)
- System and Communications Protection (SC)
- System and Information Integrity (SI)

### DFARS 252.204-7012
- Safeguarding Controlled Unclassified Information (CUI)
- Incident reporting requirements
- Cyber incident reporting within 72 hours
- Media preservation and protection

### NIST SP 800-63B
- Digital identity guidelines
- Authentication assurance levels
- Password and credential management

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/rocket_launch/v1/24px.svg"> Deployment

<details>
<summary><strong>Production Deployment</strong></summary>

### Backend Deployment
The backend can be deployed to any Node.js hosting platform. Configure environment variables for production use.

### Frontend Deployment
The React frontend can be deployed to static hosting services. Build the production bundle and configure the API URL.

### ML Service Deployment
The ML service requires Python 3.10+ and can be deployed to platforms supporting Flask applications.

For detailed deployment instructions, contact the development team.

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/description/v1/24px.svg"> Version History

<details>
<summary><strong>v2.1.0 (Current) - February 2026</strong></summary>

### ML Enhancement Service
- Implemented RCAN-based DEM enhancement (30m → 10m)
- Deployed ML service to Railway with CPU optimization
- Added comparison view for 30m vs 10m analysis
- Optimized build with PyTorch CPU-only (60% smaller)
- Increased timeout to 120s for CPU processing
- Removed view mode toggle (comparison only)

### UI/UX Improvements
- Removed ML enhancement disclaimer note
- Simplified comparison view interface
- Enhanced error messages for CPU processing

### Backend Optimizations
- Added comprehensive input validation
- Implemented lightweight elevation approximation for development
- Fixed fractal box-counting algorithm
- Added API key authentication to all protected endpoints

</details>

<details>
<summary><strong>v2.0.0 - February 2026</strong></summary>

### Major Features
- Service due & cumulative wear tracking
- TM-based service interval thresholds
- Component lifespan monitoring with dual thresholds
- Four-level alarm system (Normal, Caution, Warning, Critical)
- Physics-based component models (all 4 systems)
- Transmission model with shift frequency prediction

### Terrain Intelligence
- High-resolution path sampling (100m spacing)
- Comprehensive terrain analysis
- Predictive component wear modeling
- Mission planning and management
- Route comparison and optimization

### Security & Compliance
- NIST SP 800-171 controls
- DFARS 252.204-7012 compliance
- JWT authentication with rotation
- API key authentication
- Comprehensive audit logging

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/phone/v1/24px.svg"> Support

<details>
<summary><strong>Getting Help</strong></summary>

### Documentation
- **README**: This file
- **API Docs**: http://localhost:5005/api-docs
- **Reports**: See `Reports/` directory for detailed documentation

### Issues
- **GitHub Issues**: https://github.com/Allexzaa/Fracadapt-V01/issues
- **Bug Reports**: Use issue template
- **Feature Requests**: Use feature request template

### Contact
For support inquiries, please contact through the repository.

</details>

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/article/v1/24px.svg"> License

This project is proprietary software developed for military fleet management applications. All rights reserved.

---

## <img src="https://fonts.gstatic.com/s/i/materialicons/emoji_events/v1/24px.svg"> Acknowledgments

- **Military Operations**: Designed for real-world fleet management
- **Data Visualization**: Built with Recharts for clear insights
- **User Experience**: Focused on operational efficiency
- **Performance**: Optimized for mission-critical applications
- **AI-Assisted Development**: Enhanced with Claude Code

---

<div align="center">
  
**FracAdapt Dashboard**

Empowering Military Fleet Management Through Intelligent Analytics

Version 2.1.0 | Built with React 19.2.0, Express.js, PyTorch & Leaflet

[GitHub](https://github.com/Allexzaa/Fracadapt-V01) • [Documentation](Reports/) • [API Docs](http://localhost:5005/api-docs)

</div>
