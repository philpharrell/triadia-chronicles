/** Verträge späterer Phasen: Wirtschaft, Stadt, Diplomatie, Militär, Kampagne. */
import type { BuildingId, GoodId, NationId, ProfessionId, TechId } from './catalog';
import type { MovingEntity } from './world';

export interface TrainingOrder {
  citizenId: number;
  target: ProfessionId;
  /** Erst ab true sitzt der Bürger in der Schule. */
  arrived: boolean;
  /** 0..1, nur der vorderste anwesende Schüler macht Fortschritt. */
  progress: number;
  /** Gebäude, das der Schüler nach dem Abschluss als Betreiber übernimmt, sonst null. */
  postId: number | null;
}

export interface StorageState {
  stock: Record<GoodId, number>;
  capacityPerGood: number;
  /** 0..100 Prozent des Spezialrohstoffs werden zu Nahrung (1 : 2). */
  specialToFoodPercent: number;
}

export interface FinanceState {
  gold: number;
  /** Beträge je Finanzzyklus (60 Spielsekunden) beim jetzigen Stand. */
  taxIncome: number;
  tradeIncome: number;
  upkeep: number;
  researchBudget: number;
  /** 0..1 bis zur nächsten Abrechnung. */
  cycle: number;
}

export interface ResearchState {
  known: TechId[];
  current: TechId | null;
  points: number;
}

export interface MoraleState {
  /** 0..100 */
  motivation: number;
  /** 0..100 */
  crime: number;
  wishes: (BuildingId | 'luxury')[];
  hunger: 'none' | 'scarce' | 'famine';
}

export type DiplomaticStance = 'war' | 'truce' | 'peace';
export interface DiplomacyRelation { a: NationId; b: NationId; stance: DiplomaticStance }

export interface TradeRule {
  good: GoodId;
  buy: boolean;
  sell: boolean;
  minStock: number;
  maxStock: number;
  price: number;
}

export type ExperienceStar = 'none' | 'bronze' | 'silver' | 'gold';
export const STAR_BONUS: Record<ExperienceStar, number> = { none: 0, bronze: 0.25, silver: 0.5, gold: 1 };

export type UnitOrder =
  | { kind: 'move'; x: number; y: number }
  | { kind: 'attack'; targetId: number }
  | { kind: 'patrol'; route: readonly { x: number; y: number }[] }
  | { kind: 'garrison'; buildingId: number };

export interface UnitState extends MovingEntity {
  unitId: string;
  nation: NationId;
  hp: number;
  experience: number;
  star: ExperienceStar;
  order: UnitOrder | null;
}

export interface MissionDef {
  id: string;
  mode: 'tutorial' | 'campaign' | 'endless';
  nation: NationId;
  title: string;
  briefing: string;
  map: { width: number; height: number; seed: number };
  opponents: NationId[];
  startStock: Partial<Record<GoodId, number>>;
  startGold: number;
  goals: ({ kind: 'population'; count: number }
    | { kind: 'build'; building: BuildingId; count: number }
    | { kind: 'research'; tech: TechId }
    | { kind: 'destroyNation'; nation: NationId })[];
}
