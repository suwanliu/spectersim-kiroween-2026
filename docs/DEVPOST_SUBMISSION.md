# SpecterSim

**Category:** Skeleton Crew · Kiroween 2026

**Live demo:** https://suwanliu.github.io/spectersim-kiroween-2026/
**Demo video:** https://youtu.be/7LVECJJcm7g
**Source (MIT, `.kiro/` committed):** https://github.com/suwanliu/spectersim-kiroween-2026
**Technical Blog Post (Dev.to):** https://dev.to/suwanliu/building-two-gothic-simulation-games-on-one-zero-dependency-skeleton-with-kiro-kiroween-2026-2alb

---

## Tagline

One zero-dependency TypeScript simulation skeleton powering two candlelit gothic games: a colony survival sim and a haunted-manor tycoon, fully offline and verified by property-based tests.

---

## Inspiration

The Skeleton Crew category asks for a lean, reusable skeleton that can grow into genuinely different applications. Simulation games are a strong test of that idea. A colony sim and a business tycoon look nothing alike on screen, yet underneath both need the same parts: a grid, a fixed-timestep clock, a seeded random source, pathfinding, a resource ledger that never lies, and a save file that restores the exact same world.

We wanted to prove that one small kernel could carry both genres without either game's logic leaking into it. Halloween gave us the theme. We set ourselves a visual bar we called the "Candlelit Gothic Instrument": obsidian backgrounds, serif display headers, monospace counters that never jitter, and lantern light cutting through the night. No generic purple-blue SaaS gradients.

---

## What it does

SpecterSim is a monorepo with one shared kernel and two playable games. Both run entirely in the browser from static files, with zero external network requests.

### `packages/sim-core`: the skeleton

A pure TypeScript simulation kernel with no runtime dependencies. Its `tsconfig` uses `"lib": ["ES2022"]` with no DOM library, so any accidental `window`, `document`, or Canvas import fails to compile. It has 8 modules:

1. **Mulberry32 seeded PRNG** whose state lives inside the save, so a loaded game continues the exact same random sequence.
2. **2D grid and placement** (`canPlace`, `placeStructure`, `removeStructure`).
3. **Deterministic 4-neighbour A\* pathfinding** (`findPath`) with a Manhattan heuristic and stable tie-breaking.
4. **Non-negative integer resource ledger** with atomic multi-key debits, a 30-day rolling history, and compacted day summaries for P&L.
5. **Entity finite-state machine** for colonists, guests, and staff.
6. **Event bus and floating FX emitter.** The simulation queues events; the apps drain them to drive popups, audio, and HUD deltas.
7. **10 Hz fixed-timestep tick loop** with render interpolation and `Pause / 1x / 2x / 4x` speeds.
8. **Stable-key JSON save/load** with schema validation that returns an error instead of throwing.

### Crypt Colony (`apps/crypt-colony`)

A top-down gothic colony survival sim.

- Six buildings on hotkeys `1–6`: Timber Yard, Soul Hearth, Crypt Quarters, Alchemist Lab, Watchtower, and Mushroom Farm, each with a distinct procedural silhouette.
- Five named colonists (Mara, Bram, Vesper, Orin, Sable) who walk A\* paths to chop, haul, craft, build, and farm. When a colonist's body heat drops too low, they drop their task and walk to the nearest lit Soul Hearth to warm up.
- Four seasons (Autumn → Blood Moon → Frost → Thaw) that change lighting tint and how fast hearths burn Timber.
- A 5-layer Canvas 2D renderer (terrain, shadows, structures, actors, atmosphere) with radial torchlight cutouts at night.
- Procedural WebAudio sound effects and ambient wind, with a mute toggle.

### Phantom Tycoon (`apps/phantom-tycoon`)

A haunted Victorian manor attraction tycoon.

- An animated moonlit title screen with New Game, Continue, and Quick Demo Showcase.
- Manor grounds with 8 gilded 3×3 buildable plots.
- Four attractions with explicit cost, daily upkeep, and ticket price: Haunted Crypt, Potion Parlour, Clockwork Séance, and Ghoul Bistro.
- Four named staff with roles, wages, and stamina, plus visiting guests with mood, cash, and target attraction. VIP guests appear in velvet magenta.
- A Customer/Staff roster with an inspector card for each person.
- A Daily Profit & Loss Statement with itemized revenue, upkeep, wages, net profit, and a 14-day inline SVG sparkline.

---

## How we built it

- **Language and tooling:** TypeScript, Vite (`base: './'` so every build runs from any static folder), Tailwind CSS v4 for the HUD, and plain Canvas 2D for the game worlds.
- **Testing:** Vitest and `fast-check`. The suite has **64 tests, all passing**, including **5 property-based invariants run 500 times each**.
- **Separation of concerns:** `sim-core` exposes a pure `step(state, dt, actions, systems)`. Each game supplies its own genre "systems" (colonist work, hearth fuel, guest queues, wages) that `step()` composes. Rendering, DOM HUD, and audio live only in the apps.
- **Integers everywhere:** resources are whole units and gold is whole dollars. This removes float drift and makes `NaN` detectable at a single boundary, the ledger.
- **Offline by construction:** no web fonts, no CDNs, no audio files. All sound is synthesized with the WebAudio API. `scripts/verify-offline.mjs` serves `dist/`, loads both apps in headless Chromium through Playwright, and counts requests to non-localhost hosts. The count is `0`.
- **Deterministic capture:** `?demo=1` loads a seeded fixture, and `window.__SPECTER_CAPTURE__` exposes `setScene`, `advance`, and `freezeFx` so Playwright takes identical 1280×720 screenshots on every run.
- **Deployment:** one GitHub Pages portal that links both games. Each game's folder also works as a standalone export.

---

## How We Used Kiro

Kiro was the development environment for the whole project, and every Kiro artifact is committed publicly in `.kiro/`.

### Specs before code (Spec-Driven Development vs. vibe coding)

We started in `.kiro/specs/specter-sim/` before writing any code:

- `requirements.md` lists traceable requirements (`REQ-CORE-*`, `REQ-COL-*`, `REQ-TYC-*`, `REQ-NF-*`).
- `design.md` fixes module boundaries, function signatures, building cost tables, the seasons table, the audio synthesis recipes, and the five property-based invariants.
- `tasks.md` breaks the design into ordered, checkable implementation steps.

Vibe coding worked well for quick experiments, such as trying a lantern glow or a roof shape. For the kernel it was the wrong tool. A ledger or a save format needs a contract before it needs code. Writing the spec first meant that when we asked Kiro to implement the ledger, "balances never go negative" and "a failed debit leaves the ledger unchanged" were already written down as testable properties. Nobody had to rediscover them later.

### Steering docs

`.kiro/steering/architecture.md` and `.kiro/steering/design-system.md` apply to every Kiro session. The architecture steering keeps `sim-core` free of DOM imports and requires zero network requests. The design-system steering defines the Candlelit Gothic Instrument rules: obsidian `#0a0d14` canvas, specific panel surfaces, per-game accent ladders (spectral cyan / torchlight amber / crimson for the colony; gilded gold / ectoplasm emerald / velvet magenta for the tycoon), serif headers, `tabular-nums` monospace counters, the 5-layer canvas order, and an explicit ban on generic purple-blue gradients. Because steering loads on every turn, generated UI stayed on-theme without us repeating the rules in each prompt.

### Custom agents

We defined two Kiro custom agents in `.kiro/agents/`:

- **`sim-architect.json`** owns the pure simulation: kernel modules, game systems, determinism, and PBT invariants.
- **`visual-polisher.json`** owns Canvas rendering, HUD layout, and design-system compliance.

Splitting the work this way kept each agent's context focused. The architect never got distracted by shadow offsets, and the polisher never touched ledger logic.

### `kiro-cli`

We ran the agents from the terminal with `kiro-cli --agent visual-polisher` (and `sim-architect` for kernel work). This fit naturally with the screenshot loop: capture with Playwright, hand the screenshots and the audit notes to the visual-polisher agent, apply its fixes, and capture again.

### Hooks

`.kiro/hooks/pre-submit-check.json` is an automated verification gate. It runs:

```text
npm test && npm run build && verify-offline && git ls-files .kiro
```

That covers the full test suite including PBT, a production build, the zero-network check, and a confirmation that the `.kiro/` directory is actually tracked in git. A submission could not go out with a failing invariant, an external request, or missing Kiro artifacts.

### Property-based testing

The five invariants from `design.md` became `fast-check` properties with 500 runs each:

| # | Invariant |
|---|---|
| P1 | Ledger balances stay finite, non-negative integers after arbitrary credit/debit sequences, and a failed debit rolls back atomically. |
| P2 | Grid occupancy exactly matches the union of live structure footprints across random place/remove sequences. |
| P3 | A\* paths are contiguous, in bounds, and walkable, and their length matches a BFS oracle (optimality). |
| P4 | Save → load JSON round-trip is identical, and stepping the original and restored state further produces identical output (RNG continuity). |
| P5 | `netProfit === Σrevenue − Σexpense` per day and overall, including across 30-day compaction. |

Kiro generated the arbitraries and properties directly from the spec table, and we reviewed each one against the design.

---

## Challenges we ran into

- **Tailwind v4 migration.** The first screenshots showed an unstyled HUD. The stylesheet used the old v3 directives, while Tailwind v4 expects `@import "tailwindcss"`. Unit tests could not catch this. The Playwright screenshot did right away.
- **Canvas sizing on screen switch.** In Phantom Tycoon, the grounds canvas did not resize correctly when moving from the title screen to the game. The deterministic capture made the defect show up the same way every time, which made the fix easy to confirm.
- **Satisfaction star scaling.** The 0–5 star rating initially scaled incorrectly from the guest mood average. The screenshot audit flagged it and we corrected the mapping.
- **Night lighting.** Getting radial torchlight cutouts to read as warm light, and not as holes punched into a gray overlay, took several passes on compositing order.
- **HUD overlap.** The capture script asserts that no HUD element intersects the open build menu and that no text overflows its box. It caught overlap that was easy to miss by eye. After two audit rounds with the visual-polisher agent there is zero HUD overlap at 1280×720.
- **Keeping genre logic out of the kernel.** It was tempting to add a "hearth" or "ticket" concept to `sim-core`. We kept those as app-side systems so the kernel stays genre-neutral.

---

## Accomplishments that we're proud of

- One kernel, two genuinely different games, and no genre-specific code inside the kernel.
- 64/64 tests passing, including 5 property-based invariants at 500 runs each, one of which checks A\* optimality against an independent BFS oracle.
- Save files that resume the exact same random sequence, proven by a property test.
- Zero external network requests, verified automatically, with all audio synthesized at runtime.
- A visual style that holds up in screenshots at 1280×720, reached through a repeatable capture-and-audit loop.
- The full Kiro workflow (specs, steering, custom agents, hooks) committed publicly so anyone can inspect how the project was built.

---

## What we learned

- Specs pay off most for the parts that must stay correct. For the ledger and save format, writing the invariant first made the implementation and tests obvious.
- Property-based testing finds edge cases that hand-written tests miss, especially around atomic rollback and history compaction.
- Visual regressions need visual checks. Deterministic demo scenes plus headless screenshots turned "looks off" into something we could reproduce and fix.
- Steering docs are an effective way to hold an aesthetic steady across many sessions.
- Separate agents with narrow responsibilities produce cleaner changes than one agent doing everything.

---

## What's next for SpecterSim

- A third game on the same skeleton to test reuse further, for example a spectral trading-route sim.
- Publishing `sim-core` as a standalone package with documentation.
- More PBT coverage for app-side systems such as hearth fuel and guest queues.
- Touch controls and accessibility work: reduced-motion mode and a high-contrast palette.
- More seasons, events, and attractions, plus balancing passes driven by seeded simulation runs.
