# Implementation Tasks — SpecterSim (`Skeleton Crew`)

## Phase 1: Workspace & Core Skeleton (~1.5h)
- [ ] Initialize independent git repo (`git init`), root `package.json` workspaces, TypeScript config, Vite + Tailwind setup.
- [ ] Use `kiro-cli` to refine `.kiro/specs/specter-sim/design.md` from `requirements.md` and `architecture.md`.
- [ ] Implement `packages/sim-core` (seeded RNG, grid, A\* pathfinding, resource ledger, entity FSM, save/load, tick loop).
- [ ] Write `Vitest` + `fast-check` Property-Based Tests covering all 5 core invariants (`npm test` 100% green).

## Phase 2: App 1 — Crypt Colony (~2.5h)
- [ ] Implement Crypt Colony simulation rules on top of `sim-core` (6 buildings, 5+ named colonists, day/season/warmth loop).
- [ ] Build layered Canvas 2D renderer (terrain, shadows, multi-part buildings, colonists with work animations, day/season lighting, particles).
- [ ] Build Gothic HUD (top resource bar, day/season indicator, interactive build menu overlay, colonist inspector, WebAudio SFX).
- [ ] Verify offline static build (`dist/`) and keyboard/mouse controls.

## Phase 3: App 2 — Phantom Tycoon (~2.5h)
- [ ] Implement Phantom Tycoon simulation rules on top of `sim-core` (4+ attractions with costs/upkeep, guests, named staff, daily P&L ledger).
- [ ] Build Title Screen, buildable slot plot Canvas renderer, Customer/Staff roster view, and Profit & Loss statement modal with sparkline.
- [ ] Verify offline static build (`dist/`) and keyboard/mouse controls.

## Phase 4: Playwright Visual Loop & Polish (~1.5h)
- [ ] Write `scripts/capture-screenshots.mjs` + `scripts/verify-offline.mjs` (1280×720 real gameplay screenshots + 0 external request audit).
- [ ] Run Visual Audit Round 1 (Gemini/Opus inspect all screenshots → fix clipping, contrast, visual clarity).
- [ ] Run Visual Audit Round 2 and lock final `screenshots/` for both games.

## Phase 5: Optional make.fun Submissions (Before 12-04 02:00 / 04:00 / 12:00 UTC)
- [ ] (If Solana USDC ready) Package & submit `crypt-colony` to `best-colony-sim-game-20261203-0200`.
- [ ] (If Solana USDC ready) Package & submit `phantom-tycoon` to `best-tycoon-game-20261203-0400`.
- [ ] Late-submit verified `nonogram-solver` before `12-04 12:00 UTC`.

## Phase 6: Kiroween 2026 Packaging & Submission (Before 12-04 22:00 UTC)
- [ ] Create unified GitHub Pages portal landing page linking both live apps; push to new public GitHub repo under `suwanliu` (verify MIT license & visible `/.kiro` dir).
- [ ] Record & assemble `< 3 min` YouTube demo video (Playwright capture + ffmpeg + clean voiceover/captions, zero copyrighted music).
- [ ] Write English Devpost submission description + detailed Kiro usage write-up.
- [ ] Publish public English blog post on Dev.to mentioning `"Kiroween 2026 hackathon"` for Bonus Blog Prize (2,000 Kiro credits).
- [ ] Final pre-submit compliance check & submit on `kiroween.devpost.com` by `12-04 20:00 UTC` (2h buffer).
