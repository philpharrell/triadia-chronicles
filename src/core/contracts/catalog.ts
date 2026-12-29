/** Statische Katalogtypen: Völker, Gebäude, Berufe, Technologien, Einheiten. */

export type NationId = 'azurier' | 'sylvaris' | 'khitari';
export const NATION_IDS: readonly NationId[] = ['azurier', 'sylvaris', 'khitari'];

/** Genau 25 Gebäudetypen, Reihenfolge wie in 01_GAME_DESIGN, Abschnitt G. */
export const BUILDING_IDS = [
  'townHall', 'smallHouse', 'largeHouse', 'school', 'laboratory',
  'warehouse', 'watchtower', 'plantation', 'tavern', 'market',
  'embassy', 'police', 'newsstand', 'luxuryFactory', 'temple',
  'mine', 'weaponsmith', 'barracks', 'smallOutpost', 'largeOutpost',
  'bank', 'theater', 'beastFarm', 'mageTower', 'library',
] as const;
export type BuildingId = (typeof BUILDING_IDS)[number];

export type ProfessionId =
  | 'carrier' | 'builder' | 'woodcutter' | 'stonemason' | 'hunter' | 'scholar'
  | 'planter' | 'scout' | 'trader' | 'diplomat' | 'policeman' | 'innkeeper'
  | 'newsboy' | 'banker' | 'priest' | 'weaponsmith' | 'cityFounder';

/** `special` und `luxury` bedeuten je Volk etwas anderes (siehe NationDef). */
export type GoodId = 'wood' | 'stone' | 'food' | 'iron' | 'weapons' | 'special' | 'luxury';
export type GoodAmounts = Partial<Record<GoodId, number>>;

export type UnitRole = 'ranged' | 'melee' | 'saboteur' | 'siege' | 'healer' | 'mage' | 'flyer';

/** Entwicklungsphase, ab der es etwas im Spiel gibt. */
export type GamePhase = 2 | 3 | 4;

/** Ausbildung in der Schule, Umschulung kostet dasselbe. */
export interface ProfessionDef {
  id: ProfessionId;
  name: string;
  /** Aufgabe in einem Satz, für Schulmenü und Tooltips. */
  task: string;
  cost: number;
  trainingSeconds: number;
  /** Ab dieser Entwicklungsphase ausbildbar. */
  phase: GamePhase;
}

export interface UnitDef {
  id: string;
  nation: NationId;
  name: string;
  role: UnitRole;
  trainedAt: BuildingId;
  cost: { gold: number; weapons: number };
  trainingSeconds: number;
  hp: number;
  damage: number;
  /** Schadensfaktor gegen Gebäude. */
  buildingDamageFactor: number;
  /** Reichweite in Kacheln, Nahkampf = 1. */
  range: number;
  /** Kacheln pro Sekunde. */
  speed: number;
  /** Zusätzlich zum Ausbildungsgebäude nötig. */
  requiresTech: TechId;
  /** Sold je Finanzzyklus. */
  upkeep: number;
  /** Radius des Flächenschadens in Kacheln, 0 = nur das Ziel. */
  splash: number;
}

export interface NationDef {
  id: NationId;
  name: string;
  tagline: string;
  description: string;
  /** Farben als CSS-Hexwerte, von HUD und Grafik gemeinsam genutzt. */
  colors: { primary: string; secondary: string; accent: string; skin: string };
  /** Volksspezifische Warennamen. */
  goods: Record<GoodId, string>;
  bonus: NationBonus;
  /** Dieselben Boni in Worten für Spieler. */
  bonusText: string;
}

/** Faktoren, 1 = keine Wirkung. */
export interface NationBonus {
  research: number;
  restoreCost: number;
  /** Reichweite und Schaden je Sekunde für Jäger und Fernkämpfer. */
  ranged: number;
  /** Wachstum auf Plantagen. */
  crops: number;
  /** Lauf- und Tragetempo der Träger und Händler. */
  carrierSpeed: number;
}

export type BuildingCategory =
  | 'center' | 'housing' | 'civic' | 'production' | 'culture' | 'trade' | 'military';

export interface BuildingDef {
  id: BuildingId;
  category: BuildingCategory;
  /** Anzeigename je Volk. */
  names: Record<NationId, string>;
  description: string;
  /** Quadratische Grundfläche in Kacheln. */
  size: 1 | 2 | 3;
  cost: { wood: number; stone: number; gold: number };
  buildSeconds: number;
  /** Goldunterhalt pro Finanzzyklus. */
  upkeep: number;
  operator: ProfessionId | null;
  population: number;
  storageBonus: number;
  /** Sichtradius in Kacheln. */
  sight: number;
  /** Erweiterung des Hoheitsgebiets in Kacheln. */
  territory: number;
  maxPerCity: number | null;
  requiresTech: TechId | null;
  /** Beitrag zur Motivation der Stadt in Prozentpunkten, solange das Gebäude arbeitet. Sonst 0. */
  comfort: number;
  /** Ab dieser Entwicklungsphase im Baumenü. */
  phase: GamePhase;
  maxHp: number;
}

export const TECH_IDS = [
  'woodcutting', 'stonework', 'hunting', 'foraging', 'farming',
  'brewing', 'storage', 'scouting', 'trade', 'diplomacy',
  'law', 'printing', 'metallurgy', 'smithing', 'warfare',
  'faith', 'banking', 'urbanism', 'fortification', 'grandFortification',
  'luxury', 'drama', 'founding', 'eliteTraining', 'sabotage',
  'siegecraft', 'magic', 'masterMagic', 'restoration', 'wisdom',
] as const;
export type TechId = (typeof TECH_IDS)[number];

export interface TechDef {
  id: TechId;
  name: string;
  description: string;
  tier: 1 | 2 | 3 | 4 | 5;
  /** Benötigte Forschungspunkte (1 Gold Budget = 1 Punkt). */
  cost: number;
  requires: readonly TechId[];
  unlocks: {
    buildings: readonly BuildingId[];
    professions: readonly ProfessionId[];
    /** Einheiten-Rollen, die ausbildbar werden. */
    unitRoles: readonly UnitRole[];
  };
  /** Dauerhafte Boni, die kein Gebäude und kein Beruf ausdrückt. */
  effects?: TechEffects;
}

/** Faktoren, 1 = keine Wirkung. */
export interface TechEffects {
  /** Tempo, in dem Beeren nachreifen. */
  berries?: number;
  /** Tempo des Gebäudeverfalls. */
  decay?: number;
  /** Kosten der Restaurierung. */
  restoreCost?: number;
  /** Tempo der Truppenausbildung. */
  drill?: number;
}
