/** Laufzeitverträge zwischen Simulation, Darstellung und HUD. */
import type { BuildingId, GoodId, NationId, ProfessionId, TechId, UnitRole } from './catalog';
import type {
  CommandResult, PlacementCheck, RubbleState, SimEvent, SimOptions, Trainee,
} from './simulation';
import type { DiplomacyOffer, DiplomacyRelation, DiplomaticStance, RealmState, TradeRule, UnitState } from './society';
import type { AnimalState, CitizenState, CriminalState, MapData, SettlementState, TilePos } from './world';

export type GameSpeed = 0 | 1 | 2 | 4;

export interface PathWear {
  /** 0..1 je Kachel. */
  readonly values: Float32Array;
  /** Ein Schritt auf der Kachel. */
  stamp(x: number, y: number, amount: number): void;
  /** Tempofaktor: 1 ohne Pfad bis 1.5 auf festem Pfad. */
  speedFactor(x: number, y: number): number;
  /** Langsames Zuwachsen. */
  tick(dt: number): void;
  /** Kachelindizes, deren sichtbare Stufe sich seit dem letzten Aufruf geändert hat. */
  takeDirty(): number[];
}

export interface FogSource extends TilePos { radius: number }
export interface FogOfWar {
  /** FogCode je Kachel. */
  readonly values: Uint8Array;
  /** Steigt bei jeder Änderung. */
  readonly revision: number;
  /** Aus = alles gilt als sichtbar (nur Darstellung, Erkundung läuft weiter). */
  enabled: boolean;
  update(sources: readonly FogSource[]): void;
}

export interface SimClock { tick: number; seconds: number; speed: GameSpeed }

/** Gesamter Zustand. Nur src/sim und die Simulationsmodule schreiben, Darstellung und HUD lesen. */
export interface SimState {
  readonly map: MapData;
  readonly wear: PathWear;
  readonly fog: FogOfWar;
  /** Alle Reiche, das erste gehört dem Spieler. Hilfen dazu in src/core/realm.ts. */
  readonly realms: RealmState[];
  /** Alle Städte aller Reiche, älteste zuerst. */
  readonly cities: SettlementState[];
  readonly animals: AnimalState[];
  readonly citizens: CitizenState[];
  readonly criminals: CriminalState[];
  readonly units: UnitState[];
  /** Angriffe und Heilungen der letzten Sekunden, nur für die Darstellung. */
  readonly strikes: StrikeState[];
  readonly relations: DiplomacyRelation[];
  /** Offene Angebote, älteste zuerst. */
  readonly offers: DiplomacyOffer[];
  readonly rubble: RubbleState[];
  readonly options: SimOptions;
  readonly clock: SimClock;
}

/** Ein Hieb, Schuss, Zauber oder eine Heilung von A nach B. */
export interface StrikeState {
  id: number;
  /** Schlagende Einheit, null bei Bürgern und Tempeln. */
  unitId: number | null;
  role: UnitRole | 'citizen';
  nation: NationId;
  from: TilePos;
  to: TilePos;
  /** Flächenschaden in Kacheln. */
  splash: number;
  /** Spielzeit von Abschuss und Einschlag. */
  startedAt: number;
  hitsAt: number;
}

export interface SimContext {
  state: SimState;
  rng: () => number;
  nextId: () => number;
  emit: (event: SimEvent) => void;
}
export interface SimSystem { tick(dt: number): void }

/** Genau ein Ziel unter dem Zeiger. */
export type PointTarget =
  | { kind: 'tile'; x: number; y: number }
  | { kind: 'node'; id: number }
  | { kind: 'building'; id: number }
  | { kind: 'animal'; id: number }
  | { kind: 'citizen'; id: number }
  | { kind: 'criminal'; id: number }
  | { kind: 'unit'; id: number }
  | { kind: 'rubble'; id: number };

/** Einheit oder Bürger, die sich gemeinsam auswählen lassen. */
export type CrowdKind = 'citizen' | 'unit';
/** `citizens` und `units` stehen für Gruppen ab zwei. Gemischte Gruppen gibt es nicht. */
export type Selection = PointTarget | { kind: 'citizens'; ids: readonly number[] } | { kind: 'units'; ids: readonly number[] };

export interface CameraView {
  /** Bildmitte in Kachelkoordinaten, auf den Torus gewickelt. */
  readonly center: TilePos;
  readonly zoom: number;
  /** Vier Bildschirmecken (oben links im Uhrzeigersinn) als ungewickelte Kachelkoordinaten nahe `center`. */
  corners(): [TilePos, TilePos, TilePos, TilePos];
  /** Weiche Fahrt auf kürzestem Torusweg. */
  focus(pos: TilePos, zoom?: number): void;
  zoomBy(factor: number): void;
}

export interface GameRenderer {
  readonly camera: CameraView;
  setState(state: SimState): void;
  setSelection(selection: Selection | null): void;
  /** Stadt, deren Grenze hervorgehoben wird. */
  setActiveCity(cityId: number): void;
  /** Kurz sichtbare Zielmarke nach einem Laufbefehl. */
  showCommand(at: TilePos, accepted: boolean): void;
  /**
   * Bauvorschau, null beendet den Baumodus. Solange sie gesetzt ist, zieht die linke Maustaste keinen
   * Auswahlrahmen und onHover meldet weiter jede neue Kachel.
   */
  setPlacement(check: PlacementCheck | null): void;
  /** alpha 0..1 zwischen den letzten zwei Simulationsschritten, dt in echten Sekunden. */
  render(alpha: number, dt: number): void;
  destroy(): void;
}

export interface RendererOptions {
  host: HTMLElement;
  state: SimState;
  /** Linksklick oder Tippen. `additive`: Umschalt gehalten. */
  onSelect(info: PointerInfo, additive: boolean): void;
  /** Auswahlrahmen losgelassen, auch leer. Enthält der Rahmen eigene Einheiten, zählen nur sie, sonst eigene Bürger. */
  onBoxSelect(kind: CrowdKind, ids: readonly number[], additive: boolean): void;
  /** Doppelklick: alle eigenen Bürger gleichen Berufs oder Einheiten gleicher Art auf dem Bildschirm. */
  onSelectAlike(kind: CrowdKind, ids: readonly number[]): void;
  /** Rechtsklick (auch Ctrl-Klick auf dem Mac). x und y in CSS-Pixeln des Fensters. */
  onContext(info: PointerInfo): void;
  /** Zeiger über der Welt, null beim Verlassen, Ziehen oder bei Touch. */
  onHover(info: PointerInfo | null): void;
}

export interface PointerInfo {
  target: PointTarget;
  /** Kachelposition unter dem Zeiger. */
  at: TilePos;
  x: number;
  y: number;
  touch: boolean;
}

export interface GameEvents {
  stateReplaced: { state: SimState };
  speedChanged: { speed: GameSpeed };
  selectionChanged: { selection: Selection | null };
  /** Andere Stadt im HUD oder neuer Name. */
  cityChanged: { city: SettlementState };
  /** Warteschlange oder Budget geändert, auch nach einer fertigen Technologie. */
  researchChanged: { realm: RealmState };
  fogChanged: { enabled: boolean };
  /** Eigene Stadt gegründet oder verloren. */
  citiesChanged: { cities: readonly SettlementState[] };
  hoverChanged: { info: PointerInfo | null };
  /** Rechtsklick ohne ausgewählte Bürger: HUD zeigt ein Kontextmenü. */
  contextRequested: { info: PointerInfo };
  /** Bauvorschau geändert, null = Baumodus beendet. */
  placementChanged: { check: PlacementCheck | null };
  simEvent: { event: SimEvent };
  optionsChanged: { options: SimOptions };
  /** Verhältnis oder Angebote geändert. */
  diplomacyChanged: { state: SimState };
  /** Der nächste Klick setzt das Ziel einer Patrouille. */
  patrolChanged: { active: boolean };
  /** Alle Nachbarn besiegt oder letzte eigene Stadt verloren. Das Spiel ist dann angehalten. */
  gameOver: { won: boolean };
  notice: { text: string; at: TilePos | null; tone: 'info' | 'warn' };
}

/** Einzige Schnittstelle, über die das HUD das Spiel steuert. */
export interface GameController {
  readonly state: SimState;
  readonly camera: CameraView;
  readonly selection: Selection | null;
  /** Reich des Spielers. */
  readonly realm: RealmState;
  /** Stadt, die das HUD gerade zeigt. Wechselt mit der Auswahl eines Gebäudes oder Bürgers und mit setCity. */
  readonly city: SettlementState;
  /** Zeigt eine andere eigene Stadt und fährt dorthin. */
  setCity(cityId: number): void;
  renameCity(cityId: number, name: string): CommandResult;
  on<K extends keyof GameEvents>(event: K, handler: (payload: GameEvents[K]) => void): () => void;
  setSpeed(speed: GameSpeed): void;
  /** Beginnt auf derselben Karte neu, mit diesem Volk. */
  startAs(nation: NationId): void;
  setFogEnabled(enabled: boolean): void;
  select(selection: Selection | null): void;
  /** Schickt die ausgewählten Einheiten oder Bürger, ohne Auswahl den nächstgelegenen Bürger. */
  command(target: PointTarget): void;
  /** Bäume und Felsen zum Fällen und Abbauen vormerken oder doch stehen lassen. */
  setClearing(nodeIds: readonly number[], wanted: boolean): CommandResult;
  /** Aktuelle Bauvorschau oder null. */
  readonly placement: PlacementCheck | null;
  startPlacement(type: BuildingId): void;
  /** Ob in der angezeigten Stadt noch Platz für dieses Gebäude ist. */
  hasRoom(type: BuildingId): boolean;
  /** Platzwahl für eine neue Stadt. Der Klick schickt den Stadtgründer los. */
  startFounding(founderId: number): void;
  /** Dreht das Haus in der Vorschau auf die andere Eingangsseite. Gilt auch für die nächsten Gebäude. */
  turnPlacement(): void;
  cancelPlacement(): void;
  demolish(buildingId: number): CommandResult;
  setPaused(buildingId: number, paused: boolean): CommandResult;
  restore(buildingId: number): CommandResult;
  restoreAll(cityId: number): CommandResult;
  train(cityId: number, who: Trainee, target: ProfessionId): CommandResult;
  cancelTraining(citizenId: number): CommandResult;
  /** Betreiber einteilen, ablösen oder mit null abziehen. */
  assignOperator(buildingId: number, who: Trainee | null): CommandResult;
  /** Gilt auch für neue Welten. */
  setAutoOperators(enabled: boolean): void;
  setConversion(cityId: number, percent: number): void;
  convertNow(cityId: number): CommandResult;
  /** Forschung des eigenen Reichs. Fehlende Voraussetzungen werden mit eingereiht. */
  research(tech: TechId, first?: boolean): CommandResult;
  cancelResearch(tech: TechId): CommandResult;
  setResearchBudget(gold: number): void;
  setTradeRule(cityId: number, good: GoodId, change: Partial<TradeRule>): CommandResult;
  recruit(buildingId: number, unitId: string): CommandResult;
  cancelRecruit(buildingId: number, orderId: number): CommandResult;
  vacate(buildingId: number): CommandResult;
  /** Hält die ausgewählten Einheiten an. */
  stopUnits(): void;
  /** Wartet auf einen Klick und schickt die ausgewählten Einheiten auf Patrouille. */
  startPatrol(): void;
  cancelPatrol(): void;
  /** Krieg erklären oder ein Angebot schicken. */
  propose(realmId: number, stance: DiplomaticStance): CommandResult;
  answerOffer(offerId: number, accept: boolean): CommandResult;
  /** Neue Zufallswelt. */
  newWorld(): void;
}

export interface Hud {
  /** Einmal pro Frame, dt in echten Sekunden. HUD drosselt teure Teile selbst. */
  update(dt: number): void;
  destroy(): void;
}
