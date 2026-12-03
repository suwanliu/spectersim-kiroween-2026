/**
 * Fixed-timestep simulation step and a render loop driver.
 *
 * `step` is pure: it rebuilds the RNG from `s.rng`, runs each system in order,
 * advances tick/day/time-of-day, and returns a new state with the updated RNG
 * snapshot. Events are only queued on the bus.
 *
 * `createLoop` never touches `window` directly. It uses an injected scheduler,
 * falling back to `globalThis.requestAnimationFrame` / `setTimeout` if present.
 */

import { createBus, type Bus } from './events.js';
import type { Grid } from './grid.js';
import type { Ledger } from './ledger.js';
import { createRng, type Rng, type RngState } from './rng.js';

export const TICK_HZ = 10;
export const TICK_MS = 1000 / TICK_HZ;
/** One in-game day: 1200 ticks = 2 minutes at 1x. */
export const TICKS_PER_DAY = 1200;

export interface SimState<W> {
  version: number;
  tick: number;
  day: number;
  /** Time of day in [0, 1). */
  tod: number;
  rng: RngState;
  grid: Grid;
  ledger: Ledger;
  world: W;
}

export type System<W, A> = (s: SimState<W>, dt: number, actions: readonly A[], rng: Rng, bus: Bus) => SimState<W>;

/**
 * Advances the simulation by one tick. Emits `dayEnd` (payload `{ day }` of the
 * day that just ended) when the tick crosses a day boundary.
 */
export function step<W, A>(
  s: SimState<W>,
  dt: number,
  actions: readonly A[],
  systems: readonly System<W, A>[],
  bus: Bus = createBus(),
): SimState<W> {
  const rng = createRng(s.rng.seed, s.rng.state);
  let cur = s;
  for (const sys of systems) cur = sys(cur, dt, actions, rng, bus);

  const tick = cur.tick + 1;
  const phase = tick % TICKS_PER_DAY;
  let day = cur.day;
  if (phase === 0) {
    bus.emit({ type: 'dayEnd', payload: { day }, tick });
    day += 1;
  }
  return { ...cur, tick, day, tod: phase / TICKS_PER_DAY, rng: rng.snapshot() };
}

export type Speed = 0 | 1 | 2 | 4;

export interface Scheduler {
  request(cb: (now: number) => void): number;
  cancel(handle: number): void;
}

export interface LoopOptions {
  hz?: number;
  speed?: Speed;
  /** Called once per fixed step with `dt` in ms. */
  onStep(dt: number): void;
  /** Called once per frame with interpolation `alpha` in [0, 1). */
  onRender(alpha: number, now: number): void;
  scheduler?: Scheduler;
  /** Upper bound on steps per frame so a stalled tab cannot spiral. */
  maxStepsPerFrame?: number;
}

export interface Loop {
  start(): void;
  stop(): void;
  setSpeed(n: Speed): void;
  getSpeed(): Speed;
  isRunning(): boolean;
}

type TimerGlobals = {
  requestAnimationFrame?: (cb: (now: number) => void) => number;
  cancelAnimationFrame?: (h: number) => void;
  setTimeout?: (cb: () => void, ms: number) => number;
  clearTimeout?: (h: number) => void;
  performance?: { now(): number };
};

function defaultScheduler(): Scheduler {
  const g = globalThis as unknown as TimerGlobals;
  const raf = g.requestAnimationFrame;
  const caf = g.cancelAnimationFrame;
  if (raf && caf) return { request: (cb) => raf(cb), cancel: (h) => caf(h) };
  const st = g.setTimeout;
  const ct = g.clearTimeout;
  if (st && ct) {
    const now = (): number => g.performance?.now() ?? Date.now();
    return { request: (cb) => st(() => cb(now()), 16), cancel: (h) => ct(h) };
  }
  throw new Error('createLoop: no scheduler available; pass opts.scheduler');
}

export function createLoop(opts: LoopOptions): Loop {
  const hz = opts.hz ?? TICK_HZ;
  if (!(hz > 0) || !Number.isFinite(hz)) throw new RangeError(`createLoop: invalid hz ${hz}`);
  const stepMs = 1000 / hz;
  const maxSteps = Math.max(1, Math.floor(opts.maxStepsPerFrame ?? 16));
  const maxFrameMs = 250;
  const sched = opts.scheduler ?? defaultScheduler();

  let speed: Speed = opts.speed ?? 1;
  let running = false;
  let handle = -1;
  let last: number | null = null;
  let acc = 0;

  const frame = (now: number): void => {
    if (!running) return;
    const elapsed = last === null ? 0 : Math.min(Math.max(now - last, 0), maxFrameMs);
    last = now;
    if (speed === 0) {
      acc = 0;
    } else {
      acc += elapsed * speed;
      let n = 0;
      while (acc >= stepMs && n < maxSteps) {
        opts.onStep(stepMs);
        acc -= stepMs;
        n++;
      }
      if (n === maxSteps && acc >= stepMs) acc = 0; // drop backlog
    }
    opts.onRender(acc / stepMs, now);
    handle = sched.request(frame);
  };

  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      acc = 0;
      handle = sched.request(frame);
    },
    stop() {
      if (!running) return;
      running = false;
      sched.cancel(handle);
    },
    setSpeed(n) {
      speed = n;
    },
    getSpeed() {
      return speed;
    },
    isRunning() {
      return running;
    },
  };
}
