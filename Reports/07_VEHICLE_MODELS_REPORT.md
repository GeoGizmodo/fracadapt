# FracAdapt Vehicle Models Report

**Date:** January 26, 2026

---

## Current Implementation Status

### Vehicle Types in System

The backend supports **4 vehicle types** defined in `server/database/models/Vehicle.js`:

```javascript
type: DataTypes.ENUM('MRAP', 'HMMWV', 'JLTV', 'M113')
```

### Database Fields (Current)

| Field | Type | Description |
|-------|------|-------------|
| id | STRING | Primary key |
| brand | ENUM | 'Prime Mover' or 'Armament Carrier' |
| type | ENUM | MRAP, HMMWV, JLTV, M113 |
| model | STRING | Specific model (e.g., "M151") |
| health | INTEGER | 0-100 |
| mileage | INTEGER | Odometer reading |
| cargoWeight | INTEGER | Cargo weight in **pounds** |
| componentHealth | JSON | Engine, brakes, suspension, transmission % |

---

## CRITICAL FINDING: No Vehicle-Specific Physics Parameters

**The current backend does NOT store vehicle-specific physical specifications needed for physics-based calculations:**

- No vehicle mass/curb weight
- No engine power rating
- No spring stiffness (k_s)
- No damping coefficient (c_s)
- No brake disc mass
- No transmission torque capacity
- No drag coefficient
- No frontal area

**Current stress calculations use generic formulas that don't differentiate between vehicle types.**

---

## Vehicle Specifications (From Military Sources)

### 1. HMMWV (M1151)

| Parameter | Value | Source |
|-----------|-------|--------|
| Curb Weight | 3,402 kg (7,500 lbs) | TM 9-2320-387-10 |
| GVWR | 5,489 kg (12,100 lbs) | Military spec |
| Payload | 1,814 kg (4,000 lbs) | Military spec |
| Engine Power | 130 kW (190 hp) | 6.5L V8 Diesel |
| Transmission | 4L80E 4-speed auto | GM spec |
| Max Torque | 597 N·m (440 lb-ft) | 4L80E rating |

### 2. MRAP (MaxxPro M1224)

| Parameter | Value | Source |
|-----------|-------|--------|
| Curb Weight | 17,170 kg (37,850 lbs) | GlobalSecurity |
| GVWR | 19,730 kg (43,500 lbs) | Military spec |
| Payload | 1,656 kg (3,650 lbs) | Military spec |
| Engine Power | 246 kW (330 hp) | MaxxForce D8.7 |
| Transmission | Allison 3000 5-speed | Military spec |
| Max Torque | 1,559 N·m (1,150 lb-ft) | Engine spec |

### 3. JLTV (Oshkosh L-ATV)

| Parameter | Value | Source |
|-----------|-------|--------|
| Curb Weight | 6,350-7,090 kg (14,000-15,639 lbs) | Oshkosh spec |
| Payload | 2,313 kg (5,100 lbs) | Military spec |
| Engine Power | 254 kW (340-365 hp) | 6.6L I8 Diesel |
| Transmission | 6-speed automatic | Oshkosh spec |
| Max Torque | 900+ N·m (660+ lb-ft) | Engine spec |
| Suspension | Independent coil/torsion | 20" wheel travel |

### 4. M113 APC

| Parameter | Value | Source |
|-----------|-------|--------|
| Curb Weight | 9,426 kg (20,776 lbs) | GlobalSecurity |
| Combat Weight | 12,329 kg (27,180 lbs) | Military spec |
| Max Weight | 14,061 kg (31,000 lbs) | Military spec |
| Engine Power | 205 kW (275 hp) | Detroit Diesel 6V-53 |
| Transmission | Allison X200-4B | Military spec |
| Type | Tracked vehicle | Different dynamics |

---

## Comparison Table

| Vehicle | Mass (kg) | Power (kW) | Power/Weight | Type |
|---------|-----------|------------|--------------|------|
| HMMWV | 3,402 | 130 | 38 W/kg | Wheeled 4x4 |
| JLTV | 6,700 | 254 | 38 W/kg | Wheeled 4x4 |
| MRAP | 17,170 | 246 | 14 W/kg | Wheeled 4x4 |
| M113 | 12,329 | 205 | 17 W/kg | Tracked |

---

## Impact on Physics Calculations

### Current Code (Generic)

From `terrainAnalysisService.js`:
```javascript
// Only considers cargo weight, not vehicle base mass
const cargoWeightKg = vehicleData?.cargoWeight * 0.453592;
const cargoWeightFactor = 1 + (cargoWeightKg / 5000);
```

### Problem

A 3,400 kg HMMWV and a 17,170 kg MRAP receive **identical stress calculations** for the same terrain - this is physically incorrect.

**Example: Brake stress on 10% grade at 50 km/h**

| Vehicle | Mass | P_braking = mgv×sin(θ) | Ratio |
|---------|------|------------------------|-------|
| HMMWV | 3,402 kg | 46 kW | 1.0x |
| MRAP | 17,170 kg | 233 kW | **5.0x** |

The MRAP should show **5x higher brake stress** than HMMWV on the same terrain.

---

## Recommended Vehicle Configuration

### Proposed Database Addition

```javascript
// New vehicleSpecs table or JSON field
const vehicleSpecs = {
  'HMMWV': {
    mass_kg: 3402,
    gvwr_kg: 5489,
    payload_kg: 1814,
    engine_power_kw: 130,
    transmission_torque_nm: 597,
    spring_stiffness_nm: 36300,
    damping_coefficient: 2500,
    natural_freq_hz: 1.04,
    damping_ratio: 0.22,
    brake_disc_mass_kg: 8,
    drag_coefficient: 0.8,
    frontal_area_m2: 3.5
  },
  'MRAP': {
    mass_kg: 17170,
    gvwr_kg: 19730,
    payload_kg: 1656,
    engine_power_kw: 246,
    transmission_torque_nm: 1559,
    // Suspension params need calculation for MRAP
    brake_disc_mass_kg: 15,  // Estimated
    drag_coefficient: 0.9,
    frontal_area_m2: 6.7
  },
  'JLTV': {
    mass_kg: 6700,
    gvwr_kg: 9100,
    payload_kg: 2313,
    engine_power_kw: 254,
    transmission_torque_nm: 900,
    brake_disc_mass_kg: 10,  // Estimated
    drag_coefficient: 0.85,
    frontal_area_m2: 4.5
  },
  'M113': {
    mass_kg: 12329,
    gvwr_kg: 14061,
    payload_kg: 1732,
    engine_power_kw: 205,
    // Tracked - different dynamics model
    vehicle_type: 'tracked'
  }
};
```

---

## Summary

| Aspect | Status |
|--------|--------|
| Vehicle types defined | ✅ 4 types (MRAP, HMMWV, JLTV, M113) |
| Vehicle specs in DB | ❌ **MISSING** |
| Type-specific physics | ❌ **NOT IMPLEMENTED** |
| Cargo weight field | ✅ Available (in lbs) |
| Base mass for calcs | ❌ **NOT USED** |

---

## Recommendation

1. **Add vehicle specifications table/config** with physical parameters
2. **Update stress calculations** to use vehicle-specific mass, not just cargo
3. **Differentiate tracked vs wheeled** vehicle dynamics (M113 is tracked)
4. **Paper formulas assume HMMWV** - need scaling factors for other vehicles
