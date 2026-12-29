/** Weltzustand. Alle Koordinaten sind Kachelkoordinaten auf dem Torus: x in [0,width), y in [0,height). */
import type { BuildingId, GoodId, NationId, ProfessionId } from './catalog';
import type { MoraleState, MusterOrder, StorageState, TradeRules, TrainingOrder } from './society';
import type { PopulationState } from './simulation';

export interface TilePos { x: number; y: number }

/** Werte in MapData.terrain. Nur `Water` ist unpassierbar. */
export const Terrain = { Water: 0, Sand: 1, Grass: 2, Meadow: 3, ForestFloor: 4, Rocky: 5 } as const;
export type TerrainCode = (typeof Terrain)[keyof typeof Terrain];

export type NodeKind = 'broadleaf' | 'conifer' | 'birch' | 'rock' | 'berries';

export interface ResourceNode {
  id: number;
  kind: NodeKind;
  /** Kachelmitte plus kleiner Versatz, innerhalb der Kachel. */
  x: number;
  y: number;
  /** 0..1, wählt eine Grafikvariante. */
  variant: number;
  /** 0.75..1.25 bei ausgewachsenen Knoten, junge Bäume beginnen bei 0.3. */
  scale: number;
  good: GoodId;
  amount: number;
  maxAmount: number;
}

export interface MapOptions { width: number; height: number; seed: number }

export interface MapData {
  readonly width: number;
  readonly height: number;
  readonly seed: number;
  /** TerrainCode je Kachel, Index = y * width + x. */
  readonly terrain: Uint8Array;
  /** 0..255 weiches, torusperiodisches Rauschen für Farbvariation. */
  readonly tint: Uint8Array;
  readonly nodes: Map<number, ResourceNode>;
  /** Knoten-Id je Kachel oder -1 (höchstens ein Knoten je Kachel). */
  readonly nodeAt: Int32Array;
  /** Steigt, wenn Knoten verschwinden, hinzukommen oder ihre Größe ändern. */
  nodesRevision: number;
  /** Gebäude-Id je Kachel oder -1. */
  readonly buildingAt: Int32Array;
}

/** `site`: im Bau. `waiting`: fertig, aber der Betreiber fehlt oder ist noch nicht da. */
export type BuildingStatus = 'site' | 'active' | 'waiting' | 'paused';
/** Größtes aktuelles Hindernis, für Symbol und Menü. */
export type BuildingIssue = 'builder' | 'materials' | 'operator' | 'storageFull' | 'raided' | 'gold';

/** Seite des Eingangs auf dem Bildschirm: `left` vorne links (Süden, y + size), `right` vorne rechts (Osten, x + size). */
export type Facing = 'left' | 'right';

export interface BuildingState {
  id: number;
  type: BuildingId;
  nation: NationId;
  /** Kachel der kleinsten x/y-Ecke der Grundfläche. */
  x: number;
  y: number;
  size: number;
  /** Zustand: sinkt durch Verfall und Vandalismus. Bei 0 stürzt das Gebäude ein. */
  hp: number;
  maxHp: number;
  /** 0..1 */
  construction: number;
  /** Kachel vor dem Eingang, immer begehbar. */
  door: TilePos;
  facing: Facing;
  status: BuildingStatus;
  issue: BuildingIssue | null;
  paused: boolean;
  /** Auf der Baustelle liegendes Material. */
  delivered: { wood: number; stone: number };
  /** Zugeteilter Betreiber, auch wenn er noch unterwegs ist. */
  operatorId: number | null;
  operatorPresent: boolean;
  /** Nur Schule: Warteschlange, vorderster zuerst. Sonst leer. */
  queue: TrainingOrder[];
  /** Nur Kaserne, Tierfarm und Magierturm: Rekruten, vorderster zuerst. Sonst leer. */
  muster: MusterOrder[];
  /** Nur Plantage: 9 Beete (Zeile für Zeile, 3 × 3), 0 = leer, 1 = reif. Sonst leer. */
  beds: number[];
  /** Nur Plantage: Spielzeit in Sekunden, bis zu der sie als überfallen gilt. */
  raidedUntil: number;
}

/** Eine Stadt mit eigenem Lager, eigener Bevölkerung und eigener Stimmung. Gold und Forschung gehören dem Reich. */
export interface SettlementState {
  id: number;
  realmId: number;
  name: string;
  nation: NationId;
  center: TilePos;
  /** Radius in Kacheln, wächst mit der Einwohnerzahl. */
  territory: number;
  /** Zusätzliche Gebiete um fertige Außenposten. */
  outposts: { x: number; y: number; radius: number }[];
  buildings: BuildingState[];
  readonly storage: StorageState;
  /** Regeln des Marktplatzes je Ware. */
  readonly trade: TradeRules;
  readonly population: PopulationState;
  readonly morale: MoraleState;
  /** Steuern und Unterhalt dieser Stadt je Finanzzyklus beim jetzigen Stand. */
  readonly budget: { taxIncome: number; upkeep: number };
  /** Bäume und Felsen (Knoten-Ids), die als Nächstes ganz verschwinden sollen, zum Beispiel für einen Bauplatz. */
  clearing: number[];
  /** Spielzeit in Sekunden, bis zu der die Stadt als angegriffen gilt. */
  alarmUntil: number;
}

/** Bewegliches Objekt. Darstellung interpoliert torusrichtig von prev nach pos. */
export interface MovingEntity {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  /** Laufrichtung in Kachelkoordinaten, normiert. */
  dirX: number;
  dirY: number;
  moving: boolean;
}

export type AnimalKind = 'deer' | 'boar' | 'rabbit';
export interface AnimalState extends MovingEntity {
  kind: AnimalKind;
  activity: 'graze' | 'wander' | 'flee' | 'raid';
  /** Nach drei Schlägen erlegt. */
  hits: number;
}

export interface CitizenState extends MovingEntity {
  /** Stadt, in der er wohnt, isst und arbeitet. */
  cityId: number;
  name: string;
  nation: NationId;
  profession: ProfessionId;
  /** Sichtbar getragene Ware. */
  carrying: GoodId | null;
  /** Ziel eines Laufbefehls des Spielers, sonst null (eigener Tagesablauf). */
  order: TilePos | null;
  activity: 'idle' | 'walk' | 'work';
  task: CitizenTask;
  /** Gebäude, in dem der Bürger gerade nicht zu sehen ist, sonst null. */
  inside: number | null;
}

/** Was der Bürger gerade vorhat, für Menü, Tooltip und Animation. */
export type CitizenTask =
  | 'free' | 'order' | 'deliver' | 'haul' | 'build' | 'chop' | 'mine' | 'hunt' | 'plant' | 'harvest'
  | 'pick' | 'clearRubble' | 'scout' | 'operate' | 'toSchool' | 'learn' | 'patrol' | 'chase' | 'found' | 'move'
  | 'trade' | 'recruit' | 'defend' | 'recover';

/** Krimineller. Er gehört nicht zur Bevölkerung, isst nichts und nimmt keine Befehle an. */
export interface CriminalState extends MovingEntity {
  cityId: number;
  nation: NationId;
  activity: 'sneak' | 'steal' | 'vandalize' | 'flee';
  /** Sichtbare Beute, `gold` als Geldsack. */
  loot: GoodId | 'gold' | null;
}

export const Fog = { Hidden: 0, Explored: 1, Visible: 2 } as const;
export type FogCode = (typeof Fog)[keyof typeof Fog];
