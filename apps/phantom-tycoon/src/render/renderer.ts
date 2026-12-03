/**
 * Phantom Tycoon 5-Layer Canvas 2D Renderer
 * Traced to design-system.md §3 and design.md §5.
 */

import type { TycoonState } from '../sim/world';
import type { FxPopup, Pt } from '@spectersim/sim-core';
import { getAttractionDef } from '../sim/catalog';

// ─── Constants ───────────────────────────────────────────────────────────────

export const TILE_SIZE = 34;

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface TycoonRenderOpts {
  canvas: HTMLCanvasElement;
  sim: TycoonState;
  fx: FxPopup[];
  camera: Camera;
  hoverTile: Pt | null;
  selectedAttraction: string | null;
  selectedEntity: { kind: 'guest' | 'staff' | 'attraction'; id: number } | null;
  fxTime: number;
  alpha: number;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export function screenToTile(canvas: HTMLCanvasElement, camera: Camera, sx: number, sy: number): Pt {
  const rect = canvas.getBoundingClientRect();
  const canvasX = ((sx - rect.left) / rect.width) * canvas.width;
  const canvasY = ((sy - rect.top) / rect.height) * canvas.height;
  
  const worldX = (canvasX / camera.zoom) + camera.x - (canvas.width / camera.zoom / 2);
  const worldY = (canvasY / camera.zoom) + camera.y - (canvas.height / camera.zoom / 2);
  
  const tileX = Math.floor(worldX / TILE_SIZE);
  const tileY = Math.floor(worldY / TILE_SIZE);
  
  return { x: tileX, y: tileY };
}

export function hitTestPlot(sim: TycoonState, tile: Pt): number | null {
  for (const plot of sim.world.plots) {
    if (
      tile.x >= plot.x &&
      tile.x < plot.x + plot.w &&
      tile.y >= plot.y &&
      tile.y < plot.y + plot.h
    ) {
      return plot.id;
    }
  }
  return null;
}

export function hitTestEntity(
  sim: TycoonState,
  camera: Camera,
  canvas: HTMLCanvasElement,
  sx: number,
  sy: number
): { kind: 'guest' | 'staff' | 'attraction'; id: number } | null {
  const tile = screenToTile(canvas, camera, sx, sy);
  
  // Test attractions first
  for (const attraction of sim.world.attractions) {
    if (
      tile.x >= attraction.fp.x &&
      tile.x < attraction.fp.x + attraction.fp.w &&
      tile.y >= attraction.fp.y &&
      tile.y < attraction.fp.y + attraction.fp.h
    ) {
      return { kind: 'attraction', id: attraction.id };
    }
  }
  
  // Test guests
  for (const guest of sim.world.guests) {
    const dx = Math.abs(tile.x - guest.pos.x);
    const dy = Math.abs(tile.y - guest.pos.y);
    if (dx <= 1 && dy <= 1) {
      return { kind: 'guest', id: guest.id };
    }
  }
  
  // Test staff
  for (const staff of sim.world.staff) {
    const dx = Math.abs(tile.x - staff.pos.x);
    const dy = Math.abs(tile.y - staff.pos.y);
    if (dx <= 1 && dy <= 1) {
      return { kind: 'staff', id: staff.id };
    }
  }
  
  return null;
}

// ─── Offscreen Terrain Cache ─────────────────────────────────────────────────

let terrainCache: HTMLCanvasElement | null = null;
let cachedSeed = -1;

function getTerrainCache(sim: TycoonState): HTMLCanvasElement {
  if (terrainCache && cachedSeed === sim.rng.seed) {
    return terrainCache;
  }
  
  const cache = document.createElement('canvas');
  cache.width = sim.grid.w * TILE_SIZE;
  cache.height = sim.grid.h * TILE_SIZE;
  const ctx = cache.getContext('2d')!;
  
  renderTerrainLayer(ctx, sim);
  
  terrainCache = cache;
  cachedSeed = sim.rng.seed;
  
  return cache;
}

// ─── Layer 1: Terrain ────────────────────────────────────────────────────────

function renderTerrainLayer(ctx: CanvasRenderingContext2D, sim: TycoonState): void {
  const { grid } = sim;
  
  // Deep obsidian slate background
  ctx.fillStyle = '#0a0d14';
  ctx.fillRect(0, 0, grid.w * TILE_SIZE, grid.h * TILE_SIZE);
  
  // Procedural tile variations with grain
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < grid.w; x++) {
      const idx = y * grid.w + x;
      const tile = grid.tiles[idx];
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;
      
      // Seeded random variation per tile
      const tileVariation = ((x * 7919 + y * 6547) % 100) / 100;
      
      if (tile === 'moss') {
        // Dark estate turf with subtle green
        const hue = 120 + tileVariation * 20 - 10;
        const lightness = 8 + tileVariation * 3;
        ctx.fillStyle = `hsl(${hue}, 15%, ${lightness}%)`;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (tile === 'cobble') {
        // Cobblestone plaza
        ctx.fillStyle = '#1a1f2e';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
        
        // Cobble stones (2×2 grid per tile)
        ctx.fillStyle = '#252a3a';
        for (let cy = 0; cy < 2; cy++) {
          for (let cx = 0; cx < 2; cx++) {
            const stoneX = px + cx * 16 + 2;
            const stoneY = py + cy * 16 + 2;
            ctx.fillRect(stoneX, stoneY, 12, 12);
          }
        }
      } else if (tile === 'path') {
        // Promenade path (styled by pathTier)
        const tier = sim.world.pathTier;
        if (tier === 'dirt') {
          ctx.fillStyle = '#2a2520';
        } else if (tier === 'cobble') {
          ctx.fillStyle = '#3a3540';
        } else {
          // lantern tier
          ctx.fillStyle = '#3a3540';
        }
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (tile === 'plot') {
        // Buildable plot (darker turf)
        ctx.fillStyle = '#0d1118';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      } else if (tile === 'fog') {
        // Perimeter fog
        ctx.fillStyle = '#08090f';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
      
      // Subtle grain noise
      if (tileVariation > 0.5) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
        ctx.fillRect(px + (tileVariation * 10), py + (tileVariation * 8), 2, 2);
      }
    }
  }
  
  // Wrought-iron perimeter fence
  ctx.strokeStyle = '#1a1f2e';
  ctx.lineWidth = 2;
  ctx.strokeRect(TILE_SIZE, TILE_SIZE, (grid.w - 2) * TILE_SIZE, (grid.h - 2) * TILE_SIZE);
  
  // Corner posts
  const corners = [
    { x: 1, y: 1 },
    { x: grid.w - 2, y: 1 },
    { x: 1, y: grid.h - 2 },
    { x: grid.w - 2, y: grid.h - 2 },
  ];
  
  ctx.fillStyle = '#252a3a';
  for (const corner of corners) {
    const px = corner.x * TILE_SIZE;
    const py = corner.y * TILE_SIZE;
    ctx.fillRect(px - 3, py - 3, 6, 6);
  }
  
  // Grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  
  for (let x = 0; x <= grid.w; x++) {
    ctx.beginPath();
    ctx.moveTo(x * TILE_SIZE, 0);
    ctx.lineTo(x * TILE_SIZE, grid.h * TILE_SIZE);
    ctx.stroke();
  }
  
  for (let y = 0; y <= grid.h; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * TILE_SIZE);
    ctx.lineTo(grid.w * TILE_SIZE, y * TILE_SIZE);
    ctx.stroke();
  }
}

function renderPlotOverlays(ctx: CanvasRenderingContext2D, sim: TycoonState, hoverTile: Pt | null, selectedAttraction: string | null, fxTime: number): void {
  // 8 buildable plot slots with pulsing gilded gold borders
  const pulse = 0.4 + Math.sin(fxTime * 2) * 0.2;
  
  for (const plot of sim.world.plots) {
    const px = plot.x * TILE_SIZE;
    const py = plot.y * TILE_SIZE;
    const pw = plot.w * TILE_SIZE;
    const ph = plot.h * TILE_SIZE;
    
    // Hover highlight
    if (hoverTile && selectedAttraction && plot.structureId === null) {
      if (
        hoverTile.x >= plot.x &&
        hoverTile.x < plot.x + plot.w &&
        hoverTile.y >= plot.y &&
        hoverTile.y < plot.y + plot.h
      ) {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.35)'; // emerald ghost
        ctx.fillRect(px, py, pw, ph);
      }
    }
    
    // Empty plot: gilded gold dashed border with corner brackets
    if (plot.structureId === null) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
      ctx.setLineDash([]);
      
      // Ornate corner brackets
      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse + 0.2})`;
      ctx.lineWidth = 3;
      
      const bracketLen = 12;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(px, py + bracketLen);
      ctx.lineTo(px, py);
      ctx.lineTo(px + bracketLen, py);
      ctx.stroke();
      
      // Top-right
      ctx.beginPath();
      ctx.moveTo(px + pw - bracketLen, py);
      ctx.lineTo(px + pw, py);
      ctx.lineTo(px + pw, py + bracketLen);
      ctx.stroke();
      
      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(px, py + ph - bracketLen);
      ctx.lineTo(px, py + ph);
      ctx.lineTo(px + bracketLen, py + ph);
      ctx.stroke();
      
      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(px + pw - bracketLen, py + ph);
      ctx.lineTo(px + pw, py + ph);
      ctx.lineTo(px + pw, py + ph - bracketLen);
      ctx.stroke();
      
      // Engraved label
      ctx.fillStyle = 'rgba(251, 191, 36, 0.6)';
      ctx.font = '10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(plot.label, px + pw / 2, py + ph / 2 - 6);
      ctx.fillText('BUILD HERE', px + pw / 2, py + ph / 2 + 6);
    }
  }
}

// ─── Layer 2: Shadows ────────────────────────────────────────────────────────

function renderShadowLayer(ctx: CanvasRenderingContext2D, sim: TycoonState, alpha: number): void {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  
  // Manor Gate shadow
  const gx = sim.world.gatePos.x * TILE_SIZE;
  const gy = sim.world.gatePos.y * TILE_SIZE;
  ctx.beginPath();
  ctx.ellipse(gx + 20 + 3, gy + 30 + 4, 25, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  
  // Attraction shadows
  for (const attraction of sim.world.attractions) {
    const ax = (attraction.fp.x + attraction.fp.w / 2) * TILE_SIZE;
    const ay = (attraction.fp.y + attraction.fp.h) * TILE_SIZE;
    ctx.beginPath();
    ctx.ellipse(ax + 3, ay + 4, attraction.fp.w * TILE_SIZE * 0.4, attraction.fp.h * TILE_SIZE * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // Guest shadows
  for (const guest of sim.world.guests) {
    const guestX = lerpPos(guest.prevPos.x, guest.pos.x, alpha) * TILE_SIZE;
    const guestY = lerpPos(guest.prevPos.y, guest.pos.y, alpha) * TILE_SIZE;
    ctx.beginPath();
    ctx.ellipse(guestX + TILE_SIZE / 2 + 2, guestY + TILE_SIZE / 2 + 3, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  
  // Staff shadows
  for (const staff of sim.world.staff) {
    const staffX = lerpPos(staff.prevPos.x, staff.pos.x, alpha) * TILE_SIZE;
    const staffY = lerpPos(staff.prevPos.y, staff.pos.y, alpha) * TILE_SIZE;
    ctx.beginPath();
    ctx.ellipse(staffX + TILE_SIZE / 2 + 2, staffY + TILE_SIZE / 2 + 3, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ─── Layer 3: Structures ─────────────────────────────────────────────────────

function renderStructureLayer(ctx: CanvasRenderingContext2D, sim: TycoonState, fxTime: number): void {
  // Manor Gate
  const gx = sim.world.gatePos.x * TILE_SIZE;
  const gy = sim.world.gatePos.y * TILE_SIZE;
  
  // Twin stone pillars
  ctx.fillStyle = '#2a3040';
  ctx.fillRect(gx - 8, gy, 10, 40);
  ctx.fillRect(gx + 32, gy, 10, 40);
  
  // Wrought-iron archway
  ctx.strokeStyle = '#1a1f2e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(gx + 17, gy + 10, 20, Math.PI, 0);
  ctx.stroke();
  
  // Warm flickering gaslamps on pillars
  const lampFlicker = 0.8 + Math.sin(fxTime * 8) * 0.2;
  ctx.fillStyle = `rgba(245, 166, 35, ${lampFlicker})`;
  ctx.beginPath();
  ctx.arc(gx - 3, gy + 15, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(gx + 37, gy + 15, 4, 0, Math.PI * 2);
  ctx.fill();
  
  // Render attractions
  for (const attraction of sim.world.attractions) {
    const ax = attraction.fp.x * TILE_SIZE;
    const ay = attraction.fp.y * TILE_SIZE;
    const aw = attraction.fp.w * TILE_SIZE;
    const ah = attraction.fp.h * TILE_SIZE;
    
    const def = getAttractionDef(attraction.type);
    
    if (attraction.type === 'haunted_crypt') {
      // Gothic stone mausoleum
      ctx.fillStyle = '#1f2535';
      ctx.fillRect(ax + 10, ay + 20, aw - 20, ah - 20);
      
      // Iron portcullis door
      ctx.fillStyle = '#0d1016';
      ctx.fillRect(ax + aw / 2 - 12, ay + ah - 25, 24, 25);
      
      // Pitched roof
      ctx.fillStyle = '#151a28';
      ctx.beginPath();
      ctx.moveTo(ax + aw / 2, ay + 5);
      ctx.lineTo(ax + 8, ay + 22);
      ctx.lineTo(ax + aw - 8, ay + 22);
      ctx.closePath();
      ctx.fill();
      
      // Gargoyle roof finials
      ctx.fillStyle = '#252a3a';
      ctx.fillRect(ax + 15, ay + 18, 6, 8);
      ctx.fillRect(ax + aw - 21, ay + 18, 6, 8);
      
      // Glowing emerald tomb mist
      const mistPulse = 0.5 + Math.sin(fxTime * 3) * 0.2;
      ctx.fillStyle = `rgba(52, 211, 153, ${mistPulse})`;
      ctx.beginPath();
      ctx.arc(ax + aw / 2, ay + ah - 15, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (attraction.type === 'potion_parlour') {
      // Victorian bay-window apothecary
      ctx.fillStyle = '#252040';
      ctx.fillRect(ax + 8, ay + 25, aw - 16, ah - 25);
      
      // Pitched shingle roof
      ctx.fillStyle = '#1a1530';
      ctx.beginPath();
      ctx.moveTo(ax + aw / 2, ay + 8);
      ctx.lineTo(ax + 5, ay + 27);
      ctx.lineTo(ax + aw - 5, ay + 27);
      ctx.closePath();
      ctx.fill();
      
      // Bay windows with glowing cauldron colors
      const cauldronGlow = 0.6 + Math.sin(fxTime * 4) * 0.3;
      ctx.fillStyle = `rgba(232, 121, 249, ${cauldronGlow})`; // magenta
      ctx.fillRect(ax + 15, ay + 35, 12, 15);
      
      ctx.fillStyle = `rgba(52, 211, 153, ${cauldronGlow})`; // emerald
      ctx.fillRect(ax + aw - 27, ay + 35, 12, 15);
      
      // Chimney with puff
      ctx.fillStyle = '#1a1530';
      ctx.fillRect(ax + aw - 18, ay + 12, 8, 15);
      
      ctx.fillStyle = `rgba(200, 200, 200, ${0.3 + Math.sin(fxTime * 2) * 0.2})`;
      ctx.beginPath();
      ctx.arc(ax + aw - 14, ay + 8, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (attraction.type === 'clockwork_seance') {
      // Ornate brass-domed observatory
      ctx.fillStyle = '#2a2520';
      ctx.fillRect(ax + 12, ay + 30, aw - 24, ah - 30);
      
      // Brass dome
      ctx.fillStyle = '#8b6914';
      ctx.beginPath();
      ctx.arc(ax + aw / 2, ay + 25, aw / 2 - 10, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      
      // Rotating golden gear cogwheels
      const gearAngle = fxTime * 1.5;
      ctx.save();
      ctx.translate(ax + aw / 2, ay + 20);
      ctx.rotate(gearAngle);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const x = Math.cos(angle) * 10;
        const y = Math.sin(angle) * 10;
        ctx.moveTo(0, 0);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      
      // Levitating violet-magenta spirit orb
      const orbY = ay + ah / 2 + Math.sin(fxTime * 3) * 5;
      ctx.fillStyle = 'rgba(167, 139, 250, 0.8)';
      ctx.beginPath();
      ctx.arc(ax + aw / 2, orbY, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (attraction.type === 'ghoul_bistro') {
      // Striped crimson-and-obsidian awning
      ctx.fillStyle = '#1a1420';
      ctx.fillRect(ax + 10, ay + 10, aw - 20, 15);
      
      ctx.fillStyle = '#7c2d2d';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(ax + 10 + i * 20, ay + 10, 10, 15);
      }
      
      // Victorian facade
      ctx.fillStyle = '#2a2535';
      ctx.fillRect(ax + 8, ay + 25, aw - 16, ah - 25);
      
      // Warm amber gaslamp facade
      const bistroGlow = 0.7 + Math.sin(fxTime * 5) * 0.2;
      ctx.fillStyle = `rgba(245, 166, 35, ${bistroGlow})`;
      ctx.fillRect(ax + 15, ay + 35, 10, 12);
      ctx.fillRect(ax + aw - 25, ay + 35, 10, 12);
      
      // Glowing dining windows
      ctx.fillStyle = `rgba(255, 220, 150, ${bistroGlow})`;
      ctx.fillRect(ax + aw / 2 - 8, ay + 40, 16, 20);
      
      // Smoking chimney
      ctx.fillStyle = '#1a1420';
      ctx.fillRect(ax + aw - 15, ay + 15, 7, 12);
      
      ctx.fillStyle = `rgba(180, 180, 180, ${0.4 + Math.sin(fxTime * 2.5) * 0.2})`;
      ctx.beginPath();
      ctx.arc(ax + aw - 11, ay + 10, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Floating name plate & queue count
    if (attraction.queueIds.length > 0) {
      ctx.fillStyle = 'rgba(15, 20, 32, 0.9)';
      ctx.fillRect(ax + aw / 2 - 30, ay - 20, 60, 16);
      
      ctx.fillStyle = '#fbbf24';
      ctx.font = '10px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${def.name}`, ax + aw / 2, ay - 15);
      
      ctx.fillStyle = '#94a3b8';
      ctx.font = '8px monospace';
      ctx.fillText(`Queue: ${attraction.queueIds.length}`, ax + aw / 2, ay - 7);
    }
  }
}

// ─── Layer 4: Actors ─────────────────────────────────────────────────────────

function lerpPos(prev: number, next: number, alpha: number): number {
  return prev + (next - prev) * alpha;
}

function renderActorLayer(ctx: CanvasRenderingContext2D, sim: TycoonState, selectedEntity: { kind: 'guest' | 'staff' | 'attraction'; id: number } | null, fxTime: number, alpha: number): void {
  // Guests
  for (const guest of sim.world.guests) {
    const x = lerpPos(guest.prevPos.x, guest.pos.x, alpha) * TILE_SIZE + TILE_SIZE / 2;
    const y = lerpPos(guest.prevPos.y, guest.pos.y, alpha) * TILE_SIZE + TILE_SIZE / 2;
    
    // Walk bob
    const bob = guest.state === 'walking' ? Math.sin(fxTime * 8) * 1.5 : 0;
    const finalY = y + bob;
    
    // Victorian guest silhouette (top-hat / bonnet & cloak)
    ctx.fillStyle = guest.color;
    
    // Cloak body
    ctx.beginPath();
    ctx.arc(x, finalY, 8, 0, Math.PI * 2);
    ctx.fill();
    
    // Top-hat / bonnet
    ctx.fillRect(x - 5, finalY - 12, 10, 4);
    ctx.fillRect(x - 3, finalY - 16, 6, 4);
    
    // VIP halo & crown
    if (guest.vip) {
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, finalY, 12, 0, Math.PI * 2);
      ctx.stroke();
      
      // Tiny golden crown
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(x - 4, finalY - 20, 8, 3);
      ctx.fillRect(x - 2, finalY - 23, 4, 3);
    }
    
    // Selection ring
    if (selectedEntity?.kind === 'guest' && selectedEntity.id === guest.id) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, finalY, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  
  // Staff
  for (const staff of sim.world.staff) {
    const x = lerpPos(staff.prevPos.x, staff.pos.x, alpha) * TILE_SIZE + TILE_SIZE / 2;
    const y = lerpPos(staff.prevPos.y, staff.pos.y, alpha) * TILE_SIZE + TILE_SIZE / 2;
    
    // Walk bob
    const bob = staff.state === 'walking' ? Math.sin(fxTime * 8) * 1.5 : 0;
    const finalY = y + bob;
    
    // Staff silhouette with role badge
    ctx.fillStyle = staff.color;
    ctx.beginPath();
    ctx.arc(x, finalY, 8, 0, Math.PI * 2);
    ctx.fill();
    
    // Role badge
    ctx.fillStyle = '#0f1420';
    ctx.fillRect(x - 6, finalY - 3, 12, 6);
    
    ctx.fillStyle = '#fbbf24';
    ctx.font = '6px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const initial = staff.role.charAt(0);
    ctx.fillText(initial, x, finalY);
    
    // Name tag
    ctx.fillStyle = 'rgba(15, 20, 32, 0.85)';
    ctx.fillRect(x - 20, finalY - 25, 40, 12);
    
    ctx.fillStyle = '#e5e7eb';
    ctx.font = '8px monospace';
    ctx.fillText(staff.name.split(' ')[0] ?? 'Staff', x, finalY - 19);
    
    // Selection ring
    if (selectedEntity?.kind === 'staff' && selectedEntity.id === staff.id) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, finalY, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// ─── Layer 5: Atmosphere & FX ────────────────────────────────────────────────

function renderAtmosphereLayer(ctx: CanvasRenderingContext2D, sim: TycoonState, fx: FxPopup[], fxTime: number): void {
  // Floating coin popups
  for (const popup of fx) {
    const progress = 1 - popup.ttl / popup.maxTtl;
    const x = popup.x * TILE_SIZE;
    const y = popup.y * TILE_SIZE - progress * 30;
    const alpha = Math.max(0, 1 - progress * 1.5);
    
    ctx.fillStyle = popup.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba').replace('#', 'rgba(');
    
    // Convert hex to rgba properly
    if (popup.color.startsWith('#')) {
      const r = parseInt(popup.color.slice(1, 3), 16);
      const g = parseInt(popup.color.slice(3, 5), 16);
      const b = parseInt(popup.color.slice(5, 7), 16);
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(popup.text, x, y);
  }
  
  // Warm radial gaslamp halos along lantern paths
  if (sim.world.pathTier === 'lantern') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    
    for (let y = 0; y < sim.grid.h; y++) {
      for (let x = 0; x < sim.grid.w; x++) {
        const idx = y * sim.grid.w + x;
        const tile = sim.grid.tiles[idx];
        
        if (tile === 'path' && (x % 4 === 0 && y % 3 === 0)) {
          const px = x * TILE_SIZE + TILE_SIZE / 2;
          const py = y * TILE_SIZE + TILE_SIZE / 2;
          
          const gradient = ctx.createRadialGradient(px, py, 0, px, py, 40);
          gradient.addColorStop(0, 'rgba(245, 166, 35, 0.15)');
          gradient.addColorStop(1, 'rgba(245, 166, 35, 0)');
          
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(px, py, 40, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    
    ctx.restore();
  }
  
  // Manor Gate gaslight halo
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  
  const gx = sim.world.gatePos.x * TILE_SIZE + TILE_SIZE / 2;
  const gy = sim.world.gatePos.y * TILE_SIZE + 15;
  
  const gateGradient = ctx.createRadialGradient(gx, gy, 0, gx, gy, 50);
  gateGradient.addColorStop(0, 'rgba(245, 166, 35, 0.2)');
  gateGradient.addColorStop(1, 'rgba(245, 166, 35, 0)');
  
  ctx.fillStyle = gateGradient;
  ctx.beginPath();
  ctx.arc(gx, gy, 50, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.restore();
  
  // Subtle drifting evening mist
  ctx.fillStyle = 'rgba(100, 110, 130, 0.08)';
  for (let i = 0; i < 8; i++) {
    const mistX = ((i * 123 + fxTime * 10) % (sim.grid.w * TILE_SIZE));
    const mistY = ((i * 456 + fxTime * 5) % (sim.grid.h * TILE_SIZE));
    
    ctx.beginPath();
    ctx.arc(mistX, mistY, 20 + i * 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ─── Main Render ─────────────────────────────────────────────────────────────

export function renderTycoon(opts: TycoonRenderOpts): void {
  const { canvas, sim, fx, camera, hoverTile, selectedAttraction, selectedEntity, fxTime, alpha } = opts;
  
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  
  // Clear
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Apply camera transform
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x * TILE_SIZE, -camera.y * TILE_SIZE);
  
  // Layer 1: Terrain (offscreen cached)
  const terrainCache = getTerrainCache(sim);
  ctx.drawImage(terrainCache, 0, 0);
  
  // Plot overlays
  renderPlotOverlays(ctx, sim, hoverTile, selectedAttraction, fxTime);
  
  // Layer 2: Shadows
  renderShadowLayer(ctx, sim, alpha);
  
  // Layer 3: Structures
  renderStructureLayer(ctx, sim, fxTime);
  
  // Layer 4: Actors
  renderActorLayer(ctx, sim, selectedEntity, fxTime, alpha);
  
  // Layer 5: Atmosphere & FX
  renderAtmosphereLayer(ctx, sim, fx, fxTime);
  
  ctx.restore();
}
