/** Weltzustand. Alle Koordinaten sind Kachelkoordinaten auf dem Torus: x in [0,width), y in [0,height). */
import type { BuildingId, GoodId, NationId, ProfessionId } from './catalog';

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
  /** 0.75..1.25 */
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
  /** Gebäude-Id je Kachel oder -1. */
  readonly buildingAt: Int32Array;
}

export interface BuildingState {
  id: number;
  type: BuildingId;
  nation: NationId;
  /** Kachel der kleinsten x/y-Ecke der Grundfläche. */
  x: number;
  y: number;
  size: number;
  hp: number;
  maxHp: number;
  /** 0..1 */
  construction: number;
  /** Kachel vor dem Eingang, immer begehbar. */
  door: TilePos;
}

export interface SettlementState {
  id: number;
  name: string;
  nation: NationId;
  center: TilePos;
  /** Radius des Hoheitsgebiets in Kacheln. */
  territory: number;
  buildings: BuildingState[];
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
  activity: 'graze' | 'wander' | 'flee';
}

export interface CitizenState extends MovingEntity {
  name: string;
  nation: NationId;
  profession: ProfessionId;
  /** Sichtbar getragene Ware. */
  carrying: GoodId | null;
  /** Ziel eines Laufbefehls des Spielers, sonst null (eigener Tagesablauf). */
  order: TilePos | null;
  activity: 'idle' | 'walk' | 'work';
}

export const Fog = { Hidden: 0, Explored: 1, Visible: 2 } as const;
export type FogCode = (typeof Fog)[keyof typeof Fog];
