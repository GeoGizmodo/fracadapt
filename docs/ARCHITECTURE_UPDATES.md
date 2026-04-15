# FracAdapt Architecture Updates - Bedrock Agentcore Integration

**Date:** January 7, 2026  
**Version:** Phase I (Updated)  
**Status:** LSTM Replaced with AWS Bedrock Agentcore

---

## Executive Summary

FracAdapt's predictive maintenance engine has been upgraded to replace the LSTM neural network with **AWS Bedrock Agentcore**, a more flexible and interpretable AI reasoning system. This hybrid approach combines intelligent reasoning with deterministic physics-based formulas for robust component health predictions.

---

## What Changed

### Removed
- **LSTM Endpoint** (SageMaker ml.c5.xlarge)
  - Neural network-based maintenance prediction model
  - Limited interpretability and reasoning transparency

### Added
- **AWS Bedrock Agentcore** - AI reasoning engine for intelligent analysis
- **Knowledge Base** - Repository of vehicle manuals and maintenance documentation
- **Rule-Based Physics Engine** - Deterministic component stress and wear calculations

---

## How It Works with the App

### Data Flow Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    FracAdapt Application                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  1. SENSOR DATA COLLECTION                                       │
│     └─ Vehicle sensors → Backend API                            │
│        (mileage, temperature, vibration, operational hours)     │
│                                                                   │
│  2. MAINTENANCE HISTORY RETRIEVAL                               │
│     └─ Database → Backend API                                   │
│        (past repairs, component replacements, service records)  │
│                                                                   │
│  3. BEDROCK AGENTCORE REASONING                                 │
│     └─ Backend sends data to Bedrock                            │
│        └─ Bedrock accesses Knowledge Base                       │
│           (vehicle manuals, component specs, failure modes)     │
│        └─ Agentcore reasons about component health              │
│           (pattern matching, anomaly detection, risk assessment)│
│                                                                   │
│  4. PHYSICS ENGINE PROCESSING                                   │
│     └─ Receives Bedrock reasoning output                        │
│        └─ Applies rule-based formulas                           │
│           (stress calculations, wear rates, degradation models) │
│        └─ Generates component predictions                       │
│           (health scores, failure probability, maintenance ETA) │
│                                                                   │
│  5. RESULTS CACHING & DISPLAY                                   │
│     └─ Results cached in Redis (L1) and S3 (L2)                │
│        └─ Frontend dashboard displays predictions               │
│           (component health, maintenance recommendations)       │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Key Components

### 1. AWS Bedrock Agentcore
**Purpose:** Intelligent reasoning about vehicle maintenance needs

**Capabilities:**
- Analyzes real-time sensor data from vehicles
- Accesses maintenance history and past failure patterns
- Consults vehicle manuals and technical documentation
- Identifies anomalies and potential failure modes
- Generates reasoning-based insights

**Integration Point:** Express backend sends HTTP requests with sensor data and maintenance history

### 2. Knowledge Base
**Purpose:** Centralized repository of vehicle intelligence

**Contains:**
- Vehicle manuals and technical specifications
- Component failure modes and known issues
- Maintenance procedures and best practices
- Historical failure data and trends
- Environmental stress factors

**Access:** Bedrock Agentcore queries KB during reasoning process

### 3. Rule-Based Physics Engine
**Purpose:** Deterministic component health calculations

**Applies:**
- Component stress formulas based on terrain and operational conditions
- Wear rate calculations using physics principles
- Degradation models for different component types
- Maintenance interval predictions
- Risk scoring algorithms

**Input:** Bedrock reasoning output + sensor data  
**Output:** Component health scores, failure probabilities, maintenance recommendations

---

## Benefits Over LSTM

| Aspect | LSTM | Bedrock + Physics |
|--------|------|-------------------|
| **Interpretability** | Black box predictions | Transparent reasoning + physics-based |
| **Flexibility** | Fixed model, requires retraining | Adaptive reasoning, easy KB updates |
| **Knowledge Integration** | Limited context | Full access to manuals and documentation |
| **Maintenance** | Model retraining required | Update KB and formulas |
| **Audit Trail** | Limited explainability | Full reasoning audit trail for compliance |
| **Scalability** | Fixed compute resources | Serverless auto-scaling |
| **Real-time Updates** | Batch processing | Real-time reasoning |

---

## Application Integration Points

### Backend (Express.js)
**New/Updated Endpoints:**
- `POST /api/v1/maintenance/predict` - Get component predictions
- `POST /api/v1/maintenance/analyze` - Detailed analysis with reasoning
- `GET /api/v1/maintenance/history/:vehicleId` - Maintenance history

**Process:**
1. Collect sensor data from vehicle
2. Retrieve maintenance history from database
3. Call Bedrock Agentcore API with data
4. Process Bedrock output through Physics Engine
5. Cache results in Redis/S3
6. Return predictions to frontend

### Frontend (React Dashboard)
**Display Updates:**
- Component health cards with reasoning explanations
- Maintenance recommendations with confidence scores
- Predicted failure timelines
- Historical trend analysis
- Anomaly alerts with context

### Database (SQLite)
**No Schema Changes Required:**
- Existing maintenance records used as context
- New prediction results stored in cache layer
- Audit trail maintained in DynamoDB

---

## Deployment Impact

**Infrastructure Changes:**
- No additional on-premises resources needed
- Bedrock is serverless (AWS managed)
- Existing SageMaker GAN endpoint remains unchanged
- Cache layer (Redis/S3) handles prediction storage

**API Changes:**
- New endpoints for Bedrock-based predictions
- Backward compatible with existing code
- Gradual migration path from LSTM to Bedrock

**Performance:**
- Faster reasoning with Bedrock vs. LSTM inference
- Reduced latency with serverless architecture
- Better caching efficiency with hybrid approach

---

## Security & Compliance

- **Authentication:** IAM roles for Bedrock API access
- **Encryption:** KMS for data in transit and at rest
- **Audit:** CloudWatch logs and S3 audit trail (7-year retention)
- **Compliance:** DoD-compliant reasoning audit trail
- **Rate Limiting:** Existing rate limiter applies to new endpoints

---

## Next Steps

1. **Backend Development**
   - Implement Bedrock API integration in backend services
   - Create Physics Engine service with component stress formulas
   - Add new prediction endpoints

2. **Knowledge Base Population**
   - Upload vehicle manuals to Bedrock KB
   - Add maintenance documentation
   - Include component specifications and failure modes

3. **Testing & Validation**
   - Validate predictions against historical maintenance records
   - Compare Bedrock + Physics results with LSTM baseline
   - Performance testing and optimization

4. **Frontend Updates**
   - Display reasoning explanations alongside predictions
   - Add confidence scores and uncertainty indicators
   - Create maintenance timeline visualizations

5. **Monitoring & Optimization**
   - Track prediction accuracy over time
   - Monitor Bedrock API usage and costs
   - Refine Physics Engine formulas based on field data

---

## Architecture Diagram

See `FracAdapt_DoD_Architecture_Phase_I_updates.png` for the complete updated architecture visualization showing the integration of Bedrock Agentcore, Knowledge Base, and Rule-Based Physics Engine.


---

## Suspension Terrain-Specific Calibration (February 2026)

**Change:** Enhanced suspension physics with terrain-specific calibration factors and adaptive wavelength

**Details:**
- Adaptive terrain wavelength (λ) based on roughness: 5m-40m
- Graduated calibration scaling for moderate terrain (roughness 20-48)
- Smooth terrain (roughness < 20): σ_ref=500,000 N, λ=40m, factor 0.08 (high-frequency fatigue)
- Moderate terrain (roughness 20-48): σ_ref=450,000 N, λ=20m, factor 13.0→2.0 (graduated scaling)
- Rough terrain (roughness 48-70): σ_ref=400,000 N, λ=10m, factor 0.0013 (impact damage)
- Extreme terrain (roughness ≥ 70): σ_ref=500,000 N, λ=5m, factor 0.02 (severe impacts)

**Target Wear Rates (100km mission):**
- Smooth: 0.01-0.1% wear
- Moderate: 0.2-2.5% wear (extended range with graduated scaling)
- Rough: 2.5-4.5% wear
- Extreme: 4.0-5.0% wear

**Impact:**
- More accurate wear predictions across terrain types
- Smoother transitions between moderate and rough terrain
- Graduated calibration prevents abrupt changes at terrain boundaries
- Aligns with material science principles (high-cycle vs low-cycle fatigue)

**Files Modified:**
- `server/services/terrainAnalysisService.js` (lines 2494-2700)

**Documentation:**
- `docs/SUSPENSION_TERRAIN_SPECIFIC_CALIBRATION.md` (comprehensive guide)
- `Reports/33_PHYSICS_MODEL_CALIBRATION_ANALYSIS.md` (analysis)
- `Reports/34_PHYSICS_CALIBRATION_IMPLEMENTATION_PLAN.md` (implementation)

**Scientific Justification:**
Different terrain types cause different failure modes in suspension components:
- **Smooth terrain:** High-frequency, low-amplitude fatigue (millions of cycles, large wavelength)
- **Moderate terrain:** Mixed stress patterns with graduated intensity (fatigue + occasional impacts, medium wavelength)
- **Rough terrain:** Low-cycle fatigue with high-amplitude impacts (frequent bumps, short wavelength)
- **Extreme terrain:** Severe impact loading and shock absorption (constant impacts, very short wavelength)

The graduated calibration scaling for moderate terrain (13.0 at roughness 20 down to ~2.0 at roughness 48) provides smooth transitions and prevents abrupt changes at terrain boundaries, resulting in more realistic wear predictions.
