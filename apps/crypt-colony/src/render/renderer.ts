// apps/crypt-colony/src/render/renderer.ts
// 5-Layer Canvas 2D Renderer per design-system.md §3 and design.md §4.4

import type { Pt } from '@spectersim/sim-core';
import type { ColonyState, Colonist, ColonyStructure, FxPopup } from '../sim/world';
import { getBuildingDef } from '../sim/world';
import { SEASONS, type BuildingType } from '../sim/catalog';

export const TILE_SIZE = 40;

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface ColonyRenderOpts {
  canvas: HTMLCanvasElement;
  sim: ColonyState;
  fx: FxPopup[];
  camera: Camera;
  hoverTile: Pt | null;
  selectedBuild: BuildingType | null;
  selectedColonistId: number | null;
  selectedStructureId: number | null;
  fxTime: number;
  alpha: number;
}

// Cache for procedural terrain
let terrainCache: HTMLCanvasElement | null = null;
let cachedGridW = 0;
let cachedGridH = 0;
let cachedSeed = 0;

function seededRandom(seed: number): number {
  const x = Math.sin(seed++) * 10000;
  return x - Math.floor(x);
}

function hashPt(x: number, y: number, seed = 0): number {
  return ((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791)) >>> 0;
}

export function screenToTile(canvas: HTMLCanvasElement, camera: Camera, sx: number, sy: number): Pt {
  const rect = canvas.getBoundingClientRect();
  const canvasX = (sx - rect.left) * (canvas.width / rect.width);
  const canvasY = (sy - rect.top) * (canvas.height / rect.height);

  const worldX = canvasX / camera.zoom + (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE;
  const worldY = canvasY / camera.zoom + (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE;

  return {
    x: Math.floor(worldX / TILE_SIZE),
    y: Math.floor(worldY / TILE_SIZE),
  };
}

export function hitTestColonist(
  sim: ColonyState,
  camera: Camera,
  canvas: HTMLCanvasElement,
  sx: number,
  sy: number
): number | null {
  const rect = canvas.getBoundingClientRect();
  const canvasX = (sx - rect.left) * (canvas.width / rect.width);
  const canvasY = (sy - rect.top) * (canvas.height / rect.height);

  for (const c of sim.world.colonists) {
    const wx = (c.pos.x + 0.5) * TILE_SIZE;
    const wy = (c.pos.y + 0.5) * TILE_SIZE;

    const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
    const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;

    const dx = canvasX - sx;
    const dy = canvasY - sy;
    if (dx * dx + dy * dy < (20 * camera.zoom) ** 2) {
      return c.id;
    }
  }
  return null;
}

export function hitTestStructure(
  sim: ColonyState,
  camera: Camera,
  canvas: HTMLCanvasElement,
  sx: number,
  sy: number
): number | null {
  const tile = screenToTile(canvas, camera, sx, sy);
  const idx = tile.y * sim.grid.w + tile.x;
  if (idx < 0 || idx >= sim.grid.occ.length) return null;

  const structId = sim.grid.occ[idx];
  return structId && structId > 0 ? structId : null;
}

function buildTerrainCache(sim: ColonyState): HTMLCanvasElement {
  const { grid } = sim;
  const seed = sim.rng.seed;

  if (
    terrainCache &&
    cachedGridW === grid.w &&
    cachedGridH === grid.h &&
    cachedSeed === seed
  ) {
    return terrainCache;
  }

  const offscreen = document.createElement('canvas');
  offscreen.width = grid.w * TILE_SIZE;
  offscreen.height = grid.h * TILE_SIZE;
  const ctx = offscreen.getContext('2d')!;

  // Base obsidian slate
  ctx.fillStyle = '#0a0d14';
  ctx.fillRect(0, 0, offscreen.width, offscreen.height);

  // Render each tile with procedural micro-textures
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const tile = grid.tiles[y * grid.w + x];
      const tx = x * TILE_SIZE;
      const ty = y * TILE_SIZE;
      const hash = hashPt(x, y, seed);
      const r = seededRandom(hash);

      // Tile-specific rendering
      if (tile === 'moss') {
        // Dark moss with green tufts
        ctx.fillStyle = '#0d1117';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Random moss tufts
        const tufts = 2 + Math.floor(r * 3);
        for (let i = 0; i < tufts; i++) {
          const tr = seededRandom(hash + i * 123);
          const tuftX = tx + tr * TILE_SIZE;
          const tuftY = ty + seededRandom(hash + i * 456) * TILE_SIZE;
          ctx.fillStyle = `rgba(34, 139, 34, ${0.15 + tr * 0.1})`;
          ctx.fillRect(tuftX, tuftY, 2, 2);
        }
      } else if (tile === 'cobble') {
        // Cobblestone with cracks
        ctx.fillStyle = '#1a1f2e';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Random cracks
        const cracks = Math.floor(r * 2);
        for (let i = 0; i < cracks; i++) {
          const cr = seededRandom(hash + i * 789);
          ctx.strokeStyle = `rgba(0, 0, 0, ${0.2 + cr * 0.1})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx + cr * TILE_SIZE, ty);
          ctx.lineTo(tx + cr * TILE_SIZE, ty + TILE_SIZE);
          ctx.stroke();
        }
      } else if (tile === 'crypt') {
        // Weathered crypt flagstones
        ctx.fillStyle = '#13151f';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Stone grain
        for (let i = 0; i < 8; i++) {
          const gr = seededRandom(hash + i * 234);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.02 + gr * 0.03})`;
          ctx.fillRect(
            tx + gr * TILE_SIZE,
            ty + seededRandom(hash + i * 567) * TILE_SIZE,
            1 + Math.floor(gr * 2),
            1
          );
        }
      } else if (tile === 'water') {
        // Dark reflective water
        ctx.fillStyle = '#050812';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Subtle ripple highlights
        const ripples = 1 + Math.floor(r * 2);
        for (let i = 0; i < ripples; i++) {
          const rr = seededRandom(hash + i * 345);
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.08 + rr * 0.05})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(tx + rr * TILE_SIZE, ty + seededRandom(hash + i * 678) * TILE_SIZE, 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (tile === 'fog') {
        // Swirling fog edge
        ctx.fillStyle = '#0b0e16';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Fog swirls
        const swirls = 2 + Math.floor(r * 3);
        for (let i = 0; i < swirls; i++) {
          const sr = seededRandom(hash + i * 901);
          ctx.fillStyle = `rgba(148, 163, 184, ${0.03 + sr * 0.04})`;
          ctx.beginPath();
          ctx.arc(
            tx + sr * TILE_SIZE,
            ty + seededRandom(hash + i * 234) * TILE_SIZE,
            3 + sr * 4,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
      } else if (tile === 'path') {
        // Dirt path
        ctx.fillStyle = '#1f2533';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
      }

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);
    }
  }

  terrainCache = offscreen;
  cachedGridW = grid.w;
  cachedGridH = grid.h;
  cachedSeed = seed;

  return offscreen;
}

function renderPlacementGhost(
  ctx: CanvasRenderingContext2D,
  sim: ColonyState,
  camera: Camera,
  canvas: HTMLCanvasElement,
  hoverTile: Pt,
  selectedBuild: BuildingType
) {
  const def = getBuildingDef(selectedBuild);
  const fp = { x: hoverTile.x, y: hoverTile.y, w: def.w, h: def.h };

  // Check validity
  let valid = true;
  if (fp.x < 0 || fp.y < 0 || fp.x + fp.w > sim.grid.w || fp.y + fp.h > sim.grid.h) {
    valid = false;
  } else {
    for (let dy = 0; dy < fp.h; dy++) {
      for (let dx = 0; dx < fp.w; dx++) {
        const idx = (fp.y + dy) * sim.grid.w + (fp.x + dx);
        if (sim.grid.occ[idx] !== 0 || sim.grid.tiles[idx] === 'water') {
          valid = false;
          break;
        }
      }
      if (!valid) break;
    }
  }

  const wx = fp.x * TILE_SIZE;
  const wy = fp.y * TILE_SIZE;
  const ww = fp.w * TILE_SIZE;
  const wh = fp.h * TILE_SIZE;

  const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
  const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
  const sw = ww * camera.zoom;
  const sh = wh * camera.zoom;

  ctx.fillStyle = valid ? 'rgba(56, 242, 216, 0.35)' : 'rgba(244, 63, 94, 0.35)';
  ctx.fillRect(sx, sy, sw, sh);

  ctx.strokeStyle = valid ? '#38f2d8' : '#f43f5e';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx, sy, sw, sh);
}

function renderShadows(
  ctx: CanvasRenderingContext2D,
  sim: ColonyState,
  camera: Camera,
  canvas: HTMLCanvasElement
) {
  ctx.save();
  ctx.globalAlpha = 0.38;
  ctx.fillStyle = 'rgba(0, 0, 0, 1)';

  // Structure shadows
  for (const s of sim.world.structures) {
    const wx = (s.fp.x + s.fp.w / 2) * TILE_SIZE + 4;
    const wy = (s.fp.y + s.fp.h / 2) * TILE_SIZE + 5;
    const radiusX = (s.fp.w * TILE_SIZE) / 2 + 4;
    const radiusY = (s.fp.h * TILE_SIZE) / 3 + 3;

    const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
    const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;

    ctx.beginPath();
    ctx.ellipse(sx, sy, radiusX * camera.zoom, radiusY * camera.zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Colonist shadows
  for (const c of sim.world.colonists) {
    const wx = (c.pos.x + 0.5) * TILE_SIZE + 4;
    const wy = (c.pos.y + 0.5) * TILE_SIZE + 5;

    const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
    const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;

    ctx.beginPath();
    ctx.ellipse(sx, sy, 10 * camera.zoom, 6 * camera.zoom, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function renderBuildings(
  ctx: CanvasRenderingContext2D,
  sim: ColonyState,
  camera: Camera,
  canvas: HTMLCanvasElement,
  selectedStructureId: number | null,
  fxTime: number
) {
  for (const s of sim.world.structures) {
    const def = getBuildingDef(s.type);
    const wx = s.fp.x * TILE_SIZE;
    const wy = s.fp.y * TILE_SIZE;
    const ww = s.fp.w * TILE_SIZE;
    const wh = s.fp.h * TILE_SIZE;

    const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
    const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
    const sw = ww * camera.zoom;
    const sh = wh * camera.zoom;

    ctx.save();

    // Building-specific rendering
    if (s.type === 'timber_yard') {
      renderTimberYard(ctx, sx, sy, sw, sh, camera.zoom);
    } else if (s.type === 'soul_hearth') {
      renderSoulHearth(ctx, sx, sy, sw, sh, camera.zoom, s.lit, fxTime);
    } else if (s.type === 'crypt_quarters') {
      renderCryptQuarters(ctx, sx, sy, sw, sh, camera.zoom);
    } else if (s.type === 'alchemist_lab') {
      renderAlchemistLab(ctx, sx, sy, sw, sh, camera.zoom, fxTime);
    } else if (s.type === 'watchtower') {
      renderWatchtower(ctx, sx, sy, sw, sh, camera.zoom, fxTime);
    } else if (s.type === 'mushroom_farm') {
      renderMushroomFarm(ctx, sx, sy, sw, sh, camera.zoom);
    }

    // Construction scaffolding
    if (s.built < 100) {
      ctx.strokeStyle = '#f5a623';
      ctx.lineWidth = 2 * camera.zoom;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + sw, sy + sh);
      ctx.moveTo(sx + sw, sy);
      ctx.lineTo(sx, sy + sh);
      ctx.stroke();

      // Progress bar
      const barW = sw * 0.8;
      const barH = 4 * camera.zoom;
      const barX = sx + (sw - barW) / 2;
      const barY = sy + sh + 6 * camera.zoom;

      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(barX, barY, barW, barH);

      ctx.fillStyle = '#f5a623';
      ctx.fillRect(barX, barY, barW * (s.built / 100), barH);
    }

    // Selection highlight
    if (s.id === selectedStructureId) {
      ctx.strokeStyle = def.accent;
      ctx.lineWidth = 3 * camera.zoom;
      ctx.strokeRect(sx - 3 * camera.zoom, sy - 3 * camera.zoom, sw + 6 * camera.zoom, sh + 6 * camera.zoom);
    }

    ctx.restore();
  }
}

function renderTimberYard(ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, zoom: number) {
  // Weathered wood platform
  ctx.fillStyle = '#3e2723';
  ctx.fillRect(sx, sy + sh * 0.6, sw, sh * 0.4);

  // Stacked logs with amber end-grain
  const logCount = 3;
  for (let i = 0; i < logCount; i++) {
    const logY = sy + sh * 0.4 + i * (sh * 0.15);
    ctx.fillStyle = '#5d4037';
    ctx.fillRect(sx + sw * 0.2, logY, sw * 0.6, sh * 0.12);

    // Amber end-grain rings
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 1 * zoom;
    ctx.beginPath();
    ctx.arc(sx + sw * 0.5, logY + sh * 0.06, 4 * zoom, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sawbuck
  ctx.strokeStyle = '#795548';
  ctx.lineWidth = 2 * zoom;
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.1, sy + sh * 0.8);
  ctx.lineTo(sx + sw * 0.2, sy + sh * 0.5);
  ctx.lineTo(sx + sw * 0.3, sy + sh * 0.8);
  ctx.stroke();

  // Axe
  ctx.strokeStyle = '#78909c';
  ctx.lineWidth = 2 * zoom;
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.75, sy + sh * 0.9);
  ctx.lineTo(sx + sw * 0.75, sy + sh * 0.6);
  ctx.stroke();

  ctx.fillStyle = '#90a4ae';
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.75, sy + sh * 0.6);
  ctx.lineTo(sx + sw * 0.85, sy + sh * 0.5);
  ctx.lineTo(sx + sw * 0.75, sy + sh * 0.55);
  ctx.fill();
}

function renderSoulHearth(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  zoom: number,
  lit: boolean,
  fxTime: number
) {
  // Stone ring altar
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4 * zoom;
  ctx.beginPath();
  ctx.arc(sx + sw / 2, sy + sh / 2, sw * 0.4, 0, Math.PI * 2);
  ctx.stroke();

  // Wrought-iron brazier
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.3, sy + sh * 0.6);
  ctx.lineTo(sx + sw * 0.35, sy + sh * 0.4);
  ctx.lineTo(sx + sw * 0.65, sy + sh * 0.4);
  ctx.lineTo(sx + sw * 0.7, sy + sh * 0.6);
  ctx.closePath();
  ctx.fill();

  if (lit) {
    // Animated layered flames
    const flicker = Math.sin(fxTime * 0.15) * 0.15 + 1;

    // Amber base flame
    ctx.fillStyle = `rgba(245, 166, 35, ${0.8 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.5, sy + sh * 0.25);
    ctx.lineTo(sx + sw * 0.4, sy + sh * 0.4);
    ctx.lineTo(sx + sw * 0.6, sy + sh * 0.4);
    ctx.closePath();
    ctx.fill();

    // Spectral cyan tip
    ctx.fillStyle = `rgba(56, 242, 216, ${0.6 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.5, sy + sh * 0.15);
    ctx.lineTo(sx + sw * 0.45, sy + sh * 0.3);
    ctx.lineTo(sx + sw * 0.55, sy + sh * 0.3);
    ctx.closePath();
    ctx.fill();

    // Ground glow
    ctx.save();
    ctx.globalAlpha = 0.3 * flicker;
    const gradient = ctx.createRadialGradient(sx + sw / 2, sy + sh / 2, 0, sx + sw / 2, sy + sh / 2, sw);
    gradient.addColorStop(0, '#f5a623');
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(sx - sw * 0.5, sy - sh * 0.5, sw * 2, sh * 2);
    ctx.restore();
  }
}

function renderCryptQuarters(ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, zoom: number) {
  // Stone walls
  ctx.fillStyle = '#334155';
  ctx.fillRect(sx, sy + sh * 0.4, sw, sh * 0.6);

  // Pitched slate-blue gothic roof
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(sx + sw / 2, sy + sh * 0.1);
  ctx.lineTo(sx, sy + sh * 0.4);
  ctx.lineTo(sx + sw, sy + sh * 0.4);
  ctx.closePath();
  ctx.fill();

  // Pointed arched doorway
  ctx.fillStyle = '#1e293b';
  const doorW = sw * 0.3;
  const doorH = sh * 0.4;
  const doorX = sx + sw * 0.35;
  const doorY = sy + sh * 0.6;
  ctx.fillRect(doorX, doorY, doorW, doorH);

  ctx.beginPath();
  ctx.arc(doorX + doorW / 2, doorY, doorW / 2, Math.PI, 0);
  ctx.fill();

  // Glowing amber mullioned windows
  const windowCount = 2;
  for (let i = 0; i < windowCount; i++) {
    const winX = sx + sw * (0.1 + i * 0.5);
    const winY = sy + sh * 0.5;
    const winW = sw * 0.15;
    const winH = sh * 0.2;

    ctx.fillStyle = '#f5a623';
    ctx.fillRect(winX, winY, winW, winH);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1 * zoom;
    ctx.strokeRect(winX, winY, winW, winH);
    ctx.beginPath();
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.stroke();
  }

  // Chimney
  ctx.fillStyle = '#475569';
  ctx.fillRect(sx + sw * 0.75, sy + sh * 0.15, sw * 0.15, sh * 0.25);
}

function renderAlchemistLab(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  zoom: number,
  fxTime: number
) {
  // Stone foundation
  ctx.fillStyle = '#334155';
  ctx.fillRect(sx, sy + sh * 0.5, sw, sh * 0.5);

  // Domed teal glass conservatory roof with ribs
  ctx.fillStyle = 'rgba(94, 234, 212, 0.4)';
  ctx.beginPath();
  ctx.ellipse(sx + sw / 2, sy + sh * 0.4, sw * 0.45, sh * 0.3, 0, Math.PI, 0, true);
  ctx.fill();

  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 2 * zoom;
  ctx.beginPath();
  ctx.ellipse(sx + sw / 2, sy + sh * 0.4, sw * 0.45, sh * 0.3, 0, Math.PI, 0, true);
  ctx.stroke();

  // Glass ribs
  for (let i = 0; i < 3; i++) {
    const angle = Math.PI * (0.25 + i * 0.25);
    const x1 = sx + sw / 2 + Math.cos(angle) * sw * 0.45;
    const y1 = sy + sh * 0.4 - Math.sin(angle) * sh * 0.3;
    ctx.beginPath();
    ctx.moveTo(sx + sw / 2, sy + sh * 0.1);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Glowing cyan bubbling alembics/vials
  const bubble = Math.sin(fxTime * 0.2) * 0.2 + 1;
  const vials = [
    { x: 0.3, y: 0.65, r: 0.08 },
    { x: 0.5, y: 0.7, r: 0.1 },
    { x: 0.7, y: 0.6, r: 0.07 },
  ];

  for (const v of vials) {
    ctx.fillStyle = `rgba(56, 242, 216, ${0.7 * bubble})`;
    ctx.beginPath();
    ctx.arc(sx + sw * v.x, sy + sh * v.y, sw * v.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#38f2d8';
    ctx.lineWidth = 1 * zoom;
    ctx.stroke();
  }
}

function renderWatchtower(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  zoom: number,
  fxTime: number
) {
  // Tall crenellated gothic stone spire
  ctx.fillStyle = '#475569';
  ctx.fillRect(sx + sw * 0.25, sy + sh * 0.2, sw * 0.5, sh * 0.8);

  // Crenellations
  const crenCount = 3;
  for (let i = 0; i < crenCount; i++) {
    const crenX = sx + sw * (0.3 + i * 0.15);
    ctx.fillRect(crenX, sy + sh * 0.15, sw * 0.1, sh * 0.08);
  }

  // Rotating amber lantern beam cone
  const angle = fxTime * 0.1;
  ctx.save();
  ctx.globalAlpha = 0.4;
  ctx.translate(sx + sw / 2, sy + sh * 0.25);
  ctx.rotate(angle);

  ctx.fillStyle = '#f5a623';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(sw * 1.5, -sh * 0.3);
  ctx.lineTo(sw * 1.5, sh * 0.3);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Lantern
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(sx + sw / 2, sy + sh * 0.25, sw * 0.15, 0, Math.PI * 2);
  ctx.fill();
}

function renderMushroomFarm(ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, zoom: number) {
  // Dark soil beds
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(sx, sy + sh * 0.5, sw, sh * 0.5);

  // Wooden stakes
  const stakes = [
    { x: 0.2, y: 0.4 },
    { x: 0.5, y: 0.35 },
    { x: 0.8, y: 0.42 },
  ];

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2 * zoom;
  for (const s of stakes) {
    ctx.beginPath();
    ctx.moveTo(sx + sw * s.x, sy + sh * s.y);
    ctx.lineTo(sx + sw * s.x, sy + sh * 0.95);
    ctx.stroke();
  }

  // Glowing bioluminescent cyan/emerald fungal caps
  const fungi = [
    { x: 0.25, y: 0.65, r: 0.08, color: '#38f2d8' },
    { x: 0.4, y: 0.7, r: 0.06, color: '#34d399' },
    { x: 0.52, y: 0.62, r: 0.07, color: '#5eead4' },
    { x: 0.68, y: 0.68, r: 0.05, color: '#38f2d8' },
    { x: 0.78, y: 0.72, r: 0.09, color: '#34d399' },
  ];

  for (const f of fungi) {
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(sx + sw * f.x, sy + sh * f.y, sw * f.r, 0, Math.PI * 2);
    ctx.fill();

    // Glow
    ctx.globalAlpha = 0.3;
    const gradient = ctx.createRadialGradient(
      sx + sw * f.x,
      sy + sh * f.y,
      0,
      sx + sw * f.x,
      sy + sh * f.y,
      sw * f.r * 2
    );
    gradient.addColorStop(0, f.color);
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(sx + sw * f.x, sy + sh * f.y, sw * f.r * 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function renderColonists(
  ctx: CanvasRenderingContext2D,
  sim: ColonyState,
  camera: Camera,
  canvas: HTMLCanvasElement,
  selectedColonistId: number | null,
  fxTime: number,
  alpha: number
) {
  for (const c of sim.world.colonists) {
    // Lerped position
    const lerpX = c.prevPos.x + (c.pos.x - c.prevPos.x) * alpha;
    const lerpY = c.prevPos.y + (c.pos.y - c.prevPos.y) * alpha;

    // Walk bob
    const bob = Math.sin(fxTime * 8 + c.id * 2.5) * 1.6;

    const wx = (lerpX + 0.5) * TILE_SIZE;
    const wy = (lerpY + 0.5) * TILE_SIZE + bob;

    const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
    const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;

    // Hooded cloak silhouette
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(sx, sy, 12 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();

    // Role color accent
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(sx, sy - 8 * camera.zoom, 6 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();

    // Work progress arc
    if (c.progress > 0 && c.state !== 'idle' && c.state !== 'walking') {
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2 * camera.zoom;
      ctx.beginPath();
      ctx.arc(sx, sy, 16 * camera.zoom, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c.progress);
      ctx.stroke();
    }

    // Selection halo
    if (c.id === selectedColonistId) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2 * camera.zoom;
      ctx.beginPath();
      ctx.arc(sx, sy, 18 * camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Floating name/activity pill
    const labelText = c.taskLabel ? `${c.name} · ${c.taskLabel}` : c.name;
    const labelY = sy - 24 * camera.zoom - (c.id % 3) * 8 * camera.zoom; // Offset by id to avoid collisions

    ctx.font = `${10 * camera.zoom}px monospace`;
    const metrics = ctx.measureText(labelText);
    const labelW = metrics.width + 8 * camera.zoom;
    const labelH = 16 * camera.zoom;
    const labelX = sx - labelW / 2;

    ctx.fillStyle = 'rgba(15, 20, 32, 0.9)';
    ctx.fillRect(labelX, labelY - labelH / 2, labelW, labelH);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.strokeRect(labelX, labelY - labelH / 2, labelW, labelH);

    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, sx, labelY);
  }
}

function renderAtmosphereFx(
  ctx: CanvasRenderingContext2D,
  sim: ColonyState,
  fx: FxPopup[],
  camera: Camera,
  canvas: HTMLCanvasElement,
  fxTime: number
) {
  // Floating resource popups
  for (const popup of fx) {
    const lifeRatio = popup.ttl / popup.maxTtl;
    const driftY = (1 - lifeRatio) * 20;

    const wx = (popup.x + 0.5) * TILE_SIZE;
    const wy = (popup.y + 0.5) * TILE_SIZE - driftY;

    const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
    const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;

    ctx.save();
    ctx.globalAlpha = lifeRatio;
    ctx.fillStyle = popup.color;
    ctx.font = `bold ${12 * camera.zoom}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Outline
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3 * camera.zoom;
    ctx.strokeText(popup.text, sx, sy);

    ctx.fillText(popup.text, sx, sy);
    ctx.restore();
  }

  // Rising ember particles around lit Soul Hearths
  const hearths = sim.world.structures.filter((s) => s.type === 'soul_hearth' && s.lit);
  for (const hearth of hearths) {
    const hx = (hearth.fp.x + hearth.fp.w / 2) * TILE_SIZE;
    const hy = (hearth.fp.y + hearth.fp.h / 2) * TILE_SIZE;

    for (let i = 0; i < 5; i++) {
      const t = (fxTime * 0.05 + i * 0.3) % 1;
      const ex = hx + (Math.sin(fxTime * 0.1 + i) * 10);
      const ey = hy - t * 60;

      const sx = (ex - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
      const sy = (ey - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;

      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.6;
      ctx.fillStyle = '#f5a623';
      ctx.beginPath();
      ctx.arc(sx, sy, 2 * camera.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Season tint
  const season = SEASONS[sim.world.seasonIndex];
  if (season) {
    ctx.save();
    ctx.globalAlpha = season.tintAlpha;
    ctx.fillStyle = season.tint;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  // Night darkness overlay with torchlight cutouts
  const tod = sim.tod;
  if (tod > 0.65 || tod < 0.15) {
    // Create offscreen lighting canvas
    const lightCanvas = document.createElement('canvas');
    lightCanvas.width = canvas.width;
    lightCanvas.height = canvas.height;
    const lightCtx = lightCanvas.getContext('2d')!;

    // Fill with black (darkness)
    lightCtx.fillStyle = '#000';
    lightCtx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

    // Cut out radial light around Soul Hearths and Watchtowers
    lightCtx.globalCompositeOperation = 'destination-out';

    for (const s of sim.world.structures) {
      if ((s.type === 'soul_hearth' && s.lit) || s.type === 'watchtower') {
        const wx = (s.fp.x + s.fp.w / 2) * TILE_SIZE;
        const wy = (s.fp.y + s.fp.h / 2) * TILE_SIZE;

        const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
        const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;

        const radius = s.type === 'soul_hearth' ? 120 * camera.zoom : 180 * camera.zoom;

        const gradient = lightCtx.createRadialGradient(sx, sy, 0, sx, sy, radius);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.6, 'rgba(255, 255, 255, 0.5)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

        lightCtx.fillStyle = gradient;
        lightCtx.beginPath();
        lightCtx.arc(sx, sy, radius, 0, Math.PI * 2);
        lightCtx.fill();
      }
    }

    // Composite the lighting canvas onto main canvas
    ctx.save();
    const nightness = tod > 0.65 ? (tod - 0.65) / 0.35 : (0.15 - tod) / 0.15;
    ctx.globalAlpha = nightness * 0.6;
    ctx.drawImage(lightCanvas, 0, 0);
    ctx.restore();
  }
}

export function renderColony(opts: ColonyRenderOpts): void {
  const {
    canvas,
    sim,
    fx,
    camera,
    hoverTile,
    selectedBuild,
    selectedColonistId,
    selectedStructureId,
    fxTime,
    alpha,
  } = opts;

  const ctx = canvas.getContext('2d')!;

  // Clear
  ctx.fillStyle = '#0a0d14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Calculate world-to-screen transform
  const offsetX = (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE;
  const offsetY = (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE;

  ctx.save();
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-offsetX, -offsetY);

  // Layer 1: Terrain (offscreen-cached)
  const terrainCanvas = buildTerrainCache(sim);
  ctx.drawImage(terrainCanvas, 0, 0);

  ctx.restore();

  // Layer 2: Shadows
  renderShadows(ctx, sim, camera, canvas);

  // Layer 3: Buildings
  renderBuildings(ctx, sim, camera, canvas, selectedStructureId, fxTime);

  // Placement ghost
  if (hoverTile && selectedBuild) {
    renderPlacementGhost(ctx, sim, camera, canvas, hoverTile, selectedBuild);
  }

  // Layer 4: Colonists
  renderColonists(ctx, sim, camera, canvas, selectedColonistId, fxTime, alpha);

  // Layer 5: Atmosphere & FX
  renderAtmosphereFx(ctx, sim, fx, camera, canvas, fxTime);
}
