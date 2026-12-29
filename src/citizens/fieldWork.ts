import type { CitizenState, ProfessionId, RealmState, SettlementState } from '../core/contracts';

/** Diese Berufe führen ein Gebäude und holen sonst draußen etwas für das Dorf. */
const FIELD_WORK: readonly ProfessionId[] = ['stonemason', 'hunter'];

/**
 * Ob nur noch einer draußen arbeitet und sein Fehlen das Dorf lähmen würde. Die Automatik lässt ihn dort.
 * Nachbarn versorgt src/ai, bei ihnen darf jeder ins Gebäude.
 */
export function isLastOutside(realm: RealmState, city: SettlementState, citizens: readonly CitizenState[], profession: ProfessionId | null): boolean {
  if (profession === null || !FIELD_WORK.includes(profession) || realm.controller === 'neighbor') return false;
  const busy = new Set(city.buildings.flatMap(({ operatorId, queue }) => [operatorId, ...queue.map(({ citizenId }) => citizenId)]));
  return citizens.filter(({ id, cityId, profession: own }) => cityId === city.id && own === profession && !busy.has(id)).length === 1;
}
