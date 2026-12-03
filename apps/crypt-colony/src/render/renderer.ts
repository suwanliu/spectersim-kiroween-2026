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
        // Deep nocturnal forest-slate with moss tufts and stone pebbles
        const baseColor = r > 0.5 ? '#172228' : '#1b2930';
        ctx.fillStyle = baseColor;
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Lighter moss tufts
        const tufts = 3 + Math.floor(r * 4);
        for (let i = 0; i < tufts; i++) {
          const tr = seededRandom(hash + i * 123);
          const tuftX = tx + tr * TILE_SIZE;
          const tuftY = ty + seededRandom(hash + i * 456) * TILE_SIZE;
          ctx.fillStyle = '#263c3e';
          ctx.fillRect(tuftX, tuftY, 2 + Math.floor(tr * 2), 2);
        }

        // Tiny stone pebbles
        const pebbles = Math.floor(r * 2);
        for (let i = 0; i < pebbles; i++) {
          const pr = seededRandom(hash + i * 789);
          ctx.fillStyle = 'rgba(100, 116, 139, 0.4)';
          ctx.fillRect(
            tx + pr * TILE_SIZE,
            ty + seededRandom(hash + i * 234) * TILE_SIZE,
            1,
            1
          );
        }
      } else if (tile === 'cobble') {
        // Carved courtyard stone with mortar lines and highlight edges
        ctx.fillStyle = '#242c3c';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Mortar lines (darker)
        ctx.strokeStyle = '#161b26';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx, ty + TILE_SIZE / 2);
        ctx.lineTo(tx + TILE_SIZE, ty + TILE_SIZE / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx + TILE_SIZE / 2, ty);
        ctx.lineTo(tx + TILE_SIZE / 2, ty + TILE_SIZE);
        ctx.stroke();

        // Highlight edges (lighter)
        ctx.strokeStyle = '#313b50';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(tx + 1, ty + 1);
        ctx.lineTo(tx + TILE_SIZE - 1, ty + 1);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx + 1, ty + 1);
        ctx.lineTo(tx + 1, ty + TILE_SIZE - 1);
        ctx.stroke();
      } else if (tile === 'crypt') {
        // Weathered blue-slate with carved tile seams
        ctx.fillStyle = '#1e2433';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Tile seams
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Stone grain
        for (let i = 0; i < 6; i++) {
          const gr = seededRandom(hash + i * 234);
          ctx.fillStyle = `rgba(255, 255, 255, ${0.03 + gr * 0.04})`;
          ctx.fillRect(
            tx + gr * TILE_SIZE,
            ty + seededRandom(hash + i * 567) * TILE_SIZE,
            1 + Math.floor(gr * 2),
            1
          );
        }
      } else if (tile === 'water') {
        // Midnight teal with soft cyan specular ripples
        ctx.fillStyle = '#102a38';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Cyan specular ripples
        const ripples = 2 + Math.floor(r * 3);
        for (let i = 0; i < ripples; i++) {
          const rr = seededRandom(hash + i * 345);
          ctx.fillStyle = 'rgba(56, 242, 216, 0.2)';
          ctx.beginPath();
          ctx.arc(tx + rr * TILE_SIZE, ty + seededRandom(hash + i * 678) * TILE_SIZE, 3 + rr * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (tile === 'fog') {
        // Misty dark edge with pale mist wisps
        ctx.fillStyle = '#0d121c';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Pale mist wisps
        const swirls = 2 + Math.floor(r * 4);
        for (let i = 0; i < swirls; i++) {
          const sr = seededRandom(hash + i * 901);
          ctx.fillStyle = `rgba(148, 163, 184, ${0.05 + sr * 0.06})`;
          ctx.beginPath();
          ctx.arc(
            tx + sr * TILE_SIZE,
            ty + seededRandom(hash + i * 234) * TILE_SIZE,
            4 + sr * 5,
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
  // Warm ambient glow pool
  ctx.save();
  ctx.globalAlpha = 0.15;
  const gradient = ctx.createRadialGradient(sx + sw / 2, sy + sh / 2, 0, sx + sw / 2, sy + sh / 2, sw * 1.2);
  gradient.addColorStop(0, '#f5a623');
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(sx - sw * 0.2, sy - sh * 0.2, sw * 1.4, sh * 1.4);
  ctx.restore();

  // Weathered wood platform
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(sx, sy + sh * 0.6, sw, sh * 0.4);

  // Platform planks
  ctx.strokeStyle = '#3e2723';
  ctx.lineWidth = 1 * zoom;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(sx, sy + sh * (0.6 + i * 0.1));
    ctx.lineTo(sx + sw, sy + sh * (0.6 + i * 0.1));
    ctx.stroke();
  }

  // Stacked logs with bright amber end-grain
  const logCount = 3;
  for (let i = 0; i < logCount; i++) {
    const logY = sy + sh * 0.35 + i * (sh * 0.16);
    ctx.fillStyle = '#9a6b3e';
    ctx.fillRect(sx + sw * 0.15, logY, sw * 0.7, sh * 0.14);

    // Bright cut ends
    ctx.fillStyle = '#c4905c';
    ctx.fillRect(sx + sw * 0.15, logY, sw * 0.08, sh * 0.14);
    ctx.fillRect(sx + sw * 0.77, logY, sw * 0.08, sh * 0.14);

    // Amber end-grain rings
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 1.5 * zoom;
    ctx.beginPath();
    ctx.arc(sx + sw * 0.19, logY + sh * 0.07, 5 * zoom, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx + sw * 0.81, logY + sh * 0.07, 5 * zoom, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sawbuck
  ctx.strokeStyle = '#795548';
  ctx.lineWidth = 2.5 * zoom;
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.1, sy + sh * 0.8);
  ctx.lineTo(sx + sw * 0.2, sy + sh * 0.5);
  ctx.lineTo(sx + sw * 0.3, sy + sh * 0.8);
  ctx.stroke();

  // Axe with bright steel head
  ctx.strokeStyle = '#90a4ae';
  ctx.lineWidth = 2.5 * zoom;
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.75, sy + sh * 0.9);
  ctx.lineTo(sx + sw * 0.75, sy + sh * 0.6);
  ctx.stroke();

  ctx.fillStyle = '#b0bec5';
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.75, sy + sh * 0.6);
  ctx.lineTo(sx + sw * 0.88, sy + sh * 0.48);
  ctx.lineTo(sx + sw * 0.75, sy + sh * 0.54);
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
  // Stone ring altar with masonry detail
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.arc(sx + sw / 2, sy + sh / 2, sw * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3 * zoom;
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

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5 * zoom;
  ctx.stroke();

  if (lit) {
    // Animated layered flames
    const flicker = Math.sin(fxTime * 0.15) * 0.2 + 1;

    // Wide warm glow pool
    ctx.save();
    ctx.globalAlpha = 0.35 * flicker;
    const gradient = ctx.createRadialGradient(sx + sw / 2, sy + sh / 2, 0, sx + sw / 2, sy + sh / 2, sw * 1.8);
    gradient.addColorStop(0, '#f5a623');
    gradient.addColorStop(0.5, 'rgba(245, 166, 35, 0.3)');
    gradient.addColorStop(1, 'transparent');
    ctx.fillStyle = gradient;
    ctx.fillRect(sx - sw * 0.8, sy - sh * 0.8, sw * 2.6, sh * 2.6);
    ctx.restore();

    // Bright amber base flame
    ctx.fillStyle = `rgba(245, 166, 35, ${0.9 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.5, sy + sh * 0.22);
    ctx.lineTo(sx + sw * 0.38, sy + sh * 0.4);
    ctx.lineTo(sx + sw * 0.62, sy + sh * 0.4);
    ctx.closePath();
    ctx.fill();

    // Mid layer - orange
    ctx.fillStyle = `rgba(251, 146, 60, ${0.8 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.5, sy + sh * 0.18);
    ctx.lineTo(sx + sw * 0.42, sy + sh * 0.35);
    ctx.lineTo(sx + sw * 0.58, sy + sh * 0.35);
    ctx.closePath();
    ctx.fill();

    // Spectral cyan tip
    ctx.fillStyle = `rgba(56, 242, 216, ${0.75 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.5, sy + sh * 0.12);
    ctx.lineTo(sx + sw * 0.45, sy + sh * 0.28);
    ctx.lineTo(sx + sw * 0.55, sy + sh * 0.28);
    ctx.closePath();
    ctx.fill();

    // Glowing coals
    ctx.fillStyle = 'rgba(220, 38, 38, 0.8)';
    ctx.fillRect(sx + sw * 0.38, sy + sh * 0.4, sw * 0.24, sh * 0.08);
  }
}

function renderCryptQuarters(ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, zoom: number) {
  // Warm ambient glow pool
  ctx.save();
  ctx.globalAlpha = 0.18;
  const gradient = ctx.createRadialGradient(sx + sw / 2, sy + sh * 0.7, 0, sx + sw / 2, sy + sh * 0.7, sw * 1.3);
  gradient.addColorStop(0, '#fbbf24');
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(sx - sw * 0.3, sy, sw * 1.6, sh * 1.4);
  ctx.restore();

  // Stone walls with masonry lines
  ctx.fillStyle = '#334155';
  ctx.fillRect(sx, sy + sh * 0.4, sw, sh * 0.6);

  // Masonry blocks
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1 * zoom;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(sx, sy + sh * (0.5 + i * 0.15));
    ctx.lineTo(sx + sw, sy + sh * (0.5 + i * 0.15));
    ctx.stroke();
  }

  // Pitched slate-blue gothic roof with ridge highlight
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.moveTo(sx + sw / 2, sy + sh * 0.1);
  ctx.lineTo(sx, sy + sh * 0.4);
  ctx.lineTo(sx + sw, sy + sh * 0.4);
  ctx.closePath();
  ctx.fill();

  // Ridge highlight
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2 * zoom;
  ctx.beginPath();
  ctx.moveTo(sx + sw / 2, sy + sh * 0.1);
  ctx.lineTo(sx, sy + sh * 0.4);
  ctx.stroke();

  // Pointed arched doorway
  ctx.fillStyle = '#0f172a';
  const doorW = sw * 0.3;
  const doorH = sh * 0.4;
  const doorX = sx + sw * 0.35;
  const doorY = sy + sh * 0.6;
  ctx.fillRect(doorX, doorY, doorW, doorH);

  ctx.beginPath();
  ctx.arc(doorX + doorW / 2, doorY, doorW / 2, Math.PI, 0);
  ctx.fill();

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.5 * zoom;
  ctx.strokeRect(doorX, doorY, doorW, doorH);
  ctx.beginPath();
  ctx.arc(doorX + doorW / 2, doorY, doorW / 2, Math.PI, 0);
  ctx.stroke();

  // Bright glowing amber mullioned windows
  const windowCount = 2;
  for (let i = 0; i < windowCount; i++) {
    const winX = sx + sw * (0.1 + i * 0.5);
    const winY = sy + sh * 0.5;
    const winW = sw * 0.18;
    const winH = sh * 0.24;

    // Glow
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(winX - 2 * zoom, winY - 2 * zoom, winW + 4 * zoom, winH + 4 * zoom);
    ctx.restore();

    // Window
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(winX, winY, winW, winH);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5 * zoom;
    ctx.strokeRect(winX, winY, winW, winH);
    ctx.beginPath();
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(winX, winY + winH / 2);
    ctx.lineTo(winX + winW, winY + winH / 2);
    ctx.stroke();
  }

  // Chimney with smoke
  ctx.fillStyle = '#475569';
  ctx.fillRect(sx + sw * 0.75, sy + sh * 0.15, sw * 0.15, sh * 0.25);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1 * zoom;
  ctx.strokeRect(sx + sw * 0.75, sy + sh * 0.15, sw * 0.15, sh * 0.25);

  // Smoke wisps
  ctx.save();
  ctx.globalAlpha = 0.3;
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(sx + sw * (0.825 + i * 0.03), sy + sh * (0.08 - i * 0.05), (3 + i * 2) * zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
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
  // Warm cyan glow pool
  ctx.save();
  ctx.globalAlpha = 0.22;
  const gradient = ctx.createRadialGradient(sx + sw / 2, sy + sh * 0.6, 0, sx + sw / 2, sy + sh * 0.6, sw * 1.4);
  gradient.addColorStop(0, '#38f2d8');
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(sx - sw * 0.4, sy, sw * 1.8, sh * 1.6);
  ctx.restore();

  // Stone foundation with masonry
  ctx.fillStyle = '#334155';
  ctx.fillRect(sx, sy + sh * 0.5, sw, sh * 0.5);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1 * zoom;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(sx, sy + sh * (0.6 + i * 0.2));
    ctx.lineTo(sx + sw, sy + sh * (0.6 + i * 0.2));
    ctx.stroke();
  }

  // Luminous teal-cyan glass dome
  ctx.fillStyle = 'rgba(30, 78, 95, 0.7)';
  ctx.beginPath();
  ctx.ellipse(sx + sw / 2, sy + sh * 0.4, sw * 0.45, sh * 0.32, 0, Math.PI, 0, true);
  ctx.fill();

  // Bright cyan dome ribs
  ctx.strokeStyle = '#38f2d8';
  ctx.lineWidth = 2.5 * zoom;
  ctx.beginPath();
  ctx.ellipse(sx + sw / 2, sy + sh * 0.4, sw * 0.45, sh * 0.32, 0, Math.PI, 0, true);
  ctx.stroke();

  // Glass ribs
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI * (0.2 + i * 0.2);
    const x1 = sx + sw / 2 + Math.cos(angle) * sw * 0.45;
    const y1 = sy + sh * 0.4 - Math.sin(angle) * sh * 0.32;
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.5 * zoom;
    ctx.beginPath();
    ctx.moveTo(sx + sw / 2, sy + sh * 0.08);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // Bright glowing cyan bubbling alembics/vials
  const bubble = Math.sin(fxTime * 0.2) * 0.25 + 1;
  const vials = [
    { x: 0.28, y: 0.65, r: 0.08 },
    { x: 0.5, y: 0.72, r: 0.11 },
    { x: 0.72, y: 0.6, r: 0.075 },
  ];

  for (const v of vials) {
    // Glow
    ctx.save();
    ctx.globalAlpha = 0.5 * bubble;
    const vialGrad = ctx.createRadialGradient(
      sx + sw * v.x,
      sy + sh * v.y,
      0,
      sx + sw * v.x,
      sy + sh * v.y,
      sw * v.r * 2
    );
    vialGrad.addColorStop(0, '#38f2d8');
    vialGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = vialGrad;
    ctx.beginPath();
    ctx.arc(sx + sw * v.x, sy + sh * v.y, sw * v.r * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Vial
    ctx.fillStyle = `rgba(56, 242, 216, ${0.8 * bubble})`;
    ctx.beginPath();
    ctx.arc(sx + sw * v.x, sy + sh * v.y, sw * v.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.5 * zoom;
    ctx.stroke();
  }

  // Brass pipes
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2 * zoom;
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.2, sy + sh * 0.8);
  ctx.lineTo(sx + sw * 0.35, sy + sh * 0.65);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.8, sy + sh * 0.75);
  ctx.lineTo(sx + sw * 0.65, sy + sh * 0.6);
  ctx.stroke();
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
  // Tall crenellated gothic stone spire with masonry
  ctx.fillStyle = '#475569';
  ctx.fillRect(sx + sw * 0.25, sy + sh * 0.2, sw * 0.5, sh * 0.8);

  // Masonry lines
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1 * zoom;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(sx + sw * 0.25, sy + sh * (0.3 + i * 0.15));
    ctx.lineTo(sx + sw * 0.75, sy + sh * (0.3 + i * 0.15));
    ctx.stroke();
  }

  // Highlight edges
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.5 * zoom;
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.25, sy + sh * 0.2);
  ctx.lineTo(sx + sw * 0.25, sy + sh);
  ctx.stroke();

  // Crenellations
  const crenCount = 3;
  for (let i = 0; i < crenCount; i++) {
    const crenX = sx + sw * (0.3 + i * 0.15);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(crenX, sy + sh * 0.15, sw * 0.1, sh * 0.08);

    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1 * zoom;
    ctx.strokeRect(crenX, sy + sh * 0.15, sw * 0.1, sh * 0.08);
  }

  // Bright amber lantern at top
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(sx + sw / 2, sy + sh * 0.25, sw * 0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2 * zoom;
  ctx.stroke();
  ctx.restore();

  // Rotating amber lantern beam cone
  const angle = fxTime * 0.1;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.translate(sx + sw / 2, sy + sh * 0.25);
  ctx.rotate(angle);

  ctx.fillStyle = '#f5a623';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(sw * 2.2, -sh * 0.4);
  ctx.lineTo(sw * 2.2, sh * 0.4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Ground glow pool
  ctx.save();
  ctx.globalAlpha = 0.2;
  const gradient = ctx.createRadialGradient(sx + sw / 2, sy + sh, 0, sx + sw / 2, sy + sh, sw * 1.5);
  gradient.addColorStop(0, '#fbbf24');
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(sx - sw * 0.5, sy + sh * 0.5, sw * 2, sh);
  ctx.restore();
}

function renderMushroomFarm(ctx: CanvasRenderingContext2D, sx: number, sy: number, sw: number, sh: number, zoom: number) {
  // Warm bioluminescent glow pool
  ctx.save();
  ctx.globalAlpha = 0.18;
  const gradient = ctx.createRadialGradient(sx + sw / 2, sy + sh * 0.7, 0, sx + sw / 2, sy + sh * 0.7, sw * 1.4);
  gradient.addColorStop(0, '#38f2d8');
  gradient.addColorStop(0.5, '#34d399');
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(sx - sw * 0.4, sy + sh * 0.2, sw * 1.8, sh * 1.2);
  ctx.restore();

  // Rich dark soil beds
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(sx, sy + sh * 0.5, sw, sh * 0.5);

  // Soil texture
  ctx.fillStyle = '#292524';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(sx + (i % 3) * (sw / 3), sy + sh * (0.52 + Math.floor(i / 3) * 0.15), sw / 3 - 2 * zoom, sh * 0.12);
  }

  // Wooden fence posts
  const stakes = [
    { x: 0.15, y: 0.35 },
    { x: 0.4, y: 0.32 },
    { x: 0.65, y: 0.38 },
    { x: 0.85, y: 0.4 },
  ];

  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.5 * zoom;
  for (const s of stakes) {
    ctx.beginPath();
    ctx.moveTo(sx + sw * s.x, sy + sh * s.y);
    ctx.lineTo(sx + sw * s.x, sy + sh * 0.95);
    ctx.stroke();
  }

  // Clearly glowing bioluminescent cyan & amber mushroom caps
  const fungi = [
    { x: 0.22, y: 0.62, r: 0.09, color: '#38f2d8' },
    { x: 0.38, y: 0.68, r: 0.07, color: '#fbbf24' },
    { x: 0.5, y: 0.6, r: 0.08, color: '#5eead4' },
    { x: 0.62, y: 0.72, r: 0.06, color: '#38f2d8' },
    { x: 0.75, y: 0.65, r: 0.075, color: '#34d399' },
    { x: 0.85, y: 0.7, r: 0.095, color: '#fbbf24' },
  ];

  for (const f of fungi) {
    // Strong glow
    ctx.save();
    ctx.globalAlpha = 0.5;
    const fungiGrad = ctx.createRadialGradient(
      sx + sw * f.x,
      sy + sh * f.y,
      0,
      sx + sw * f.x,
      sy + sh * f.y,
      sw * f.r * 2.5
    );
    fungiGrad.addColorStop(0, f.color);
    fungiGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = fungiGrad;
    ctx.beginPath();
    ctx.arc(sx + sw * f.x, sy + sh * f.y, sw * f.r * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cap
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(sx + sw * f.x, sy + sh * f.y, sw * f.r, 0, Math.PI * 2);
    ctx.fill();

    // Cap rim highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 1.5 * zoom;
    ctx.beginPath();
    ctx.arc(sx + sw * f.x, sy + sh * f.y, sw * f.r * 0.7, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // Stem
    ctx.fillStyle = '#a8a29e';
    ctx.fillRect(sx + sw * f.x - sw * 0.015, sy + sh * f.y, sw * 0.03, sh * 0.08);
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

    // Bright rim-lit hooded cloak silhouette
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(sx, sy, 9 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();

    // Rim light
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.5 * camera.zoom;
    ctx.beginPath();
    ctx.arc(sx, sy, 9 * camera.zoom, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();

    // Pale head/hood highlight
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(sx, sy - 4 * camera.zoom, 4 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();

    // Role color accent dot (tool/lantern)
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(sx + 6 * camera.zoom, sy + 2 * camera.zoom, 3 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();

    // Glow around tool
    ctx.globalAlpha = 0.4;
    const toolGrad = ctx.createRadialGradient(
      sx + 6 * camera.zoom,
      sy + 2 * camera.zoom,
      0,
      sx + 6 * camera.zoom,
      sy + 2 * camera.zoom,
      8 * camera.zoom
    );
    toolGrad.addColorStop(0, c.color);
    toolGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = toolGrad;
    ctx.beginPath();
    ctx.arc(sx + 6 * camera.zoom, sy + 2 * camera.zoom, 8 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Work progress arc
    if (c.progress > 0 && c.state !== 'idle' && c.state !== 'walking') {
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2.5 * camera.zoom;
      ctx.beginPath();
      ctx.arc(sx, sy, 14 * camera.zoom, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * c.progress);
      ctx.stroke();
    }

    // Selection halo
    if (c.id === selectedColonistId) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5 * camera.zoom;
      ctx.beginPath();
      ctx.arc(sx, sy, 16 * camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }

    // High-contrast floating name/activity pill
    const labelText = c.taskLabel ? `${c.name} · ${c.taskLabel}` : c.name;
    const labelY = sy - 24 * camera.zoom - (c.id % 3) * 8 * camera.zoom;

    ctx.font = `${10 * camera.zoom}px monospace`;
    const metrics = ctx.measureText(labelText);
    const labelW = metrics.width + 10 * camera.zoom;
    const labelH = 18 * camera.zoom;
    const labelX = sx - labelW / 2;

    // Pill background
    ctx.fillStyle = 'rgba(15, 20, 32, 0.92)';
    ctx.fillRect(labelX, labelY - labelH / 2, labelW, labelH);

    // Colored left accent dot
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(labelX + 6 * camera.zoom, labelY, 3 * camera.zoom, 0, Math.PI * 2);
    ctx.fill();

    // Border
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(labelX, labelY - labelH / 2, labelW, labelH);

    // High-contrast text
    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, sx + 2 * camera.zoom, labelY);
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

  // Time-of-day dependent atmospheric tint
  const tod = sim.tod;
  const isDaytime = tod >= 0.2 && tod <= 0.6;
  const isNight = tod > 0.65 || tod < 0.15;

  // Season tint (light during day, skip at night to preserve darkness)
  if (isDaytime) {
    const season = SEASONS[sim.world.seasonIndex];
    if (season) {
      ctx.save();
      ctx.globalAlpha = 0.06; // Very light during daytime
      ctx.fillStyle = season.tint;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  } else if (isNight) {
    // Night darkness overlay with dramatic torchlight cutouts
    // Create offscreen lighting canvas
    const lightCanvas = document.createElement('canvas');
    lightCanvas.width = canvas.width;
    lightCanvas.height = canvas.height;
    const lightCtx = lightCanvas.getContext('2d')!;

    // Fill with black (darkness)
    lightCtx.fillStyle = '#000';
    lightCtx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);

    // Cut out vivid warm radial light around Soul Hearths and Watchtowers
    lightCtx.globalCompositeOperation = 'destination-out';

    for (const s of sim.world.structures) {
      if ((s.type === 'soul_hearth' && s.lit) || s.type === 'watchtower') {
        const wx = (s.fp.x + s.fp.w / 2) * TILE_SIZE;
        const wy = (s.fp.y + s.fp.h / 2) * TILE_SIZE;

        const sx = (wx - (camera.x - canvas.width / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;
        const sy = (wy - (camera.y - canvas.height / (2 * camera.zoom * TILE_SIZE)) * TILE_SIZE) * camera.zoom;

        const radius = s.type === 'soul_hearth' ? 140 * camera.zoom : 200 * camera.zoom;

        const gradient = lightCtx.createRadialGradient(sx, sy, 0, sx, sy, radius);
        gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.6)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

        lightCtx.fillStyle = gradient;
        lightCtx.beginPath();
        lightCtx.arc(sx, sy, radius, 0, Math.PI * 2);
        lightCtx.fill();
      }
    }

    // Composite the lighting canvas onto main canvas with dramatic dark vignette
    ctx.save();
    ctx.globalAlpha = 0.58; // Dramatic darkness
    ctx.fillStyle = 'rgba(6, 9, 18, 1)';
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(lightCanvas, 0, 0);
    ctx.restore();
  } else {
    // Dusk/Dawn - apply light season tint
    const season = SEASONS[sim.world.seasonIndex];
    if (season) {
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = season.tint;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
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
