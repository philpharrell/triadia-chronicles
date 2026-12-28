import { describe, expect, it } from 'vitest';
import { frameOf, bodyOf, PILE_HALF, pileSpot, ropeReach, shellArea } from '../assets/buildings/siteLayout';
import { BUILDING_IDS, NATION_IDS } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { buildingKey, pileAt, plantationKey, siteKey } from './layers/buildingArt';
import { backEdge, frontEdge, STRIP } from './Curtain';

const GOODS = ['wood', 'stone'] as const;
/** Engster Abstand eines Bürgers vom Rand der Grundfläche: halbe Kachel abzüglich seiner Spur. */
const NEAREST = 0.3;
/** Halbe Breite eines Bürgers samt Rand eines Streifens in Weltpixeln. */
const BODY = 6 + STRIP / 2;

const sites = NATION_IDS.flatMap((nation) => BUILDING_IDS.map((type) => ({ nation, type, size: BUILDINGS[type].size })));
const areaOf = ({ nation, type }: (typeof sites)[number], good: (typeof GOODS)[number]) => {
  const { x, y, scale } = pileSpot(nation, type, good);
  const [w, d] = PILE_HALF[good];
  return { x0: x - w * scale, x1: x + w * scale, y0: y - d * scale, y1: y + d * scale };
};
const apart = (a: ReturnType<typeof areaOf>, b: ReturnType<typeof areaOf>): boolean =>
  a.x0 >= b.x1 || a.x1 <= b.x0 || a.y0 >= b.y1 || a.y1 <= b.y0;

describe('Baustellen im Raum', () => {
  it.each(sites)('$nation $type: Stapel berühren weder Leine noch Gerüst noch einander', (site) => {
    const reach = ropeReach(site.size);
    const shell = shellArea(site.nation, site.type);
    const body = bodyOf(site.nation, site.type);
    const frame = frameOf(body, site.size);
    // Der Rohbau steht ganz im Gerüst und das Gerüst innerhalb der Leine.
    expect(frame.x0).toBeLessThan(body.x - body.w / 2);
    expect(frame.y0).toBeLessThan(body.y - body.d / 2);
    expect(Math.min(shell.x0, shell.y0)).toBeGreaterThan(-reach);
    expect(Math.max(shell.x1, shell.y1)).toBeLessThan(reach);
    for (const good of GOODS) {
      const pile = areaOf(site, good);
      expect(Math.max(pile.x1, pile.y1, -pile.x0, -pile.y0)).toBeLessThanOrEqual(reach - 0.035);
      expect(apart(pile, shell)).toBe(true);
    }
    expect(apart(areaOf(site, 'wood'), areaOf(site, 'stone'))).toBe(true);
  });

  it.each(sites)('$nation $type: Stapel liegen vor dem Rohbau und hinter der vorderen Leine', (site) => {
    const edge = site.size * 16;
    for (const good of GOODS) {
      const { x, y, scale } = pileSpot(site.nation, site.type, good);
      const depth = (x + y) * 16;
      const across = (x - y) * 32;
      expect(depth).toBeGreaterThan(0);
      for (const side of [-11 * scale, 0, 11 * scale]) {
        expect(frontEdge(edge)(across + side)).toBeGreaterThan(depth);
        expect(backEdge(edge)(across + side)).toBeLessThan(depth);
      }
    }
  });

  it.each([1, 2, 3])('Bürger um eine Fläche von %i Kacheln stehen richtig vor oder hinter der Leine', (size) => {
    const half = size / 2;
    for (let along = -half; along <= half; along += 0.05) {
      for (const [x, y, front] of [
        [half + NEAREST, along, true], [along, half + NEAREST, true], [-half - NEAREST, along, false], [along, -half - NEAREST, false],
      ] as const) {
        const depth = (x + y) * 16;
        const across = (x - y) * 32;
        for (const side of [-BODY, 0, BODY]) {
          if (Math.abs(across + side) > size * 32) continue;
          if (front) expect(frontEdge(size * 16)(across + side)).toBeLessThan(depth);
          else expect(backEdge(size * 16)(across + side)).toBeGreaterThan(depth);
        }
      }
    }
  });
});

describe('Gedrehte Gebäude', () => {
  it('haben eigene Bilder, der Eingang vorne links behält die bisherigen Namen', () => {
    const left = { nation: 'azurier', type: 'smallHouse', facing: 'left' } as const;
    const right = { ...left, facing: 'right' } as const;
    expect([buildingKey(left), siteKey(left, 3)]).toEqual(['building/azurier/smallHouse', 'site/azurier/smallHouse-3']);
    expect([buildingKey(right), siteKey(right, 3)]).toEqual(['building/azurier/smallHouse-right', 'site/azurier/smallHouse-3-right']);
    expect(plantationKey({ ...right, type: 'plantation' }, 'base')).toBe('plantation/azurier/base-right');
  });

  it.each(sites)('$nation $type: Stapel tauschen die Vorderseite und behalten ihre Tiefe', ({ nation, type }) => {
    for (const good of GOODS) {
      const left = pileAt({ nation, type, facing: 'left' }, good);
      const right = pileAt({ nation, type, facing: 'right' }, good);
      expect(right).toEqual({ x: left.y, y: left.x, scale: left.scale });
      expect(right.x + right.y).toBeCloseTo(left.x + left.y);
    }
  });
});
