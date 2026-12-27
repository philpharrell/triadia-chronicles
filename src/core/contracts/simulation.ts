/** Verträge der Stadt- und Wirtschaftssimulation ab Phase 2. */
import type { BuildingId, GoodId, NationId, ProfessionId } from './catalog';
import type { PointTarget, SimSystem } from './runtime';
import type { BuildingState, TilePos } from './world';

export type BuildGood = 'wood' | 'stone';

export type PlacementProblem =
  | 'outsideTerritory' | 'unexplored' | 'water' | 'building' | 'tooClose' | 'nodes' | 'rubble'
  | 'unreachable' | 'cityLimit' | 'gold';

export interface PlacementCheck {
  type: BuildingId;
  nation: NationId;
  /** Kleinste Ecke der Grundfläche, auf den Torus gewickelt. */
  x: number;
  y: number;
  size: number;
  door: TilePos;
  /** Leer = hier darf gebaut werden. */
  problems: readonly PlacementProblem[];
  /** Grundfläche Kachel für Kachel, für die grün-rote Vorschau. */
  tiles: readonly (TilePos & { ok: boolean })[];
}

export type Refusal =
  | PlacementProblem
  | 'notFound' | 'notAllowed' | 'lastSchool' | 'noSchool' | 'noCandidate' | 'sameProfession'
  | 'alreadyTraining' | 'alreadyOperator' | 'nothingToConvert' | 'storageFull';
export type CommandResult = { ok: true } | { ok: false; reason: Refusal };

export interface PopulationState {
  /** Summe aus fertigen, nicht pausierten Wohngebäuden und Rathaus. */
  limit: number;
  /** 0..1 bis zum nächsten neuen Träger. */
  growth: number;
  hunger: 'none' | 'scarce' | 'famine';
}

/** Einstellungen des Spielers, die den Ablauf der Simulation ändern. */
export interface SimOptions {
  /** Freie Bürger mit passendem Beruf übernehmen Gebäude ohne Betreiber von selbst. */
  autoOperators: boolean;
}

/** Bauschutt auf genau einer Kachel. Begehbar, blockiert aber neue Gebäude. */
export interface RubbleState {
  id: number;
  x: number;
  y: number;
  nation: NationId;
  stone: number;
  maxStone: number;
}

/** Ereignis für Ticker und später Ton. Die Simulation meldet Dauerzustände höchstens alle 45 Spielsekunden erneut. */
export type SimEvent = { at: TilePos | null } & (
  | { kind: 'buildingFinished' | 'buildingDemolished' | 'operatorMissing' | 'operationStarted'; building: BuildingId }
  | { kind: 'materialsMissing'; good: BuildGood }
  | { kind: 'storageFull'; good: GoodId }
  | { kind: 'trainingFinished'; profession: ProfessionId; name: string }
  | { kind: 'citizenBorn'; name: string }
  | { kind: 'builderMissing' | 'animalsEating' | 'foodScarce' | 'foodGone' | 'goldGone' }
);

/** Stadt: Bauplätze, Baustellen, Betrieb, Bevölkerungslimit, Lagerkapazität und Finanzen. Eigentum von src/city. */
export interface CityService extends SimSystem {
  checkPlacement(type: BuildingId, x: number, y: number): PlacementCheck;
  /** Zieht das Gold sofort ab. Holz und Stein liefern Träger aus dem Lager. */
  place(type: BuildingId, x: number, y: number): CommandResult;
  /** Entfernt das Gebäude sofort und hinterlässt Bauschutt. Das Rathaus und die letzte fertige Schule bleiben. */
  demolish(buildingId: number): CommandResult;
  setPaused(buildingId: number, paused: boolean): CommandResult;
  /** Noch zu liefernde Menge ohne Rücksicht auf Träger, die schon unterwegs sind. */
  missing(building: BuildingState, good: BuildGood): number;
  /** Nimmt höchstens die fehlende Menge an und liefert, wie viel angenommen wurde. */
  deliver(building: BuildingState, good: BuildGood, amount: number): number;
  /** Ein Baumeister arbeitet dt Sekunden. Der Fortschritt endet am Anteil des gelieferten Materials. Liefert false, wenn er warten muss. */
  construct(building: BuildingState, dt: number): boolean;
  /** Nimmt Stein aus Bauschutt, leerer Schutt verschwindet. */
  takeRubble(rubbleId: number, amount: number): number;
}

/** Wer ausgebildet werden soll: bestimmte Bürger oder der nächste passende mit diesem Beruf. */
export type Trainee = { ids: readonly number[] } | { from: ProfessionId };

/** Bürger, Berufe, Lager, Plantagen und Wildtiere. Eigentum von src/economy und src/citizens. */
export interface EconomyService extends SimSystem {
  /**
   * Laufbefehl oder passende Arbeit: Holzfäller am Baum, Steinmetz an Felsen und Schutt, Jäger auf Tiere,
   * Baumeister auf Baustellen, Betreiber zu ihrem Gebäude. Alle anderen gehen nur hin.
   * Liefert, wie viele Bürger das Ziel erreichen können und losgehen.
   */
  command(ids: readonly number[], target: PointTarget): number;
  /** Ausbildung und Umschulung sind derselbe Vorgang. Kosten werden beim Einreihen fällig. */
  train(who: Trainee, target: ProfessionId): CommandResult;
  /** Erstattet das Gold, solange die Ausbildung noch nicht begonnen hat. */
  cancelTraining(citizenId: number): CommandResult;
  /**
   * Teilt einen Betreiber von Hand ein und löst den bisherigen ab. Ohne passenden Beruf wird der Bürger erst
   * ausgebildet (Kosten und Schule wie bei train) und übernimmt danach, so lange bleibt der bisherige im Dienst.
   * null zieht den Betreiber ab.
   */
  assignOperator(buildingId: number, who: Trainee | null): CommandResult;
  setAutoOperators(enabled: boolean): void;
  /** 0..100 */
  setConversion(percent: number): void;
  /** Wandelt den gesamten Spezialrohstoff sofort um, soweit Nahrung Platz hat. */
  convertNow(): CommandResult;
}
