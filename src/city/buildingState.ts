import type { BuildingId, BuildingState, NationId, TilePos } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';

const PLANTATION_BEDS = 9;

export interface NewBuilding extends TilePos {
  id: number;
  type: BuildingId;
  nation: NationId;
  door: TilePos;
  finished: boolean;
}

/** Vollständig vorbelegter Zustand, entweder leere Baustelle oder fertiges Gebäude. */
export function createBuilding({ id, type, nation, x, y, door, finished }: NewBuilding): BuildingState {
  const { size, maxHp, cost, operator } = BUILDINGS[type];
  return {
    id, type, nation, x, y, size, door,
    hp: maxHp,
    maxHp,
    construction: finished ? 1 : 0,
    status: finished ? (operator === null ? 'active' : 'waiting') : 'site',
    issue: null,
    paused: false,
    delivered: finished ? { wood: cost.wood, stone: cost.stone } : { wood: 0, stone: 0 },
    operatorId: null,
    operatorPresent: false,
    queue: [],
    beds: type === 'plantation' ? new Array<number>(PLANTATION_BEDS).fill(0) : [],
    raidedUntil: 0,
  };
}

/** Fertig und nicht pausiert: kostet Unterhalt, bietet Wohnraum und Lagerplatz. */
export function isRunning(building: BuildingState): boolean {
  return building.construction >= 1 && !building.paused;
}
