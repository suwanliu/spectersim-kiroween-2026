/**
 * JSON save/load for `SimState`.
 *
 * `serialize` writes object keys in sorted order so equal states always
 * produce byte-identical output. `deserialize` never throws: it validates the
 * schema version, integer non-negative balances, and grid dimensions, and
 * returns a `Result`.
 *
 * App `world` payloads are checked only for presence; apps validate their own
 * world shape (for example inside a `Migrator`).
 */

import { err, ok, TILE_KINDS, type Result, type TileKind } from './grid.js';
import { CATEGORIES, type Category } from './ledger.js';
import type { SimState } from './tick.js';

export const SCHEMA_VERSION = 1;

/**
 * Upgrades a parsed save from `fromVersion` to the current schema. The
 * returned value is validated like any other save; return `null` to reject.
 */
export type Migrator<W> = (raw: Record<string, unknown>, fromVersion: number) => SimState<W> | null;

function sortKeysDeep(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeysDeep);
  if (v !== null && typeof v === 'object') {
    const src = v as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(src).sort()) out[k] = sortKeysDeep(src[k]);
    return out;
  }
  return v;
}

export function serialize<W>(s: SimState<W>): string {
  return JSON.stringify(sortKeysDeep(s));
}

type Rec = Record<string, unknown>;

const isRec = (v: unknown): v is Rec => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonNegInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isUint32 = (v: unknown): v is number => isNonNegInt(v) && v <= 0xffffffff;
const isCategory = (v: unknown): v is Category => typeof v === 'string' && CATEGORIES.includes(v as Category);
const isTileKind = (v: unknown): v is TileKind => typeof v === 'string' && TILE_KINDS.includes(v as TileKind);

function validateGrid(g: unknown): string | null {
  if (!isRec(g)) return 'grid missing';
  const { w, h, tiles, occ } = g;
  if (!isNonNegInt(w) || !isNonNegInt(h) || w < 1 || h < 1) return 'grid dimensions invalid';
  if (!Array.isArray(tiles) || tiles.length !== w * h) return 'grid.tiles length mismatch';
  if (!Array.isArray(occ) || occ.length !== w * h) return 'grid.occ length mismatch';
  if (!tiles.every(isTileKind)) return 'grid.tiles contains unknown tile kind';
  if (!occ.every(isNonNegInt)) return 'grid.occ contains invalid id';
  return null;
}

function validateLedger(l: unknown): string | null {
  if (!isRec(l)) return 'ledger missing';
  const { balances, history, summaries } = l;
  if (!isRec(balances)) return 'ledger.balances missing';
  for (const [k, v] of Object.entries(balances)) {
    if (!isNonNegInt(v)) return `ledger.balances.${k} is not a non-negative integer`;
  }
  if (!Array.isArray(history)) return 'ledger.history missing';
  for (const t of history) {
    if (
      !isRec(t) ||
      !isNonNegInt(t.tick) ||
      !isNonNegInt(t.day) ||
      typeof t.key !== 'string' ||
      !isNonNegInt(t.amount) ||
      !isCategory(t.cat) ||
      typeof t.tag !== 'string'
    ) {
      return 'ledger.history contains invalid transaction';
    }
  }
  if (!Array.isArray(summaries)) return 'ledger.summaries missing';
  for (const s of summaries) {
    if (
      !isRec(s) ||
      !isNonNegInt(s.day) ||
      typeof s.key !== 'string' ||
      !CATEGORIES.every((c) => isNonNegInt(s[c])) ||
      !Array.isArray(s.lines) ||
      !s.lines.every((ln) => isRec(ln) && isCategory(ln.cat) && typeof ln.tag === 'string' && isNonNegInt(ln.amount))
    ) {
      return 'ledger.summaries contains invalid summary';
    }
  }
  return null;
}

function validateState(v: unknown): string | null {
  if (!isRec(v)) return 'state is not an object';
  if (v.version !== SCHEMA_VERSION) return `unsupported version ${String(v.version)}`;
  if (!isNonNegInt(v.tick)) return 'tick invalid';
  if (!isNonNegInt(v.day)) return 'day invalid';
  if (typeof v.tod !== 'number' || !Number.isFinite(v.tod) || v.tod < 0 || v.tod >= 1) return 'tod invalid';
  if (!isRec(v.rng) || !isUint32(v.rng.seed) || !isUint32(v.rng.state)) return 'rng invalid';
  if (!('world' in v) || v.world === undefined) return 'world missing';
  return validateGrid(v.grid) ?? validateLedger(v.ledger);
}

export function deserialize<W>(json: string, migrate?: Migrator<W>): Result<SimState<W>> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (e) {
    return err(`deserialize: invalid JSON (${e instanceof Error ? e.message : String(e)})`);
  }
  if (!isRec(raw)) return err('deserialize: save is not an object');
  const version = raw.version;
  if (typeof version !== 'number' || !Number.isInteger(version)) return err('deserialize: missing version');

  let candidate: unknown = raw;
  if (version !== SCHEMA_VERSION) {
    if (migrate === undefined) return err(`deserialize: version ${version} needs a migrator (current ${SCHEMA_VERSION})`);
    try {
      candidate = migrate(raw, version);
    } catch (e) {
      return err(`deserialize: migration failed (${e instanceof Error ? e.message : String(e)})`);
    }
    if (candidate === null) return err(`deserialize: migrator rejected version ${version}`);
  }

  const problem = validateState(candidate);
  if (problem !== null) return err(`deserialize: ${problem}`);
  return ok(candidate as SimState<W>);
}
