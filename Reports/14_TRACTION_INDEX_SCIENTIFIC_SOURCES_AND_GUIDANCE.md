# Traction Index: Scientific Sources and Implementation Guidance

**Created:** January 26, 2026  
**Purpose:** Provide scientifically grounded definitions of traction and traction-related indices, correct methods and formulas from literature, and guidance for apps that track environmental conditions.  
**Related:** ISS-009 (Surface Conditions) in `12_BACKEND_ISSUES_TRACKER.md`; `terrainAnalysisService.js` → `calculateRealSurfaceMetrics` (tractionIndex = 100 − roughnessIndex).

---

## 1. Current Backend vs Scientific Usage

| Aspect | Current backend | Scientific usage |
|--------|------------------|------------------|
| **Formula** | `tractionIndex = 100 - roughnessIndex` (= 100 − avgRoughness×10) | No standard “traction index = 100 − roughness” exists. |
| **Inputs** | Elevation-derived roughness only | Soil/terrain strength, moisture, surface type, vehicle load, slip. |
| **Meaning** | Inverse of DEM roughness on 0–100 | Traction = usable force / normal force; or drawbar pull, cone index, etc. |

**Conclusion:** The current `tractionIndex` is a **heuristic** “smoother surface → higher score” proxy. It is **not** a traction coefficient or a traction index defined in terramechanics, mobility, or pavement literature. Documentation should state that it is a derived index (inverse of roughness), not a physical traction model.

---

## 2. Scientific Sources and Correct Methods

### 2.1 Traction Coefficient (vehicle dynamics / terramechanics)

**Definition (common in literature):**

- **Traction coefficient** = (usable tractive force) / (normal force on running gear).  
  Equivalently: **coefficient of traction = drawbar pull / weight** when normalized by vehicle weight.

**Sources:**

- Wikipedia, “Traction (mechanics)”; Journal of Terramechanics; DTIC AD0717999 (Drawbar Pull).
- **Formula:** \(\mu_t = F_t / F_n\), where \(F_t\) is tractive force (or drawbar pull after resistances) and \(F_n\) is normal force (e.g. weight on drive wheels).

**Depends on:** Surface type, soil properties, moisture, contaminants, slip ratio, tire/track design—**not** only DEM roughness.

---

### 2.2 Bekker Terramechanics and Soil-Dependent Traction

**Sources:**

- Bekker, M.G. *Off-the-Road Locomotion* (1960); *Introduction to Terrain–Vehicle Systems* (1969).
- Laughery, Gerhart, Goetz, “Bekker’s Terramechanics Model for Off-Road Vehicle Research,” US Army TARDEC, DTIC ADA457955.

**Concepts:**

- **Soil thrust (H)** from Mohr–Coulomb: \(\tau = c + p \tan\phi\); thrust \(H = A\,c + W\tan\phi\) (cohesion \(c\), area \(A\), weight \(W\), friction angle \(\phi\)).
- **Drawbar pull (DP)** = soil thrust − motion resistance (compaction, bulldozing, etc.).
- **Traction coefficient** in Bekker/BDTM context is often **DP/W** (drawbar pull / weight); “should not be used as a stand-alone measure” (BDTM report).
- **Environmental/soil:** Moisture, density, cohesion, friction angle; cohesive vs frictional soils behave differently (clay vs sand).

**Relevance:** Traction in off-road mobility is modeled from **soil parameters** (and vehicle contact area, load), not from DEM roughness alone.

---

### 2.3 Cone Index and Vehicle Cone Index (VCI) — military mobility

**Sources:**

- NATO Reference Mobility Model (NRMM); FM 5-430-00-1 Ch. 7 Soils Trafficability; DTIC ADB047979 (NRMM Users’ Guide).
- Priddy, “Clarification of vehicle cone index with reference to mean maximum pressure,” *J. Terramechanics* (2006).

**Definitions:**

- **Cone index (CI):** Soil strength from cone penetrometer (single-parameter).
- **Vehicle Cone Index (VCI):** Minimum soil strength (CI) required for a vehicle to achieve a given number of passes (e.g. 1 or 50).
- **Mobility Index (MI):** Used by US Army to predict VCI; combines pressure, weight, clearance, grouser/tire, engine, transmission factors.

**Environmental link:** FM 5-430 states that **moisture** strongly affects trafficability; estimates use terrain + **weather/soil moisture**. “If soil’s rating cone index &lt; 75% of vehicle cone index, vehicle cannot make even a single traverse.”

**Relevance:** Military mobility uses **soil strength and moisture**, not a “100 − roughness” index. Your app’s environmental data (e.g. rain, moisture) could in principle feed trafficability-style logic, not the current roughness inverse.

---

### 2.4 Lyasko (2010) — Tractive Performance Analytical (TPA) model and soil moisture

**Source:** Lyasko, M.I., “How to calculate the effect of soil conditions on tractive performance,” *J. Terramechanics* 47(6), 423–445 (2010); doi:10.1016/j.jterra.2010.04.003.

**Findings:**

- Soil conditions (especially **moisture content and density**) change tractive performance strongly: “For the same soil with various soil moisture content (MC), drawbar pull … for the same slip can differ by a factor two, three, four or more.”
- **TPA model** uses soil parameters as functions of **moisture content and density**, either from routine soil mechanics or from empirical equations using “four physical soil parameters measured in the field with hand held instruments.”

**Relevance:** Any traction-like index that respects science should treat **soil moisture (and density)** as first-order inputs. Your app’s “environmental conditions” (e.g. weather, moisture) align with this.

---

### 2.5 Pavement friction and surface texture (on-road / mixed)

**Sources:**

- FHWA T 5040.36 (Surface Texture); MDPI “Friction Prediction in Asphalt Pavements … Macro- and Micro-Texture … Dry and Wet”; “Estimation of the Friction Behaviour of Rubber on Wet Rough Road … Tyre Wet Skid Resistance.”

**Concepts:**

- **Dry friction:** Largely from **macro-texture** (surface height, core volume). Rougher pavement → higher dry traction in many studies.
- **Wet friction:** **Micro-texture** (sharp peaks/valleys) and **wet adhesion** (tire–water–pavement) matter; wet skid resistance is lower than dry.
- **Traction (friction coefficient)** depends on **surface type, texture, and water**—not a single “100 − roughness” from DEM.

**Relevance:** For paved or mixed routes, traction is tied to **surface type** and **wet/dry** (environmental) state. A DEM roughness inverse does not capture pavement friction or wet/dry effects.

---

### 2.6 Unified traction prediction (contact pressure / cone index)

**Source:** Mason et al., “A unified equation for predicting traction for wheels on sand … braked, towed, and powered operations,” *J. Terramechanics* (e.g. 2018); CAVS/Mississippi State report.

**Formula idea:** Use **ratio of contact pressure to cone index** as main variable to relate **slip** and **traction** across operational modes.

**Relevance:** Again, traction is driven by **soil strength (e.g. CI)** and **contact pressure**, not by DEM roughness. Useful for future physics-based or mobility-style models.

---

## 3. Environmental Conditions and Traction — How Science Uses Them

| Environmental factor | Effect in literature | Typical use in traction/trafficability |
|---------------------|----------------------|----------------------------------------|
| **Soil moisture** | Drawbar pull can change 2–4× or more for same slip (Lyasko 2010); trafficability strongly moisture-dependent (FM 5-430) | TPA, NRMM/trafficability, VCI/CI |
| **Rain / wet pavement** | Wet friction &lt; dry; macro-/micro-texture and wet adhesion (pavement friction papers) | Friction coefficient, skid resistance |
| **Surface type** | Cohesive vs frictional soils (Bekker); paved vs gravel vs dirt (different friction/trafficability) | Soil models, surface-type bands |
| **Temperature** | Can affect soil stiffness/moisture; brake/tire grip in some models | Secondary in most traction formulas |

Your app **tracks environmental conditions**; scientifically, traction (or a traction-like index) should use **at least** surface type and moisture/wet-dry, not only “100 − roughness.”

---

## 4. Correct Method and Formula (Summary)

- **Traction coefficient (physics):**  
  \(\mu_t = \frac{\text{usable tractive force}}{\text{normal force}}\).

- **Terramechanics (Bekker-style):**  
  Thrust from \(\tau = c + p\tan\phi\); drawbar pull = thrust − resistances; traction coefficient often **DP/W**. Inputs: soil (\(c\), \(\phi\), or CI), vehicle (contact area, weight), slip.

- **Mobility (NATO/VCI):**  
  VCI = min CI for N passes; trafficability uses **terrain + weather/moisture** (FM 5-430).

- **TPA (Lyasko):**  
  Soil parameters as functions of **moisture and density**; tractive performance from those parameters.

- **Pavement:**  
  Friction from **surface texture** (macro/micro) and **wet/dry** (environment).

**There is no standard “traction index = 100 − roughness”** in these sources. A scientifically aligned “traction” measure would combine at least:
- surface/surface type (paved, gravel, dirt, soil),
- moisture or wet/dry (from your environmental data),
- and optionally roughness or texture as one factor among others.

---

## 5. Guidance for the App

### 5.1 Document current behavior

- **tractionIndex** should be documented as: **“Derived index: 100 − roughnessIndex. Smooth terrain → higher value. Not a traction coefficient or a terramechanics traction model.”**
- Keep the heuristic if it is useful for UI or relative scoring, but do not call it “traction coefficient” or “scientific traction index” without caveats.

### 5.2 Use environmental data when available

If the app has **weather/moisture** (or wet/dry) and **surface type**:

- **Wet/dry:** Apply a penalty to a base traction-like score in wet conditions (e.g. multiply by 0.6–0.8 or use a small lookup table), consistent with “wet friction &lt; dry” and trafficability loss in rain.
- **Surface type:** Use your existing classes (Paved Road, Gravel Road, Dirt Track, Rocky Path, etc.) to choose baseline bands (e.g. Paved &gt; Gravel &gt; Dirt &gt; Rocky), then combine with moisture.
- **Roughness:** Keep as one factor (e.g. “smooth = better” via 100 − roughnessIndex) and combine with moisture and surface type rather than using it as the only driver.

Example (illustrative only):  
`tractionScore = (100 - roughnessIndex) * moistureFactor * surfaceFactor`  
with `moistureFactor` &lt; 1 when wet, `surfaceFactor` by surface type. Exact coefficients would need calibration or references (e.g. Lyasko, FM 5-430, or pavement friction studies).

### 5.3 Toward a more scientific traction index (optional)

- **Medium term:** Introduce a separate **“mobility/traction”** input that uses **surface type + moisture (or wet flag)** from environmental conditions, and keep `tractionIndex` as the current roughness-derived heuristic unless you replace it by design.
- **Long term:** If you add soil/vehicle data (e.g. cone index, vehicle weight, contact area), consider a Bekker- or NRMM-style module and feed environmental moisture into it (e.g. TPA-style or trafficability-style).

---

## 6. References (short)

1. Bekker, M.G. *Off-the-Road Locomotion*. University of Michigan Press, 1960.  
2. Bekker, M.G. *Introduction to Terrain–Vehicle Systems*. University of Michigan Press, 1969.  
3. Laughery, S., Gerhart, G., Goetz, R. “Bekker’s Terramechanics Model for Off-Road Vehicle Research.” US Army TARDEC, DTIC ADA457955.  
4. Lyasko, M.I. “How to calculate the effect of soil conditions on tractive performance.” *J. Terramechanics* 47(6), 423–445 (2010). doi:10.1016/j.jterra.2010.04.003.  
5. NATO NRMM Users’ Guide, DTIC ADB047979; FM 5-430-00-1 Ch. 7 Soils Trafficability.  
6. Mason et al., “A unified equation for predicting traction for wheels on sand …,” *J. Terramechanics*; CAVS/Mississippi State.  
7. Pavement friction / surface texture: FHWA T 5040.36; MDPI friction and wet skid resistance papers.  
8. Priddy, J.D. “Clarification of vehicle cone index with reference to mean maximum pressure.” *J. Terramechanics* (2006).

---

## 7. Related Reports

| Report | Purpose |
|--------|---------|
| **`Reports/12_BACKEND_ISSUES_TRACKER.md`** (ISS-009) | Where traction index is implemented and how it is currently defined (inverse of roughness). |
| **`Reports/13_ROUTE_ROUGHNESS_SCIENTIFIC_SOURCES_AND_GUIDANCE.md`** | Roughness definitions; route-level roughness for stress. Traction in science uses roughness only as one factor, not as a stand-alone “traction index.” |
