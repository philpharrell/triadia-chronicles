import type { CitizenState, CrowdKind, PointTarget, SimState, UnitState } from '../core/contracts';
import { citiesOf, playerRealm } from '../core/realm';
import { STATURE } from '../assets/figures/bodies';
import { unitSize } from '../assets/figures/unitSizes';
import { entityAt } from './layers/scene';
import type { Scene } from './pick';
import { newPlace, placeOf } from './unitPlace';
import type { View } from './view';
import { forEachImage } from './view';

/** Gemeinsame Auswahl aus Rahmen oder Doppelklick. */
export interface Crowd { kind: CrowdKind; ids: number[] }
export interface Member { kind: CrowdKind; id: number }

const ownCitizens = (state: SimState): CitizenState[] => {
  const cities = new Set(citiesOf(state, playerRealm(state).id).map(({ id }) => id));
  return state.citizens.filter(({ cityId }) => cities.has(cityId));
};
const ownUnits = (state: SimState): UnitState[] => {
  const { id } = playerRealm(state);
  // Besatzungen bleiben auf ihrem Turm und lassen sich dort einzeln anklicken.
  return state.units.filter(({ realmId, inside }) => realmId === id && inside === null);
};

/** Berührt ein Körper mit Fuß an dieser Stelle das Rechteck in Weltpixeln? */
function touches({ map }: SimState, area: View, foot: { x: number; y: number }, halfWidth: number, height: number, lift = 0): boolean {
  let inside = false;
  forEachImage(map, foot.x, foot.y, area, height + lift, (x, y) => {
    inside ||= x + halfWidth >= area.left && x - halfWidth <= area.right && y - lift >= area.top && y - lift - height <= area.bottom;
  });
  return inside;
}

function citizensIn({ state, fog, alpha }: Scene, area: View, among: readonly CitizenState[]): number[] {
  const spot = { x: 0, y: 0 };
  return among.filter((citizen) => {
    if (citizen.inside !== null || !fog.isVisible(citizen.x, citizen.y)) return false;
    // Der Rahmen muss den Körper berühren, Hut und Flügel zählen nicht.
    const { half, top } = STATURE[citizen.nation];
    return touches(state, area, entityAt(state, citizen, alpha, spot), half - 3, top - 7);
  }).map(({ id }) => id);
}

function unitsIn({ state, fog, alpha }: Scene, area: View, among: readonly UnitState[]): number[] {
  const place = newPlace();
  return among.filter((unit) => {
    if (!fog.isVisible(unit.x, unit.y)) return false;
    const { half, top, lift } = unitSize(unit.unitId, unit.nation);
    return touches(state, area, placeOf(state, unit, alpha, place), half - 3, top - 7, lift);
  }).map(({ id }) => id);
}

/** Eigene Einheiten im Rahmen, ohne sie eigene Bürger. */
export function crowdIn(scene: Scene, area: View): Crowd {
  const units = unitsIn(scene, area, ownUnits(scene.state));
  if (units.length > 0) return { kind: 'unit', ids: units };
  return { kind: 'citizen', ids: citizensIn(scene, area, ownCitizens(scene.state)) };
}

/** Eigene Einheiten gleicher Art oder Bürger gleichen Berufs im Ausschnitt. Null bei allem, was nicht dem Spieler gehört. */
export function crowdLike(scene: Scene, area: View, { kind, id }: Member): Crowd | null {
  if (kind === 'unit') {
    const units = ownUnits(scene.state);
    const unitId = units.find((unit) => unit.id === id)?.unitId;
    return unitId === undefined ? null : { kind, ids: unitsIn(scene, area, units.filter((unit) => unit.unitId === unitId)) };
  }
  const citizens = ownCitizens(scene.state);
  const profession = citizens.find((citizen) => citizen.id === id)?.profession;
  return profession === undefined ? null : { kind, ids: citizensIn(scene, area, citizens.filter((citizen) => citizen.profession === profession)) };
}

/** Bürger oder Einheit unter dem Zeiger, sonst null. */
export const memberOf = (target: PointTarget): Member | null => (
  target.kind === 'citizen' || target.kind === 'unit' ? { kind: target.kind, id: target.id } : null
);
