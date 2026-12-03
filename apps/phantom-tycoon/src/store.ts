// apps/phantom-tycoon/src/store.ts

import { create } from 'zustand';
import {
  createBus,
  type Bus,
  type FxPopup,
  type Pt,
} from '@spectersim/sim-core';

import {
  type TycoonState,
  type TycoonAction,
  type AttractionType,
  createInitialTycoon,
  createDemoTycoon,
  createDemoFx,
  stepTycoon,
  saveTycoon,
  loadTycoon,
  hasSavedTycoon,
} from './sim/world';

import { sfx } from './audio';

// ─── Store Types ─────────────────────────────────────────────────────────────

type Screen = 'title' | 'play';
type RosterTab = 'guests' | 'staff';

interface EntitySelection {
  kind: 'guest' | 'staff' | 'attraction';
  id: number;
}

interface Camera {
  x: number;
  y: number;
  zoom: number;
}

interface TycoonStore {
  // State
  screen: Screen;
  sim: TycoonState;
  fx: FxPopup[];
  goldDelta: number;
  speed: 0 | 1 | 2 | 4;
  selectedAttraction: AttractionType | null;
  rosterOpen: boolean;
  rosterTab: RosterTab;
  pnlOpen: boolean;
  pnlDay: number;
  selectedEntity: EntitySelection | null;
  camera: Camera;
  hoverTile: Pt | null;
  fxTime: number;
  frozenFxTime: number | null;
  muted: boolean;
  
  // Internal
  bus: Bus;
  loopHandle: number | null;
  
  // Actions
  startNewGame: () => void;
  continueGame: () => void;
  startDemo: () => void;
  tick: (steps?: number) => void;
  buildOnPlot: (plotId: number) => void;
  upgradePath: () => void;
  setSpeed: (speed: 0 | 1 | 2 | 4) => void;
  selectAttraction: (type: AttractionType | null) => void;
  toggleRoster: (open?: boolean, tab?: RosterTab) => void;
  togglePnL: (open?: boolean, day?: number) => void;
  selectEntity: (entity: EntitySelection | null) => void;
  setCamera: (camera: Partial<Camera>) => void;
  setHoverTile: (pt: Pt | null) => void;
  setFrozenFxTime: (t: number | null) => void;
  toggleMute: () => void;
  save: () => void;
  loadDemoScene: (scene: 'title' | 'grounds' | 'roster' | 'pnl') => void;
}

// ─── Store ───────────────────────────────────────────────────────────────────

export const useTycoonStore = create<TycoonStore>((set, get) => {
  const bus = createBus();
  
  // Load mute preference
  const storedMuted = localStorage.getItem('specter:muted');
  const initialMuted = storedMuted === 'true';
  
  if (initialMuted) {
    sfx.setMuted(true);
  }
  
  return {
    // Initial state
    screen: 'title',
    sim: createInitialTycoon(),
    fx: [],
    goldDelta: 0,
    speed: 1,
    selectedAttraction: null,
    rosterOpen: false,
    rosterTab: 'guests',
    pnlOpen: false,
    pnlDay: 1,
    selectedEntity: null,
    camera: { x: 20, y: 12, zoom: 1.0 },
    hoverTile: null,
    fxTime: 0,
    frozenFxTime: null,
    muted: initialMuted,
    bus,
    loopHandle: null,
    
    // Actions
    startNewGame: () => {
      const sim = createInitialTycoon();
      set({
        screen: 'play',
        sim,
        fx: [],
        goldDelta: 0,
        speed: 1,
        selectedAttraction: null,
        rosterOpen: false,
        pnlOpen: false,
        selectedEntity: null,
        camera: { x: 20, y: 12, zoom: 1.0 },
        hoverTile: null,
      });
      
      sfx.play('click');
      get().save();
    },
    
    continueGame: () => {
      const loaded = loadTycoon();
      if (loaded) {
        set({
          screen: 'play',
          sim: loaded,
          fx: [],
          goldDelta: 0,
          speed: 1,
          selectedAttraction: null,
          rosterOpen: false,
          pnlOpen: false,
          selectedEntity: null,
        });
        
        sfx.play('click');
      }
    },
    
    startDemo: () => {
      const sim = createDemoTycoon();
      set({
        screen: 'play',
        sim,
        fx: createDemoFx(),
        goldDelta: 0,
        speed: 1,
        selectedAttraction: null,
        rosterOpen: false,
        pnlOpen: false,
        selectedEntity: null,
        camera: { x: 20, y: 12, zoom: 1.0 },
        hoverTile: null,
      });
      
      sfx.play('click');
    },
    
    tick: (steps = 1) => {
      const { sim, bus, speed, fx } = get();
      
      if (speed === 0 && steps === 1) return;
      
      const prevGold = sim.ledger.balances['gold'] ?? 0;
      let nextSim = sim;
      
      for (let i = 0; i < steps; i++) {
        nextSim = stepTycoon(nextSim, [], bus);
      }
      
      const newGold = nextSim.ledger.balances['gold'] ?? 0;
      const delta = newGold - prevGold;
      
      // Drain events and add FX
      const events = bus.drain();
      const newFx = [...fx];
      
      for (const event of events) {
        if (event.type === 'income') {
          const payload = event.payload as { amount: number };
          newFx.push({
            id: Date.now() + Math.random(),
            text: `+$${payload.amount}`,
            color: '#fbbf24',
            x: 20 + Math.random() * 10 - 5,
            y: 12 + Math.random() * 6 - 3,
            ttl: 60,
            maxTtl: 60,
          });
          
          sfx.play('coin');
        } else if (event.type === 'built') {
          sfx.play('build');
        } else if (event.type === 'dayEnd') {
          // Auto-open P&L
          set({ pnlOpen: true, pnlDay: nextSim.day });
        }
      }
      
      // Update FX TTL and cap to at most 4 active popups
      const updatedFx = newFx
        .map(f => ({ ...f, ttl: f.ttl - steps }))
        .filter(f => f.ttl > 0)
        .slice(0, 4);
      
      set({
        sim: nextSim,
        fx: updatedFx,
        goldDelta: delta,
        fxTime: get().fxTime + steps * 0.1,
      });
      
      // Auto-save every 10 seconds
      if (nextSim.tick % 100 === 0) {
        get().save();
      }
    },
    
    buildOnPlot: (plotId: number) => {
      const { sim, selectedAttraction, bus } = get();
      if (!selectedAttraction) return;
      
      const prevGold = sim.ledger.balances['gold'] ?? 0;
      
      const action: TycoonAction = {
        type: 'build',
        plotId,
        attraction: selectedAttraction,
      };
      
      const nextSim = stepTycoon(sim, [action], bus);
      
      const newGold = nextSim.ledger.balances['gold'] ?? 0;
      
      if (newGold < prevGold) {
        sfx.play('build');
        set({ sim: nextSim, selectedAttraction: null });
        get().save();
      }
    },
    
    upgradePath: () => {
      const { sim, bus } = get();
      const prevGold = sim.ledger.balances['gold'] ?? 0;
      
      const action: TycoonAction = { type: 'upgradePath' };
      const nextSim = stepTycoon(sim, [action], bus);
      
      const newGold = nextSim.ledger.balances['gold'] ?? 0;
      
      if (newGold < prevGold) {
        sfx.play('build');
        set({ sim: nextSim });
        get().save();
      }
    },
    
    setSpeed: (speed: 0 | 1 | 2 | 4) => {
      set({ speed });
      sfx.play('click');
    },
    
    selectAttraction: (type: AttractionType | null) => {
      set({ selectedAttraction: type });
      sfx.play('click');
    },
    
    toggleRoster: (open?: boolean, tab?: RosterTab) => {
      const current = get().rosterOpen;
      set({
        rosterOpen: open ?? !current,
        rosterTab: tab ?? get().rosterTab,
        pnlOpen: false,
      });
      sfx.play('click');
    },
    
    togglePnL: (open?: boolean, day?: number) => {
      const current = get().pnlOpen;
      const newOpen = open ?? !current;
      
      set({
        pnlOpen: newOpen,
        pnlDay: day ?? get().sim.day,
        rosterOpen: false,
      });
      
      if (newOpen) {
        sfx.play('click');
      }
    },
    
    selectEntity: (entity: EntitySelection | null) => {
      set({ selectedEntity: entity });
      if (entity) {
        sfx.play('click');
      }
    },
    
    setCamera: (camera: Partial<Camera>) => {
      set({ camera: { ...get().camera, ...camera } });
    },
    
    setHoverTile: (pt: Pt | null) => {
      set({ hoverTile: pt });
    },
    
    setFrozenFxTime: (t: number | null) => {
      set({ frozenFxTime: t });
    },
    
    toggleMute: () => {
      const newMuted = !get().muted;
      set({ muted: newMuted });
      sfx.setMuted(newMuted);
      localStorage.setItem('specter:muted', String(newMuted));
    },
    
    save: () => {
      saveTycoon(get().sim);
    },
    
    loadDemoScene: (scene: 'title' | 'grounds' | 'roster' | 'pnl') => {
      const demo = createDemoTycoon();
      
      const baseState = {
        sim: demo,
        fx: createDemoFx(),
        speed: 0 as const,
        camera: { x: 20, y: 12, zoom: 1.0 },
        selectedEntity: null,
        goldDelta: 0,
      };
      
      if (scene === 'title') {
        set({
          ...baseState,
          screen: 'title',
          selectedAttraction: null,
          rosterOpen: false,
          pnlOpen: false,
          hoverTile: null,
        });
      } else if (scene === 'grounds') {
        set({
          ...baseState,
          screen: 'play',
          selectedAttraction: 'potion_parlour',
          rosterOpen: false,
          pnlOpen: false,
          hoverTile: { x: 24, y: 6 },
        });
      } else if (scene === 'roster') {
        set({
          ...baseState,
          screen: 'play',
          selectedAttraction: null,
          rosterOpen: true,
          rosterTab: 'staff',
          pnlOpen: false,
          selectedEntity: { kind: 'staff', id: 102 },
          hoverTile: null,
        });
      } else if (scene === 'pnl') {
        set({
          ...baseState,
          screen: 'play',
          selectedAttraction: null,
          rosterOpen: false,
          pnlOpen: true,
          pnlDay: 7,
          hoverTile: null,
        });
      }
    },
  };
});

// ─── Capture Hook ────────────────────────────────────────────────────────────

if (typeof window !== 'undefined') {
  (window as any).__SPECTER_CAPTURE__ = {
    ready: Promise.resolve(),
    setScene: async (id: string) => {
      const scene = id as 'title' | 'grounds' | 'roster' | 'pnl';
      useTycoonStore.getState().loadDemoScene(scene);
      await new Promise(resolve => setTimeout(resolve, 100));
    },
    advance: (ticks: number) => {
      useTycoonStore.getState().tick(ticks);
    },
    freezeFx: (t: number) => {
      useTycoonStore.getState().setFrozenFxTime(t);
    },
    state: () => {
      return useTycoonStore.getState().sim;
    },
  };
}
