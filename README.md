# SpecterSim

> **Kiroween 2026 — Skeleton Crew Category**  
> Two gothic games, one lean simulation kernel — 100% offline, PBT-verified.

[![Deploy to GitHub Pages](https://github.com/suwanliu/spectersim-kiroween-2026/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/suwanliu/spectersim-kiroween-2026/actions/workflows/deploy-pages.yml)
[![Tests](https://img.shields.io/badge/tests-64%2F64%20passing-success)](./packages/sim-core/test/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

## 🎮 Live Demos

**Portal:** [https://suwanliu.github.io/spectersim-kiroween-2026/](https://suwanliu.github.io/spectersim-kiroween-2026/)  
**Demo Video (< 3 min):** [https://youtu.be/7LVECJJcm7g](https://youtu.be/7LVECJJcm7g)  
**Dev.to Technical Blog:** [Building Two Gothic Simulation Games on One Zero-Dependency Skeleton with Kiro](https://dev.to/suwanliu/building-two-gothic-simulation-games-on-one-zero-dependency-skeleton-with-kiro-kiroween-2026-2alb)

- **Crypt Colony:** [Play](https://suwanliu.github.io/spectersim-kiroween-2026/crypt-colony/) · [Demo Showcase](https://suwanliu.github.io/spectersim-kiroween-2026/crypt-colony/?demo=1)
- **Phantom Tycoon:** [Play](https://suwanliu.github.io/spectersim-kiroween-2026/phantom-tycoon/) · [Demo Showcase](https://suwanliu.github.io/spectersim-kiroween-2026/phantom-tycoon/?demo=1)

## 📸 Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="./screenshots/crypt-colony-map.png" alt="Crypt Colony — Settlement View" />
      <p align="center"><strong>Crypt Colony</strong><br/>Colony survival with 5 named colonists</p>
    </td>
    <td width="50%">
      <img src="./screenshots/phantom-tycoon-grounds.png" alt="Phantom Tycoon — Manor Grounds" />
      <p align="center"><strong>Phantom Tycoon</strong><br/>Build a haunted attraction empire</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="./screenshots/crypt-colony-build.png" alt="Crypt Colony — Build Menu" />
      <p align="center">Build menu with affordability states</p>
    </td>
    <td width="50%">
      <img src="./screenshots/phantom-tycoon-pnl.png" alt="Phantom Tycoon — P&L Statement" />
      <p align="center">Daily profit & loss with 14-day sparkline</p>
    </td>
  </tr>
</table>

## 🏗️ Skeleton Crew Architecture

```
kiroween-2026/
├── packages/
│   └── sim-core/          ← Lean, reusable 2D grid + tick + economy + A* + save skeleton
│       ├── rng.ts         → Mulberry32 PRNG (seeded, deterministic)
│       ├── grid.ts        → 2D Grid + Placement (canPlace, placeStructure, removeStructure)
│       ├── path.ts        → Deterministic A* pathfinding (4-neighbor, Manhattan heuristic)
│       ├── ledger.ts      → Non-negative resource ledger with transaction history
│       ├── fsm.ts         → Entity finite state machine (Agent transitions)
│       ├── events.ts      → Event bus + floating FX emitter
│       ├── tick.ts        → 10 Hz fixed-timestep loop with speed control (0x, 1x, 2x, 4x)
│       └── save.ts        → JSON serialize/deserialize with schema versioning
│
├── apps/
│   ├── crypt-colony/      ← App 1: Top-down colony survival
│   │   ├── src/
│   │   │   ├── systems/   → Colony-specific systems (warmth, seasons, colonist AI)
│   │   │   ├── render.ts  → 5-layer Canvas 2D renderer (terrain, shadows, structures, actors, FX)
│   │   │   └── audio.ts   → Procedural WebAudio synthesis (zero audio files)
│   │   └── dist/          → Vite production build (base: './')
│   │
│   └── phantom-tycoon/    ← App 2: Spooky business tycoon
│       ├── src/
│       │   ├── systems/   → Tycoon-specific systems (guests, staff, attractions, P&L)
│       │   ├── render.ts  → 5-layer Canvas 2D renderer (manor grounds, paths, guests)
│       │   └── audio.ts   → Procedural WebAudio synthesis (zero audio files)
│       └── dist/          → Vite production build (base: './')
│
└── scripts/
    ├── build-portal.mjs         → Assembles GitHub Pages portal from app dists
    ├── capture-screenshots.mjs  → Playwright 1280×720 automated screenshot harness
    └── verify-offline.mjs       → Verifies zero external network requests
```

**Key Design Principles:**
- `sim-core` has **zero runtime dependencies** and never imports `window`, `document`, or Canvas
- All quantities are **integers** (resources, gold) — no float drift, NaN is impossible
- **Deterministic simulation:** same seed + actions = same outcome (reproducible, testable)
- **100% client-side:** no backend, no CDN, no external fonts/images/audio

## ✅ Property-Based Testing (Vitest + fast-check)

All 5 invariants verified with 500 runs each:

| # | Module | Arbitrary | Property |
|---|---|---|---|
| **P1** | `ledger.pbt` | Random credit/debit ops (300 max) | Every balance is `finite`, `integer`, `≥ 0`. Failed debits leave ledger unchanged. |
| **P2** | `grid.pbt` | Random place/remove ops on 4×4–48×48 grids | Occupancy cells match live footprints exactly. No overlaps. Removing all structures leaves grid empty. |
| **P3** | `path.pbt` | Random grids with 0–40% blocked cells | Returned paths are contiguous, walkable, in-bounds. When BFS finds a path, A* matches length (optimality). |
| **P4** | `save.pbt` | Random state + N random steps | `deserialize(serialize(s))` deep-equals `s`. Stepping restored state K more ticks produces identical output (RNG continuity). |
| **P5** | `ledger.pbt` | Random revenue/expense txns across days | `netProfit(day)` equals `Σrevenue(day) − Σexpense(day)`, including across 30-day compaction. |

**Test Results:** `64/64 tests passing` (5 PBT suites + unit tests for PRNG vectors and FSM transitions)

## 🎯 Built with Kiro Spec-Driven Development

This project uses [Kiro](https://kiro.ai/) with structured specifications and steering:

- **`.kiro/specs/`** — Formal requirements (REQ-CORE, REQ-COL, REQ-TYC, REQ-NF)
- **`.kiro/steering/`** — Design system (Candlelit Gothic Instrument aesthetic) & architecture rules
- **`.kiro/agents/`** — Custom agent prompts for specialized tasks
- **`.kiro/hooks/`** — Automated verification hooks (screenshot capture, offline verification)

## 🚀 Local Development

### Prerequisites
- Node.js 22+
- npm (comes with Node.js)

### Quick Start

```bash
# Install dependencies
npm install

# Run all tests (unit + PBT)
npm test

# Build both apps
npm run build

# Verify zero external network requests
npm run verify:offline

# Capture screenshots at 1280×720
npm run capture
```

### App-Specific Development

```bash
# Crypt Colony
cd apps/crypt-colony
npm run dev      # Dev server at http://localhost:5173
npm run build    # Production build to dist/

# Phantom Tycoon
cd apps/phantom-tycoon
npm run dev      # Dev server at http://localhost:5174
npm run build    # Production build to dist/
```

### Build Portal for GitHub Pages

```bash
# Build both apps, then generate portal
npm run build
node scripts/build-portal.mjs

# Serve locally to preview
npx serve dist
```

## 🎨 Visual & UX Design System

**Candlelit Gothic Instrument** aesthetic:

- **Canvas Background:** Deep obsidian slate `#0a0d14` with procedural tile variation
- **HUD Panels:** `bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15`
- **Typography:**
  - Display headers: `Georgia, "Palatino Linotype", serif` (classic engraved)
  - HUD numbers: `font-mono tabular-nums` (zero jitter on counter updates)

**Accent Tokens:**
- **Crypt Colony:** Spectral Cyan `#38f2d8` (ectoplasm) + Torchlight Amber `#f5a623` (warmth) + Crimson `#f43f5e` (alerts)
- **Phantom Tycoon:** Gilded Gold `#fbbf24` (revenue) + Ectoplasm Emerald `#34d399` (profit) + Velvet Magenta `#e879f9` (VIPs)

**5-Layer Canvas Rendering:**
1. Terrain (grid, tiles, buildable plots)
2. Ground shadows (soft ellipses)
3. Structures & props (walls, roofs, windows, chimneys)
4. Actors (colonists/guests with interpolated movement, progress rings)
5. Atmosphere & FX (resource popups, particles, day/night tinting, light cutouts)

## 🎵 Procedural Audio

Zero audio files bundled — all sounds synthesized via WebAudio API:

| Sound | Synthesis | Duration |
|---|---|---|
| `click` | Square 1.8 kHz | 30 ms |
| `build` | Sine 90→45 Hz sweep + noise burst | 220 ms |
| `coin` | Two triangles 1319 Hz + 1760 Hz (staggered) | 300 ms |
| `alert` | Saw 220 Hz with tremolo 8 Hz | 400 ms |
| `wind` | Pink noise → bandpass (LFO 0.07 Hz) | loop |

Mute state persists in `localStorage`.

## 📦 Crypt Colony

**Genre:** Top-down colony survival  
**Goal:** Guide 5 named spectral colonists through 4 seasons (Autumn → Blood Moon → Frost → Thaw)

**Buildings (Hotkeys 1–6):**
1. Timber Yard (2×2) — Worker chops +4 Timber
2. Soul Hearth (2×2) — Burns Timber, emits Warmth radius 6
3. Crypt Quarters (3×2) — Housing for 3 colonists
4. Alchemist Lab (2×2) — Converts 2 Timber → 3 Ectoplasm
5. Watchtower (1×1) — Reveals fog, early Blood Moon alerts
6. Mushroom Farm (3×3) — +5 Rations (−50% in Frost)

**Colonists:**
- Mara (Woodcutter), Bram (Hauler), Vesper (Alchemist), Orin (Builder), Sable (Farmer)
- FSM states: `idle → walking → chopping|hauling|crafting|building|farming → warming|resting`
- Each tracks `stamina` and `bodyHeat` (0–100)

**Warmth Loop:**
- When Timber runs out, hearths go out → colonists lose body heat → colony fails
- Hearth burn rate and ambient heat loss scale with season

## 🏰 Phantom Tycoon

**Genre:** Haunted manor business tycoon  
**Goal:** Build a profitable Victorian haunted attraction empire

**Attractions (Hotkeys 1–4):**
1. Haunted Crypt ($300) — $15 ticket, 6 capacity, +12 thrill
2. Potion Parlour ($220) — $10 ticket, 4 capacity, +8 delight
3. Clockwork Séance ($450) — $25 ticket, 5 capacity, +18 awe
4. Ghoul Bistro ($260) — $12 ticket, 8 capacity, +10 hunger relief

**Staff:**
- Edgar Crowe (Caretaker, $30/day)
- Lenore Vane (Medium, $45/day)
- Silas Grimm (Chef, $35/day)
- Ada Thorn (Mechanist, $40/day)

**Guests:**
- Spawned with Victorian names (Mrs. Pemberton, Lord Ashby, …)
- 10% are VIPs (magenta, 2× cash)
- FSM: `arriving → walking → queuing → riding → choosing → leaving`

**Daily P&L Statement:**
- Line items grouped by tag (revenue, upkeep, wages)
- 14-day sparkline shows profit trend (emerald when positive, crimson when negative)
- Upkeep/wages that cannot be paid lower satisfaction

## 📜 License

MIT License — see [LICENSE](./LICENSE)

## 🎃 Kiroween 2026 Submission

**Category:** Skeleton Crew  
**Repository:** [github.com/suwanliu/spectersim-kiroween-2026](https://github.com/suwanliu/spectersim-kiroween-2026)  
**Live Portal:** [suwanliu.github.io/spectersim-kiroween-2026](https://suwanliu.github.io/spectersim-kiroween-2026/)

---

Built with 🎃 and ☕ using Kiro Spec-Driven Development
