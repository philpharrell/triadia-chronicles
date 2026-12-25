import type { BuildingState, SimState } from '../core/contracts';
import { torusDistance } from '../core/torus';

/** Ein Jäger in diesem Umkreis hält Wildtiere von einer Plantage fern. */
export const PROTECTION_RADIUS = 9;

/** `exceptId` blendet einen Jäger aus, der gerade selbst entscheidet. */
export function isProtected(state: SimState, plantation: BuildingState, exceptId: number | null = null): boolean {
  const center = { x: plantation.x + plantation.size / 2, y: plantation.y + plantation.size / 2 };
  return state.citizens.some((citizen) => (
    citizen.profession === 'hunter' && citizen.inside === null && citizen.id !== exceptId
    && torusDistance(state.map, center, citizen) <= PROTECTION_RADIUS
  ));
}
