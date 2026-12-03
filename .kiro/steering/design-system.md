# Visual & UX Design System (`SpecterSim`)

> Adapted from GitHub AI-frontend best practices (`anthropics/skills/frontend-design` + `ui-ux-pro-max` + `amilich/isometric-city`).
> **Hard Rule**: ZERO generic SaaS purple-blue gradients, ZERO loose `space-y-6` card bloat, ZERO external font/image CDN requests.

## 1. Aesthetic Direction: "Candlelit Gothic Instrument"
Both games share a cohesive nocturnal tactile aesthetic while remaining visually distinct at a glance:
- **Canvas Background**: Deep obsidian slate (`#0a0d14`) with procedural subtle stone/soil tile variation and micro-grain (never flat solid fills).
- **Surface Layers (HUD Panels)**:
  - Primary panel: `bg-[#0f1420]/85 backdrop-blur-md border border-amber-200/15 shadow-2xl`
  - Elevated / Active tile: `bg-[#182033]/90 border border-amber-300/40`
  - Hairline dividers: `border-white/10`
- **Strict Accent Token Ladder**:
  - **Crypt Colony** (Survival / Warm-Cold contrast): Spectral Cyan (`#38f2d8`) for soul/ectoplasm energy + Torchlight Amber (`#f5a623`) for hearth/construction + Crimson (`#f43f5e`) for alerts.
  - **Phantom Tycoon** (Victorian Profit / Opulence): Gilded Gold (`#fbbf24`) for revenue/coins + Ectoplasm Emerald (`#34d399`) for profit margin + Velvet Magenta (`#e879f9`) for VIP guests.
- **Typography**:
  - Display headers: Classic serif/engraved stack (`Georgia, "Palatino Linotype", serif`, tracking-wide, crisp contrast).
  - HUD numbers, timers, costs, profits: Strictly `font-mono tabular-nums` so counters never jitter on tick updates.

## 2. Game HUD Layout Rules
- **Full-Bleed Interactive Map**: The HTML5 Canvas occupies **100% of the viewport** (`1280x720` target); HUD floats cleanly at the perimeter without obscuring the central settlement/plot.
- **Top Bar (Compact `h-12`)**: Game emblem + resource pills (with inline SVG icons + `tabular-nums` + delta indicator) + Day/Season & Speed controls (`Pause / 1x / 2x / 4x`).
- **Build Menu (Dockable Drawer / Overlay)**: Compact `gap-2` grid with cost badges, affordability state (clear disabled styling), keyboard hotkeys (`1-6`), and hover tooltip showing production/upkeep.
- **Zero-Clutter Inspector**: Clicking a colonist, building, customer, or staff member opens a crisp side card (`w-72`) with live status, name, role, and action buttons.

## 3. Canvas 2D Rendering Craft (Anti-Toy Checklist)
Every frame MUST render in strict painter's layers:
1. **Terrain Layer**: Subtle grid lines, varied ground tiles (moss, cobblestone, fog edge, water/crypt tiles), and buildable plot highlights.
2. **Ground Shadow Layer**: Soft elliptical/offset dark shadows (`rgba(0,0,0,0.35)`) under every structure and agent.
3. **Structure & Prop Layer**: Multi-part procedural vector art (walls, pitched roofs, glowing windows, animated chimneys/lanterns, construction scaffolding progress bars).
4. **Actor Layer**: Named colonists / guests / staff with smooth interpolated movement, subtle bobbing walk cycle, visible work progress rings, and compact floating name/action tags when zoomed or hovered.
5. **Atmosphere & FX Layer**: Floating resource popups (`+4 Timber`, `+$45`), drifting ember/mist particles, and smooth Day/Dusk/Night/Season ambient tinting with radial torch/lantern light cutouts.

## 4. Visual Verification Gate
- Every UI milestone MUST be verified by headless Chromium (Playwright) screenshots at **`1280x720`**.
- Reject and fix immediately if: any text clips/wraps awkwardly, HUD overlaps active build menu, buildings are visually indistinguishable, or required screenshot elements are missing.
