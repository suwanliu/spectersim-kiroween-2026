# Requirements Specification — SpecterSim (`Skeleton Crew`)

## 1. Skeleton Foundation (`packages/sim-core`)
- **REQ-CORE-01**: Provide a lean, zero-dependency TypeScript simulation kernel supporting 2D grids, fixed-timestep ticks, seeded RNG, resource ledgers, A\* pathfinding, entity state machines, and JSON save/load.
- **REQ-CORE-02**: Must be cleanly decoupled from DOM/Canvas so all simulation invariants can be verified in Node 22 via `Vitest` + `fast-check` property-based tests.
- **REQ-CORE-03**: Must power two genuinely distinct game genres without genre-specific hacks leaking into `sim-core`.

## 2. Application 1 — Crypt Colony (`apps/crypt-colony`)
A gothic top-down colony survival simulation built on `sim-core`.
- **REQ-COL-01 (Settlement Map)**: Top-down 2D settlement with clear terrain tiles, buildable rooms/plots (Timber Yard, Soul Hearth, Crypt Quarters, Alchemist Lab, Watchtower, Mushroom Farm).
- **REQ-COL-02 (Named Colonists)**: At least 5 named colonists (e.g., *Mara*, *Bram*, *Vesper*, *Orin*, *Sable*) visibly walking along A\* paths, chopping, hauling, crafting, and warming at the hearth with live activity labels.
- **REQ-COL-03 (Resources)**: Live counters for Timber, Stone, Ectoplasm, Rations, and Warmth with rate-of-change indicators.
- **REQ-COL-04 (Build Menu)**: Interactive build menu overlay over the map with costs, hotkeys (`1-6`), ghost placement preview (valid green / invalid red), and keyboard/mouse controls.
- **REQ-COL-05 (Day & Season Cycle)**: Visible Day counter, Time-of-Day wheel, and Season readout (`Autumn -> Blood Moon -> Frost -> Thaw`) that dynamically alters lighting and hearth fuel consumption.
- **REQ-COL-06 (Screenshot Readiness)**: Must support deterministic demo/capture states showing all 5 required visual elements cleanly at `1280x720`.

## 3. Application 2 — Phantom Tycoon (`apps/phantom-tycoon`)
A haunted Victorian manor & attraction management tycoon built on `sim-core`.
- **REQ-TYC-01 (Title Screen)**: Polished atmospheric title screen with New Game, Continue (if saved), and Quick Demo Showcase buttons.
- **REQ-TYC-02 (Buildable Plot & Slots)**: Clear manor grounds plot with highlighted buildable slots and upgradeable paths.
- **REQ-TYC-03 (Buildings with Costs)**: At least 4 distinct building types with explicit upfront costs, upkeep, and ticket revenue (e.g., *Haunted Crypt*, *Potion Parlour*, *Clockwork Séance*, *Ghoul Bistro*).
- **REQ-TYC-04 (Money & Day Counter)**: Prominent Gold (`$`) balance, Day counter, Guest satisfaction rating, and speed controls.
- **REQ-TYC-05 (Customer & Staff View)**: Dedicated toggleable Customer/Staff roster & inspector showing named staff (roles, wages, stamina) and visiting guests (mood, cash spent, target attraction) moving on the map.
- **REQ-TYC-06 (Profit & Loss Screen)**: End-of-day / toggleable Profit & Loss financial statement screen with itemized revenue, upkeep, wages, net profit, and sparkline trend chart.

## 4. Non-Functional & Compliance Requirements
- **REQ-NF-01**: Zero external network requests when served statically (`verify-offline.mjs` must report `0` external requests).
- **REQ-NF-02**: Keyboard + Mouse fully playable (WASD/Arrows pan or shortcuts, Esc closes modals, Space pauses).
- **REQ-NF-03**: Both apps deployable to GitHub Pages (single portal index linking both apps) AND exportable cleanly as standalone `game/` directories.
