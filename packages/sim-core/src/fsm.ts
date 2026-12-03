/**
 * Minimal finite-state machine for agents (colonists, guests, staff).
 *
 * `transition` is pure with respect to the agent: it returns a new agent and
 * never mutates its input. Hooks receive the app-defined context `C`.
 */

import type { Pt } from './path.js';

export interface StateDef<S extends string, C> {
  /** Return the next state to switch to, or nothing to stay. */
  onTick?(ctx: C, dt: number, agent: Readonly<Agent<S>>): S | void;
  /** Called after the agent has entered this state. */
  onEnter?(ctx: C, agent: Readonly<Agent<S>>): void;
}

export interface Machine<S extends string, C> {
  initial: S;
  states: Record<S, StateDef<S, C>>;
}

export interface Agent<S extends string> {
  id: number;
  name: string;
  role: string;
  state: S;
  pos: Pt;
  path: Pt[];
  /** Progress of the current activity, 0..100. Reset on state change. */
  progress: number;
}

export function defineMachine<S extends string, C>(m: Machine<S, C>): Machine<S, C> {
  if (!Object.prototype.hasOwnProperty.call(m.states, m.initial)) {
    throw new Error(`defineMachine: initial state "${m.initial}" is not defined`);
  }
  return m;
}

/**
 * Runs the current state's `onTick`. When it returns a different, defined
 * state the agent switches to it, `progress` resets to 0 and the new state's
 * `onEnter` runs. Extra fields on `A` are preserved.
 */
export function transition<S extends string, C, A extends Agent<S> = Agent<S>>(
  m: Machine<S, C>,
  a: A,
  ctx: C,
  dt: number,
): A {
  const def = m.states[a.state] as StateDef<S, C> | undefined;
  if (def === undefined) throw new Error(`transition: unknown state "${a.state}"`);
  const next = def.onTick?.(ctx, dt, a);
  if (next === undefined || next === a.state) return a;
  const nextDef = m.states[next] as StateDef<S, C> | undefined;
  if (nextDef === undefined) throw new Error(`transition: "${a.state}" -> unknown state "${next}"`);
  const moved: A = { ...a, state: next, progress: 0 };
  nextDef.onEnter?.(ctx, moved);
  return moved;
}
