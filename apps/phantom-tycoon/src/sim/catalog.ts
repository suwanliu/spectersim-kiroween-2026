/**
 * Phantom Tycoon game catalog: attractions, staff, guests, path upgrades.
 * Traced to design.md §5.2, §5.3.
 */

export type AttractionType =
  | 'haunted_crypt'
  | 'potion_parlour'
  | 'clockwork_seance'
  | 'ghoul_bistro';

export interface AttractionDef {
  readonly type: AttractionType;
  readonly hotkey: string;
  readonly name: string;
  readonly shortDesc: string;
  readonly cost: number;
  readonly upkeep: number;
  readonly ticket: number;
  readonly capacity: number;
  readonly moodBonus: number;
  readonly accent: string;
}

export const ATTRACTIONS: readonly AttractionDef[] = [
  {
    type: 'haunted_crypt',
    hotkey: '1',
    name: 'Haunted Crypt',
    shortDesc: 'A spine-chilling tour through ancient tombs',
    cost: 300,
    upkeep: 40,
    ticket: 15,
    capacity: 6,
    moodBonus: 12,
    accent: '#34d399', // Ectoplasm Emerald
  },
  {
    type: 'potion_parlour',
    hotkey: '2',
    name: 'Potion Parlour',
    shortDesc: 'Exotic elixirs and mystical brews',
    cost: 220,
    upkeep: 25,
    ticket: 10,
    capacity: 4,
    moodBonus: 8,
    accent: '#e879f9', // Velvet Magenta
  },
  {
    type: 'clockwork_seance',
    hotkey: '3',
    name: 'Clockwork Séance',
    shortDesc: 'Mechanical mediums commune with spirits',
    cost: 450,
    upkeep: 60,
    ticket: 25,
    capacity: 5,
    moodBonus: 18,
    accent: '#fbbf24', // Gilded Gold
  },
  {
    type: 'ghoul_bistro',
    hotkey: '4',
    name: 'Ghoul Bistro',
    shortDesc: 'Fine dining with a spectral twist',
    cost: 260,
    upkeep: 35,
    ticket: 12,
    capacity: 8,
    moodBonus: 10,
    accent: '#f59e0b', // Amber
  },
] as const;

export type PathTier = 'dirt' | 'cobble' | 'lantern';

export interface PathUpgradeDef {
  readonly tier: PathTier;
  readonly cost: number;
  readonly speedBonus: number; // percentage
  readonly moodBonus: number; // percentage
  readonly name: string;
}

export const PATH_UPGRADES: readonly PathUpgradeDef[] = [
  {
    tier: 'dirt',
    cost: 0,
    speedBonus: 0,
    moodBonus: 0,
    name: 'Dirt Path',
  },
  {
    tier: 'cobble',
    cost: 40,
    speedBonus: 5,
    moodBonus: 5,
    name: 'Cobblestone Path',
  },
  {
    tier: 'lantern',
    cost: 90,
    speedBonus: 10,
    moodBonus: 10,
    name: 'Lantern-Lit Path',
  },
] as const;

export interface StaffDef {
  readonly name: string;
  readonly role: string;
  readonly wage: number; // per day
}

export const STAFF_ROSTER: readonly StaffDef[] = [
  {
    name: 'Edgar Crowe',
    role: 'Caretaker',
    wage: 30,
  },
  {
    name: 'Lenore Vane',
    role: 'Medium',
    wage: 45,
  },
  {
    name: 'Silas Grimm',
    role: 'Chef',
    wage: 35,
  },
  {
    name: 'Ada Thorn',
    role: 'Mechanist',
    wage: 40,
  },
] as const;

export const GUEST_NAMES: readonly string[] = [
  'Mrs. Pemberton',
  'Lord Ashby',
  'Miss Holloway',
  'Dr. Blackwood',
  'Lady Sterling',
  'Mr. Finch',
  'Countess Morel',
  'Prof. Vance',
  'Sir Reginald',
  'Madame Vesper',
  'Mr. Hawthorne',
  'Miss Ravenscroft',
  'Baroness Thorne',
  'Dr. Aldridge',
  'Lady Ashworth',
  'Mr. Cratchit',
] as const;

export function getAttractionDef(type: AttractionType): AttractionDef {
  const def = ATTRACTIONS.find((a) => a.type === type);
  if (!def) {
    throw new Error(`Unknown attraction type: ${type}`);
  }
  return def;
}

export function getPathUpgrade(tier: PathTier): PathUpgradeDef {
  const def = PATH_UPGRADES.find((p) => p.tier === tier);
  if (!def) {
    throw new Error(`Unknown path tier: ${tier}`);
  }
  return def;
}

export function getStaffDef(name: string): StaffDef | undefined {
  return STAFF_ROSTER.find((s) => s.name === name);
}
