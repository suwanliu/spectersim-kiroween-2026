import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { createGrid, findPath, inBounds, walkable, type Grid, type Pt } from '../src/index.js';

const PBT = { numRuns: 500 } as const;

interface Scenario {
  grid: Grid;
  from: Pt;
  to: Pt;
}

/**
 * Random grid with 0–40% blocked cells. Blocked cells are a mix of water
 * tiles and structure-occupied cells so both walkability rules are exercised.
 */
const scenarioArb: fc.Arbitrary<Scenario> = fc
  .record({ w: fc.integer({ min: 1, max: 32 }), h: fc.integer({ min: 1, max: 32 }) })
  .chain(({ w, h }) =>
    fc.record({
      w: fc.constant(w),
      h: fc.constant(h),
      density: fc.integer({ min: 0, max: 40 }),
      cells: fc.array(fc.integer({ min: 0, max: 199 }), { minLength: w * h, maxLength: w * h }),
      from: fc.record({ x: fc.integer({ min: 0, max: w - 1 }), y: fc.integer({ min: 0, max: h - 1 }) }),
      to: fc.record({ x: fc.integer({ min: 0, max: w - 1 }), y: fc.integer({ min: 0, max: h - 1 }) }),
    }),
  )
  .map(({ w, h, density, cells, from, to }) => {
    const grid = createGrid(w, h, 'moss');
    cells.forEach((c, i) => {
      // c in [0, 200): c < 2*density blocks with probability density%.
      if (c >= 2 * density) return;
      if (c % 2 === 0) grid.tiles[i] = 'water';
      else grid.occ[i] = 1 + (c % 7);
    });
    return { grid, from, to };
  });

/** BFS oracle: shortest 4-neighbour distance in steps, or -1 when unreachable. */
function bfsDistance(g: Grid, from: Pt, to: Pt, walk: (x: number, y: number) => boolean): number {
  if (!inBounds(g, from.x, from.y) || !inBounds(g, to.x, to.y)) return -1;
  if (!walk(from.x, from.y) || !walk(to.x, to.y)) return -1;
  const dist = new Int32Array(g.w * g.h).fill(-1);
  const start = from.y * g.w + from.x;
  const goal = to.y * g.w + to.x;
  dist[start] = 0;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head] as number;
    if (cur === goal) return dist[cur] as number;
    const cx = cur % g.w;
    const cy = Math.floor(cur / g.w);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
      const ni = ny * g.w + nx;
      if (dist[ni] !== -1 || !walk(nx, ny)) continue;
      dist[ni] = (dist[cur] as number) + 1;
      queue.push(ni);
    }
  }
  return -1;
}

function assertValidPath(g: Grid, path: readonly Pt[], from: Pt, to: Pt, walk: (x: number, y: number) => boolean): void {
  expect(path.length).toBeGreaterThanOrEqual(1);
  expect(path[0]).toEqual(from);
  expect(path.at(-1)).toEqual(to);
  for (let i = 0; i < path.length; i++) {
    const p = path[i] as Pt;
    expect(inBounds(g, p.x, p.y), `in bounds at ${i}`).toBe(true);
    expect(walk(p.x, p.y), `walkable at ${i}`).toBe(true);
    if (i > 0) {
      const q = path[i - 1] as Pt;
      expect(Math.abs(p.x - q.x) + Math.abs(p.y - q.y), `contiguous at ${i}`).toBe(1);
    }
  }
}

describe('P3: A* paths are contiguous, walkable, in bounds and optimal', () => {
  it('matches the BFS oracle on random grids with 0–40% blocked cells', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, from, to }) => {
        const walk = (x: number, y: number): boolean => walkable(grid, x, y);
        const before = { tiles: grid.tiles.slice(), occ: grid.occ.slice() };
        const path = findPath(grid, from, to);
        const d = bfsDistance(grid, from, to, walk);

        // Non-null iff the oracle finds a path.
        expect(path !== null).toBe(d !== -1);
        if (path !== null) {
          assertValidPath(grid, path, from, to, walk);
          // Optimality: same number of steps as BFS.
          expect(path.length - 1).toBe(d);
        }
        // findPath does not mutate the grid.
        expect(grid.tiles).toEqual(before.tiles);
        expect(grid.occ).toEqual(before.occ);
      }),
      PBT,
    );
  });

  it('is deterministic for identical inputs', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, from, to }) => {
        expect(findPath(grid, from, to)).toEqual(findPath(grid, from, to));
      }),
      PBT,
    );
  });

  it('honours a custom walk predicate (e.g. door cells on structures)', () => {
    fc.assert(
      fc.property(scenarioArb, ({ grid, from, to }) => {
        // Doors: any occupied cell whose id is odd may be entered.
        const walk = (x: number, y: number): boolean => {
          const i = y * grid.w + x;
          const occ = grid.occ[i] as number;
          return grid.tiles[i] !== 'water' && (occ === 0 || occ % 2 === 1);
        };
        const path = findPath(grid, from, to, walk);
        const d = bfsDistance(grid, from, to, walk);
        expect(path !== null).toBe(d !== -1);
        if (path !== null) {
          assertValidPath(grid, path, from, to, walk);
          expect(path.length - 1).toBe(d);
        }
      }),
      PBT,
    );
  });

  it('returns [from] when from equals a walkable to', () => {
    const g = createGrid(5, 5);
    expect(findPath(g, { x: 2, y: 2 }, { x: 2, y: 2 })).toEqual([{ x: 2, y: 2 }]);
  });

  it('returns null for out-of-bounds or unwalkable endpoints', () => {
    const g = createGrid(5, 5);
    g.tiles[0] = 'water';
    g.occ[24] = 3;
    expect(findPath(g, { x: -1, y: 0 }, { x: 2, y: 2 })).toBeNull();
    expect(findPath(g, { x: 2, y: 2 }, { x: 5, y: 2 })).toBeNull();
    expect(findPath(g, { x: 0, y: 0 }, { x: 2, y: 2 })).toBeNull();
    expect(findPath(g, { x: 2, y: 2 }, { x: 4, y: 4 })).toBeNull();
  });

  it('returns null when the target is walled off', () => {
    const g = createGrid(7, 7);
    for (let y = 0; y < 7; y++) g.tiles[y * 7 + 3] = 'water';
    expect(findPath(g, { x: 0, y: 3 }, { x: 6, y: 3 })).toBeNull();
  });
});
