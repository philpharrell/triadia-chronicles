/** Maße einer Baustelle: Wo Leine, Rohbau, Gerüst und Baustoffe auf dem Boden stehen. Alles in Kacheln ab der Mitte. */
import type { BuildGood, BuildingId, NationId } from '../../core/contracts';
import { BUILDINGS } from '../../data/buildings';

/** Baukörper einer Baustelle, passend zum späteren Gebäude: Mitte, Breite und Tiefe in Kacheln, Höhen in Pixeln. */
export interface SiteBody { x: number; y: number; w: number; d: number; h: number; rise: number }
export interface Area { x0: number; x1: number; y0: number; y1: number }

/** Die Rohbauten stehen etwas weiter hinten als der Hauptbau, damit vorn Platz für Holz und Stein bleibt. */
const BODIES: Record<NationId, Partial<Record<BuildingId, SiteBody>>> = {
  azurier: {
    smallHouse: { x: -0.28, y: -0.25, w: 1.13, d: 1.13, h: 27, rise: 40 },
    school: { x: -0.28, y: -0.25, w: 1.12, d: 1.12, h: 30, rise: 30 },
    warehouse: { x: -0.28, y: -0.27, w: 1.14, d: 1.14, h: 30, rise: 26 },
    plantation: { x: -0.9, y: -0.86, w: 0.72, d: 0.72, h: 21, rise: 24 },
    watchtower: { x: -0.18, y: -0.18, w: 0.38, d: 0.38, h: 66, rise: 20 },
  },
  sylvaris: {
    smallHouse: { x: -0.18, y: -0.22, w: 1.25, d: 1, h: 30, rise: 31 },
    school: { x: -0.18, y: -0.26, w: 1.22, d: 0.66, h: 34, rise: 26 },
    warehouse: { x: -0.12, y: -0.23, w: 1.42, d: 1.02, h: 30, rise: 25 },
    plantation: { x: -0.72, y: -0.76, w: 0.8, d: 0.8, h: 23, rise: 25 },
    watchtower: { x: -0.18, y: -0.18, w: 0.36, d: 0.36, h: 69, rise: 22 },
  },
  khitari: {
    smallHouse: { x: -0.28, y: -0.25, w: 1.12, d: 1.12, h: 18, rise: 32 },
    school: { x: -0.3, y: -0.24, w: 1.04, d: 1.04, h: 16, rise: 29 },
    warehouse: { x: -0.28, y: -0.27, w: 1.14, d: 1.14, h: 16, rise: 26 },
    plantation: { x: -0.86, y: -0.86, w: 0.84, d: 0.84, h: 10, rise: 25 },
    watchtower: { x: -0.18, y: -0.18, w: 0.38, d: 0.38, h: 30, rise: 56 },
  },
};

/** Wandhöhe und Dachhöhe der Stadtgebäude, damit schon der Rohbau zur späteren Gestalt passt. */
const HEIGHTS: Partial<Record<BuildingId, readonly [number, number]>> = {
  largeHouse: [40, 32], laboratory: [38, 26], tavern: [28, 34], newsstand: [26, 18], police: [44, 20],
  luxuryFactory: [30, 30], bank: [36, 24], temple: [48, 40], theater: [30, 16], library: [44, 38],
  market: [30, 22], embassy: [42, 28], mine: [28, 24], weaponsmith: [30, 26], barracks: [38, 28],
  smallOutpost: [46, 8], largeOutpost: [50, 10], beastFarm: [34, 30], mageTower: [66, 28],
};

export function bodyOf(nation: NationId, type: BuildingId): SiteBody {
  const { size } = BUILDINGS[type];
  const own = BODIES[nation][type];
  if (own) return own;
  const [h, rise] = HEIGHTS[type] ?? [28 + size * 3, 28];
  const tall = { h, rise };
  if (size === 1) return { x: -0.18, y: -0.18, w: 0.38, d: 0.38, ...tall };
  return { x: size * -0.05 - (size === 2 ? 0.21 : 0), y: size * -0.05 - (size === 2 ? 0.17 : 0), w: size * 0.57, d: size * 0.54, ...tall };
}

/** Halbe Kantenlänge der Absperrleine. */
export const ropeReach = (size: number): number => size / 2 - 0.06;

/** Stangen des Gerüsts: knapp vor der Wand und immer innerhalb der Leine. */
export function frameOf({ x, y, w, d }: SiteBody, size: number): Area {
  const limit = ropeReach(size) - 0.03;
  const gap = size > 1 ? 0.13 : 0.08;
  return {
    x0: Math.max(-limit, x - w / 2 - gap), x1: Math.min(limit, x + w / 2 + gap),
    y0: Math.max(-limit, y - d / 2 - gap), y1: Math.min(limit, y + d / 2 + gap),
  };
}

/** Gesamte Standfläche von Rohbau, Gerüst, Laufstegen und Leiter. */
export function shellArea(nation: NationId, type: BuildingId): Area {
  const { size } = BUILDINGS[type];
  const { x0, x1, y0, y1 } = frameOf(bodyOf(nation, type), size);
  return { x0: x0 - 0.02, x1: x1 + 0.04, y0: y0 - 0.02, y1: y1 + 0.07 };
}

/** Halbe Standfläche eines vollen Stapels in Kacheln bei Größe 1. */
export const PILE_HALF: Record<BuildGood, readonly [number, number]> = { wood: [0.27, 0.18], stone: [0.25, 0.25] };

export interface PileSpot { x: number; y: number; scale: number }

/**
 * Holz liegt vor der linken Seite, Stein vor der rechten. Ist es dort neben einem breiten Bau zu eng,
 * kommt der Stein weiter vorn auf die Seite des Holzes.
 */
export function pileSpot(nation: NationId, type: BuildingId, good: BuildGood): PileSpot {
  const { size } = BUILDINGS[type];
  const scale = size > 1 ? 0.8 : 0.5;
  const rim = ropeReach(size) - (size > 1 ? 0.05 : 0.04);
  const [halfX, halfY] = PILE_HALF[good];
  if (good === 'wood') return { x: size * (size > 1 ? -0.25 : -0.2), y: rim - halfY * scale, scale };
  const x = rim - halfX * scale;
  if (x - halfX * scale >= shellArea(nation, type).x1) return { x, y: size * (size > 1 ? -0.23 : -0.15), scale };
  return { x: size * 0.17, y: rim - halfY * scale, scale };
}
