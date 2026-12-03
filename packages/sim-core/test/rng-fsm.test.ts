import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { createRng, defineMachine, transition, type Agent } from '../src/index.js';

const PBT = { numRuns: 500 } as const;

/**
 * Independent reference Mulberry32, written in the canonical form published
 * by Tommy Ettinger / bryc. Used as an oracle for the sim-core generator.
 */
function referenceMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seedArb = fc.nat({ max: 0xffffffff });

describe('Mulberry32 rng', () => {
  it('seed 42 matches the reference Mulberry32 for the first 5 outputs', () => {
    const rng = createRng(42);
    const ref = referenceMulberry32(42);
    const got = Array.from({ length: 5 }, () => rng.next());
    const want = Array.from({ length: 5 }, () => ref());
    expect(got).toEqual(want);
  });

  it('matches the reference generator for any seed', () => {
    fc.assert(
      fc.property(seedArb, fc.integer({ min: 1, max: 64 }), (seed, n) => {
        const rng = createRng(seed);
        const ref = referenceMulberry32(seed);
        for (let i = 0; i < n; i++) expect(rng.next()).toBe(ref());
      }),
      PBT,
    );
  });

  it('same seed produces an identical sequence', () => {
    fc.assert(
      fc.property(seedArb, fc.integer({ min: 1, max: 200 }), (seed, n) => {
        const a = createRng(seed);
        const b = createRng(seed);
        for (let i = 0; i < n; i++) expect(a.next()).toBe(b.next());
        expect(a.state).toBe(b.state);
      }),
      PBT,
    );
  });

  it('next() is always in [0, 1)', () => {
    fc.assert(
      fc.property(seedArb, (seed) => {
        const rng = createRng(seed);
        for (let i = 0; i < 50; i++) {
          const v = rng.next();
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThan(1);
        }
      }),
      PBT,
    );
  });

  it('snapshot/resume produces an identical continuation', () => {
    fc.assert(
      fc.property(seedArb, fc.nat({ max: 100 }), fc.integer({ min: 1, max: 100 }), (seed, skip, n) => {
        const a = createRng(seed);
        for (let i = 0; i < skip; i++) a.next();
        const snap = a.snapshot();
        expect(snap.seed).toBe(seed >>> 0);

        // Resume through the constructor (JSON round-trip like a save file).
        const restored = JSON.parse(JSON.stringify(snap)) as typeof snap;
        const b = createRng(restored.seed, restored.state);
        // Resume by assigning state on a fresh generator.
        const c = createRng(seed);
        c.state = snap.state;

        for (let i = 0; i < n; i++) {
          const v = a.next();
          expect(b.next()).toBe(v);
          expect(c.next()).toBe(v);
        }
      }),
      PBT,
    );
  });

  it('int(min, maxExcl) stays within bounds and is an integer', () => {
    fc.assert(
      fc.property(
        seedArb,
        fc.integer({ min: -1_000_000, max: 1_000_000 }),
        fc.integer({ min: 1, max: 1_000_000 }),
        (seed, min, span) => {
          const rng = createRng(seed);
          for (let i = 0; i < 20; i++) {
            const v = rng.int(min, min + span);
            expect(Number.isInteger(v)).toBe(true);
            expect(v).toBeGreaterThanOrEqual(min);
            expect(v).toBeLessThan(min + span);
          }
        },
      ),
      PBT,
    );
  });

  it('int(n, n + 1) always returns n', () => {
    const rng = createRng(7);
    for (let i = 0; i < 100; i++) expect(rng.int(5, 6)).toBe(5);
  });

  it('int rejects empty, inverted and non-integer ranges', () => {
    const rng = createRng(1);
    expect(() => rng.int(3, 3)).toThrow(RangeError);
    expect(() => rng.int(5, 2)).toThrow(RangeError);
    expect(() => rng.int(0.5, 4)).toThrow(RangeError);
    expect(() => rng.int(0, Number.NaN)).toThrow(RangeError);
  });

  it('pick() returns an element of the array', () => {
    fc.assert(
      fc.property(seedArb, fc.array(fc.integer(), { minLength: 1, maxLength: 20 }), (seed, arr) => {
        const rng = createRng(seed);
        for (let i = 0; i < 10; i++) expect(arr).toContain(rng.pick(arr));
      }),
      PBT,
    );
  });

  it('pick() is roughly uniform', () => {
    const rng = createRng(0x5ec7e2);
    const items = ['a', 'b', 'c', 'd'] as const;
    const counts: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 };
    const draws = 20_000;
    for (let i = 0; i < draws; i++) {
      const k = rng.pick(items);
      counts[k] = (counts[k] ?? 0) + 1;
    }
    // Each bucket expects 5000; sd ≈ 61, so ±400 is a > 6σ tolerance.
    for (const k of items) {
      expect(counts[k]).toBeGreaterThan(draws / 4 - 400);
      expect(counts[k]).toBeLessThan(draws / 4 + 400);
    }
  });

  it('pick() throws on an empty array', () => {
    expect(() => createRng(1).pick([])).toThrow(RangeError);
  });

  it('createRng rejects non-finite seeds and states', () => {
    expect(() => createRng(Number.NaN)).toThrow(RangeError);
    expect(() => createRng(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => createRng(1, Number.NaN)).toThrow(RangeError);
    const rng = createRng(1);
    expect(() => {
      rng.state = Number.NaN;
    }).toThrow(RangeError);
  });

  it('normalises seeds to uint32', () => {
    expect(createRng(-1).seed).toBe(0xffffffff);
    expect(createRng(2 ** 32 + 5).seed).toBe(5);
  });
});

type S = 'idle' | 'walking' | 'chopping';

interface Ctx {
  go: S | undefined;
  entered: Array<{ state: S; progress: number; id: number }>;
}

interface Colonist extends Agent<S> {
  stamina: number;
  bodyHeat: number;
}

const machine = defineMachine<S, Ctx>({
  initial: 'idle',
  states: {
    idle: {
      onTick: (ctx) => ctx.go,
      onEnter: (ctx, a) => ctx.entered.push({ state: 'idle', progress: a.progress, id: a.id }),
    },
    walking: {
      onTick: (ctx) => ctx.go,
      onEnter: (ctx, a) => ctx.entered.push({ state: 'walking', progress: a.progress, id: a.id }),
    },
    chopping: {
      onTick: (ctx) => ctx.go,
      onEnter: (ctx, a) => ctx.entered.push({ state: 'chopping', progress: a.progress, id: a.id }),
    },
  },
});

function mara(state: S = 'idle', progress = 62): Colonist {
  return {
    id: 1,
    name: 'Mara',
    role: 'Woodcutter',
    state,
    pos: { x: 3, y: 4 },
    path: [{ x: 4, y: 4 }],
    progress,
    stamina: 80,
    bodyHeat: 55,
  };
}

describe('FSM defineMachine / transition', () => {
  it('defineMachine returns the machine when the initial state exists', () => {
    expect(machine.initial).toBe('idle');
  });

  it('defineMachine throws when the initial state is undefined', () => {
    expect(() =>
      defineMachine<'a' | 'b', null>({
        initial: 'b',
        states: { a: {} } as never,
      }),
    ).toThrow(/initial state/);
  });

  it('switching state resets progress, fires onEnter and preserves extra fields', () => {
    const ctx: Ctx = { go: 'chopping', entered: [] };
    const before = mara('walking', 62);
    const frozen = structuredClone(before);
    const after = transition(machine, before, ctx, 100);

    expect(after.state).toBe('chopping');
    expect(after.progress).toBe(0);
    expect(after.stamina).toBe(80);
    expect(after.bodyHeat).toBe(55);
    expect(after.name).toBe('Mara');
    expect(after.role).toBe('Woodcutter');
    expect(after.pos).toEqual({ x: 3, y: 4 });
    expect(after.path).toEqual([{ x: 4, y: 4 }]);
    expect(ctx.entered).toEqual([{ state: 'chopping', progress: 0, id: 1 }]);
    // Input is not mutated.
    expect(before).toEqual(frozen);
    expect(after).not.toBe(before);
  });

  it('staying in the same state returns the same agent and does not fire onEnter', () => {
    const a = mara('walking', 40);
    for (const go of [undefined, 'walking'] as const) {
      const ctx: Ctx = { go, entered: [] };
      const out = transition(machine, a, ctx, 100);
      expect(out).toBe(a);
      expect(out.progress).toBe(40);
      expect(ctx.entered).toEqual([]);
    }
  });

  it('passes ctx, dt and the agent to onTick', () => {
    const seen: Array<[number, number]> = [];
    const m = defineMachine<'a' | 'b', { k: number }>({
      initial: 'a',
      states: {
        a: {
          onTick: (ctx, dt, agent) => {
            seen.push([ctx.k, dt]);
            expect(agent.name).toBe('Bram');
            return 'b';
          },
        },
        b: {},
      },
    });
    const out = transition(m, { id: 2, name: 'Bram', role: 'Hauler', state: 'a', pos: { x: 0, y: 0 }, path: [], progress: 9 }, { k: 7 }, 100);
    expect(seen).toEqual([[7, 100]]);
    expect(out.state).toBe('b');
    expect(out.progress).toBe(0);
  });

  it('throws on unknown current or next state', () => {
    const ctx: Ctx = { go: 'ghost' as S, entered: [] };
    expect(() => transition(machine, mara('idle'), ctx, 100)).toThrow(/unknown state/);
    expect(() => transition(machine, mara('ghost' as S), { go: undefined, entered: [] }, 100)).toThrow(/unknown state/);
  });

  it('any sequence of requested states keeps the agent consistent', () => {
    const states: readonly S[] = ['idle', 'walking', 'chopping'];
    fc.assert(
      fc.property(fc.array(fc.option(fc.constantFrom(...states), { nil: undefined }), { maxLength: 50 }), (gos) => {
        let a = mara('idle', 10);
        let expectedEnters = 0;
        const ctx: Ctx = { go: undefined, entered: [] };
        for (const go of gos) {
          ctx.go = go;
          const prev = a;
          a = transition(machine, a, ctx, 100);
          if (go !== undefined && go !== prev.state) {
            expectedEnters++;
            expect(a.state).toBe(go);
            expect(a.progress).toBe(0);
          } else {
            expect(a).toBe(prev);
          }
          expect(a.stamina).toBe(80);
          expect(a.bodyHeat).toBe(55);
        }
        expect(ctx.entered).toHaveLength(expectedEnters);
      }),
      PBT,
    );
  });
});
