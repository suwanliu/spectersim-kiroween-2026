/**
 * 2D tile grid with structure occupancy.
 *
 * All mutating operations are copy-on-write: they return a new `Grid` and
 * never modify their input.
 */

export type TileKind = 'moss' | 'cobble' | 'fog' | 'water' | 'crypt' | 'path' | 'plot';

export const TILE_KINDS: readonly TileKind[] = ['moss', 'cobble', 'fog', 'water', 'crypt', 'path', 'plot'];

/** Tiles a structure may be placed on when no `allowed` list is given. */
export const DEFAULT_ALLOWED: readonly TileKind[] = TILE_KINDS.filter((k) => k !== 'water');

export interface Grid {
  w: number;
  h: number;
  /** Row-major, length `w * h`. */
  tiles: TileKind[];
  /** Row-major, length `w * h`. Structure id, or 0 when empty. */
  occ: number[];
}

export interface Footprint {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Structure {
  id: number;
  type: string;
  fp: Footprint;
  /** Construction progress, 0..100. */
  built: number;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const err = <T = never>(error: string): Result<T> => ({ ok: false, error });

export function createGrid(w: number, h: number, fill: TileKind = 'moss'): Grid {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1) {
    throw new RangeError(`createGrid: invalid size ${w}x${h}`);
  }
  const n = w * h;
  return {
    w,
    h,
    tiles: new Array<TileKind>(n).fill(fill),
    occ: new Array<number>(n).fill(0),
  };
}

export function inBounds(g: Grid, x: number, y: number): boolean {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < g.w && y < g.h;
}

export function tileAt(g: Grid, x: number, y: number): TileKind | undefined {
  return inBounds(g, x, y) ? g.tiles[y * g.w + x] : undefined;
}

export function occAt(g: Grid, x: number, y: number): number | undefined {
  return inBounds(g, x, y) ? g.occ[y * g.w + x] : undefined;
}

/** True when the cell is in bounds, unoccupied and not water. */
export function walkable(g: Grid, x: number, y: number): boolean {
  if (!inBounds(g, x, y)) return false;
  const i = y * g.w + x;
  return g.occ[i] === 0 && g.tiles[i] !== 'water';
}

function validFootprint(fp: Footprint): boolean {
  return (
    Number.isInteger(fp.x) &&
    Number.isInteger(fp.y) &&
    Number.isInteger(fp.w) &&
    Number.isInteger(fp.h) &&
    fp.w >= 1 &&
    fp.h >= 1
  );
}

export function canPlace(g: Grid, fp: Footprint, allowed: readonly TileKind[] = DEFAULT_ALLOWED): boolean {
  if (!validFootprint(fp)) return false;
  if (fp.x < 0 || fp.y < 0 || fp.x + fp.w > g.w || fp.y + fp.h > g.h) return false;
  for (let y = fp.y; y < fp.y + fp.h; y++) {
    for (let x = fp.x; x < fp.x + fp.w; x++) {
      const i = y * g.w + x;
      if (g.occ[i] !== 0) return false;
      const t = g.tiles[i];
      if (t === undefined || !allowed.includes(t)) return false;
    }
  }
  return true;
}

export function placeStructure(
  g: Grid,
  s: Structure,
  allowed: readonly TileKind[] = DEFAULT_ALLOWED,
): Result<Grid> {
  if (!Number.isInteger(s.id) || s.id <= 0) return err(`placeStructure: id must be a positive integer, got ${s.id}`);
  if (g.occ.includes(s.id)) return err(`placeStructure: id ${s.id} already placed`);
  if (!canPlace(g, s.fp, allowed)) return err(`placeStructure: cannot place ${s.type} at ${s.fp.x},${s.fp.y}`);
  const occ = g.occ.slice();
  const { x: fx, y: fy, w: fw, h: fh } = s.fp;
  for (let y = fy; y < fy + fh; y++) {
    for (let x = fx; x < fx + fw; x++) occ[y * g.w + x] = s.id;
  }
  return ok({ w: g.w, h: g.h, tiles: g.tiles, occ });
}

export function removeStructure(g: Grid, id: number): Result<Grid> {
  if (!Number.isInteger(id) || id <= 0) return err(`removeStructure: invalid id ${id}`);
  let found = false;
  const occ = g.occ.map((v) => {
    if (v !== id) return v;
    found = true;
    return 0;
  });
  if (!found) return err(`removeStructure: id ${id} not found`);
  return ok({ w: g.w, h: g.h, tiles: g.tiles, occ });
}
