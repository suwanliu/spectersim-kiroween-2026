// apps/crypt-colony/src/store.ts

import { create } from 'zustand';
import { createBus, createRng, type Pt, canPlace } from '@spectersim/sim-core';
import {
  type ColonyState,
  type ColonyAction,
  type FxPopup,
  createInitialColony,
  createDemoColony,
  createDemoFx,
  stepColony,
  saveColony,
  loadColony,
  hasSavedColony,
  colonySystems,
  getBuildingDef,
} from './sim/world';
import { type BuildingType } from './sim/catalog';
import { sfx } from './audio';

interface ColonyStore {
  sim: ColonyState;
  fx: FxPopup[];
  speed: 0 | 1 | 2 | 4;
  selectedBuild: BuildingType | null;
  buildMenuOpen: boolean;
  selectedColonistId: number | null;
  selectedStructureId: number | null;
  camera: { x: number; y: number; zoom: number };
  hoverTile: Pt | null;
  fxTime: number;
  frozenFxTime: number | null;
  muted: boolean;

  tick: (steps?: number) => void;
  placeBuilding: (x: number, y: number) => void;
  removeSelectedStructure: () => void;
  stokeSelectedHearth: () => void;
  setSpeed: (speed: 0 | 1 | 2 | 4) => void;
  selectBuild: (type: BuildingType | null) => void;
  toggleBuildMenu: (open?: boolean) => void;
  selectColonist: (id: number | null) => void;
  selectStructure: (id: number | null) => void;
  setCamera: (camera: Partial<ColonyStore['camera']>) => void;
  setHoverTile: (pt: Pt | null) => void;
  setFrozenFxTime: (t: number | null) => void;
  toggleMute: () => void;
  save: () => void;
  load: () => void;
  newGame: () => void;
  loadDemoScene: (scene: 'map' | 'build' | 'night' | 'inspector') => void;
}

export const useColonyStore = create<ColonyStore>((set, get) => ({
  sim: createInitialColony(),
  fx: [],
  speed: 1,
  selectedBuild: null,
  buildMenuOpen: false,
  selectedColonistId: null,
  selectedStructureId: null,
  camera: { x: 18, y: 11, zoom: 1.0 },
  hoverTile: null,
  fxTime: 0,
  frozenFxTime: null,
  muted: localStorage.getItem('specter:muted') === 'true',

  tick: (steps = 1) => {
    const state = get();
    let sim = state.sim;
    const bus = createBus();
    const actions: ColonyAction[] = [];

    for (let i = 0; i < steps; i++) {
      // Apply systems
      const rng = createRng(sim.rng.seed, sim.rng.state);
      for (const system of colonySystems) {
        sim = system(sim, 100, actions, rng, bus);
      }
      // Update tick, day, tod
      sim = {
        ...sim,
        tick: sim.tick + 1,
        day: Math.floor(sim.tick / 1200) + 1,
        tod: (sim.tick % 1200) / 1200,
      };
    }

    const events = bus.drain();
    const newFx = [...state.fx];

    for (const event of events) {
      if (event.type === 'income') {
        const payload = event.payload as { key: string; amount: number };
        newFx.push({
          id: Date.now() + Math.random(),
          text: `+${payload.amount} ${payload.key}`,
          color: '#34d399',
          x: Math.random() * 36,
          y: Math.random() * 22,
          ttl: 60,
          maxTtl: 60,
        });
        if (!state.muted) sfx.play('coin');
      } else if (event.type === 'alert') {
        if (!state.muted) sfx.play('alert');
      } else if (event.type === 'built') {
        if (!state.muted) sfx.play('build');
      }
    }

    set({ sim, fx: newFx.filter((f) => f.ttl > 0), fxTime: state.fxTime + steps });
  },

  placeBuilding: (x: number, y: number) => {
    const state = get();
    if (!state.selectedBuild) return;

    const def = getBuildingDef(state.selectedBuild);
    const fp = { x, y, w: def.w, h: def.h };

    if (!canPlace(state.sim.grid, fp)) return;

    const bus = createBus();
    const actions: ColonyAction[] = [{ type: 'place', building: state.selectedBuild, x, y }];

    let sim = state.sim;
    const rng = createRng(sim.rng.seed, sim.rng.state);
    for (const system of colonySystems) {
      sim = system(sim, 100, actions, rng, bus);
    }

    const events = bus.drain();
    if (events.some((e) => e.type === 'built')) {
      if (!state.muted) sfx.play('build');
      set({ sim, selectedBuild: null });
    }
  },

  removeSelectedStructure: () => {
    const state = get();
    if (state.selectedStructureId === null) return;

    const bus = createBus();
    const actions: ColonyAction[] = [{ type: 'remove', id: state.selectedStructureId }];

    let sim = state.sim;
    const rng = createRng(sim.rng.seed, sim.rng.state);
    for (const system of colonySystems) {
      sim = system(sim, 100, actions, rng, bus);
    }

    set({ sim, selectedStructureId: null });
  },

  stokeSelectedHearth: () => {
    const state = get();
    if (state.selectedStructureId === null) return;

    const structure = state.sim.world.structures.find((s) => s.id === state.selectedStructureId);
    if (!structure || structure.type !== 'soul_hearth') return;

    // Simple stoke action (would need ledger debit in real impl)
    if (!state.muted) sfx.play('click');
  },

  setSpeed: (speed) => {
    set({ speed });
    if (!get().muted) sfx.play('click');
  },

  selectBuild: (type) => {
    set({ selectedBuild: type });
    if (!get().muted) sfx.play('click');
  },

  toggleBuildMenu: (open) => {
    const state = get();
    const newOpen = open !== undefined ? open : !state.buildMenuOpen;
    set({ buildMenuOpen: newOpen });
    if (!state.muted) sfx.play('click');
  },

  selectColonist: (id) => {
    set({ selectedColonistId: id, selectedStructureId: null });
    if (id !== null && !get().muted) sfx.play('click');
  },

  selectStructure: (id) => {
    set({ selectedStructureId: id, selectedColonistId: null });
    if (id !== null && !get().muted) sfx.play('click');
  },

  setCamera: (camera) => {
    set({ camera: { ...get().camera, ...camera } });
  },

  setHoverTile: (pt) => {
    set({ hoverTile: pt });
  },

  setFrozenFxTime: (t) => {
    set({ frozenFxTime: t });
  },

  toggleMute: () => {
    const newMuted = !get().muted;
    set({ muted: newMuted });
    localStorage.setItem('specter:muted', String(newMuted));
    sfx.setMuted(newMuted);
  },

  save: () => {
    saveColony(get().sim);
    if (!get().muted) sfx.play('click');
  },

  load: () => {
    const loaded = loadColony();
    if (loaded) {
      set({ sim: loaded, fx: [], selectedBuild: null, selectedColonistId: null, selectedStructureId: null });
      if (!get().muted) sfx.play('click');
    }
  },

  newGame: () => {
    set({
      sim: createInitialColony(),
      fx: [],
      speed: 1,
      selectedBuild: null,
      buildMenuOpen: false,
      selectedColonistId: null,
      selectedStructureId: null,
      camera: { x: 18, y: 11, zoom: 1.0 },
      hoverTile: null,
      fxTime: 0,
      frozenFxTime: null,
    });
    if (!get().muted) sfx.play('click');
  },

  loadDemoScene: (scene) => {
    const demo = createDemoColony();
    const fx = createDemoFx();
    const camera = { x: 18, y: 11, zoom: 1.0 };

    if (scene === 'map') {
      set({
        sim: demo,
        fx,
        speed: 0,
        selectedBuild: null,
        buildMenuOpen: false,
        selectedColonistId: null,
        selectedStructureId: null,
        camera,
        hoverTile: null,
        frozenFxTime: 0.5,
      });
    } else if (scene === 'build') {
      set({
        sim: demo,
        fx,
        speed: 0,
        selectedBuild: 'alchemist_lab',
        buildMenuOpen: true,
        selectedColonistId: null,
        selectedStructureId: null,
        camera,
        hoverTile: { x: 21, y: 9 },
        frozenFxTime: 0.5,
      });
    } else if (scene === 'night') {
      const nightDemo = { ...demo, tod: 0.85 };
      set({
        sim: nightDemo,
        fx,
        speed: 0,
        selectedBuild: null,
        buildMenuOpen: false,
        selectedColonistId: null,
        selectedStructureId: null,
        camera,
        hoverTile: null,
        frozenFxTime: 0.5,
      });
    } else if (scene === 'inspector') {
      set({
        sim: demo,
        fx,
        speed: 0,
        selectedBuild: null,
        buildMenuOpen: false,
        selectedColonistId: 0,
        selectedStructureId: null,
        camera,
        hoverTile: null,
        frozenFxTime: 0.5,
      });
    }
  },
}));
