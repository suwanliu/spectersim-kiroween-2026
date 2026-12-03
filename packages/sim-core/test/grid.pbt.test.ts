import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  canPlace,
  createGrid,
  placeStructure,
  removeStructure,
  walkable,
  type Footprint,
  type Grid,
  type Structure,
} from '../src/index.js';

const PBT = { numRuns: 500 } as const;

type Op =
  | { kind: 'place'; fp: Footprint }
  | { kind: 'remove'; pick: number }
  | { kind: 'removeMissing' }
  | { kind: 'placeDuplicate'; pick: number; fp: Footprint };

// Footprints may start slightly outside the grid so out-of-bounds placement is exercised.
const fpArb: fc.Arbitrary<Footprint> = fc.record({
  x: fc.integer({ min: -2, max: 49 }),
  y: fc.integer({ min: -2, max: 49 }),
  w: fc.integer({ min: 1, max: 6 }),
  h: fc.integer({ min: 1, max: 6 }),
});

const opArb: fc.Arbitrary<Op> = fc.oneof(
  { weight: 5, arbitrary: fc.record({ kind: fc.constant('place' as const), fp: fpArb }) },
  { weight: 3, arbitrary: fc.record({ kind: fc.constant('remove' as const), pick: fc.nat() }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('removeMissing' as const) }) },
  { weight: 1, arbitrary: fc.record({ kind: fc.constant('placeDuplicate' as const), pick: fc.nat(), fp: fpArb }) },
);

const scenarioArb = fc.record({
  w: fc.integer({ min: 4, max: 48 }),
  h: fc.integer({ min: 4, max: 48 }),
  // Raw indices (taken modulo w*h) of cells turned into water.
  water: fc.array(fc.nat(), { maxLength: 40 }),
  ops: fc.array(opArb, { maxLength: 80 }),
});

function snapshot(g: Grid): Grid {
  return { w: g.w, h: g.h, tiles: g.tiles.slice(), occ: g.occ.slice() };
}

/** Plain loop comparison; much faster than `toEqual` on 2k-cell arrays at 500 runs. */
function sameArray<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function sameGrid(a: Grid, b: Grid): boolean {
  return a.w === b.w && a.h === b.h && sameArray(a.tiles, b.tiles) && sameArray(a.occ, b.occ);
}

/** Model-side placement rule, written independently of `canPlace`. */
function modelCanPlace(g: Grid, live: ReadonlyMap<number, Footprint>, fp: Footprint): boolean {
  if (fp.x < 0 || fp.y < 0 || fp.x + fp.w > g.w || fp.y + fp.h > g.h) return false;
  for (let y = fp.y; y < fp.y + fp.h; y++) {
    for (let x = fp.x; x < fp.x + fp.w; x++) {
      if (g.tiles[y * g.w + x] === 'water') return false;
    }
  }
  for (const other of live.values()) {
    const overlap =
      fp.x < other.x + other.w && other.x < fp.x + fp.w && fp.y < other.y + other.h && other.y < fp.y + fp.h;
    if (overlap) return false;
  }
  return true;
}

/** Asserts `occ` equals the exact union of live footprints and no cell is claimed twice. */
function assertOccupancy(g: Grid, live: ReadonlyMap<number, Footprint>): void {
  expect(g.occ).toHaveLength(g.w * g.h);
  expect(g.tiles).toHaveLength(g.w * g.h);
  const claims = new Array<number>(g.w * g.h).fill(0);
  const expected = new Array<number>(g.w * g.h).fill(0);
  for (const [id, fp] of live) {
    for (let y = fp.y; y < fp.y + fp.h; y++) {
      for (let x = fp.x; x < fp.x + fp.w; x++) {
        const i = y * g.w + x;
        claims[i] = (claims[i] ?? 0) + 1;
        expected[i] = id;
      }
    }
  }
  expect(claims.every((c) => c <= 1)).toBe(true);
  expect(sameArray(g.occ, expected)).toBe(true);
  // Every occupied cell's id is a live structure.
  expect(g.occ.every((v) => v === 0 || live.has(v))).toBe(true);
}

describe('P2: grid occupancy stays consistent across place/remove sequences', () => {
  it('random place / remove sequences', () => {
    fc.assert(
      fc.property(scenarioArb, ({ w, h, water, ops }) => {
        let g = createGrid(w, h, 'moss');
        for (const i of water) g.tiles[i % (w * h)] = 'water';
        const live = new Map<number, Footprint>();
        let nextId = 1;

        for (const op of ops) {
          const before = snapshot(g);
          const prevRef = g;

          if (op.kind === 'place') {
            const expectOk = modelCanPlace(g, live, op.fp);
            expect(canPlace(g, op.fp)).toBe(expectOk);
            const s: Structure = { id: nextId, type: 'hut', fp: op.fp, built: 0 };
            const r = placeStructure(g, s);
            expect(r.ok).toBe(expectOk);
            if (r.ok) {
              g = r.value;
              live.set(nextId, op.fp);
              nextId++;
            }
          } else if (op.kind === 'remove') {
            const ids = [...live.keys()];
            if (ids.length === 0) {
              expect(removeStructure(g, nextId).ok).toBe(false);
            } else {
              const id = ids[op.pick % ids.length] as number;
              const r = removeStructure(g, id);
              expect(r.ok).toBe(true);
              if (r.ok) g = r.value;
              live.delete(id);
            }
          } else if (op.kind === 'removeMissing') {
            // Ids never handed out, plus invalid ids.
            for (const id of [nextId + 1000, 0, -3, 1.5]) expect(removeStructure(g, id).ok).toBe(false);
          } else {
            const ids = [...live.keys()];
            const id = ids.length === 0 ? 0 : (ids[op.pick % ids.length] as number);
            // Either an id that is already on the grid, or an invalid id 0.
            const r = placeStructure(g, { id, type: 'dup', fp: op.fp, built: 0 });
            expect(r.ok).toBe(false);
          }

          // Copy-on-write: the input grid is never mutated, whether the op succeeded or not.
          expect(sameGrid(prevRef, before)).toBe(true);
          // A failed op leaves the grid untouched (same value, deep-equal to before).
          if (g === prevRef) expect(sameGrid(g, before)).toBe(true);
          // Tiles are never changed by placement or removal.
          expect(sameArray(g.tiles, before.tiles)).toBe(true);

          assertOccupancy(g, live);
        }

        // Removing every remaining structure leaves the grid empty.
        for (const id of [...live.keys()]) {
          const r = removeStructure(g, id);
          expect(r.ok).toBe(true);
          if (r.ok) g = r.value;
          live.delete(id);
          assertOccupancy(g, live);
        }
        expect(g.occ.every((v) => v === 0)).toBe(true);
      }),
      PBT,
    );
  });

  it('walkable is false exactly on occupied or water cells', () => {
    fc.assert(
      fc.property(scenarioArb, ({ w, h, water, ops }) => {
        let g = createGrid(w, h, 'cobble');
        for (const i of water) g.tiles[i % (w * h)] = 'water';
        let id = 1;
        for (const op of ops) {
          if (op.kind !== 'place') continue;
          const r = placeStructure(g, { id, type: 't', fp: op.fp, built: 100 });
          if (r.ok) {
            g = r.value;
            id++;
          }
        }
        const mismatches: Array<[number, number]> = [];
        for (let y = -1; y <= h; y++) {
          for (let x = -1; x <= w; x++) {
            const inside = x >= 0 && y >= 0 && x < w && y < h;
            const i = y * w + x;
            const want = inside && g.occ[i] === 0 && g.tiles[i] !== 'water';
            if (walkable(g, x, y) !== want) mismatches.push([x, y]);
          }
        }
        expect(mismatches).toEqual([]);
      }),
      PBT,
    );
  });

  it('respects a custom allowed tile list', () => {
    const g = createGrid(6, 6, 'moss');
    g.tiles[2 * 6 + 2] = 'plot';
    g.tiles[2 * 6 + 3] = 'plot';
    const fp = { x: 2, y: 2, w: 2, h: 1 };
    expect(canPlace(g, fp, ['plot'])).toBe(true);
    expect(canPlace(g, { ...fp, w: 3 }, ['plot'])).toBe(false);
    expect(placeStructure(g, { id: 1, type: 'Haunted Crypt', fp, built: 0 }, ['plot']).ok).toBe(true);
    expect(placeStructure(g, { id: 1, type: 'Haunted Crypt', fp: { x: 0, y: 0, w: 1, h: 1 }, built: 0 }, ['plot']).ok).toBe(
      false,
    );
  });

  it('rejects malformed footprints and grid sizes', () => {
    const g = createGrid(8, 8);
    expect(canPlace(g, { x: 0, y: 0, w: 0, h: 1 })).toBe(false);
    expect(canPlace(g, { x: 0.5, y: 0, w: 1, h: 1 })).toBe(false);
    expect(canPlace(g, { x: 7, y: 7, w: 2, h: 1 })).toBe(false);
    expect(() => createGrid(0, 4)).toThrow(RangeError);
    expect(() => createGrid(4, 2.5)).toThrow(RangeError);
  });
});
