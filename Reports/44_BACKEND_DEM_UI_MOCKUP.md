# DEM Enhancement UI Mockup - Three Independent Sections

**Visual Design for 30m → 10m Enhancement Feature**

---

## Initial State (30m Only)

```
╔═══════════════════════════════════════════════════════════╗
║  ▼ 30m Resolution Analysis              [Collapse] 🔵     ║
║  ─────────────────────────────────────────────────────    ║
║  Route Summary: 487 km | 8.2 hrs | 59 km/h               ║
║                                                            ║
║  Elevation: Gain 1,245m | Loss 987m | Max 2,340m         ║
║  Slope: Max 15.2° | Avg 6.8° | Steep 12%                 ║
║  Surface: Roughness 45/100 | TTI 72/100                   ║
║                                                            ║
║  Component Wear:                                          ║
║  Suspension: 2.3%/100km | Brakes: 1.8%/100km             ║
║  Engine: 1.2%/100km | Transmission: 1.5%/100km           ║
║                                                            ║
║  [All existing terrain analysis data...]                  ║
╚═══════════════════════════════════════════════════════════╝

┌────────────────────────────────────────────────┐
│   ✨ Enhance DEM to 10m Resolution             │
│   Get 3x more detailed terrain analysis        │
└────────────────────────────────────────────────┘
```

---

## After Enhancement (Three Sections)

```
╔═══════════════════════════════════════════════════════════╗
║  ▼ 30m Resolution Analysis              [Collapse] 🔵     ║
║  ─────────────────────────────────────────────────────    ║
║  Route Summary: 487 km | 8.2 hrs | 59 km/h               ║
║  Elevation: Gain 1,245m | Loss 987m | Max 2,340m         ║
║  Slope: Max 15.2° | Avg 6.8° | Steep 12%                 ║
║  Surface: Roughness 45/100 | TTI 72/100                   ║
║  Component Wear:                                          ║
║  Suspension: 2.3%/100km | Brakes: 1.8%/100km             ║
║  [All 30m terrain analysis data...]                       ║
╚═══════════════════════════════════════════════════════════╝

╔═══════════════════════════════════════════════════════════╗
║  ▼ 10m Enhanced Analysis                [Collapse] ✨ 🟢  ║
║  ─────────────────────────────────────────────────────    ║
║  Route Summary: 487 km | 8.5 hrs | 57 km/h               ║
║  Elevation: Gain 1,312m | Loss 1,045m | Max 2,387m       ║
║  Slope: Max 18.7° | Avg 7.4° | Steep 18%                 ║
║  Surface: Roughness 52/100 | TTI 68/100                   ║
║  Component Wear:                                          ║
║  Suspension: 2.8%/100km | Brakes: 2.1%/100km             ║
║  [All 10m terrain analysis data...]                       ║
╚═══════════════════════════════════════════════════════════╝

╔═══════════════════════════════════════════════════════════╗
║  ▼ Compare 30m vs 10m Resolution        [Collapse] 📊     ║
║  ─────────────────────────────────────────────────────    ║
║  Metric          | 30m SRTM | 10m Enhanced | Difference  ║
║  ───────────────────────────────────────────────────────  ║
║  Max Slope       |  15.2°   |    18.7°     | +3.5° ⬆️    ║
║  Avg Slope       |   6.8°   |     7.4°     | +0.6° ⬆️    ║
║  Roughness       |   45     |      52      | +7 ⬆️       ║
║  TTI Score       |   72     |      68      | -4 ⬇️       ║
║  Elevation Gain  | 1,245m   |   1,312m     | +67m ⬆️     ║
║                                                            ║
║  Component Wear:                                          ║
║  Suspension      | 2.3%/100km| 2.8%/100km  | +0.5% ⬆️    ║
║  Brakes          | 1.8%/100km| 2.1%/100km  | +0.3% ⬆️    ║
║  Engine          | 1.2%/100km| 1.4%/100km  | +0.2% ⬆️    ║
║  Transmission    | 1.5%/100km| 1.8%/100km  | +0.3% ⬆️    ║
║                                                            ║
║  💡 10m resolution reveals 23% steeper max slopes         ║
║  💡 Component wear rates 17-22% more accurate             ║
╚═══════════════════════════════════════════════════════════╝
```

---

## Collapsed State Example

```
╔═══════════════════════════════════════════════════════════╗
║  ▶ 30m Resolution Analysis              [Expand] 🔵       ║
╚═══════════════════════════════════════════════════════════╝

╔═══════════════════════════════════════════════════════════╗
║  ▼ 10m Enhanced Analysis                [Collapse] ✨ 🟢  ║
║  ─────────────────────────────────────────────────────    ║
║  [Full 10m analysis data shown...]                        ║
╚═══════════════════════════════════════════════════════════╝

╔═══════════════════════════════════════════════════════════╗
║  ▶ Compare 30m vs 10m Resolution        [Expand] 📊       ║
╚═══════════════════════════════════════════════════════════╝
```

---

**Key Features:**
- **Three Independent Sections:** Each can be collapsed/expanded separately
- **30m Section:** Existing analysis (unchanged format)
- **10m Section:** Same format as 30m, but with enhanced data
- **Comparison Section:** Side-by-side table showing differences
- **No Replacement:** 30m data stays visible, 10m is added below
- **User Control:** Collapse any section to reduce clutter

**Document Version:** 2.0  
**Last Updated:** 2026-02-08  
**Change:** Updated to three independent collapsible sections
