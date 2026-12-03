import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  HISTORY_DAYS,
  LedgerError,
  canAfford,
  compactLedger,
  createLedger,
  credit,
  debit,
  debitMany,
  netProfit,
  summarizeDay,
  type Category,
  type Ledger,
} from '../src/index.js';

const PBT = { numRuns: 500 } as const;

const KEYS = ['timber', 'stone', 'gold', 'ecto', 'rations'] as const;
type Key = (typeof KEYS)[number];

const keyArb = fc.constantFrom(...KEYS);
const catArb = fc.constantFrom<Category>('revenue', 'expense', 'production', 'consumption');
// Mix small amounts (so debits often succeed) with the full [0, 1e6] range.
const amtArb = fc.oneof(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 1_000_000 }));
const tickArb = fc.record({ tick: fc.nat({ max: 100_000 }), day: fc.nat({ max: 100 }) });

type Op =
  | { op: 'credit'; key: Key; amt: number; cat: Category; t: { tick: number; day: number } }
  | { op: 'debit'; key: Key; amt: number; cat: Category; t: { tick: number; day: number } }
  | { op: 'debitMany'; costs: Array<[Key, number]>; cat: Category; t: { tick: number; day: number } };

const opArb: fc.Arbitrary<Op> = fc.oneof(
  fc.record({ op: fc.constant('credit' as const), key: keyArb, amt: amtArb, cat: catArb, t: tickArb }),
  fc.record({ op: fc.constant('debit' as const), key: keyArb, amt: amtArb, cat: catArb, t: tickArb }),
  fc.record({
    op: fc.constant('debitMany' as const),
    costs: fc.array(fc.tuple(keyArb, amtArb), { minLength: 1, maxLength: 5 }),
    cat: catArb,
    t: tickArb,
  }),
);

const initialArb = fc.dictionary(keyArb, fc.integer({ min: 0, max: 1_000_000 }), { maxKeys: KEYS.length });

/** Values that every ledger entry point must reject with `LedgerError`. */
const badAmtArb = fc.oneof(
  fc.integer({ min: -1_000_000, max: -1 }),
  fc.constantFrom(Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -0.5, 2 ** 53),
  fc.double({ min: -1e6, max: 1e6, noNaN: true, noDefaultInfinity: true }).filter((x) => !Number.isInteger(x)),
);

function assertBalancesValid(l: Ledger): void {
  for (const [k, b] of Object.entries(l.balances)) {
    expect(Number.isFinite(b), `${k} finite`).toBe(true);
    expect(Number.isInteger(b), `${k} integer`).toBe(true);
    expect(b, `${k} non-negative`).toBeGreaterThanOrEqual(0);
  }
}

describe('P1: ledger balances stay finite, integer and non-negative', () => {
  it('arbitrary credit / debit / debitMany sequences', () => {
    fc.assert(
      fc.property(initialArb, fc.array(opArb, { maxLength: 300 }), (initial, ops) => {
        let l = createLedger(initial);
        const model = new Map<string, number>(Object.entries(initial));
        const bal = (k: string): number => model.get(k) ?? 0;
        assertBalancesValid(l);

        for (const o of ops) {
          const before = l;
          // Cheap fingerprint: full structuredClone per op would make 500 runs × 300 ops slow.
          const priorBalances = { ...l.balances };
          const priorHistory = l.history.length;
          const priorLast = l.history.at(-1);
          let failed = false;

          if (o.op === 'credit') {
            l = credit(l, o.key, o.amt, o.cat, 'pbt', o.t);
            model.set(o.key, bal(o.key) + o.amt);
            expect(l.history).toHaveLength(priorHistory + 1);
          } else if (o.op === 'debit') {
            const affordable = bal(o.key) >= o.amt;
            const r = debit(l, o.key, o.amt, o.cat, 'pbt', o.t);
            expect(r.ok).toBe(affordable);
            if (r.ok) {
              l = r.value;
              model.set(o.key, bal(o.key) - o.amt);
              expect(l.history).toHaveLength(priorHistory + 1);
            } else {
              failed = true;
            }
          } else {
            const costs = Object.fromEntries(o.costs) as Record<string, number>;
            const affordable = Object.entries(costs).every(([k, v]) => bal(k) >= v);
            expect(canAfford(l, costs)).toBe(affordable);
            const r = debitMany(l, costs, o.cat, 'pbt', o.t);
            expect(r.ok).toBe(affordable);
            if (r.ok) {
              l = r.value;
              for (const [k, v] of Object.entries(costs)) model.set(k, bal(k) - v);
              expect(l.history).toHaveLength(priorHistory + Object.keys(costs).length);
            } else {
              failed = true;
            }
          }

          // Operations are pure: the input ledger is never mutated.
          expect(before.balances).toEqual(priorBalances);
          expect(before.history).toHaveLength(priorHistory);
          expect(before.history.at(-1)).toBe(priorLast);
          // A failed debit leaves the ledger deep-equal to its prior state.
          if (failed) {
            expect(l).toBe(before);
            expect(l.balances).toEqual(priorBalances);
          }

          assertBalancesValid(l);
          for (const k of KEYS) expect(l.balances[k] ?? 0).toBe(bal(k));
        }
      }),
      PBT,
    );
  }, 20_000);

  it('a failed debit / debitMany leaves the ledger deep-equal and unmutated', () => {
    fc.assert(
      fc.property(initialArb, keyArb, fc.integer({ min: 1, max: 1_000_000 }), tickArb, (initial, key, extra, t) => {
        const l = createLedger(initial);
        const snapshot = structuredClone(l);
        const need = (l.balances[key] ?? 0) + extra;

        const r1 = debit(l, key, need, 'expense', 'x', t);
        expect(r1.ok).toBe(false);
        expect(l).toEqual(snapshot);

        // debitMany is atomic: an affordable key alongside an unaffordable one debits nothing.
        const other = KEYS.find((k) => k !== key) as Key;
        const r2 = debitMany(l, { [other]: 0, [key]: need }, 'expense', 'x', t);
        expect(r2.ok).toBe(false);
        expect(l).toEqual(snapshot);
      }),
      PBT,
    );
  }, 20_000);

  it('negative, NaN, infinite and non-integer amounts throw LedgerError', () => {
    fc.assert(
      fc.property(badAmtArb, keyArb, tickArb, (bad, key, t) => {
        const l = createLedger({ [key]: 1_000_000 });
        const snapshot = structuredClone(l);
        expect(() => credit(l, key, bad, 'revenue', 'x', t)).toThrow(LedgerError);
        expect(() => debit(l, key, bad, 'expense', 'x', t)).toThrow(LedgerError);
        expect(() => debitMany(l, { [key]: bad }, 'expense', 'x', t)).toThrow(LedgerError);
        expect(() => canAfford(l, { [key]: bad })).toThrow(LedgerError);
        expect(() => createLedger({ [key]: bad })).toThrow(LedgerError);
        expect(l).toEqual(snapshot);
      }),
      PBT,
    );
  }, 20_000);

  it('rejects empty keys, unknown categories and invalid tick info', () => {
    const l = createLedger({ gold: 10 });
    const t = { tick: 0, day: 1 };
    expect(() => credit(l, '', 1, 'revenue', 'x', t)).toThrow(LedgerError);
    expect(() => credit(l, 'gold', 1, 'bribe' as Category, 'x', t)).toThrow(LedgerError);
    expect(() => credit(l, 'gold', 1, 'revenue', 'x', { tick: -1, day: 1 })).toThrow(LedgerError);
    expect(() => debit(l, 'gold', 1, 'expense', 'x', { tick: 0, day: 1.5 })).toThrow(LedgerError);
  });

  it('credit refuses to overflow past MAX_SAFE_INTEGER', () => {
    const l = createLedger({ gold: Number.MAX_SAFE_INTEGER });
    expect(() => credit(l, 'gold', 1, 'revenue', 'x', { tick: 0, day: 1 })).toThrow(LedgerError);
  });
});

type GenTxn = { day: number; key: 'gold' | 'timber'; amt: number; cat: Category; tag: string };

const genTxnArb: fc.Arbitrary<GenTxn> = fc.record({
  day: fc.integer({ min: 1, max: 65 }),
  key: fc.constantFrom('gold' as const, 'timber' as const),
  amt: fc.integer({ min: 0, max: 1_000_000 }),
  cat: catArb,
  tag: fc.constantFrom('Haunted Crypt', 'Clockwork Séance', 'Upkeep', 'Wages', 'Potion Parlour'),
});

/** Large enough that no debit in a 300-txn run can fail (300 × 1e6 < 1e12). */
const BANK = 1_000_000_000_000;

function expectedNet(txns: readonly GenTxn[], key: string, day?: number): number {
  let net = 0;
  for (const t of txns) {
    if (t.key !== key || (day !== undefined && t.day !== day)) continue;
    if (t.cat === 'revenue') net += t.amt;
    else if (t.cat === 'expense') net -= t.amt;
  }
  return net;
}

function apply(l: Ledger, t: GenTxn, i: number): Ledger {
  const ti = { tick: t.day * 1200 + i, day: t.day };
  if (t.cat === 'revenue' || t.cat === 'production') return credit(l, t.key, t.amt, t.cat, t.tag, ti);
  const r = debit(l, t.key, t.amt, t.cat, t.tag, ti);
  if (!r.ok) throw new Error(`unexpected debit failure: ${r.error}`);
  return r.value;
}

describe('P5: netProfit equals Σrevenue − Σexpense, across compaction', () => {
  it('per day and overall for days 1..65 with rolling compaction', () => {
    fc.assert(
      fc.property(fc.array(genTxnArb, { maxLength: 300 }), (raw) => {
        // Transactions arrive in day order, as in a running simulation.
        const txns = raw.map((t, i) => ({ t, i })).sort((a, b) => a.t.day - b.t.day || a.i - b.i);
        let l = createLedger({ gold: BANK, timber: BANK });
        let day = 1;

        for (const { t, i } of txns) {
          while (day < t.day) {
            day += 1;
            const before = l;
            l = compactLedger(l, day);
            // Compaction never changes balances or overall profit.
            expect(l.balances).toEqual(before.balances);
            expect(netProfit(l, 'gold')).toBe(netProfit(before, 'gold'));
            // Only the rolling window remains as raw history.
            for (const h of l.history) expect(h.day).toBeGreaterThanOrEqual(day - HISTORY_DAYS + 1);
          }
          l = apply(l, t, i);
        }

        const applied = txns.map(({ t }) => t);
        // Partially compacted (live window) and fully compacted ledgers must agree.
        const partial = compactLedger(l, 65);
        const full = compactLedger(l, 65 + HISTORY_DAYS + 1);
        expect(full.history).toHaveLength(0);

        for (const ledger of [l, partial, full]) {
          for (let d = 0; d <= 66; d++) {
            for (const key of ['gold', 'timber']) {
              const want = expectedNet(applied, key, d);
              expect(netProfit(ledger, key, d)).toBe(want);
              const s = summarizeDay(ledger, key, d);
              expect(s.revenue - s.expense).toBe(want);
            }
          }
          expect(netProfit(ledger, 'gold')).toBe(expectedNet(applied, 'gold'));
          expect(netProfit(ledger, 'timber')).toBe(expectedNet(applied, 'timber'));
          expect(netProfit(ledger, 'ecto')).toBe(0);
          assertBalancesValid(ledger);
        }
      }),
      PBT,
    );
  }, 20_000);

  it('compaction is idempotent and keeps per-tag P&L line items', () => {
    fc.assert(
      fc.property(fc.array(genTxnArb, { maxLength: 120 }), (raw) => {
        let l = createLedger({ gold: BANK, timber: BANK });
        raw.forEach((t, i) => {
          l = apply(l, t, i);
        });
        const once = compactLedger(l, 100);
        const twice = compactLedger(once, 100);
        expect(twice).toEqual(once);

        for (let d = 1; d <= 65; d++) {
          const live = summarizeDay(l, 'gold', d);
          const compacted = summarizeDay(once, 'gold', d);
          expect(compacted).toEqual(live);
        }
      }),
      PBT,
    );
  }, 20_000);
});
