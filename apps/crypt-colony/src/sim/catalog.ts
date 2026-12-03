// Crypt Colony static data (design.md §4.1, §4.3). App-side genre data; not part of sim-core.

export const RESOURCE_KEYS = ['timber', 'stone', 'ecto', 'rations'] as const;
export type ResourceKey = (typeof RESOURCE_KEYS)[number];

export type BuildingType =
  | 'timber_yard'
  | 'soul_hearth'
  | 'crypt_quarters'
  | 'alchemist_lab'
  | 'watchtower'
  | 'mushroom_farm';

export interface BuildingDef {
  type: BuildingType;
  hotkey: string;
  name: string;
  shortDesc: string;
  w: number;
  h: number;
  cost: Record<string, number>;
  accent: string;
  warmthRadius?: number;
  fogRadius?: number;
  production?: Record<string, number>;
}

export const BUILDINGS: readonly BuildingDef[] = [
  {
    type: 'timber_yard',
    hotkey: '1',
    name: 'Timber Yard',
    shortDesc: 'Worker chops +4 Timber/hr',
    w: 2,
    h: 2,
    cost: { stone: 10 },
    accent: '#f5a623',
    production: { timber: 4 },
  },
  {
    type: 'soul_hearth',
    hotkey: '2',
    name: 'Soul Hearth',
    shortDesc: 'Burns Timber, emits Warmth (r6)',
    w: 2,
    h: 2,
    cost: { timber: 20, stone: 15 },
    accent: '#f5a623',
    warmthRadius: 6,
  },
  {
    type: 'crypt_quarters',
    hotkey: '3',
    name: 'Crypt Quarters',
    shortDesc: 'Houses 3, rest restores stamina',
    w: 3,
    h: 2,
    cost: { timber: 30, stone: 10 },
    accent: '#cbd5e1',
  },
  {
    type: 'alchemist_lab',
    hotkey: '4',
    name: 'Alchemist Lab',
    shortDesc: '2 Timber → +3 Ectoplasm/hr',
    w: 2,
    h: 2,
    cost: { timber: 25, stone: 20 },
    accent: '#38f2d8',
    production: { ecto: 3 },
  },
  {
    type: 'watchtower',
    hotkey: '5',
    name: 'Watchtower',
    shortDesc: 'Reveals fog (r8), early raid alert',
    w: 1,
    h: 1,
    cost: { timber: 15, stone: 25, ecto: 5 },
    accent: '#f43f5e',
    fogRadius: 8,
  },
  {
    type: 'mushroom_farm',
    hotkey: '6',
    name: 'Mushroom Farm',
    shortDesc: '+5 Rations/hr (−50% in Frost)',
    w: 3,
    h: 3,
    cost: { timber: 15 },
    accent: '#38f2d8',
    production: { rations: 5 },
  },
];

export type SeasonName = 'Autumn' | 'Blood Moon' | 'Frost' | 'Thaw';

export interface SeasonDef {
  name: SeasonName;
  /** Timber burned per in-game hour by each lit hearth. */
  hearthBurn: number;
  /** Body heat lost per in-game hour away from a hearth (positive = loss). */
  heatLoss: number;
  tint: string;
  tintAlpha: number;
}

export const DAYS_PER_SEASON = 3;

export const SEASONS: readonly SeasonDef[] = [
  { name: 'Autumn', hearthBurn: 1, heatLoss: 1, tint: '#f5a623', tintAlpha: 0.08 },
  { name: 'Blood Moon', hearthBurn: 2, heatLoss: 2, tint: '#f43f5e', tintAlpha: 0.12 },
  { name: 'Frost', hearthBurn: 3, heatLoss: 4, tint: '#7dd3fc', tintAlpha: 0.14 },
  { name: 'Thaw', hearthBurn: 1, heatLoss: 0, tint: '#a7f3d0', tintAlpha: 0.08 },
];
