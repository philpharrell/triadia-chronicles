import type { BuildingId, NationId } from '../../core/contracts';
import { BUILDINGS } from '../../data/buildings';
import type { Brush } from '../kit/brush';
import { css, lit } from '../kit/color';
import { project } from '../kit/iso3d';
import { groundPatch } from '../kit/props';
import { dab, line, poly } from '../kit/surface';
import { horn } from './khitariKit';
import type { PaintedBuilding } from './paintBuilding';
import { KITS, paintLayers } from './paintBuilding';
import { scaffoldBack, scaffoldFront } from './scaffold';
import type { SiteBody } from './siteShells';
import { SHELLS } from './siteShells';

/** 0 nur abgesteckt, 1 Fundament, 2 bis 4 wachsende Wände, 5 Dachstuhl. */
export const SITE_STEPS = 6;
export type SiteStep = 0 | 1 | 2 | 3 | 4 | 5;
const WALL_SHARE = [0, 0.14, 0.42, 0.72, 1, 1] as const;
/** Waben wölben sich früh nach innen, deshalb bleibt die Kuppel lange weit offen. */
const DOME_SHARE = [0, 0.1, 0.3, 0.52, 0.76, 0.76] as const;

export const siteStep = (construction: number): SiteStep =>
  (construction <= 0 ? 0 : Math.min(SITE_STEPS - 1, 1 + Math.floor(construction * (SITE_STEPS - 1)))) as SiteStep;

/** Die Rohbauten stehen dort, wo später der Hauptbau des fertigen Gebäudes steht. */
const BODIES: Record<NationId, Partial<Record<BuildingId, SiteBody>>> = {
  azurier: {
    smallHouse: { x: -0.06, y: -0.06, w: 1.2, d: 1.2, h: 27, rise: 40 },
    school: { x: -0.28, y: -0.22, w: 1.12, d: 1.12, h: 30, rise: 30 },
    warehouse: { x: -0.1, y: -0.12, w: 1.36, d: 1.36, h: 30, rise: 26 },
    plantation: { x: -0.9, y: -0.86, w: 0.72, d: 0.72, h: 21, rise: 24 },
    watchtower: { x: 0, y: 0, w: 0.5, d: 0.5, h: 66, rise: 20 },
  },
  sylvaris: {
    smallHouse: { x: -0.08, y: -0.12, w: 1.25, d: 1, h: 30, rise: 31 },
    school: { x: -0.16, y: -0.26, w: 1.22, d: 0.66, h: 34, rise: 26 },
    warehouse: { x: -0.06, y: -0.14, w: 1.42, d: 1.02, h: 30, rise: 25 },
    plantation: { x: -0.72, y: -0.76, w: 0.8, d: 0.8, h: 23, rise: 25 },
    watchtower: { x: 0, y: 0, w: 0.4, d: 0.4, h: 69, rise: 22 },
  },
  khitari: {
    smallHouse: { x: -0.12, y: -0.04, w: 1.12, d: 1.12, h: 18, rise: 32 },
    school: { x: -0.3, y: -0.2, w: 1.04, d: 1.04, h: 16, rise: 29 },
    warehouse: { x: -0.1, y: -0.06, w: 1.2, d: 1.2, h: 16, rise: 26 },
    plantation: { x: -0.86, y: -0.86, w: 0.84, d: 0.84, h: 10, rise: 25 },
    watchtower: { x: 0, y: 0, w: 0.54, d: 0.54, h: 30, rise: 56 },
  },
};

const bodyOf = (nation: NationId, type: BuildingId, size: number): SiteBody =>
  BODIES[nation][type] ?? { x: 0, y: -0.04, w: size * 0.6, d: size * 0.54, h: 28 + size * 3, rise: 28 };

const EARTH: Record<NationId, readonly [string, string]> = {
  azurier: ['#9c6f49', '#cdbca6'], sylvaris: ['#93795a', '#e6dcc4'], khitari: ['#94663a', '#d9ac62'],
};

/** Pflock in der Bauweise des Volks. */
function stake(b: Brush, x: number, y: number): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ground, px + 1.6, py + 0.6, 3.6, 1.6, 0, 'rgba(36,24,48,0.4)');
  if (b.nation.id === 'khitari') {
    horn(b, px, py + 0.5, px + 1.6, py - 13, 2.4, 1.8);
    return;
  }
  line(b.ctx, [[px, py], [px, py - 11.5]], '#5d3828', 3);
  line(b.ctx, [[px - 0.5, py], [px - 0.5, py - 11.5]], '#cf9a63', 1.3);
  if (b.nation.id === 'sylvaris') dab(b.ctx, px, py - 12, 1.7, 1.7, 0, '#e2b93b');
}

/** Leine mit bunten Bändern um die hinteren oder vorderen Kanten. */
function rope(b: Brush, back: boolean): void {
  const r = b.size / 2 - 0.06;
  const s = back ? -1 : 1;
  const corners = [[-r, r], [s * r, s * r], [r, -r]] as const;
  const { primary, secondary } = b.nation.colors;
  for (const [i, [x, y]] of corners.entries()) {
    const next = corners[i + 1];
    if (next) {
      const a = project([x, y, 8.4]);
      const c = project([next[0], next[1], 8.4]);
      const pieces = b.size * 2;
      const at = (t: number): readonly [number, number] => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + Math.sin(t * Math.PI * b.size) ** 2 * 1.6];
      line(b.ctx, Array.from({ length: 17 }, (_, k) => at(k / 16)), '#6b4a36', 1.6);
      line(b.ctx, Array.from({ length: 17 }, (_, k) => at(k / 16)), '#f0e0b6', 0.8);
      for (let k = 0; k < pieces; k += 1) {
        const [px, py] = at((k + 0.5) / pieces);
        poly(b.ctx, [[px - 1.5, py], [px + 1.5, py], [px + 0.3, py + 5]], css(lit(k % 2 ? secondary : primary, 0.7)));
      }
      for (let k = 1; k < b.size; k += 1) stake(b, x + (next[0] - x) * (k / b.size), y + (next[1] - y) * (k / b.size));
    }
    // Die seitlichen Ecken gehören beiden Hälften, gemalt werden sie nur einmal.
    if (!back || i === 1) stake(b, x, y);
  }
}

/** Baustelle in einem von sechs Bauabschnitten. */
export function paintSite(nation: NationId, type: BuildingId, step: SiteStep): PaintedBuilding {
  const { size } = BUILDINGS[type];
  const body = bodyOf(nation, type, size);
  const width = size * 64 + 24;
  const above = Math.ceil(size * 16 + body.h + body.rise + 24);
  const share = (nation === 'khitari' ? DOME_SHARE : WALL_SHARE)[step];
  const sheet = { width, height: above + size * 16 + 10, anchorX: width / 2, anchorY: above, seed: type.length * 57 + nation.length * 19, size };
  const { walls, roof } = SHELLS[nation];
  const wallTop = nation === 'khitari' ? (body.h + body.rise) * share : body.h * share;
  const top = Math.min(wallTop + 15, wallTop < 12 ? 0 : body.h + body.rise * 0.6);
  return paintLayers(nation, sheet, { lit: false }, { rim: 0.42, outline: 0.5, sun: 0.12 }, (b) => {
    const [earth, slab] = EARTH[nation];
    groundPatch(b, earth, slab, 0.05);
    rope(b, true);
    if (type === 'plantation' && step >= 3) KITS[nation].fence(b, 1.4, true);
    if (top > 0) scaffoldBack(b, nation, body, top);
    if (step > 0) walls(b, body, share);
    if (step === SITE_STEPS - 1) roof(b, body);
    if (top > 0) scaffoldFront(b, nation, body, top);
    rope(b, false);
  });
}
