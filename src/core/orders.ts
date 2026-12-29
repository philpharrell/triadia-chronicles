/** Führt Befehle der aktuellen Auswahl aus und begründet eine Ablehnung in Worten. */
import type { Simulation } from '../sim/Simulation';
import type { CommandResult, PointTarget, Selection, SimState } from './contracts';
import { atWar, cityOfBuilding, playerRealm } from './realm';
import { allInClass, isOwnCitizen, isOwnUnit, nearestCitizen, selectedCitizens, selectedUnits, targetPosition } from './selection';

/** Reich des Ziels, wenn es ein fremdes ist. */
export function foreignRealm(state: SimState, target: PointTarget): number | null {
  const realmId = target.kind === 'unit' ? state.units.find(({ id }) => id === target.id)?.realmId
    : target.kind === 'building' ? cityOfBuilding(state, target.id)?.realmId : undefined;
  return realmId === undefined || realmId === playerRealm(state).id ? null : realmId;
}

/** Über Gebäude, Schule und Rekruten anderer Völker bestimmt der Spieler nicht. */
export function onOwnBuilding(state: SimState, buildingId: number, act: () => CommandResult): CommandResult {
  const city = cityOfBuilding(state, buildingId);
  if (!city) return { ok: false, reason: 'notFound' };
  return city.realmId === playerRealm(state).id ? act() : { ok: false, reason: 'notOwn' };
}

function unitRefusal(state: SimState, target: PointTarget): string {
  const foreign = foreignRealm(state, target);
  if (foreign !== null && !atWar(state, playerRealm(state).id, foreign)) return 'Mit diesem Volk bist du nicht im Krieg.';
  return target.kind === 'building' && foreign === null ? 'Hier ist kein Platz für diese Einheiten.' : 'Dorthin führt kein Weg.';
}

/** Null, wenn der Befehl angenommen wurde, sonst der Grund. */
export function giveOrder(simulation: Simulation, selection: Selection | null, target: PointTarget, patrol: boolean): string | null {
  const { state, economy, military } = simulation;
  const units = selectedUnits(selection).filter((id) => isOwnUnit(state, id));
  if (units.length > 0) return military.command(units, target, patrol) > 0 ? null : unitRefusal(state, target);
  const citizens = selectedCitizens(selection).filter((id) => isOwnCitizen(state, id));
  const at = targetPosition(state, target);
  const nearest = citizens.length > 0 || !at ? null : nearestCitizen(state, at);
  if (economy.command(nearest === null ? citizens : [nearest], target) > 0) return null;
  return allInClass(state, citizens) ? 'Im Unterricht nimmt niemand Befehle an.' : 'Dorthin führt kein Weg.';
}

/** Ob die Auswahl Befehle annimmt: eigene Einheiten oder eigene Bürger. */
export function canCommand(state: SimState, selection: Selection | null): boolean {
  return selectedUnits(selection).some((id) => isOwnUnit(state, id)) || selectedCitizens(selection).some((id) => isOwnCitizen(state, id));
}
