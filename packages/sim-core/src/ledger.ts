/**
 * Integer resource ledger with transaction history.
 *
 * Invariants:
 * - Every amount is a non-negative safe integer; anything else throws `LedgerError`.
 * - Balances never go negative: a debit that cannot be covered returns
 *   `{ ok: false }` and the input ledger is left untouched.
 * - All operations are pure and return a new `Ledger`.
 * - `compactLedger` folds days older than the rolling window into
 *   `DaySummary` records without changing any `netProfit` result.
 */

import { err, ok, type Result } from './grid.js';

export type Category = 'revenue' | 'expense' | 'production' | 'consumption';

export const CATEGORIES: readonly Category[] = ['revenue', 'expense', 'production', 'consumption'];

/** Number of most recent days kept as individual transactions. */
export const HISTORY_DAYS = 30;

export interface TickInfo {
  tick: number;
  day: number;
}

export interface Txn {
  tick: number;
  day: number;
  key: string;
  amount: number;
  cat: Category;
  tag: string;
}

export interface DayLine {
  cat: Category;
  tag: string;
  amount: number;
}

export interface DaySummary {
  day: number;
  key: string;
  revenue: number;
  expense: number;
  production: number;
  consumption: number;
  /** Totals grouped by (cat, tag), sorted by category order then tag. */
  lines: DayLine[];
}

export interface Ledger {
  balances: Record<string, number>;
  history: Txn[];
  summaries: DaySummary[];
}

export class LedgerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LedgerError';
  }
}

function assertAmount(amt: number, ctx: string): void {
  if (!Number.isSafeInteger(amt) || amt < 0) {
    throw new LedgerError(`${ctx}: amount must be a non-negative integer, got ${String(amt)}`);
  }
}

function assertKey(key: string, ctx: string): void {
  if (typeof key !== 'string' || key.length === 0) throw new LedgerError(`${ctx}: key must be a non-empty string`);
}

function assertCategory(cat: Category, ctx: string): void {
  if (!CATEGORIES.includes(cat)) throw new LedgerError(`${ctx}: unknown category ${String(cat)}`);
}

function assertTick(t: TickInfo, ctx: string): void {
  if (!Number.isSafeInteger(t.tick) || t.tick < 0 || !Number.isSafeInteger(t.day) || t.day < 0) {
    throw new LedgerError(`${ctx}: tick/day must be non-negative integers`);
  }
}

function balanceOf(l: Ledger, key: string): number {
  return l.balances[key] ?? 0;
}

export function createLedger(initial: Record<string, number> = {}): Ledger {
  const balances: Record<string, number> = {};
  for (const key of Object.keys(initial).sort()) {
    assertKey(key, 'createLedger');
    const v = initial[key] as number;
    assertAmount(v, `createLedger(${key})`);
    balances[key] = v;
  }
  return { balances, history: [], summaries: [] };
}

export function credit(l: Ledger, key: string, amt: number, cat: Category, tag: string, t: TickInfo): Ledger {
  assertKey(key, 'credit');
  assertAmount(amt, 'credit');
  assertCategory(cat, 'credit');
  assertTick(t, 'credit');
  const next = balanceOf(l, key) + amt;
  if (!Number.isSafeInteger(next)) throw new LedgerError(`credit: balance overflow for ${key}`);
  return {
    balances: { ...l.balances, [key]: next },
    history: [...l.history, { tick: t.tick, day: t.day, key, amount: amt, cat, tag }],
    summaries: l.summaries,
  };
}

export function debit(
  l: Ledger,
  key: string,
  amt: number,
  cat: Category,
  tag: string,
  t: TickInfo,
): Result<Ledger> {
  assertKey(key, 'debit');
  assertAmount(amt, 'debit');
  assertCategory(cat, 'debit');
  assertTick(t, 'debit');
  const bal = balanceOf(l, key);
  if (bal < amt) return err(`debit: insufficient ${key} (have ${bal}, need ${amt})`);
  return ok({
    balances: { ...l.balances, [key]: bal - amt },
    history: [...l.history, { tick: t.tick, day: t.day, key, amount: amt, cat, tag }],
    summaries: l.summaries,
  });
}

/** Atomically debits every key in `costs`, or none of them. Keys apply in sorted order. */
export function debitMany(
  l: Ledger,
  costs: Record<string, number>,
  cat: Category,
  tag: string,
  t: TickInfo,
): Result<Ledger> {
  assertCategory(cat, 'debitMany');
  assertTick(t, 'debitMany');
  const keys = Object.keys(costs).sort();
  for (const key of keys) {
    assertKey(key, 'debitMany');
    assertAmount(costs[key] as number, `debitMany(${key})`);
  }
  for (const key of keys) {
    const need = costs[key] as number;
    const bal = balanceOf(l, key);
    if (bal < need) return err(`debitMany: insufficient ${key} (have ${bal}, need ${need})`);
  }
  const balances = { ...l.balances };
  const added: Txn[] = [];
  for (const key of keys) {
    const amt = costs[key] as number;
    balances[key] = balanceOf(l, key) - amt;
    added.push({ tick: t.tick, day: t.day, key, amount: amt, cat, tag });
  }
  return ok({ balances, history: [...l.history, ...added], summaries: l.summaries });
}

export function canAfford(l: Ledger, cost: Record<string, number>): boolean {
  for (const key of Object.keys(cost)) {
    const need = cost[key] as number;
    assertAmount(need, `canAfford(${key})`);
    if (balanceOf(l, key) < need) return false;
  }
  return true;
}

function emptySummary(day: number, key: string): DaySummary {
  return { day, key, revenue: 0, expense: 0, production: 0, consumption: 0, lines: [] };
}

function addToSummary(s: DaySummary, cat: Category, tag: string, amount: number): DaySummary {
  const idx = s.lines.findIndex((ln) => ln.cat === cat && ln.tag === tag);
  const lines = s.lines.slice();
  if (idx === -1) {
    lines.push({ cat, tag, amount });
  } else {
    const prev = lines[idx] as DayLine;
    lines[idx] = { cat, tag, amount: prev.amount + amount };
  }
  const out: DaySummary = { ...s, lines };
  out[cat] = s[cat] + amount;
  return out;
}

function sortLines(lines: DayLine[]): DayLine[] {
  return lines.slice().sort((a, b) => {
    const c = CATEGORIES.indexOf(a.cat) - CATEGORIES.indexOf(b.cat);
    if (c !== 0) return c;
    return a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0;
  });
}

function compareSummary(a: DaySummary, b: DaySummary): number {
  if (a.day !== b.day) return a.day - b.day;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

/**
 * Folds transactions from days older than the rolling `HISTORY_DAYS` window
 * (days `< currentDay - HISTORY_DAYS + 1`) into per-(day, key) summaries.
 * Balances are unchanged and `netProfit` results are preserved exactly.
 */
export function compactLedger(l: Ledger, currentDay: number): Ledger {
  if (!Number.isSafeInteger(currentDay)) throw new LedgerError('compactLedger: currentDay must be an integer');
  const cutoff = currentDay - HISTORY_DAYS + 1;
  const keep: Txn[] = [];
  const old: Txn[] = [];
  for (const txn of l.history) (txn.day < cutoff ? old : keep).push(txn);
  if (old.length === 0) return l;

  const byId = new Map<string, DaySummary>();
  const id = (day: number, key: string): string => `${day}\u0000${key}`;
  for (const s of l.summaries) byId.set(id(s.day, s.key), s);
  for (const txn of old) {
    const k = id(txn.day, txn.key);
    const s = byId.get(k) ?? emptySummary(txn.day, txn.key);
    byId.set(k, addToSummary(s, txn.cat, txn.tag, txn.amount));
  }
  const summaries = [...byId.values()].map((s) => ({ ...s, lines: sortLines(s.lines) })).sort(compareSummary);
  return { balances: l.balances, history: keep, summaries };
}

/**
 * Returns all activity for `key` on `day`, combining compacted summaries and
 * live history.
 */
export function summarizeDay(l: Ledger, key: string, day: number): DaySummary {
  let s = emptySummary(day, key);
  for (const sum of l.summaries) {
    if (sum.day !== day || sum.key !== key) continue;
    for (const ln of sum.lines) s = addToSummary(s, ln.cat, ln.tag, ln.amount);
  }
  for (const txn of l.history) {
    if (txn.day !== day || txn.key !== key) continue;
    s = addToSummary(s, txn.cat, txn.tag, txn.amount);
  }
  return { ...s, lines: sortLines(s.lines) };
}

/**
 * Net profit for `key`: sum of `revenue` minus sum of `expense`, for a single
 * `day` when given, otherwise across all days. Production and consumption do
 * not count toward profit.
 */
export function netProfit(l: Ledger, key: string, day?: number): number {
  let net = 0;
  for (const s of l.summaries) {
    if (s.key !== key || (day !== undefined && s.day !== day)) continue;
    net += s.revenue - s.expense;
  }
  for (const txn of l.history) {
    if (txn.key !== key || (day !== undefined && txn.day !== day)) continue;
    if (txn.cat === 'revenue') net += txn.amount;
    else if (txn.cat === 'expense') net -= txn.amount;
  }
  return net;
}
