# Architecture Steering (`Skeleton Crew` Monorepo)

## 1. Repository Layout
```text
kiroween-2026/
├── .kiro/
│   ├── steering/          # Design system & architecture rules
│   ├── specs/             # Formal Spec-Driven Development docs
│   ├── hooks/             # Automated verification hooks
│   └── agents/            # Custom Kiro agent prompts (optional)
├── packages/
│   └── sim-core/          # Lean, reusable 2D grid + tick + economy + A* + save skeleton
├── apps/
│   ├── crypt-colony/      # App 1: Top-down Colony Sim (also targets make.fun colony-sim)
│   └── phantom-tycoon/    # App 2: Spooky Business Tycoon (also targets make.fun tycoon)
├── scripts/
│   ├── capture-screenshots.mjs  # Playwright 1280x720 automated play-test & screenshot harness
│   └── verify-offline.mjs       # Verifies zero external network requests in dist/
├── LICENSE                # MIT License
└── README.md              # Landing overview, architecture diagram, live demo links
```

## 2. Core Engineering Constraints
- **100% Client-Side & Zero Network Requests**: Both apps MUST run directly from static files (`base: './'` in Vite) in desktop Chrome with zero external API, font, or CDN calls.
- **Deterministic Simulation Core (`packages/sim-core`)**:
  - Seeded PRNG (Mulberry32) so simulations are reproducible and testable.
  - Pure state-transition `step(state, dt, actions)` separated from Canvas rendering.
  - Grid & Placement system (`canPlace`, `placeStructure`, `removeStructure`).
  - Fast A\* pathfinding on grid (`findPath`).
  - Resource ledger with strict non-negative invariant enforcement and transaction history (used for Colony stockpiles AND Tycoon P&L profit screen).
  - Event bus + floating FX emitter + JSON save/load serializer.
- **Procedural Audio (WebAudio API)**: Zero third-party copyrighted audio files; synthesize subtle click, build thud, coin chime, and spooky ambient wind on user gesture with a mute toggle.
- **Property-Based Testing (PBT)**: Use `Vitest` + `fast-check` in `packages/sim-core` to prove:
  1. Resource invariants never go `NaN` or negative after arbitrary action sequences.
  2. Grid occupancy remains consistent across random place/remove sequences.
  3. A\* paths are always contiguous, walkable, and within bounds.
  4. Save → Load JSON round-trip preserves simulation state identically.
  5. Economy ledger net profit equals `sum(revenues) - sum(expenses)`.
