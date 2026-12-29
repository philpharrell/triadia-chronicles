/** Plattformen der Außenposten: Höhe des Bodens und Plätze der Schützen. Maler und Einheitenebene lesen dieselben Zahlen. */
import type { Facing, NationId } from '../../core/contracts';

export type OutpostId = 'smallOutpost' | 'largeOutpost';
/** Fußpunkt eines Schützen in Weltpixeln ab dem Mittelpunkt der Grundfläche, y nach unten. */
export interface OutpostStand { x: number; y: number }

/** Höhe des Plattformbodens in Weltpixeln. */
export const DECK_HEIGHT: Record<NationId, Record<OutpostId, number>> = {
  azurier: { smallOutpost: 48, largeOutpost: 56 },
  sylvaris: { smallOutpost: 50, largeOutpost: 54 },
  khitari: { smallOutpost: 48, largeOutpost: 54 },
};

/** Plätze auf der Plattform, die hinteren zuerst. */
const SPOTS: Record<OutpostId, readonly OutpostStand[]> = {
  smallOutpost: [{ x: 8.5, y: -3 }, { x: -8.5, y: -2 }],
  largeOutpost: [{ x: 17, y: -5 }, { x: -17, y: -4 }, { x: 0, y: 3 }],
};

/** Standplätze der Schützen in Malreihenfolge, für ein nach rechts gedrehtes Gebäude gespiegelt. */
export function outpostStands(nation: NationId, type: OutpostId, facing: Facing = 'left'): readonly OutpostStand[] {
  const height = DECK_HEIGHT[nation][type];
  return SPOTS[type].map(({ x, y }) => ({ x: facing === 'left' ? x : -x, y: y - height }));
}
