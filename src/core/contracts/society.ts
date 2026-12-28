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

/** Kasse eines Reichs. Alle Beträge gelten je Finanzzyklus (FINANCE_CYCLE_SECONDS) beim jetzigen Stand. */
export interface FinanceState {
  gold: number;
  taxIncome: number;
  tradeIncome: number;
  upkeep: number;
  /** Eingestelltes Forschungsbudget, 0 bis MAX_RESEARCH_BUDGET aus src/data/rules.ts. */
  researchBudget: number;
  /** Davon wird beim jetzigen Stand wirklich ausgegeben: ohne arbeitendes Labor oder ohne Ziel nichts. */
  researchSpending: number;
  /** 0..1 bis zur nächsten Abrechnung. */
  cycle: number;
}

/** Warum gerade nicht geforscht wird. */
export type ResearchHalt = 'noLaboratory' | 'noScholar' | 'noBudget' | 'noGold' | 'noTarget' | 'complete';

export interface ResearchState {
  /** In der Reihenfolge der Erforschung. */
  known: TechId[];
  /** Warteschlange, vorderste zuerst. Voraussetzungen stehen immer vor dem, was sie brauchen. */
  queue: TechId[];
  /** Angesammelte Punkte je begonnener Technologie, bleiben beim Umstellen erhalten. */
  progress: Partial<Record<TechId, number>>;
  /** Punkte je Finanzzyklus beim jetzigen Stand, 0 bei Stillstand. */
  rate: number;
  halt: ResearchHalt | null;
}

/** Ein Volk mit gemeinsamer Kasse und Forschung über alle seine Städte. */
export interface RealmState {
  id: number;
  nation: NationId;
  readonly finance: FinanceState;
  readonly research: ResearchState;
}

export type Wish = BuildingId | 'luxury';
/** Was die Motivation gerade hebt oder senkt. */
export type MoraleCause = 'base' | 'food' | 'housing' | 'luxury' | 'crime' | 'wishes' | 'decay' | BuildingId;

export interface MoraleState {
  /** 0..100, nähert sich langsam der Summe der Ursachen. */
  motivation: number;
  /** Prozentpunkte je Ursache, größte Wirkung zuerst, ohne Nullen. */
  causes: { cause: MoraleCause; points: number }[];
  /** 0..100 */
  crime: number;
  /** Unerfüllte Wünsche, ältester zuerst. */
  wishes: { wish: Wish; since: number }[];
  /** Arbeitstempo aller Bürger aus Hunger und Motivation, 1 = normal. */
  tempo: number;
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
