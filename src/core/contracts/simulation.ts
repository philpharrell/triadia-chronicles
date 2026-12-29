/** Verträge der Stadt- und Wirtschaftssimulation ab Phase 2. */
import type { BuildingId, GoodId, NationId, ProfessionId, TechId } from './catalog';
import type { PointTarget, SimSystem } from './runtime';
import type { DiplomaticStance, ExperienceStar, TradeRule, UnitState, Wish } from './society';
import type { BuildingState, Facing, SettlementState, TilePos } from './world';

export type BuildGood = 'wood' | 'stone';

export type PlacementProblem =
  | 'outsideTerritory' | 'unexplored' | 'water' | 'building' | 'doorway' | 'nodes' | 'rubble'
  | 'unreachable' | 'cityLimit' | 'gold'
  /** Die gewählte Eingangsseite ist versperrt. Andersherum gedreht kann es gehen. */
  | 'doorBlocked'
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
  facing: Facing;
  /** Leer = hier darf gebaut werden. */
  problems: readonly PlacementProblem[];
  /** Grundfläche Kachel für Kachel, für die grün-rote Vorschau. */
  tiles: readonly (TilePos & { ok: boolean })[];
}

export type Refusal =
  | PlacementProblem
  | 'notFound' | 'notAllowed' | 'lastSchool' | 'noSchool' | 'noCandidate' | 'sameProfession'
  | 'alreadyTraining' | 'alreadyOperator' | 'nothingToConvert' | 'storageFull'
  | 'unknownTech' | 'alreadyKnown' | 'notFounder' | 'intact' | 'lastCity'
  | 'notOwn' | 'weapons' | 'noEmbassy' | 'sameStance' | 'atWar' | 'offerPending' | 'outpostFull' | 'defeated' | 'outOfReach';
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
  | { kind: 'unitTrained' | 'unitLost'; unitId: string }
  | { kind: 'unitPromoted'; unitId: string; star: ExperienceStar }
  /** Eigene Stadt wird angegriffen. */
  | { kind: 'underAttack'; city: string }
  | { kind: 'stanceChanged'; realmId: number; stance: DiplomaticStance }
  | { kind: 'offerReceived' | 'offerDeclined'; realmId: number; stance: DiplomaticStance }
  | { kind: 'cityLost'; name: string; own: boolean }
  | { kind: 'realmDefeated'; realmId: number }
  /** Ein Händler ist zurück. `gold` ist positiv beim Verkauf. */
  | { kind: 'tradeDone'; good: GoodId; amount: number; gold: number }
  | {
    kind: 'builderMissing' | 'animalsEating' | 'foodScarce' | 'foodGone' | 'goldGone' | 'motivationLow'
      | 'crimeRising' | 'criminalCaught' | 'noResearchBudget' | 'noResearchTarget'
      /** Alle vorgemerkten Bäume und Felsen einer Stadt sind weg. */
      | 'clearingDone';
  }
);

/** Stadt: Bauplätze, Baustellen, Betrieb, Bevölkerungslimit, Lagerkapazität und Finanzen. Eigentum von src/city. */
export interface CityService extends SimSystem {
  /**
   * Mit `founderId` wird ein Rathaus für eine neue Stadt geprüft, sonst ein Gebäude in der Stadt, die dort liegt.
   * Mit `facing` gilt genau diese Eingangsseite, ohne wählt die Prüfung die bessere.
   */
  checkPlacement(type: BuildingId, x: number, y: number, options?: PlacementOptions): PlacementCheck;
  /** Ob in der Stadt irgendwo Platz für dieses Gebäude ist, ohne Rücksicht auf Gold und Obergrenzen. */
  hasRoom(cityId: number, type: BuildingId): boolean;
  /** Zieht das Gold sofort ab. Holz und Stein liefern Träger aus dem Lager. */
  place(realmId: number, type: BuildingId, x: number, y: number, facing?: Facing): CommandResult;
  /** Gründet die Stadt sofort, sobald der Gründer am Ort steht, und liefert sie. Null, wenn der Platz inzwischen belegt ist. */
  found(x: number, y: number, founderId: number, facing?: Facing): SettlementState | null;
  rename(cityId: number, name: string): CommandResult;
  /** Stellt den Zustand gegen Gold sofort ganz her. */
  restore(buildingId: number): CommandResult;
  /** Restauriert die ganze Stadt, das am stärksten beschädigte Gebäude zuerst, soweit das Gold reicht. */
  restoreAll(cityId: number): CommandResult;
  /**
   * Schaden durch Vandalismus oder Krieg. Liefert true, wenn das Gebäude dadurch einstürzt.
   * Nur im Krieg fällt auch das Rathaus. Dann ist die ganze Stadt verloren, siehe `cityLost`.
   */
  damage(building: BuildingState, amount: number, cause: 'crime' | 'war'): boolean;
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

export interface PlacementOptions { founderId?: number; facing?: Facing }

/** Wer ausgebildet werden soll: bestimmte Bürger oder der nächste passende mit diesem Beruf. */
export type Trainee = { ids: readonly number[] } | { from: ProfessionId };

/** Bürger, Berufe, Lager, Plantagen und Wildtiere. Eigentum von src/economy und src/citizens. */
export interface EconomyService extends SimSystem {
  /**
   * Laufbefehl oder passende Arbeit: Holzfäller am Baum (er fällt genau diesen ganz), Steinmetz an Felsen und Schutt, Jäger auf Tiere,
   * Baumeister auf Baustellen, Betreiber zu ihrem Gebäude, Polizisten auf Kriminelle. Alle anderen gehen nur hin.
   * Das Rathaus einer anderen eigenen Stadt als Ziel bedeutet Umzug: Dort angekommen, gehören sie zu dieser Stadt.
   * Liefert, wie viele Bürger das Ziel erreichen können und losgehen.
   */
  command(ids: readonly number[], target: PointTarget): number;
  /**
   * Merkt Bäume und Felsen vor: Holzfäller und Steinmetze holen sie zuerst und ganz, auch wenn das Lager voll ist.
   * Mit `wanted` false bleibt alles stehen.
   */
  setClearing(realmId: number, nodeIds: readonly number[], wanted: boolean): CommandResult;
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
  sendFounder(founderId: number, x: number, y: number, facing?: Facing): CommandResult;
  /** 0..100 */
  setConversion(cityId: number, percent: number): void;
  /** Wandelt den gesamten Spezialrohstoff sofort um, soweit Nahrung Platz hat. */
  convertNow(cityId: number): CommandResult;
  setTradeRule(cityId: number, good: GoodId, change: Partial<TradeRule>): CommandResult;
  /** Aus der Kaserne entlassen: Ein neuer Träger tritt vor die Tür. */
  release(cityId: number, at: TilePos): void;
  /** Ein Jäger oder Polizist ist im Kampf verwundet, geht heim und fällt eine Weile aus. Bürger sterben nie. */
  wound(citizenId: number): void;
}

/** Truppen und Kampf. Eigentum von src/military. */
export interface MilitaryService extends SimSystem {
  /** Bezahlt Gold und Waffen und reiht einen Rekruten ein. Den freien Träger schickt src/citizens. */
  recruit(buildingId: number, unitId: string): CommandResult;
  /** Erstattet Gold und Waffen. */
  cancelRecruit(buildingId: number, orderId: number): CommandResult;
  /**
   * Fremde Einheit oder fremdes Gebäude = angreifen (nur im Krieg), eigener Außenposten = besetzen, sonst hingehen.
   * Mit `patrol` pendeln sie zwischen hier und dort. Liefert, wie viele Einheiten den Befehl annehmen.
   */
  command(unitIds: readonly number[], target: PointTarget, patrol?: boolean): number;
  /** Halten an und verteidigen sich nur noch. */
  stop(unitIds: readonly number[]): void;
  /** Alle Einheiten verlassen den Außenposten. */
  vacate(buildingId: number): CommandResult;
  /** Schaden durch einen Bürger, der seine Stadt verteidigt. */
  strike(unitId: number, amount: number, from: TilePos): void;
  /** Feindliche Einheiten im Gebiet der Stadt, nächste zum Rathaus zuerst. */
  threats(cityId: number): readonly UnitState[];
}

/** Verhältnisse zwischen Reichen. Eigentum von src/diplomacy. */
export interface DiplomacyService extends SimSystem {
  /** `war` gilt sofort. Waffenstillstand und Frieden sind Angebote und brauchen eine besetzte Botschaft. */
  propose(from: number, to: number, stance: DiplomaticStance): CommandResult;
  answer(offerId: number, accept: boolean): CommandResult;
}

/** Forschung eines Reichs. Eigentum von src/tech. */
export interface TechService extends SimSystem {
  /** Reiht die Technologie samt fehlenden Voraussetzungen hinten ein. Mit `first` kommen sie an die Spitze. */
  research(realmId: number, tech: TechId, first?: boolean): CommandResult;
  /** Nimmt sie und alles, was auf ihr aufbaut, aus der Warteschlange. Punkte bleiben erhalten. */
  cancelResearch(realmId: number, tech: TechId): CommandResult;
  setResearchBudget(realmId: number, gold: number): void;
}
