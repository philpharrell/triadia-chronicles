import type { BuildGood, BuildingState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';

/** Rundungsfehler beim Aufrunden verbauter Mengen. */
const EPSILON = 1e-6;

/** 0..1: Anteil des gelieferten Materials am gesamten Bedarf. */
export function materialShare(building: BuildingState): number {
  const { wood, stone } = BUILDINGS[building.type].cost;
  const needed = wood + stone;
  if (needed === 0) return 1;
  return Math.min(1, (building.delivered.wood + building.delivered.stone) / needed);
}

export function missingMaterial(building: BuildingState, good: BuildGood): number {
  if (building.construction >= 1) return 0;
  return Math.max(0, BUILDINGS[building.type].cost[good] - building.delivered[good]);
}

/** Nimmt höchstens die fehlende Menge an und liefert, wie viel angenommen wurde. */
export function acceptMaterial(building: BuildingState, good: BuildGood, amount: number): number {
  const accepted = Math.max(0, Math.min(amount, missingMaterial(building, good)));
  building.delivered[good] += accepted;
  return accepted;
}

/** dt Sekunden Arbeit eines Baumeisters. Liefert false, wenn Material fehlt oder nichts mehr zu tun ist. */
export function buildFor(building: BuildingState, dt: number): boolean {
  const limit = materialShare(building);
  if (building.construction >= limit) return false;
  building.construction = Math.min(limit, building.construction + dt / BUILDINGS[building.type].buildSeconds);
  return true;
}

/** Schon verbaute ganze Einheiten, nie mehr als geliefert wurde. */
export function usedMaterial(building: BuildingState): Record<BuildGood, number> {
  const { cost } = BUILDINGS[building.type];
  const used = (good: BuildGood): number =>
    Math.min(building.delivered[good], Math.ceil(building.construction * cost[good] - EPSILON));
  return { wood: used('wood'), stone: used('stone') };
}
