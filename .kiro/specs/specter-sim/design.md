# Design: SpecterSim (`Skeleton Crew`)

Traces to `requirements.md` (REQ-CORE, REQ-COL, REQ-TYC, REQ-NF) and to the steering files `architecture.md` and `design-system.md`.

## 1. System Overview

```text
apps/crypt-colony ─┐                      ┌─ Canvas2D renderer (5 layers)
                   ├─► packages/sim-core ◄┤
apps/phantom-tycoon┘   (pure TS, no DOM)  └─ DOM HUD + WebAudio (app-side only)
```

- `sim-core` has zero runtime dependencies and never imports `window`, `document`, or Canvas (REQ-CORE-02).
- Genre logic lives in each app as **systems** that `step()` composes (REQ-CORE-03).
- All quantities are **integers**: resources are whole units and gold is whole `$`. This removes float drift and makes `NaN` detectable at one boundary.

## 2. `packages/sim-core` Modules

| Module | File | Exports |
|---|---|---|
| PRNG | `rng.ts` | `createRng`, `Rng` |
| Grid | `grid.ts` | `createGrid`, `canPlace`, `placeStructure`, `removeStructure` |
| Pathfinding | `path.ts` | `findPath` |
| Ledger | `ledger.ts` | `createLedger`, `credit`, `debit`, `canAfford`, `netProfit` |
| FSM | `fsm.ts` | `defineMachine`, `transition` |
| Events/FX | `events.ts` | `createBus`, `FxEmitter` |
| Tick | `tick.ts` | `step`, `createLoop` |
| Save | `save.ts` | `serialize`, `deserialize`, `SCHEMA_VERSION` |

### 2.1 PRNG (Mulberry32)
```ts
export interface Rng { seed: number; state: number; next(): number; int(min: number, maxExcl: number): number; pick<T>(a: readonly T[]): T; }
export function createRng(seed: number): Rng; // state stored as uint32, serializable
```
The RNG state lives inside `SimState.rng`. A save therefore resumes the exact same random sequence.

### 2.2 Grid & Placement
```ts
export type TileKind = 'moss' | 'cobble' | 'fog' | 'water' | 'crypt' | 'path' | 'plot';
export interface Grid { w: number; h: number; tiles: TileKind[]; occ: (number | 0)[]; } // occ = structureId, 0 = empty
export interface Footprint { x: number; y: number; w: number; h: number; }
export interface Structure { id: number; type: string; fp: Footprint; built: number /*0..100*/; }
export function canPlace(g: Grid, fp: Footprint, allowed?: readonly TileKind[]): boolean;
export function placeStructure(g: Grid, s: Structure): Result<Grid>;   // fails if !canPlace
export function removeStructure(g: Grid, id: number): Result<Grid>;
export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
```
- `canPlace` requires the footprint to be in bounds, every cell to have `occ === 0`, and every tile to be in `allowed` (default: everything except `water`).
- Walkability: `walkable(g, x, y)` is true when `occ === 0` and the tile is not `water`. Each app may pass a predicate that also lets actors walk onto a structure's door cell.

### 2.3 A* Pathfinding
```ts
export interface Pt { x: number; y: number; }
export function findPath(g: Grid, from: Pt, to: Pt, walk?: (x: number, y: number) => boolean): Pt[] | null;
```
- Uses 4-neighbour movement, a Manhattan heuristic, and a binary-heap open set over an `Int32Array` cameFrom.
- The returned path includes both `from` and `to`. It returns `null` when the target is unreachable or not walkable.
- Ties break by insertion order, so the result is deterministic.
- Budget: under 2 ms on a 64×40 grid.

### 2.4 Resource Ledger
```ts
export type Category = 'revenue' | 'expense' | 'production' | 'consumption';
export interface Txn { tick: number; day: number; key: string; amount: number; cat: Category; tag: string; }
export interface Ledger { balances: Record<string, number>; history: Txn[]; }
export function credit(l: Ledger, key: string, amt: number, cat: Category, tag: string, t: TickInfo): Ledger;
export function debit(l: Ledger, key: string, amt: number, cat: Category, tag: string, t: TickInfo): Result<Ledger>;
export function canAfford(l: Ledger, cost: Record<string, number>): boolean;
export function netProfit(l: Ledger, key: string, day?: number): number;
```
- **Invariant:** `amt` must satisfy `Number.isInteger(amt) && amt >= 0`. Any other value throws `LedgerError`.
- `debit` returns `ok: false` and leaves the ledger untouched when the balance is lower than `amt`. Balances can never go negative.
- Multi-key costs use `debitMany` atomically: either every key is debited or none is.
- `history` keeps a rolling window of 30 days. Older days are compacted into a `DaySummary` so the P&L can still be computed for them.

### 2.5 Entity FSM
```ts
export interface Machine<S extends string, C> { initial: S; states: Record<S, { onTick?(ctx: C, dt: number): S | void; onEnter?(ctx: C): void }>; }
export interface Agent<S extends string> { id: number; name: string; role: string; state: S; pos: Pt; path: Pt[]; progress: number; }
export function transition<S extends string, C>(m: Machine<S, C>, a: Agent<S>, ctx: C, dt: number): Agent<S>;
```

### 2.6 Event Bus & Floating FX
```ts
export type SimEvent = { type: 'built' | 'removed' | 'income' | 'expense' | 'alert' | 'season' | 'dayEnd'; payload: unknown; tick: number };
export interface Bus { emit(e: SimEvent): void; on(t: SimEvent['type'], fn: (e: SimEvent) => void): () => void; drain(): SimEvent[]; }
export interface FxPopup { id: number; text: string; color: string; x: number; y: number; ttl: number /*ticks*/; }
```
- Inside `step()` the simulation only *queues* events.
- Apps call `drain()` after each step. The drained events drive the FX popups, the audio, and the HUD deltas.
- FX popups are not part of saved state.

### 2.7 Tick Loop
```ts
export interface SimState<W> { version: number; tick: number; day: number; tod: number /*0..1*/; rng: { seed: number; state: number }; grid: Grid; ledger: Ledger; world: W; }
export type System<W, A> = (s: SimState<W>, dt: number, actions: readonly A[], rng: Rng, bus: Bus) => SimState<W>;
export function step<W, A>(s: SimState<W>, dt: number, actions: readonly A[], systems: System<W, A>[]): SimState<W>;
export function createLoop(opts: { hz: 10; speed: 0 | 1 | 2 | 4; onStep; onRender }): { start(); stop(); setSpeed(n) };
```
- The simulation runs at a fixed 10 Hz (`dt = 100 ms`) using an accumulator, and renders through `requestAnimationFrame` with `alpha` interpolation.
- Speed `4` runs four steps per period. Speed `0` pauses.
- One day is 1200 ticks, which is 2 minutes at 1x.

### 2.8 Save / Load
```ts
export const SCHEMA_VERSION = 1;
export function serialize<W>(s: SimState<W>): string;           // stable key order
export function deserialize<W>(json: string, migrate?: Migrator<W>): Result<SimState<W>>;
```
- Saves go to `localStorage['specter:<app>:v1']`.
- `deserialize` validates `version`, the integer balances, and the grid length. When the version differs it runs `migrate`. When validation fails it returns an error and never throws.

## 3. Property-Based Test Invariants (`packages/sim-core/test/*.pbt.test.ts`)

Each property runs `numRuns: 500` with a fixed `seed` logged on failure.

| # | File | Arbitraries | Property |
|---|---|---|---|
| P1 | `ledger.pbt` | `fc.array(fc.record({op: credit\|debit, key: fc.constantFrom('timber','gold',…), amt: fc.integer({min:0,max:1e6})}), {maxLength:300})` | After applying every op, each balance satisfies `Number.isFinite(b) && Number.isInteger(b) && b >= 0`. A failed debit leaves the ledger deep-equal to its prior state. |
| P2 | `grid.pbt` | grid `w,h ∈ [4,48]`, ops of `place(fp)` / `remove(randomExistingId)` | After every op, the set of cells with `occ === id` equals the union of the live footprints exactly. No cell belongs to two structures. Removing all structures leaves `occ` all 0. |
| P3 | `path.pbt` | random grid with 0–40% blocked cells, random `from`/`to` | If the result is non-null: `path[0]=from`, `path.at(-1)=to`, every step has Manhattan distance 1, every cell is in bounds and walkable. If a BFS oracle finds a path, `findPath` is non-null and has the same length (optimality). |
| P4 | `save.pbt` | state built from a random seed plus N random `step()` calls with random actions | `deserialize(serialize(s)).value` deep-equals `s`. Stepping both the original and the restored state K more ticks produces identical `serialize` output (RNG continuity). |
| P5 | `ledger.pbt` | random revenue and expense txns across days | `netProfit(l,'gold',d) === Σrevenue(d) − Σexpense(d)`, both per day and overall, including across 30-day compaction. |

Unit tests cover the Mulberry32 known vectors (seed 42 gives the first 5 outputs) and FSM transitions.

## 4. App 1: Crypt Colony (`apps/crypt-colony`)

### 4.1 Buildings (hotkeys `1-6`)
| Key | Building | Size | Cost | Effect / tick-rate (per in-game hour) |
|---|---|---|---|---|
| 1 | Timber Yard | 2×2 | 10 Stone | Worker chops: +4 Timber |
| 2 | Soul Hearth | 2×2 | 20 Timber, 15 Stone | Burns Timber, emits Warmth radius 6 |
| 3 | Crypt Quarters | 3×2 | 30 Timber, 10 Stone | Housing for 3 colonists, rest restores stamina |
| 4 | Alchemist Lab | 2×2 | 25 Timber, 20 Stone | 2 Timber → +3 Ectoplasm |
| 5 | Watchtower | 1×1 | 15 Timber, 25 Stone, 5 Ecto | Reveals fog radius 8, gives early alert of Blood Moon raids |
| 6 | Mushroom Farm | 3×3 | 15 Timber | +5 Rations (−50% in Frost) |

The colony starts with 60 Timber, 50 Stone, 10 Ectoplasm, 40 Rations, 100 Warmth, a pre-built Soul Hearth, and one Crypt Quarters.

### 4.2 Colonists
Mara (Woodcutter), Bram (Hauler), Vesper (Alchemist), Orin (Builder), Sable (Farmer).

- FSM states: `idle → walking → chopping | hauling | crafting | building | farming → warming | resting`.
- Each colonist tracks `stamina` and `bodyHeat` (0–100). When `bodyHeat < 30`, the colonist overrides its current task and walks to the nearest lit hearth.
- The live label shows text such as `"Mara · Chopping 62%"`.

### 4.3 Seasons & Warmth Loop
Each season lasts 3 days, in the order Autumn → Blood Moon → Frost → Thaw.

| Season | Hearth burn (Timber/hr) | Ambient heat loss | Tint |
|---|---|---|---|
| Autumn | 1 | −1 | warm amber dusk |
| Blood Moon | 2 | −2 | crimson `#f43f5e` 12% overlay |
| Frost | 3 | −4 | cold cyan desaturate |
| Thaw | 1 | 0 | pale green fog |

- Warmth = mean of colonists' `bodyHeat`.
- When Timber reaches 0, the hearth goes out. That emits the `alert` event (crimson pill and an audio sting).
- The time-of-day wheel maps `tod` to Day, Dusk, Night, or Dawn. The light-cutout radius grows at night.

### 4.4 Render Pipeline (one `render(state, alpha)` per frame, offscreen-cached terrain)
1. **Terrain**: tile variants are seeded per cell. The layer adds grain noise, 1px `rgba(255,255,255,0.04)` grid lines, and the ghost preview (green `#38f2d8`/40 valid, red `#f43f5e`/40 invalid).
2. **Shadows**: ellipses at `rgba(0,0,0,0.35)`, offset (+3,+4).
3. **Structures**: walls, pitched roof, and glowing windows. Each building type has a distinct silhouette. Chimney smoke and hearth flicker animate. Scaffolding and a progress bar show while `built < 100`.
4. **Actors**: positions are lerped by `alpha`, with a bob of `sin(t·8)·1.5px`, a progress ring, and a name tag on hover or at zoom ≥ 1.25.
5. **Atmosphere/FX**: popups (`+4 Timber`), embers near hearths, mist, the season/ToD tint via `multiply`, and radial `destination-out` light cutouts.

## 5. App 2: Phantom Tycoon (`apps/phantom-tycoon`)

### 5.1 Screens
- **Title**: an animated manor silhouette with lightning and fog, plus three buttons: **New Game**, **Continue** (enabled only when a save exists), and **Quick Demo Showcase** (`?demo=1`).
- **Manor Grounds**: a 40×24 grid with 8 `plot` slots of 3×3 cells, outlined in pulsing gold. Paths come in tiers (`dirt → cobble → lantern`). An upgrade costs $40/$90 per segment and gives +5%/+10% guest speed and mood.

### 5.2 Attractions (hotkeys `1-4`)
| Key | Attraction | Cost | Upkeep/day | Ticket | Capacity | Mood |
|---|---|---|---|---|---|---|
| 1 | Haunted Crypt | $300 | $40 | $15 | 6 | +12 thrill |
| 2 | Potion Parlour | $220 | $25 | $10 | 4 | +8 delight |
| 3 | Clockwork Séance | $450 | $60 | $25 | 5 | +18 awe |
| 4 | Ghoul Bistro | $260 | $35 | $12 | 8 | +10 hunger relief |

The game starts with $1,000 and the Manor Gate already placed.

### 5.3 Staff & Guests
- **Staff**: Edgar Crowe (Caretaker, $30/day), Lenore Vane (Medium, $45/day), Silas Grimm (Chef, $35/day), and Ada Thorn (Mechanist, $40/day).
- Each staff member has `stamina` 0–100. Below 20 stamina, they go on break and the attraction they staff runs at 50% throughput.
- **Guests**: spawned with names from a seeded pool (Mrs. Pemberton, Lord Ashby, …). Each guest has `mood`, `cash` ($40–$150), `spent`, and `target`. 10% are VIPs (magenta `#e879f9`, 2× cash).
- **Guest FSM**: `arriving → walking → queuing → riding → choosing → leaving`.
- **Satisfaction** is a rolling mean of departing guests' mood, shown as 0–5 stars.
- **Roster panel** (`R`): tabs for Guests and Staff. Clicking a row opens a `w-72` inspector card.

### 5.4 Daily P&L Statement (`P`, auto-opens at `dayEnd`)
```text
DAY 7 STATEMENT                      
Revenue  Haunted Crypt     $   420
         Clockwork Séance  $   675
Upkeep   Attractions       $  (160)
Wages    Staff             $  (150)
───────────────────────────────────
NET PROFIT                 $   785   ▁▃▂▅▆▇█ (14-day sparkline)
```
- Line items come from `ledger.history` grouped by `tag`. Net profit comes from `netProfit(l,'gold',day)`, which P5 guarantees.
- The sparkline is an inline SVG polyline, emerald `#34d399` when positive and crimson below zero.
- Upkeep and wages that cannot be paid are recorded as debt events and lower satisfaction. Gold itself never goes negative.

## 6. Shared HUD & Controls
- **Top bar** (`h-12`): emblem, resource pills (SVG icon, `font-mono tabular-nums`, ▲/▼ delta), Day/Season, and `Pause/1x/2x/4x`.
- **Keys**: `Space` pause, `1-6` build, `WASD`/arrows pan, wheel zoom (0.75–2.0), `Esc` closes the topmost modal or cancels the ghost, `R` roster, `P` P&L, `M` mute.

## 7. Procedural Audio Contract (`apps/*/src/audio.ts`)
```ts
export interface Sfx { unlock(): Promise<void>; play(id: 'click' | 'build' | 'coin' | 'alert'): void; ambient(on: boolean): void; setMuted(m: boolean): void; }
```
| ID | Synthesis | Duration |
|---|---|---|
| click | square 1.8 kHz, gain env 0→0.08→0 | 30 ms |
| build | sine 90→45 Hz sweep + lowpassed noise burst | 220 ms |
| coin | two triangles 1319 Hz + 1760 Hz, staggered by 60 ms | 300 ms |
| alert | saw 220 Hz, tremolo 8 Hz | 400 ms |
| wind | looped pink noise → bandpass (LFO 0.07 Hz, 300–900 Hz) at gain 0.03 | loop |

- The `AudioContext` is created on the first `pointerdown` or `keydown`.
- Mute state persists in `localStorage['specter:muted']`.
- Each sound is rate-limited to one play per 50 ms.
- No audio files are bundled.

## 8. Deterministic Demo & Capture Hooks
- `?demo=1` loads a scripted fixture with seed `0x5EC7E2`. The fixture contains a pre-built layout, colonists or guests in mid-activity, and Day 4 in Blood Moon (Colony) or Day 7 (Tycoon).
- `?demo=1&scene=<id>` jumps to a named scene. Colony scenes: `map`, `build`, `night`, `inspector`. Tycoon scenes: `title`, `grounds`, `roster`, `pnl`.
- The capture hook:
```ts
window.__SPECTER_CAPTURE__ = {
  ready: Promise<void>,                 // resolves after fonts/terrain cache + 1 render
  setScene(id: string): Promise<void>,  // deterministic; pauses loop
  advance(ticks: number): void,         // synchronous step N, then render
  freezeFx(t: number): void,            // pins particle/bob animation time
  state(): unknown,                     // serialized SimState for assertions
};
```
- `scripts/capture-screenshots.mjs` runs at a 1280×720 viewport with `deviceScaleFactor: 1`. For each scene it calls `setScene` → `advance(20)` → `freezeFx(0.5)` → screenshot into `screenshots/<app>-<scene>.png`.
- Assertions in the capture script:
  - No console errors.
  - No HUD element whose bounding box intersects the open build menu.
  - Every text node has `scrollWidth <= clientWidth`.
- `scripts/verify-offline.mjs` serves `dist/` and counts requests to hosts other than localhost. The count must be `0` (REQ-NF-01).

## 9. Build & Deploy
- Vite `base: './'`. `sim-core` is consumed as source via a workspace alias, so the bundle needs no extra build step.
- `pnpm build` writes `dist/index.html` (a portal page linking both apps) plus `dist/crypt-colony/` and `dist/phantom-tycoon/`. Each app folder works as a standalone `game/` export (REQ-NF-03).
- CI order: `vitest run` (PBT) → `build` → `verify-offline` → `capture-screenshots`.
