/**
 * Mulberry32 seeded PRNG.
 *
 * The full generator state is a single uint32, so it can be stored inside
 * `SimState.rng` and restored to resume the exact same random sequence.
 */

export interface RngState {
  seed: number;
  state: number;
}

export interface Rng {
  /** Original seed (uint32). */
  seed: number;
  /** Current internal state (uint32). */
  state: number;
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform integer in [min, maxExcl). */
  int(min: number, maxExcl: number): number;
  /** Uniform element of a non-empty array. */
  pick<T>(a: readonly T[]): T;
  /** Serializable copy of the current state. */
  snapshot(): RngState;
}

const UINT32_RANGE = 4294967296;

export function createRng(seed: number, state?: number): Rng {
  if (!Number.isFinite(seed)) throw new RangeError(`createRng: seed must be finite, got ${seed}`);
  if (state !== undefined && !Number.isFinite(state)) {
    throw new RangeError(`createRng: state must be finite, got ${state}`);
  }
  const seed32 = seed >>> 0;
  let s = (state ?? seed32) >>> 0;

  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  };

  const int = (min: number, maxExcl: number): number => {
    if (!Number.isInteger(min) || !Number.isInteger(maxExcl) || maxExcl <= min) {
      throw new RangeError(`Rng.int: invalid range [${min}, ${maxExcl})`);
    }
    return min + Math.floor(next() * (maxExcl - min));
  };

  const pick = <T>(a: readonly T[]): T => {
    if (a.length === 0) throw new RangeError('Rng.pick: empty array');
    // The index is always in range, so the cast only narrows away the
    // `undefined` added by noUncheckedIndexedAccess.
    return a[int(0, a.length)] as T;
  };

  return {
    seed: seed32,
    get state(): number {
      return s;
    },
    set state(v: number) {
      if (!Number.isFinite(v)) throw new RangeError(`Rng.state must be finite, got ${v}`);
      s = v >>> 0;
    },
    next,
    int,
    pick,
    snapshot: (): RngState => ({ seed: seed32, state: s }),
  };
}
