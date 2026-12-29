import type { SimState, UnitState } from '../core/contracts';
import { buildingById } from '../core/realm';
import { unitSize } from '../assets/figures/unitSizes';
import { outpostStands } from '../assets/buildings/outposts';
import { entityAt } from './layers/scene';

/** Wo eine Einheit gezeichnet wird: Kachelpunkt plus Versatz in Weltpixeln, etwa auf einem Turm oder in der Luft. */
export interface UnitPlace {
  x: number;
  y: number;
  /** Versatz der Füße in Weltpixeln, y nach unten. */
  dx: number;
  dy: number;
  /** Zuschlag auf die Malreihenfolge des Kachelpunkts. */
  over: number;
}

/** Fliegende liegen vor allem, was niedriger ist als ihre halbe Flughöhe. */
const FLYER_OVER = 18;

/** Steht der Außenposten nicht mehr, gilt der Ort der Einheit selbst. */
export function placeOf(state: SimState, unit: UnitState, alpha: number, out: UnitPlace): UnitPlace {
  entityAt(state, unit, alpha, out);
  const { lift } = unitSize(unit.unitId, unit.nation);
  out.dx = 0;
  out.dy = -lift;
  out.over = lift > 0 ? FLYER_OVER : 0;
  const fort = unit.inside === null ? null : buildingById(state, unit.inside);
  if (fort?.type !== 'smallOutpost' && fort?.type !== 'largeOutpost') return out;
  const crew = state.units.filter(({ inside }) => inside === fort.id);
  const stands = outpostStands(fort.nation, fort.type, fort.facing);
  // Der Erste nimmt den vordersten Platz, damit niemand umzieht, wenn Verstärkung kommt.
  const place = Math.max(0, stands.length - 1 - Math.max(0, crew.indexOf(unit)));
  const stand = stands[place];
  out.x = fort.x + fort.size / 2;
  out.y = fort.y + fort.size / 2;
  out.dx = stand?.x ?? 0;
  out.dy = (stand?.y ?? 0) - lift;
  out.over = 0.01 + place * 0.004;
  return out;
}

export const newPlace = (): UnitPlace => ({ x: 0, y: 0, dx: 0, dy: 0, over: 0 });
