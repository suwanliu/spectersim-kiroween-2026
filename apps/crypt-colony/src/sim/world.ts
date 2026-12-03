// apps/crypt-colony/src/sim/world.ts

import {
  type SimState,
  type Grid,
  type Pt,
  type Ledger,
  type Bus,
  type System,
  createRng,
  createGrid,
  canPlace,
  placeStructure,
  removeStructure,
  walkable,
  findPath,
  createLedger,
  credit,
  debit,
  debitMany,
  canAfford,
  compactLedger,
  SCHEMA_VERSION,
  TICKS_PER_DAY,
  serialize,
  deserialize,
  type Result,
} from '@spectersim/sim-core';
import {
  type BuildingType,
  type BuildingDef,
  BUILDINGS,
  type SeasonName,
  SEASONS,
  DAYS_PER_SEASON,
  RESOURCE_KEYS,
} from './catalog';

export type ColonistState =
  | 'idle'
  | 'walking'
  | 'chopping'
  | 'hauling'
  | 'crafting'
  | 'building'
  | 'farming'
  | 'warming'
  | 'resting';

export interface Colonist {
  id: number;
  name: string;
  role: string;
  state: ColonistState;
  pos: Pt;
  path: Pt[];
  progress: number;
  stamina: number;
  bodyHeat: number;
  taskLabel: string;
  targetStructureId: number | null;
  prevPos: Pt;
  color: string;
}

export interface ColonyStructure {
  id: number;
  type: BuildingType;
  fp: { x: number; y: number; w: number; h: number };
  built: number;
  lit: boolean;
}

export interface ColonyWorld {
  structures: ColonyStructure[];
  colonists: Colonist[];
  seasonIndex: number;
  warmth: number;
  nextStructureId: number;
  lastHourTick: number;
  rates: Record<string, number>;
  alertMessage: string | null;
}

export type ColonyAction =
  | { type: 'place'; building: BuildingType; x: number; y: number }
  | { type: 'remove'; id: number }
  | { type: 'stoke'; id: number };

export type ColonyState = SimState<ColonyWorld>;

export function getBuildingDef(type: BuildingType): BuildingDef {
  const def = BUILDINGS.find((b) => b.type === type);
  if (!def) throw new Error(`Unknown building type: ${type}`);
  return def;
}

export function createInitialColony(seed = 0x5ec7e2): ColonyState {
  const rng = createRng(seed);
  let grid = createGrid(36, 22, 'moss');

  // Central cobble courtyard (12×8)
  for (let y = 7; y < 15; y++) {
    for (let x = 10; x < 22; x++) {
      grid.tiles[y * grid.w + x] = 'cobble';
    }
  }

  // Crypt stone edges (outer 2 cells on left/right/top)
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < 2; x++) {
      grid.tiles[y * grid.w + x] = 'crypt';
    }
    for (let x = grid.w - 2; x < grid.w; x++) {
      grid.tiles[y * grid.w + x] = 'crypt';
    }
  }
  for (let x = 2; x < grid.w - 2; x++) {
    for (let y = 0; y < 2; y++) {
      grid.tiles[y * grid.w + x] = 'crypt';
    }
  }

  // Small water pond bottom-right (3×2)
  for (let y = grid.h - 3; y < grid.h - 1; y++) {
    for (let x = grid.w - 5; x < grid.w - 2; x++) {
      grid.tiles[y * grid.w + x] = 'water';
    }
  }

  // Fog outer rim
  for (let y = 0; y < grid.h; y++) {
    if (y < 1 || y >= grid.h - 1) {
      for (let x = 0; x < grid.w; x++) {
        if (grid.tiles[y * grid.w + x] === 'moss') {
          grid.tiles[y * grid.w + x] = 'fog';
        }
      }
    } else {
      if (grid.tiles[y * grid.w + 0] === 'moss') grid.tiles[y * grid.w + 0] = 'fog';
      if (grid.tiles[y * grid.w + 1] === 'moss') grid.tiles[y * grid.w + 1] = 'fog';
      if (grid.tiles[y * grid.w + (grid.w - 1)] === 'moss')
        grid.tiles[y * grid.w + (grid.w - 1)] = 'fog';
      if (grid.tiles[y * grid.w + (grid.w - 2)] === 'moss')
        grid.tiles[y * grid.w + (grid.w - 2)] = 'fog';
    }
  }

  const ledger = createLedger({ timber: 60, stone: 50, ecto: 10, rations: 40 });

  // Pre-built Soul Hearth at center (16, 9)
  const hearthDef = getBuildingDef('soul_hearth');
  const hearth: ColonyStructure = {
    id: 1,
    type: 'soul_hearth',
    fp: { x: 16, y: 9, w: hearthDef.w, h: hearthDef.h },
    built: 100,
    lit: true,
  };
  const hearthResult = placeStructure(grid, hearth);
  if (!hearthResult.ok) throw new Error(hearthResult.error);
  grid = hearthResult.value;

  // Pre-built Crypt Quarters at (12, 9)
  const quartersDef = getBuildingDef('crypt_quarters');
  const quarters: ColonyStructure = {
    id: 2,
    type: 'crypt_quarters',
    fp: { x: 12, y: 9, w: quartersDef.w, h: quartersDef.h },
    built: 100,
    lit: false,
  };
  const quartersResult = placeStructure(grid, quarters);
  if (!quartersResult.ok) throw new Error(quartersResult.error);
  grid = quartersResult.value;

  const colonists: Colonist[] = [
    {
      id: 0,
      name: 'Mara',
      role: 'Woodcutter',
      state: 'idle',
      pos: { x: 14, y: 10 },
      path: [],
      progress: 0,
      stamina: 100,
      bodyHeat: 80,
      taskLabel: '',
      targetStructureId: null,
      prevPos: { x: 14, y: 10 },
      color: '#f5a623',
    },
    {
      id: 1,
      name: 'Bram',
      role: 'Hauler',
      state: 'idle',
      pos: { x: 15, y: 11 },
      path: [],
      progress: 0,
      stamina: 100,
      bodyHeat: 80,
      taskLabel: '',
      targetStructureId: null,
      prevPos: { x: 15, y: 11 },
      color: '#94a3b8',
    },
    {
      id: 2,
      name: 'Vesper',
      role: 'Alchemist',
      state: 'idle',
      pos: { x: 17, y: 10 },
      path: [],
      progress: 0,
      stamina: 100,
      bodyHeat: 80,
      taskLabel: '',
      targetStructureId: null,
      prevPos: { x: 17, y: 10 },
      color: '#38f2d8',
    },
    {
      id: 3,
      name: 'Orin',
      role: 'Builder',
      state: 'idle',
      pos: { x: 16, y: 12 },
      path: [],
      progress: 0,
      stamina: 100,
      bodyHeat: 80,
      taskLabel: '',
      targetStructureId: null,
      prevPos: { x: 16, y: 12 },
      color: '#fb923c',
    },
    {
      id: 4,
      name: 'Sable',
      role: 'Farmer',
      state: 'idle',
      pos: { x: 18, y: 11 },
      path: [],
      progress: 0,
      stamina: 100,
      bodyHeat: 80,
      taskLabel: '',
      targetStructureId: null,
      prevPos: { x: 18, y: 11 },
      color: '#34d399',
    },
  ];

  return {
    version: SCHEMA_VERSION,
    tick: 0,
    day: 1,
    tod: 0,
    rng: rng.snapshot(),
    grid,
    ledger,
    world: {
      structures: [hearth, quarters],
      colonists,
      seasonIndex: 0,
      warmth: 80,
      nextStructureId: 3,
      lastHourTick: 0,
      rates: { timber: 0, stone: 0, ecto: 0, rations: 0 },
      alertMessage: null,
    },
  };
}

export interface FxPopup {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
  ttl: number;
  maxTtl: number;
}

export function createDemoFx(): FxPopup[] {
  return [
    { id: 0, text: '+4 Timber', color: '#f5a623', x: 8, y: 8, ttl: 60, maxTtl: 60 },
    { id: 1, text: '+3 Ecto', color: '#38f2d8', x: 20, y: 10, ttl: 60, maxTtl: 60 },
    { id: 2, text: '+5 Rations', color: '#34d399', x: 24, y: 15, ttl: 60, maxTtl: 60 },
  ];
}

export function createDemoColony(): ColonyState {
  const seed = 0x5ec7e2;
  const rng = createRng(seed);
  let grid = createGrid(36, 22, 'moss');

  // Same terrain setup as createInitialColony
  for (let y = 7; y < 15; y++) {
    for (let x = 10; x < 22; x++) {
      grid.tiles[y * grid.w + x] = 'cobble';
    }
  }
  for (let y = 0; y < grid.h; y++) {
    for (let x = 0; x < 2; x++) {
      grid.tiles[y * grid.w + x] = 'crypt';
    }
    for (let x = grid.w - 2; x < grid.w; x++) {
      grid.tiles[y * grid.w + x] = 'crypt';
    }
  }
  for (let x = 2; x < grid.w - 2; x++) {
    for (let y = 0; y < 2; y++) {
      grid.tiles[y * grid.w + x] = 'crypt';
    }
  }
  for (let y = grid.h - 3; y < grid.h - 1; y++) {
    for (let x = grid.w - 5; x < grid.w - 2; x++) {
      grid.tiles[y * grid.w + x] = 'water';
    }
  }
  for (let y = 0; y < grid.h; y++) {
    if (y < 1 || y >= grid.h - 1) {
      for (let x = 0; x < grid.w; x++) {
        if (grid.tiles[y * grid.w + x] === 'moss') {
          grid.tiles[y * grid.w + x] = 'fog';
        }
      }
    } else {
      if (grid.tiles[y * grid.w + 0] === 'moss') grid.tiles[y * grid.w + 0] = 'fog';
      if (grid.tiles[y * grid.w + 1] === 'moss') grid.tiles[y * grid.w + 1] = 'fog';
      if (grid.tiles[y * grid.w + (grid.w - 1)] === 'moss')
        grid.tiles[y * grid.w + (grid.w - 1)] = 'fog';
      if (grid.tiles[y * grid.w + (grid.w - 2)] === 'moss')
        grid.tiles[y * grid.w + (grid.w - 2)] = 'fog';
    }
  }

  const ledger = createLedger({ timber: 120, stone: 85, ecto: 45, rations: 90 });

  let nextId = 1;
  const structures: ColonyStructure[] = [];

  // Soul Hearth center (16, 9)
  const hearthDef = getBuildingDef('soul_hearth');
  const hearth: ColonyStructure = {
    id: nextId++,
    type: 'soul_hearth',
    fp: { x: 16, y: 9, w: hearthDef.w, h: hearthDef.h },
    built: 100,
    lit: true,
  };
  let result = placeStructure(grid, hearth);
  if (!result.ok) throw new Error(result.error);
  grid = result.value;
  structures.push(hearth);

  // Crypt Quarters (12, 9)
  const quartersDef = getBuildingDef('crypt_quarters');
  const quarters: ColonyStructure = {
    id: nextId++,
    type: 'crypt_quarters',
    fp: { x: 12, y: 9, w: quartersDef.w, h: quartersDef.h },
    built: 100,
    lit: false,
  };
  result = placeStructure(grid, quarters);
  if (!result.ok) throw new Error(result.error);
  grid = result.value;
  structures.push(quarters);

  // Timber Yard (6, 8)
  const yardDef = getBuildingDef('timber_yard');
  const yard: ColonyStructure = {
    id: nextId++,
    type: 'timber_yard',
    fp: { x: 6, y: 8, w: yardDef.w, h: yardDef.h },
    built: 100,
    lit: false,
  };
  result = placeStructure(grid, yard);
  if (!result.ok) throw new Error(result.error);
  grid = result.value;
  structures.push(yard);

  // Alchemist Lab (20, 7)
  const labDef = getBuildingDef('alchemist_lab');
  const lab: ColonyStructure = {
    id: nextId++,
    type: 'alchemist_lab',
    fp: { x: 20, y: 7, w: labDef.w, h: labDef.h },
    built: 100,
    lit: false,
  };
  result = placeStructure(grid, lab);
  if (!result.ok) throw new Error(result.error);
  grid = result.value;
  structures.push(lab);

  // Watchtower (10, 5)
  const towerDef = getBuildingDef('watchtower');
  const tower: ColonyStructure = {
    id: nextId++,
    type: 'watchtower',
    fp: { x: 10, y: 5, w: towerDef.w, h: towerDef.h },
    built: 100,
    lit: false,
  };
  result = placeStructure(grid, tower);
  if (!result.ok) throw new Error(result.error);
  grid = result.value;
  structures.push(tower);

  // Mushroom Farm (24, 12)
  const farmDef = getBuildingDef('mushroom_farm');
  const farm: ColonyStructure = {
    id: nextId++,
    type: 'mushroom_farm',
    fp: { x: 24, y: 12, w: farmDef.w, h: farmDef.h },
    built: 100,
    lit: false,
  };
  result = placeStructure(grid, farm);
  if (!result.ok) throw new Error(result.error);
  grid = result.value;
  structures.push(farm);

  const colonists: Colonist[] = [
    {
      id: 0,
      name: 'Mara',
      role: 'Woodcutter',
      state: 'chopping',
      pos: { x: 7, y: 9 },
      path: [],
      progress: 0.64,
      stamina: 85,
      bodyHeat: 75,
      taskLabel: 'Chopping 64%',
      targetStructureId: 3,
      prevPos: { x: 7, y: 9 },
      color: '#f5a623',
    },
    {
      id: 1,
      name: 'Bram',
      role: 'Hauler',
      state: 'hauling',
      pos: { x: 14, y: 11 },
      path: [],
      progress: 0.72,
      stamina: 80,
      bodyHeat: 72,
      taskLabel: 'Hauling 72%',
      targetStructureId: null,
      prevPos: { x: 14, y: 11 },
      color: '#94a3b8',
    },
    {
      id: 2,
      name: 'Vesper',
      role: 'Alchemist',
      state: 'crafting',
      pos: { x: 21, y: 8 },
      path: [],
      progress: 0.48,
      stamina: 90,
      bodyHeat: 78,
      taskLabel: 'Brewing 48%',
      targetStructureId: 4,
      prevPos: { x: 21, y: 8 },
      color: '#38f2d8',
    },
    {
      id: 3,
      name: 'Orin',
      role: 'Builder',
      state: 'building',
      pos: { x: 19, y: 10 },
      path: [],
      progress: 0.8,
      stamina: 75,
      bodyHeat: 70,
      taskLabel: 'Building 80%',
      targetStructureId: null,
      prevPos: { x: 19, y: 10 },
      color: '#fb923c',
    },
    {
      id: 4,
      name: 'Sable',
      role: 'Farmer',
      state: 'farming',
      pos: { x: 25, y: 13 },
      path: [],
      progress: 0.56,
      stamina: 88,
      bodyHeat: 68,
      taskLabel: 'Harvesting 56%',
      targetStructureId: 6,
      prevPos: { x: 25, y: 13 },
      color: '#34d399',
    },
  ];

  return {
    version: SCHEMA_VERSION,
    tick: TICKS_PER_DAY * 4,
    day: 4,
    tod: 0.35,
    rng: rng.snapshot(),
    grid,
    ledger,
    world: {
      structures,
      colonists,
      seasonIndex: 1,
      warmth: 73,
      nextStructureId: nextId,
      lastHourTick: TICKS_PER_DAY * 4,
      rates: { timber: 4, stone: 2, ecto: 3, rations: 5 },
      alertMessage: null,
    },
  };
}

const placementSystem: System<ColonyWorld, ColonyAction> = (state, dt, actions, rng, bus) => {
  let { grid, ledger, world } = state;

  for (const action of actions) {
    if (action.type === 'place') {
      const def = getBuildingDef(action.building);
      const fp = { x: action.x, y: action.y, w: def.w, h: def.h };

      if (!canPlace(grid, fp)) continue;
      if (!canAfford(ledger, def.cost)) continue;

      const debitResult = debitMany(
        ledger,
        def.cost,
        'expense',
        `build_${action.building}`,
        { tick: state.tick, day: state.day }
      );
      if (!debitResult.ok) continue;
      ledger = debitResult.value;

      const structure: ColonyStructure = {
        id: world.nextStructureId++,
        type: action.building,
        fp,
        built: 100,
        lit: false,
      };

      const placeResult = placeStructure(grid, structure);
      if (!placeResult.ok) continue;
      grid = placeResult.value;

      world = { ...world, structures: [...world.structures, structure] };
      bus.emit({ type: 'built', payload: structure, tick: state.tick });
    } else if (action.type === 'remove') {
      const idx = world.structures.findIndex((s) => s.id === action.id);
      if (idx === -1) continue;

      const removeResult = removeStructure(grid, action.id);
      if (!removeResult.ok) continue;
      grid = removeResult.value;

      world = {
        ...world,
        structures: world.structures.filter((s) => s.id !== action.id),
      };
      bus.emit({ type: 'removed', payload: { id: action.id }, tick: state.tick });
    }
  }

  return { ...state, grid, ledger, world };
};

const productionSystem: System<ColonyWorld, ColonyAction> = (state, dt, actions, rng, bus) => {
  const ticksPerHour = TICKS_PER_DAY / 24;
  if (state.tick - state.world.lastHourTick < ticksPerHour) return state;

  let { ledger, world } = state;
  world = { ...world, lastHourTick: state.tick };

  const season = SEASONS[world.seasonIndex];
  if (!season) return { ...state, world };

  for (const structure of world.structures) {
    const def = getBuildingDef(structure.type);
    if (!def.production || structure.built < 100) continue;

    for (const [key, amount] of Object.entries(def.production) as [string, number][]) {
      let actualAmount = amount;
      if (structure.type === 'mushroom_farm' && season.name === 'Frost') {
        actualAmount = Math.floor(amount * 0.5);
      }
      ledger = credit(ledger, key, actualAmount, 'production', structure.type, {
        tick: state.tick,
        day: state.day,
      });
      bus.emit({
        type: 'income',
        payload: { key, amount: actualAmount },
        tick: state.tick,
      });
    }
  }

  // Hearth burn
  const hearths = world.structures.filter(
    (s) => s.type === 'soul_hearth' && s.built === 100 && s.lit
  );
  for (const hearth of hearths) {
    const burnRate = season.hearthBurn ?? 1;
    const timberBalance = ledger.balances['timber'] ?? 0;
    if (timberBalance >= burnRate) {
      const debitResult = debit(ledger, 'timber', burnRate, 'consumption', 'hearth_burn', {
        tick: state.tick,
        day: state.day,
      });
      if (debitResult.ok) {
        ledger = debitResult.value;
      }
    } else {
      world = { ...world, alertMessage: 'Hearth out of fuel!' };
      bus.emit({ type: 'alert', payload: { message: 'Timber depleted!' }, tick: state.tick });
    }
  }

  return { ...state, ledger, world };
};

const colonistSystem: System<ColonyWorld, ColonyAction> = (state, dt, actions, rng, bus) => {
  let { world } = state;

  const colonists = world.colonists.map((c) => {
    let colonist = { ...c, prevPos: c.pos };

    // Auto-warming if too cold
    if (colonist.bodyHeat < 30 && colonist.state !== 'warming') {
      const hearth = world.structures.find((s) => s.type === 'soul_hearth' && s.lit);
      if (hearth) {
        const target = {
          x: hearth.fp.x + Math.floor(hearth.fp.w / 2),
          y: hearth.fp.y + Math.floor(hearth.fp.h / 2),
        };
        const path = findPath(state.grid, colonist.pos, target);
        if (path && path.length > 1) {
          colonist = { ...colonist, state: 'walking', path, progress: 0, taskLabel: 'Seeking warmth' };
        }
      }
    }

    // Simple state machine
    if (colonist.state === 'walking' && colonist.path.length > 0) {
      colonist.progress += dt / 1000;
      if (colonist.progress >= 0.5) {
        colonist.path = colonist.path.slice(1);
        colonist.progress = 0;
        if (colonist.path.length > 0) {
          colonist.pos = colonist.path[0]!;
        }
        if (colonist.path.length === 0) {
          colonist.state = colonist.bodyHeat < 30 ? 'warming' : 'idle';
        }
      }
    } else if (colonist.state === 'warming') {
      colonist.bodyHeat = Math.min(100, colonist.bodyHeat + dt / 100);
      if (colonist.bodyHeat >= 80) {
        colonist.state = 'idle';
        colonist.taskLabel = '';
      }
    } else if (
      colonist.state === 'chopping' ||
      colonist.state === 'crafting' ||
      colonist.state === 'building' ||
      colonist.state === 'farming'
    ) {
      colonist.stamina = Math.max(0, colonist.stamina - dt / 1000);
    }

    // Heat loss based on season
    const season = SEASONS[world.seasonIndex];
    const heatLoss = (season?.heatLoss ?? 0) * (dt / 60000);
    colonist.bodyHeat = Math.max(0, colonist.bodyHeat - heatLoss);

    return colonist;
  });

  const warmth = colonists.reduce((sum, c) => sum + c.bodyHeat, 0) / Math.max(colonists.length, 1);
  world = { ...world, colonists, warmth };

  return { ...state, world };
};

const seasonSystem: System<ColonyWorld, ColonyAction> = (state, dt, actions, rng, bus) => {
  const expectedSeasonIndex = Math.floor((state.day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  if (expectedSeasonIndex !== state.world.seasonIndex) {
    const world = { ...state.world, seasonIndex: expectedSeasonIndex };
    bus.emit({ type: 'season', payload: { index: expectedSeasonIndex }, tick: state.tick });
    return { ...state, world };
  }
  return state;
};

const compactionSystem: System<ColonyWorld, ColonyAction> = (state, dt, actions, rng, bus) => {
  const currentDayFromTick = Math.floor(state.tick / TICKS_PER_DAY) + 1;
  if (currentDayFromTick > state.day) {
    const ledger = compactLedger(state.ledger, currentDayFromTick);
    bus.emit({ type: 'dayEnd', payload: { day: state.day }, tick: state.tick });
    return { ...state, ledger };
  }
  return state;
};

export const colonySystems: readonly System<ColonyWorld, ColonyAction>[] = [
  placementSystem,
  productionSystem,
  colonistSystem,
  seasonSystem,
  compactionSystem,
];

export function stepColony(
  state: ColonyState,
  actions: readonly ColonyAction[],
  bus: Bus
): ColonyState {
  return {
    ...state,
    tick: state.tick + 1,
    day: Math.floor(state.tick / TICKS_PER_DAY) + 1,
    tod: (state.tick % TICKS_PER_DAY) / TICKS_PER_DAY,
  };
}

const SAVE_KEY = 'specter:crypt-colony:v1';

export function saveColony(state: ColonyState): void {
  try {
    const json = serialize(state);
    localStorage.setItem(SAVE_KEY, json);
  } catch (err) {
    console.error('Failed to save colony:', err);
  }
}

export function loadColony(): ColonyState | null {
  try {
    const json = localStorage.getItem(SAVE_KEY);
    if (!json) return null;
    const result = deserialize<ColonyWorld>(json);
    return result.ok ? result.value : null;
  } catch (err) {
    console.error('Failed to load colony:', err);
    return null;
  }
}

export function hasSavedColony(): boolean {
  return localStorage.getItem(SAVE_KEY) !== null;
}
