/** Verträge der Stadt- und Wirtschaftssimulation ab Phase 2. */
import type { BuildingId, GoodId, NationId, ProfessionId, TechId } from './catalog';
import type { PointTarget, SimSystem } from './runtime';
import type { Wish } from './society';
import type { BuildingState, SettlementState, TilePos } from './world';

export type BuildGood = 'wood' | 'stone';

export type PlacementProblem =
  | 'outsideTerritory' | 'unexplored' | 'water' | 'building' | 'tooClose' | 'nodes' | 'rubble'
  | 'unreachable' | 'cityLimit' | 'gold'
  /** Nur beim Gründen: zu nah an einer Stadt, oder das Lager der Heimatstadt reicht nicht. */
  | 'nearCity' | 'supplies';

export interface PlacementCheck {
  /** Stadt, zu der das Gebäude gehören wird. Beim Rathaus die Heimat des Gründers. Null außerhalb jeder Stadt. */
  cityId: number | null;
  /** Nur beim Rathaus: der Stadtgründer, der loszieht. */
  founderId: number | null;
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
  | 'alreadyTraining' | 'alreadyOperator' | 'nothingToConvert' | 'storageFull'
  | 'unknownTech' | 'alreadyKnown' | 'notFounder' | 'intact' | 'lastCity';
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
  | {
    kind: 'buildingFinished' | 'buildingDemolished' | 'operatorMissing' | 'operationStarted'
      | 'buildingDecaying' | 'buildingCollapsed' | 'vandalism';
    building: BuildingId;
  }
  | { kind: 'materialsMissing'; good: BuildGood }
  | { kind: 'storageFull'; good: GoodId }
  | { kind: 'trainingFinished'; profession: ProfessionId; name: string }
  | { kind: 'citizenBorn'; name: string }
  | { kind: 'wish'; wish: Wish }
  | { kind: 'theft'; loot: GoodId | 'gold'; amount: number }
  | { kind: 'researchFinished'; tech: TechId }
  | { kind: 'cityFounded'; name: string }
  | {
    kind: 'builderMissing' | 'animalsEating' | 'foodScarce' | 'foodGone' | 'goldGone' | 'motivationLow'
      | 'crimeRising' | 'criminalCaught' | 'noResearchBudget' | 'noResearchTarget';
  }
);

/** Stadt: Bauplätze, Baustellen, Betrieb, Bevölkerungslimit, Lagerkapazität und Finanzen. Eigentum von src/city. */
export interface CityService extends SimSystem {
  /** Mit `founderId` wird ein Rathaus für eine neue Stadt geprüft, sonst ein Gebäude in der Stadt, die dort liegt. */
  checkPlacement(type: BuildingId, x: number, y: number, founderId?: number): PlacementCheck;
  /** Ob in der Stadt irgendwo Platz für dieses Gebäude ist, ohne Rücksicht auf Gold und Obergrenzen. */
  hasRoom(cityId: number, type: BuildingId): boolean;
  /** Zieht das Gold sofort ab. Holz und Stein liefern Träger aus dem Lager. */
  place(type: BuildingId, x: number, y: number): CommandResult;
  /** Gründet die Stadt sofort, sobald der Gründer am Ort steht, und liefert sie. Null, wenn der Platz inzwischen belegt ist. */
  found(x: number, y: number, founderId: number): SettlementState | null;
  rename(cityId: number, name: string): CommandResult;
  /** Stellt den Zustand gegen Gold sofort ganz her. */
  restore(buildingId: number): CommandResult;
  /** Restauriert die ganze Stadt, das am stärksten beschädigte Gebäude zuerst, soweit das Gold reicht. */
  restoreAll(cityId: number): CommandResult;
  /** Vandalismus. Liefert true, wenn das Gebäude dadurch einstürzt. */
  damage(building: BuildingState, amount: number): boolean;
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
   * Baumeister auf Baustellen, Betreiber zu ihrem Gebäude, Polizisten auf Kriminelle. Alle anderen gehen nur hin.
   * Das Rathaus einer anderen eigenen Stadt als Ziel bedeutet Umzug: Dort angekommen, gehören sie zu dieser Stadt.
   * Liefert, wie viele Bürger das Ziel erreichen können und losgehen.
   */
  command(ids: readonly number[], target: PointTarget): number;
  /** Ausbildung und Umschulung sind derselbe Vorgang. Kosten werden beim Einreihen fällig. */
  train(cityId: number, who: Trainee, target: ProfessionId): CommandResult;
  /** Erstattet das Gold, solange die Ausbildung noch nicht begonnen hat. */
  cancelTraining(citizenId: number): CommandResult;
  /**
   * Teilt einen Betreiber von Hand ein und löst den bisherigen ab. Ohne passenden Beruf wird der Bürger erst
   * ausgebildet (Kosten und Schule wie bei train) und übernimmt danach, so lange bleibt der bisherige im Dienst.
   * null zieht den Betreiber ab.
   */
  assignOperator(buildingId: number, who: Trainee | null): CommandResult;
  setAutoOperators(enabled: boolean): void;
  /**
   * Schickt einen Stadtgründer los. Vorräte und Gold gehen sofort aus der Heimatstadt ab und kommen zurück, wenn er
   * umkehrt oder der Platz inzwischen belegt ist. Vor Ort ruft er CityService.found.
   */
  sendFounder(founderId: number, x: number, y: number): CommandResult;
  /** 0..100 */
  setConversion(cityId: number, percent: number): void;
  /** Wandelt den gesamten Spezialrohstoff sofort um, soweit Nahrung Platz hat. */
  convertNow(cityId: number): CommandResult;
}

/** Forschung eines Reichs. Eigentum von src/tech. */
export interface TechService extends SimSystem {
  /** Reiht die Technologie samt fehlenden Voraussetzungen hinten ein. Mit `first` kommen sie an die Spitze. */
  research(realmId: number, tech: TechId, first?: boolean): CommandResult;
  /** Nimmt sie und alles, was auf ihr aufbaut, aus der Warteschlange. Punkte bleiben erhalten. */
  cancelResearch(realmId: number, tech: TechId): CommandResult;
  setResearchBudget(realmId: number, gold: number): void;
}
