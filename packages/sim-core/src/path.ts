/**
 * Deterministic 4-neighbour A* on a `Grid`.
 *
 * - Manhattan heuristic (admissible and consistent for unit-cost 4-neighbour moves).
 * - Binary-heap open set ordered by (f, insertion sequence): equal-f ties break
 *   by insertion order, so results are reproducible.
 * - Neighbours are expanded in a fixed order: up, right, down, left.
 */

import { inBounds, walkable, type Grid } from './grid.js';

export interface Pt {
  x: number;
  y: number;
}

const DX = [0, 1, 0, -1] as const;
const DY = [-1, 0, 1, 0] as const;

/**
 * Returns the shortest path from `from` to `to`, inclusive of both ends, or
 * `null` when either endpoint is out of bounds or not walkable, or when no
 * path exists. `walk` overrides the default `walkable` predicate (e.g. to let
 * actors enter a structure's door cell).
 */
export function findPath(
  g: Grid,
  from: Pt,
  to: Pt,
  walk: (x: number, y: number) => boolean = (x, y) => walkable(g, x, y),
): Pt[] | null {
  if (!inBounds(g, from.x, from.y) || !inBounds(g, to.x, to.y)) return null;
  if (!walk(from.x, from.y) || !walk(to.x, to.y)) return null;
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];

  const w = g.w;
  const n = w * g.h;
  const start = from.y * w + from.x;
  const goal = to.y * w + to.x;

  const gScore = new Int32Array(n).fill(-1);
  const cameFrom = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);

  // Binary min-heap over parallel arrays (node, f, seq).
  const hNode: number[] = [];
  const hF: number[] = [];
  const hSeq: number[] = [];
  let seq = 0;

  const less = (a: number, b: number): boolean => {
    const fa = hF[a] as number;
    const fb = hF[b] as number;
    return fa < fb || (fa === fb && (hSeq[a] as number) < (hSeq[b] as number));
  };
  const swap = (a: number, b: number): void => {
    const tn = hNode[a] as number;
    hNode[a] = hNode[b] as number;
    hNode[b] = tn;
    const tf = hF[a] as number;
    hF[a] = hF[b] as number;
    hF[b] = tf;
    const ts = hSeq[a] as number;
    hSeq[a] = hSeq[b] as number;
    hSeq[b] = ts;
  };
  const push = (node: number, f: number): void => {
    let i = hNode.length;
    hNode.push(node);
    hF.push(f);
    hSeq.push(seq++);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!less(i, p)) break;
      swap(i, p);
      i = p;
    }
  };
  const pop = (): number => {
    const top = hNode[0] as number;
    const last = hNode.length - 1;
    swap(0, last);
    hNode.pop();
    hF.pop();
    hSeq.pop();
    let i = 0;
    const len = hNode.length;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < len && less(l, m)) m = l;
      if (r < len && less(r, m)) m = r;
      if (m === i) break;
      swap(i, m);
      i = m;
    }
    return top;
  };

  const heuristic = (x: number, y: number): number => Math.abs(x - to.x) + Math.abs(y - to.y);

  gScore[start] = 0;
  push(start, heuristic(from.x, from.y));

  while (hNode.length > 0) {
    const cur = pop();
    if (closed[cur] === 1) continue; // stale heap entry
    if (cur === goal) break;
    closed[cur] = 1;

    const cx = cur % w;
    const cy = (cur - cx) / w;
    const ng = (gScore[cur] as number) + 1;

    for (let d = 0; d < 4; d++) {
      const nx = cx + (DX[d] as number);
      const ny = cy + (DY[d] as number);
      if (!inBounds(g, nx, ny)) continue;
      const ni = ny * w + nx;
      if (closed[ni] === 1) continue;
      const old = gScore[ni] as number;
      if (old !== -1 && old <= ng) continue;
      if (!walk(nx, ny)) continue;
      gScore[ni] = ng;
      cameFrom[ni] = cur;
      push(ni, ng + heuristic(nx, ny));
    }
  }

  if (gScore[goal] === -1) return null;

  const path: Pt[] = [];
  for (let c = goal; c !== -1; c = cameFrom[c] as number) {
    path.push({ x: c % w, y: Math.floor(c / w) });
    if (c === start) break;
  }
  path.reverse();
  return path;
}
