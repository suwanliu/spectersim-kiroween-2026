// apps/phantom-tycoon/src/sim/world.ts

import {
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
  canAfford,
  netProfit,
  summarizeDay,
  compactLedger,
  createBus,
  step,
  serialize,
  deserialize,
  SCHEMA_VERSION,
  TICKS_PER_DAY,
  type SimState,
  type System,
  type Structure,
  type Footprint,
  type Pt,
  type TileKind,
  type Agent,
  type FxPopup,
  type Bus,
  type Rng,
} from '@spectersim/sim-core';

import {
  type AttractionType,
  type AttractionDef,
  ATTRACTIONS,
  type PathTier,
  PATH_UPGRADES,
  STAFF_ROSTER,
  GUEST_NAMES,
  getAttractionDef,
} from './catalog';

// Re-export AttractionType for external use
export type { AttractionType };

// ─── Types ───────────────────────────────────────────────────────────────────

export interface PlotSlot {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  structureId: number | null;
}

export interface AttractionInstance extends Structure {
  id: number;
  type: AttractionType;
  fp: Footprint;
  built: number;
  plotId: number;
  visitorsToday: number;
  revenueToday: number;
  queueIds: number[];
  ridingIds: number[];
}

export type StaffState = 'working' | 'walking' | 'break';

export interface StaffMember extends Agent<StaffState> {
  id: number;
  name: string;
  role: string;
  wage: number;
  stamina: number;
  assignedAttractionId: number | null;
  prevPos: Pt;
  color: string;
}

export type GuestState = 'arriving' | 'walking' | 'queuing' | 'riding' | 'choosing' | 'leaving';

export interface Guest extends Agent<GuestState> {
  id: number;
  name: string;
  role: string;
  vip: boolean;
  mood: number;
  cash: number;
  spent: number;
  targetAttractionId: number | null;
  prevPos: Pt;
  color: string;
}

export interface DayPnL {
  day: number;
  revenueByTag: Record<string, number>;
  totalRevenue: number;
  upkeep: number;
  wages: number;
  netProfit: number;
}

export interface TycoonWorld {
  plots: PlotSlot[];
  attractions: AttractionInstance[];
  staff: StaffMember[];
  guests: Guest[];
  pathTier: PathTier;
  satisfaction: number;
  gatePos: Pt;
  nextId: number;
  pnlHistory: DayPnL[];
  debtAlerts: string[];
}

export type TycoonAction =
  | { type: 'build'; plotId: number; attraction: AttractionType }
  | { type: 'upgradePath' };

export type TycoonState = SimState<TycoonWorld>;

// ─── Initial State ───────────────────────────────────────────────────────────

export function createInitialTycoon(seed = 0x5ec7e2): TycoonState {
  const rng = createRng(seed);
  
  // 40×24 grid: moss turf, path promenades, cobble entrance plaza, fog perimeter
  const grid = createGrid(40, 24, 'moss');
  
  // Populate tiles with custom logic
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 40; x++) {
      const idx = y * 40 + x;
      let tile: TileKind = 'moss';
      
      // Fog perimeter
      if (x === 0 || x === 39 || y === 0 || y === 23) {
        tile = 'fog';
      }
      // Manor Gate plaza (cobblestone around entrance)
      else if (x >= 17 && x <= 21 && y >= 19 && y <= 21) {
        tile = 'cobble';
      }
      // Main vertical promenade from gate upward (x=19)
      else if (x === 19 && y >= 2 && y <= 20) {
        tile = 'path';
      }
      // Horizontal promenades connecting to plot rows
      // Row 1 (y=6): connects plots at x: 7-9, 14-16, 23-25, 30-32
      else if (y === 6 && ((x >= 7 && x <= 9) || (x >= 14 && x <= 16) || (x >= 23 && x <= 25) || (x >= 30 && x <= 32))) {
        tile = 'path';
      }
      else if (y === 6 && x >= 10 && x <= 29) {
        tile = 'path';
      }
      // Row 2 (y=13): connects plots at same x ranges
      else if (y === 13 && ((x >= 7 && x <= 9) || (x >= 14 && x <= 16) || (x >= 23 && x <= 25) || (x >= 30 && x <= 32))) {
        tile = 'path';
      }
      else if (y === 13 && x >= 10 && x <= 29) {
        tile = 'path';
      }
      // Connecting verticals to promenades
      else if (x === 8 && y >= 6 && y <= 13) {
        tile = 'path';
      }
      else if (x === 15 && y >= 6 && y <= 13) {
        tile = 'path';
      }
      else if (x === 24 && y >= 6 && y <= 13) {
        tile = 'path';
      }
      else if (x === 31 && y >= 6 && y <= 13) {
        tile = 'path';
      }
      else {
        // Plot slots (3×3 each)
        const plotCoords = [
          [7, 3], [14, 3], [23, 3], [30, 3],  // Row 1
          [7, 10], [14, 10], [23, 10], [30, 10],  // Row 2
        ];
        
        for (const [px, py] of plotCoords) {
          if (px === undefined || py === undefined) continue;
          if (x >= px && x < px + 3 && y >= py && y < py + 3) {
            tile = 'plot';
            break;
          }
        }
      }
      
      grid.tiles[idx] = tile;
    }
  }
  
  // 8 plot slots
  const plots: PlotSlot[] = [
    { id: 1, x: 7, y: 3, w: 3, h: 3, label: 'Plot I', structureId: null },
    { id: 2, x: 14, y: 3, w: 3, h: 3, label: 'Plot II', structureId: null },
    { id: 3, x: 23, y: 3, w: 3, h: 3, label: 'Plot III', structureId: null },
    { id: 4, x: 30, y: 3, w: 3, h: 3, label: 'Plot IV', structureId: null },
    { id: 5, x: 7, y: 10, w: 3, h: 3, label: 'Plot V', structureId: null },
    { id: 6, x: 14, y: 10, w: 3, h: 3, label: 'Plot VI', structureId: null },
    { id: 7, x: 23, y: 10, w: 3, h: 3, label: 'Plot VII', structureId: null },
    { id: 8, x: 30, y: 10, w: 3, h: 3, label: 'Plot VIII', structureId: null },
  ];
  
  // Starting ledger with $1000
  const ledger = createLedger();
  const ledgerWithGold = credit(ledger, 'gold', 1000, 'revenue', 'Starting Capital', { tick: 0, day: 1 });
  
  // 4 named staff from roster
  const staffColors = ['#94a3b8', '#e879f9', '#f59e0b', '#38bdf8'];
  const staff: StaffMember[] = STAFF_ROSTER.map((s, i) => ({
    id: 100 + i,
    name: s.name,
    role: s.role,
    wage: s.wage,
    stamina: 100,
    assignedAttractionId: null,
    state: 'working' as StaffState,
    pos: { x: 19, y: 20 },
    prevPos: { x: 19, y: 20 },
    path: [],
    progress: 0,
    color: staffColors[i] ?? '#94a3b8',
  }));
  
  const world: TycoonWorld = {
    plots,
    attractions: [],
    staff,
    guests: [],
    pathTier: 'dirt',
    satisfaction: 100,
    gatePos: { x: 19, y: 20 },
    nextId: 200,
    pnlHistory: [],
    debtAlerts: [],
  };
  
  return {
    version: SCHEMA_VERSION,
    tick: 0,
    day: 1,
    tod: 0,
    rng: { seed, state: rng.state },
    grid,
    ledger: ledgerWithGold,
    world,
  };
}

// ─── Demo State ──────────────────────────────────────────────────────────────

export function createDemoTycoon(): TycoonState {
  const seed = 0x5ec7e2;
  const state = createInitialTycoon(seed);
  
  // Day 7, mid-afternoon
  state.tick = 7 * TICKS_PER_DAY + 480;
  state.day = 7;
  state.tod = 0.4;
  state.world.pathTier = 'cobble';
  
  const rng = createRng(seed);
  rng.state = state.rng.state;
  
  // Pre-build 3 attractions on plots 1, 2, 5
  const attractionsToPlace: Array<{ plotIdx: number; type: AttractionType }> = [
    { plotIdx: 0, type: 'haunted_crypt' },
    { plotIdx: 1, type: 'clockwork_seance' },
    { plotIdx: 4, type: 'ghoul_bistro' },
  ];
  
  let nextStructureId = 1;
  
  for (const { plotIdx, type } of attractionsToPlace) {
    const plot = state.world.plots[plotIdx];
    if (!plot) continue;
    
    const def = getAttractionDef(type);
    const fp: Footprint = { x: plot.x, y: plot.y, w: plot.w, h: plot.h };
    
    const attraction: AttractionInstance = {
      id: nextStructureId,
      type,
      fp,
      built: 100,
      plotId: plot.id,
      visitorsToday: 0,
      revenueToday: 0,
      queueIds: [],
      ridingIds: [],
    };
    
    const placeResult = placeStructure(state.grid, attraction);
    if (placeResult.ok) {
      state.grid = placeResult.value;
      state.world.attractions.push(attraction);
      plot.structureId = nextStructureId;
    }
    
    nextStructureId++;
  }
  
  // Record Days 1–7 transactions to build realistic P&L history
  const dailyTransactions: Array<{ day: number; transactions: Array<{ key: string; amount: number; cat: 'revenue' | 'expense'; tag: string }> }> = [
    {
      day: 1,
      transactions: [
        { key: 'gold', amount: 180, cat: 'revenue', tag: 'Haunted Crypt' },
        { key: 'gold', amount: 150, cat: 'revenue', tag: 'Clockwork Séance' },
        { key: 'gold', amount: 40, cat: 'expense', tag: 'Upkeep' },
        { key: 'gold', amount: 150, cat: 'expense', tag: 'Staff Wages' },
      ],
    },
    {
      day: 2,
      transactions: [
        { key: 'gold', amount: 225, cat: 'revenue', tag: 'Haunted Crypt' },
        { key: 'gold', amount: 275, cat: 'revenue', tag: 'Clockwork Séance' },
        { key: 'gold', amount: 85, cat: 'revenue', tag: 'Ghoul Bistro' },
        { key: 'gold', amount: 170, cat: 'expense', tag: 'Upkeep' },
        { key: 'gold', amount: 150, cat: 'expense', tag: 'Staff Wages' },
      ],
    },
    {
      day: 3,
      transactions: [
        { key: 'gold', amount: 270, cat: 'revenue', tag: 'Haunted Crypt' },
        { key: 'gold', amount: 325, cat: 'revenue', tag: 'Clockwork Séance' },
        { key: 'gold', amount: 115, cat: 'revenue', tag: 'Ghoul Bistro' },
        { key: 'gold', amount: 170, cat: 'expense', tag: 'Upkeep' },
        { key: 'gold', amount: 150, cat: 'expense', tag: 'Staff Wages' },
      ],
    },
    {
      day: 4,
      transactions: [
        { key: 'gold', amount: 285, cat: 'revenue', tag: 'Haunted Crypt' },
        { key: 'gold', amount: 400, cat: 'revenue', tag: 'Clockwork Séance' },
        { key: 'gold', amount: 125, cat: 'revenue', tag: 'Ghoul Bistro' },
        { key: 'gold', amount: 180, cat: 'expense', tag: 'Upkeep' },
        { key: 'gold', amount: 150, cat: 'expense', tag: 'Staff Wages' },
      ],
    },
    {
      day: 5,
      transactions: [
        { key: 'gold', amount: 315, cat: 'revenue', tag: 'Haunted Crypt' },
        { key: 'gold', amount: 500, cat: 'revenue', tag: 'Clockwork Séance' },
        { key: 'gold', amount: 155, cat: 'revenue', tag: 'Ghoul Bistro' },
        { key: 'gold', amount: 210, cat: 'expense', tag: 'Upkeep' },
        { key: 'gold', amount: 150, cat: 'expense', tag: 'Staff Wages' },
      ],
    },
    {
      day: 6,
      transactions: [
        { key: 'gold', amount: 345, cat: 'revenue', tag: 'Haunted Crypt' },
        { key: 'gold', amount: 550, cat: 'revenue', tag: 'Clockwork Séance' },
        { key: 'gold', amount: 180, cat: 'revenue', tag: 'Ghoul Bistro' },
        { key: 'gold', amount: 210, cat: 'expense', tag: 'Upkeep' },
        { key: 'gold', amount: 150, cat: 'expense', tag: 'Staff Wages' },
      ],
    },
    {
      day: 7,
      transactions: [
        { key: 'gold', amount: 420, cat: 'revenue', tag: 'Haunted Crypt' },
        { key: 'gold', amount: 675, cat: 'revenue', tag: 'Clockwork Séance' },
        { key: 'gold', amount: 200, cat: 'revenue', tag: 'Ghoul Bistro' },
        { key: 'gold', amount: 160, cat: 'expense', tag: 'Upkeep' },
        { key: 'gold', amount: 150, cat: 'expense', tag: 'Staff Wages' },
      ],
    },
  ];
  
  let ledger = state.ledger;
  
  for (const { day, transactions } of dailyTransactions) {
    const tickInfo = { tick: day * TICKS_PER_DAY, day };
    
    for (const txn of transactions) {
      if (txn.cat === 'revenue') {
        ledger = credit(ledger, txn.key, txn.amount, txn.cat, txn.tag, tickInfo);
      } else {
        const result = debit(ledger, txn.key, txn.amount, txn.cat, txn.tag, tickInfo);
        if (result.ok) {
          ledger = result.value;
        }
      }
    }
    
    // Compute P&L for the day
    const summary = summarizeDay(ledger, 'gold', day);
    const revenueByTag: Record<string, number> = {};
    let totalRevenue = 0;
    let upkeep = 0;
    let wages = 0;
    
    for (const line of summary.lines) {
      if (line.cat === 'revenue') {
        revenueByTag[line.tag] = (revenueByTag[line.tag] ?? 0) + line.amount;
        totalRevenue += line.amount;
      } else if (line.cat === 'expense') {
        if (line.tag === 'Staff Wages') {
          wages += line.amount;
        } else {
          upkeep += line.amount;
        }
      }
    }
    
    const net = netProfit(ledger, 'gold', day);
    
    state.world.pnlHistory.push({
      day,
      revenueByTag,
      totalRevenue,
      upkeep,
      wages,
      netProfit: net,
    });
  }
  
  state.ledger = ledger;
  
  // Position staff near attractions
  const staffPositions = [
    { x: 8, y: 4 },   // Near Plot I
    { x: 15, y: 4 },  // Near Plot II
    { x: 8, y: 11 },  // Near Plot V
    { x: 19, y: 15 }, // Along path
  ];
  
  state.world.staff.forEach((s, i) => {
    const pos = staffPositions[i] ?? { x: 19, y: 20 };
    s.pos = pos;
    s.prevPos = pos;
    s.stamina = 60 + rng.int(0, 30);
  });
  
  // Spawn 14 Victorian guests (including 2 VIPs)
  const guestPositions = [
    { x: 19, y: 18 }, { x: 18, y: 16 }, { x: 20, y: 16 },
    { x: 15, y: 13 }, { x: 24, y: 13 }, { x: 8, y: 13 },
    { x: 8, y: 6 }, { x: 15, y: 6 }, { x: 24, y: 6 }, { x: 31, y: 6 },
    { x: 7, y: 4 }, { x: 14, y: 4 }, { x: 23, y: 11 }, { x: 30, y: 11 },
  ];
  
  const vipIndices = new Set([3, 9]); // Lady Sterling, Countess Morel
  
  for (let i = 0; i < 14; i++) {
    const name = GUEST_NAMES[i % GUEST_NAMES.length] ?? 'Guest';
    const vip = vipIndices.has(i);
    const pos = guestPositions[i] ?? { x: 19, y: 20 };
    const cash = vip ? 200 + rng.int(0, 100) : 40 + rng.int(0, 110);
    const spent = rng.int(0, 30);
    
    const guest: Guest = {
      id: state.world.nextId++,
      name,
      role: vip ? 'VIP Guest' : 'Guest',
      vip,
      mood: 50 + rng.int(0, 40),
      cash,
      spent,
      targetAttractionId: state.world.attractions[rng.int(0, state.world.attractions.length)]?.id ?? null,
      state: rng.int(0, 3) === 0 ? 'queuing' : 'walking',
      pos,
      prevPos: pos,
      path: [],
      progress: 0,
      color: vip ? '#e879f9' : '#94a3b8',
    };
    
    state.world.guests.push(guest);
  }
  
  state.world.satisfaction = 78;
  
  return state;
}

export function createDemoFx(): FxPopup[] {
  return [
    { id: 1, text: '+$25', color: '#fbbf24', x: 15, y: 4, ttl: 80, maxTtl: 80 },
    { id: 2, text: '+$15', color: '#34d399', x: 8, y: 5, ttl: 60, maxTtl: 60 },
    { id: 3, text: '+$12', color: '#fbbf24', x: 24, y: 11, ttl: 40, maxTtl: 40 },
  ];
}

// ─── Systems ─────────────────────────────────────────────────────────────────

const buildSystem: System<TycoonWorld, TycoonAction> = (state, dt, actions, rng, bus) => {
  for (const action of actions) {
    if (action.type === 'build') {
      const plot = state.world.plots.find(p => p.id === action.plotId);
      if (!plot || plot.structureId !== null) continue;
      
      const def = getAttractionDef(action.attraction);
      const cost = { gold: def.cost };
      
      if (!canAfford(state.ledger, cost)) continue;
      
      const fp: Footprint = { x: plot.x, y: plot.y, w: plot.w, h: plot.h };
      
      if (!canPlace(state.grid, fp, ['plot'])) continue;
      
      const debitResult = debit(state.ledger, 'gold', def.cost, 'expense', 'Build ' + def.name, {
        tick: state.tick,
        day: state.day,
      });
      
      if (!debitResult.ok) continue;
      
      const attraction: AttractionInstance = {
        id: state.world.nextId++,
        type: action.attraction,
        fp,
        built: 100,
        plotId: plot.id,
        visitorsToday: 0,
        revenueToday: 0,
        queueIds: [],
        ridingIds: [],
      };
      
      const placeResult = placeStructure(state.grid, attraction);
      if (!placeResult.ok) continue;
      
      state.ledger = debitResult.value;
      state.grid = placeResult.value;
      state.world.attractions.push(attraction);
      plot.structureId = attraction.id;
      
      bus.emit({ type: 'built', payload: { attraction: def.name }, tick: state.tick });
    } else if (action.type === 'upgradePath') {
      const current = state.world.pathTier;
      const nextTierIdx = PATH_UPGRADES.findIndex(p => p.tier === current) + 1;
      const upgrade = PATH_UPGRADES[nextTierIdx];
      if (!upgrade) continue;
      
      const cost = { gold: upgrade.cost };
      if (!canAfford(state.ledger, cost)) continue;
      
      const debitResult = debit(state.ledger, 'gold', upgrade.cost, 'expense', 'Path Upgrade', {
        tick: state.tick,
        day: state.day,
      });
      
      if (!debitResult.ok) continue;
      
      state.ledger = debitResult.value;
      state.world.pathTier = upgrade.tier;
    }
  }
  
  return state;
};

const guestSystem: System<TycoonWorld, TycoonAction> = (state, dt, actions, rng, bus) => {
  // Spawn new guests periodically
  if (state.tick % 180 === 0 && state.world.guests.length < 20) {
    const name = rng.pick(GUEST_NAMES);
    const vip = rng.int(0, 10) === 0;
    const cash = vip ? 200 + rng.int(0, 100) : 40 + rng.int(0, 110);
    
    const guest: Guest = {
      id: state.world.nextId++,
      name,
      role: vip ? 'VIP Guest' : 'Guest',
      vip,
      mood: 50,
      cash,
      spent: 0,
      targetAttractionId: null,
      state: 'arriving',
      pos: { ...state.world.gatePos },
      prevPos: { ...state.world.gatePos },
      path: [],
      progress: 0,
      color: vip ? '#e879f9' : '#94a3b8',
    };
    
    state.world.guests.push(guest);
  }
  
  // Update guests
  for (let i = state.world.guests.length - 1; i >= 0; i--) {
    const guest = state.world.guests[i];
    if (!guest) continue;
    
    guest.prevPos = { ...guest.pos };
    
    if (guest.state === 'arriving' || guest.state === 'choosing') {
      // Pick a random attraction
      if (state.world.attractions.length > 0) {
        const target = rng.pick(state.world.attractions);
        guest.targetAttractionId = target.id;
        
        const targetPos = { x: target.fp.x + 1, y: target.fp.y + target.fp.h };
        const path = findPath(state.grid, guest.pos, targetPos);
        
        if (path) {
          guest.path = path;
          guest.progress = 0;
          guest.state = 'walking';
        }
      }
    } else if (guest.state === 'walking') {
      if (guest.path.length > 0) {
        guest.progress += dt / 400;
        
        if (guest.progress >= 1) {
          guest.progress = 0;
          guest.path.shift();
          
          if (guest.path.length > 0) {
            const next = guest.path[0];
            if (next) {
              guest.pos = { ...next };
            }
          }
        }
      } else {
        guest.state = 'queuing';
      }
    } else if (guest.state === 'queuing') {
      const attraction = state.world.attractions.find(a => a.id === guest.targetAttractionId);
      if (attraction) {
        const def = getAttractionDef(attraction.type);
        
        if (attraction.ridingIds.length < def.capacity && guest.cash >= def.ticket) {
          // Pay and ride
          const creditResult = credit(state.ledger, 'gold', def.ticket, 'revenue', def.name, {
            tick: state.tick,
            day: state.day,
          });
          
          state.ledger = creditResult;
          guest.cash -= def.ticket;
          guest.spent += def.ticket;
          guest.mood += def.moodBonus;
          guest.state = 'riding';
          attraction.ridingIds.push(guest.id);
          attraction.visitorsToday++;
          attraction.revenueToday += def.ticket;
          
          bus.emit({ type: 'income', payload: { amount: def.ticket }, tick: state.tick });
        }
      }
    } else if (guest.state === 'riding') {
      // Ride for ~5 seconds
      if (rng.int(0, 50) === 0) {
        const attraction = state.world.attractions.find(a => a.id === guest.targetAttractionId);
        if (attraction) {
          attraction.ridingIds = attraction.ridingIds.filter(id => id !== guest.id);
        }
        
        if (guest.cash < 10 || rng.int(0, 3) === 0) {
          guest.state = 'leaving';
          const path = findPath(state.grid, guest.pos, state.world.gatePos);
          if (path) {
            guest.path = path;
            guest.progress = 0;
          }
        } else {
          guest.state = 'choosing';
        }
      }
    } else if (guest.state === 'leaving') {
      if (guest.path.length > 0) {
        guest.progress += dt / 400;
        
        if (guest.progress >= 1) {
          guest.progress = 0;
          guest.path.shift();
          
          if (guest.path.length > 0) {
            const next = guest.path[0];
            if (next) {
              guest.pos = { ...next };
            }
          }
        }
      } else {
        // Remove guest
        state.world.guests.splice(i, 1);
        
        // Update satisfaction
        const normalizedMood = Math.max(0, Math.min(100, guest.mood));
        state.world.satisfaction = state.world.satisfaction * 0.95 + normalizedMood * 0.05;
      }
    }
  }
  
  return state;
};

const staffSystem: System<TycoonWorld, TycoonAction> = (state, dt, actions, rng, bus) => {
  for (const staff of state.world.staff) {
    staff.prevPos = { ...staff.pos };
    
    // Drain stamina
    staff.stamina = Math.max(0, staff.stamina - dt / 1200);
    
    if (staff.stamina < 20) {
      staff.state = 'break';
    } else if (staff.state === 'break' && staff.stamina > 80) {
      staff.state = 'working';
    }
    
    if (staff.state === 'break') {
      staff.stamina = Math.min(100, staff.stamina + dt / 600);
    }
  }
  
  return state;
};

const dayEndSystem: System<TycoonWorld, TycoonAction> = (state, dt, actions, rng, bus) => {
  if (state.tick % TICKS_PER_DAY === 0 && state.tick > 0) {
    // Deduct upkeep
    let totalUpkeep = 0;
    for (const attraction of state.world.attractions) {
      const def = getAttractionDef(attraction.type);
      totalUpkeep += def.upkeep;
    }
    
    // Deduct wages
    let totalWages = 0;
    for (const staff of state.world.staff) {
      totalWages += staff.wage;
    }
    
    const upkeepResult = debit(state.ledger, 'gold', totalUpkeep, 'expense', 'Upkeep', {
      tick: state.tick,
      day: state.day,
    });
    
    if (upkeepResult.ok) {
      state.ledger = upkeepResult.value;
    } else {
      state.world.debtAlerts.push(`Day ${state.day}: Could not pay upkeep ($${totalUpkeep})`);
      state.world.satisfaction = Math.max(0, state.world.satisfaction - 10);
    }
    
    const wagesResult = debit(state.ledger, 'gold', totalWages, 'expense', 'Staff Wages', {
      tick: state.tick,
      day: state.day,
    });
    
    if (wagesResult.ok) {
      state.ledger = wagesResult.value;
    } else {
      state.world.debtAlerts.push(`Day ${state.day}: Could not pay wages ($${totalWages})`);
      state.world.satisfaction = Math.max(0, state.world.satisfaction - 15);
    }
    
    // Compute P&L
    const summary = summarizeDay(state.ledger, 'gold', state.day);
    const revenueByTag: Record<string, number> = {};
    let totalRevenue = 0;
    let upkeep = 0;
    let wages = 0;
    
    for (const line of summary.lines) {
      if (line.cat === 'revenue') {
        revenueByTag[line.tag] = (revenueByTag[line.tag] ?? 0) + line.amount;
        totalRevenue += line.amount;
      } else if (line.cat === 'expense') {
        if (line.tag === 'Staff Wages') {
          wages += line.amount;
        } else {
          upkeep += line.amount;
        }
      }
    }
    
    const net = netProfit(state.ledger, 'gold', state.day);
    
    state.world.pnlHistory.push({
      day: state.day,
      revenueByTag,
      totalRevenue,
      upkeep,
      wages,
      netProfit: net,
    });
    
    // Compact ledger
    state.ledger = compactLedger(state.ledger, state.day);
    
    // Reset daily counters
    for (const attraction of state.world.attractions) {
      attraction.visitorsToday = 0;
      attraction.revenueToday = 0;
    }
    
    bus.emit({ type: 'dayEnd', payload: { day: state.day }, tick: state.tick });
  }
  
  return state;
};

export const tycoonSystems: System<TycoonWorld, TycoonAction>[] = [
  buildSystem,
  guestSystem,
  staffSystem,
  dayEndSystem,
];

// ─── Step & Persistence ──────────────────────────────────────────────────────

export function stepTycoon(
  state: TycoonState,
  actions: readonly TycoonAction[],
  bus: Bus
): TycoonState {
  return step(state, 100, actions, tycoonSystems, bus);
}

const STORAGE_KEY = 'specter:phantom-tycoon:v1';

export function saveTycoon(state: TycoonState): void {
  try {
    const json = serialize(state);
    localStorage.setItem(STORAGE_KEY, json);
  } catch (err) {
    console.error('Failed to save:', err);
  }
}

export function loadTycoon(): TycoonState | null {
  try {
    const json = localStorage.getItem(STORAGE_KEY);
    if (!json) return null;
    
    const result = deserialize<TycoonWorld>(json);
    if (!result.ok) {
      console.error('Failed to deserialize:', result.error);
      return null;
    }
    
    return result.value;
  } catch (err) {
    console.error('Failed to load:', err);
    return null;
  }
}

export function hasSavedTycoon(): boolean {
  return localStorage.getItem(STORAGE_KEY) !== null;
}
