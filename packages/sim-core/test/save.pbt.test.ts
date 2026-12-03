import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  SCHEMA_VERSION,
  TICKS_PER_DAY,
  TILE_KINDS,
  compactLedger,
  createBus,
  createGrid,
  createLedger,
  createRng,
  credit,
  debit,
  debitMany,
  deserialize,
  placeStructure,
  removeStructure,
  serialize,
  step,
  type SimState,
  type Structure,
  type System,
} from '../src/index.js';

const PBT = { numRuns: 500 } as const;

interface Walker {
  id: number;
  name: string;
  x: number;
  y: number;
  heat: number;
}

interface World {
  nextId: number;
  structures: Structure[];
  walkers: Walker[];
  /** Last few raw RNG draws, so any RNG divergence shows up in the state. */
  rolls: number[];
}

type Action =
  | { kind: 'place'; x: number; y: number; w: number; h: number; cost: number }
  | { kind: 'remove'; pick: number }
  | { kind: 'earn'; amt: number }
  | { kind: 'spend'; amt: number };

const GRID_W = 16;
const GRID_H = 12;
const NAMES = ['Mara', 'Bram', 'Vesper', 'Orin', 'Sable'] as const;

/** Builds a state whose tiles, walkers and RNG position all derive from `seed`. */
function initialState(seed: number, tick0: number): SimState<World> {
  const rng = createRng(seed);
  const grid = createGrid(GRID_W, GRID_H, 'moss');
  for (let i = 0; i < grid.tiles.length; i++) grid.tiles[i] = rng.pick(TILE_KINDS);
  const walkers: Walker[] = NAMES.map((name, i) => ({
    id: i + 1,
    name,
    x: rng.int(0, GRID_W),
    y: rng.int(0, GRID_H),
    heat: rng.int(30, 101),
  }));
  return {
    version: SCHEMA_VERSION,
    tick: tick0,
    day: 1 + Math.floor(tick0 / TICKS_PER_DAY),
    tod: (tick0 % TICKS_PER_DAY) / TICKS_PER_DAY,
    rng: rng.snapshot(),
    grid,
    ledger: createLedger({ gold: 1000, timber: 60, stone: 50 }),
    world: { nextId: 1, structures: [], walkers, rolls: [] },
  };
}

/** A stateful, pure system that touches the RNG, the grid and the ledger every tick. */
const colonySystem: System<World, Action> = (s, _dt, actions, rng, bus) => {
  const t = { tick: s.tick, day: s.day };
  let { grid, ledger } = s;
  let { nextId, structures } = s.world;

  for (const a of actions) {
    if (a.kind === 'place') {
      const st: Structure = { id: nextId, type: 'hut', fp: { x: a.x, y: a.y, w: a.w, h: a.h }, built: 0 };
      const paid = debitMany(ledger, { timber: a.cost, stone: Math.floor(a.cost / 2) }, 'expense', 'build', t);
      if (!paid.ok) continue;
      const placed = placeStructure(grid, st);
      if (!placed.ok) continue;
      grid = placed.value;
      ledger = paid.value;
      structures = [...structures, st];
      nextId += 1;
      bus.emit({ type: 'built', payload: { id: st.id }, tick: s.tick });
    } else if (a.kind === 'remove') {
      if (structures.length === 0) continue;
      const victim = structures[a.pick % structures.length] as Structure;
      const r = removeStructure(grid, victim.id);
      if (!r.ok) continue;
      grid = r.value;
      structures = structures.filter((x) => x.id !== victim.id);
    } else if (a.kind === 'earn') {
      ledger = credit(ledger, 'gold', a.amt, 'revenue', 'tickets', t);
    } else {
      const r = debit(ledger, 'gold', a.amt, 'expense', 'wages', t);
      if (r.ok) ledger = r.value;
    }
  }

  // Construction progresses with a random amount each tick.
  structures = structures.map((st) => (st.built >= 100 ? st : { ...st, built: Math.min(100, st.built + rng.int(1, 20)) }));

  // Random walk, clamped to the grid; body heat drifts.
  const walkers = s.world.walkers.map((w) => {
    const d = rng.int(0, 5);
    const dx = d === 1 ? 1 : d === 2 ? -1 : 0;
    const dy = d === 3 ? 1 : d === 4 ? -1 : 0;
    return {
      ...w,
      x: Math.min(GRID_W - 1, Math.max(0, w.x + dx)),
      y: Math.min(GRID_H - 1, Math.max(0, w.y + dy)),
      heat: Math.min(100, Math.max(0, w.heat + rng.int(-2, 3))),
    };
  });

  ledger = credit(ledger, 'timber', rng.int(0, 5), 'production', 'chop', t);
  const rolls = [...s.world.rolls, rng.int(0, 1_000_000), Math.floor(rng.next() * 1e9)].slice(-8);

  // Compact the ledger as the day rolls over, as a real app would.
  if ((s.tick + 1) % TICKS_PER_DAY === 0) ledger = compactLedger(ledger, s.day + 1);

  return { ...s, grid, ledger, world: { nextId, structures, walkers, rolls } };
};

const SYSTEMS = [colonySystem] as const;

const actionArb: fc.Arbitrary<Action> = fc.oneof(
  fc.record({
    kind: fc.constant('place' as const),
    x: fc.integer({ min: -1, max: GRID_W }),
    y: fc.integer({ min: -1, max: GRID_H }),
    w: fc.integer({ min: 1, max: 3 }),
    h: fc.integer({ min: 1, max: 3 }),
    cost: fc.integer({ min: 0, max: 20 }),
  }),
  fc.record({ kind: fc.constant('remove' as const), pick: fc.nat() }),
  fc.record({ kind: fc.constant('earn' as const), amt: fc.integer({ min: 0, max: 500 }) }),
  fc.record({ kind: fc.constant('spend' as const), amt: fc.integer({ min: 0, max: 800 }) }),
);

const ticksArb = (max: number): fc.Arbitrary<Action[][]> =>
  fc.array(fc.array(actionArb, { maxLength: 3 }), { maxLength: max });

// Bias the start tick toward day boundaries so `dayEnd` and the compaction call get exercised.
const tick0Arb = fc.oneof(
  fc.integer({ min: 0, max: 3 * TICKS_PER_DAY }),
  fc.integer({ min: TICKS_PER_DAY - 40, max: TICKS_PER_DAY - 1 }),
  fc.integer({ min: 31 * TICKS_PER_DAY - 40, max: 31 * TICKS_PER_DAY - 1 }),
);

function run(s: SimState<World>, ticks: readonly Action[][]): SimState<World> {
  const bus = createBus();
  let cur = s;
  for (const actions of ticks) {
    cur = step(cur, 100, actions, SYSTEMS, bus);
    bus.drain();
  }
  return cur;
}

describe('P4: save → load round-trip preserves state and RNG continuity', () => {
  it('deserialize(serialize(s)) deep-equals s, and both continue identically', () => {
    fc.assert(
      fc.property(fc.nat({ max: 0xffffffff }), tick0Arb, ticksArb(60), ticksArb(40), (seed, tick0, warmup, cont) => {
        const s = run(initialState(seed, tick0), warmup);
        const json = serialize(s);

        const r = deserialize<World>(json);
        expect(r.ok).toBe(true);
        if (!r.ok) return;
        const restored = r.value;
        expect(restored).toEqual(s);
        // Stable key order: re-serializing the restored state is byte-identical.
        expect(serialize(restored)).toBe(json);

        // Stepping both K more ticks with the same actions yields identical saves.
        const a = run(s, cont);
        const b = run(restored, cont);
        expect(serialize(b)).toBe(serialize(a));
        expect(a.tick).toBe(s.tick + cont.length);
      }),
      PBT,
    );
  });

  it('stepping is pure: the same seed and actions always give the same save', () => {
    fc.assert(
      fc.property(fc.nat({ max: 0xffffffff }), tick0Arb, ticksArb(40), (seed, tick0, ticks) => {
        const start = initialState(seed, tick0);
        const startJson = serialize(start);
        const a = run(start, ticks);
        const b = run(initialState(seed, tick0), ticks);
        expect(serialize(a)).toBe(serialize(b));
        // Inputs are not mutated by step().
        expect(serialize(start)).toBe(startJson);
      }),
      PBT,
    );
  });

  it('serialize output does not depend on object key insertion order', () => {
    const s = initialState(0x5ec7e2, 0);
    const reordered = {
      world: { rolls: s.world.rolls, walkers: s.world.walkers, structures: s.world.structures, nextId: s.world.nextId },
      ledger: { summaries: s.ledger.summaries, history: s.ledger.history, balances: { stone: 50, timber: 60, gold: 1000 } },
      grid: { occ: s.grid.occ, tiles: s.grid.tiles, h: s.grid.h, w: s.grid.w },
      rng: { state: s.rng.state, seed: s.rng.seed },
      tod: s.tod,
      day: s.day,
      tick: s.tick,
      version: s.version,
    } as SimState<World>;
    expect(serialize(reordered)).toBe(serialize(s));
  });
});

describe('deserialize rejects malformed input without throwing', () => {
  it('arbitrary strings never throw and invalid JSON returns ok: false', () => {
    fc.assert(
      fc.property(fc.string(), (str) => {
        let isJson = true;
        try {
          JSON.parse(str);
        } catch {
          isJson = false;
        }
        let r: ReturnType<typeof deserialize> | undefined;
        expect(() => {
          r = deserialize(str);
        }).not.toThrow();
        if (!isJson) expect(r?.ok).toBe(false);
      }),
      PBT,
    );
  });

  it('arbitrary JSON values never throw and are rejected', () => {
    fc.assert(
      fc.property(fc.json(), (json) => {
        let r: ReturnType<typeof deserialize> | undefined;
        expect(() => {
          r = deserialize(json);
        }).not.toThrow();
        expect(r?.ok).toBe(false);
      }),
      PBT,
    );
  });

  it('rejects truncated saves', () => {
    fc.assert(
      fc.property(fc.nat({ max: 0xffffffff }), fc.double({ min: 0, max: 0.999, noNaN: true }), (seed, frac) => {
        const json = serialize(initialState(seed, 0));
        const cut = json.slice(0, Math.floor(json.length * frac));
        const r = deserialize(cut);
        expect(r.ok).toBe(false);
      }),
      PBT,
    );
  });

  // Each corruption mutates a parsed valid save in place.
  type Save = Record<string, any>;
  const corruptions: Array<[string, (o: Save) => void]> = [
    ['wrong version', (o) => { o.version = SCHEMA_VERSION + 1; }],
    ['missing version', (o) => { delete o.version; }],
    ['negative tick', (o) => { o.tick = -1; }],
    ['fractional day', (o) => { o.day = 1.5; }],
    ['tod out of range', (o) => { o.tod = 1; }],
    ['rng state above uint32', (o) => { o.rng.state = 2 ** 32; }],
    ['missing world', (o) => { delete o.world; }],
    ['tiles length mismatch', (o) => { o.grid.tiles.pop(); }],
    ['occ length mismatch', (o) => { o.grid.occ.push(0); }],
    ['unknown tile kind', (o) => { o.grid.tiles[0] = 'lava'; }],
    ['negative occupancy id', (o) => { o.grid.occ[0] = -1; }],
    ['negative balance', (o) => { o.ledger.balances.gold = -5; }],
    ['fractional balance', (o) => { o.ledger.balances.gold = 0.5; }],
    // JSON.stringify(NaN) writes null, so this is how a NaN balance reaches a save file.
    ['null balance', (o) => { o.ledger.balances.gold = null; }],
    ['string balance', (o) => { o.ledger.balances.gold = '10'; }],
    ['negative history amount', (o) => { o.ledger.history.push({ tick: 0, day: 1, key: 'gold', amount: -1, cat: 'revenue', tag: 'x' }); }],
    ['unknown history category', (o) => { o.ledger.history.push({ tick: 0, day: 1, key: 'gold', amount: 1, cat: 'theft', tag: 'x' }); }],
    ['missing summaries', (o) => { delete o.ledger.summaries; }],
  ];

  const validSave = (): Save => {
    const s = run(initialState(0x5ec7e2, 0), [[{ kind: 'earn', amt: 45 }], [{ kind: 'spend', amt: 10 }]]);
    return JSON.parse(serialize(s)) as Save;
  };

  it('accepts the uncorrupted fixture', () => {
    expect(deserialize(JSON.stringify(validSave())).ok).toBe(true);
  });

  it.each(corruptions)('rejects a save with %s', (_name, mutate) => {
    const obj = validSave();
    mutate(obj);
    const json = JSON.stringify(obj);
    let r: ReturnType<typeof deserialize> | undefined;
    expect(() => {
      r = deserialize(json);
    }).not.toThrow();
    expect(r?.ok).toBe(false);
  });

  it('rejects non-object top-level saves', () => {
    for (const json of ['[]', 'null', '42', '"save"', JSON.stringify([validSave()])]) {
      expect(deserialize(json).ok).toBe(false);
    }
  });

  it('runs a migrator for older versions and validates its output', () => {
    const s = initialState(0x5ec7e2, 0);
    const old = JSON.stringify({ ...JSON.parse(serialize(s)), version: 0 });

    expect(deserialize<World>(old).ok).toBe(false);

    const migrated = deserialize<World>(old, (raw, from) => {
      expect(from).toBe(0);
      return { ...(raw as unknown as SimState<World>), version: SCHEMA_VERSION };
    });
    expect(migrated.ok).toBe(true);
    if (migrated.ok) expect(migrated.value).toEqual(s);

    expect(deserialize<World>(old, () => null).ok).toBe(false);
    expect(
      deserialize<World>(old, () => {
        throw new Error('boom');
      }).ok,
    ).toBe(false);
    // A migrator returning an invalid state is still rejected by validation.
    expect(deserialize<World>(old, (raw) => ({ ...(raw as unknown as SimState<World>), version: SCHEMA_VERSION, tick: -1 })).ok).toBe(
      false,
    );
  });
});
