/**
 * Event bus and floating FX popups.
 *
 * Inside `step()` systems only queue events with `emit`. Apps call `drain()`
 * after each step; draining returns the queued events in emit order and
 * dispatches them to `on` listeners at that point (never during `step`).
 *
 * FX popups are presentation state and are never saved.
 */

export type SimEventType = 'built' | 'removed' | 'income' | 'expense' | 'alert' | 'season' | 'dayEnd';

export interface SimEvent {
  type: SimEventType;
  payload: unknown;
  tick: number;
}

export interface Bus {
  emit(e: SimEvent): void;
  /** Subscribe to drained events of type `t`. Returns an unsubscribe function. */
  on(t: SimEventType, fn: (e: SimEvent) => void): () => void;
  /** Removes and returns every queued event, dispatching each to listeners. */
  drain(): SimEvent[];
}

export function createBus(): Bus {
  let queue: SimEvent[] = [];
  const listeners = new Map<SimEventType, Set<(e: SimEvent) => void>>();

  return {
    emit(e) {
      queue.push(e);
    },
    on(t, fn) {
      let set = listeners.get(t);
      if (set === undefined) {
        set = new Set();
        listeners.set(t, set);
      }
      set.add(fn);
      return () => {
        listeners.get(t)?.delete(fn);
      };
    },
    drain() {
      const out = queue;
      queue = [];
      for (const e of out) {
        const set = listeners.get(e.type);
        if (set === undefined) continue;
        for (const fn of [...set]) fn(e);
      }
      return out;
    },
  };
}

export interface FxPopup {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
  /** Remaining lifetime in ticks. */
  ttl: number;
  /** Initial lifetime in ticks, for fade/rise interpolation. */
  maxTtl: number;
}

export interface FxEmitter {
  spawn(text: string, color: string, x: number, y: number, ttl?: number): FxPopup;
  /** Ages every popup by `ticks` and drops expired ones. */
  update(ticks?: number): void;
  list(): readonly FxPopup[];
  clear(): void;
}

export function createFxEmitter(opts: { max?: number; defaultTtl?: number } = {}): FxEmitter {
  const max = Math.max(1, Math.floor(opts.max ?? 64));
  const defaultTtl = Math.max(1, Math.floor(opts.defaultTtl ?? 15));
  let nextId = 1;
  let popups: FxPopup[] = [];

  return {
    spawn(text, color, x, y, ttl = defaultTtl) {
      const life = Math.max(1, Math.floor(ttl));
      const p: FxPopup = { id: nextId++, text, color, x, y, ttl: life, maxTtl: life };
      popups.push(p);
      if (popups.length > max) popups = popups.slice(popups.length - max);
      return p;
    },
    update(ticks = 1) {
      popups = popups
        .map((p) => ({ ...p, ttl: p.ttl - ticks }))
        .filter((p) => p.ttl > 0);
    },
    list() {
      return popups;
    },
    clear() {
      popups = [];
    },
  };
}
