import type { NationId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, lit } from '../kit/color';
import type { Vec3 } from '../kit/iso3d';
import { project } from '../kit/iso3d';
import { line, poly } from '../kit/surface';
import type { SiteBody } from './siteLayout';

const PLANK: Record<NationId, string> = { azurier: '#c08a58', sylvaris: '#b9824e', khitari: '#c98a3c' };
/** Überstand des Bodens über die Mauer in Kacheln. */
const LEDGE = 0.1;
const RAIL = 7;

/** Rohe Plattform eines Außenpostens statt eines Dachstuhls: Bohlen und ein Geländer, das vorn noch offen ist. */
export function rawDeck(b: Brush, nation: NationId, { x, y, w, d }: SiteBody, z: number): void {
  const round = nation !== 'sylvaris';
  const rx = w / 2 + LEDGE;
  const ry = d / 2 + LEDGE;
  const color = PLANK[nation];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  /** Punkt am Rand, `t` läuft einmal herum und beginnt hinten. */
  const edge = (t: number, height: number): Vec3 => {
    if (round) {
      const angle = Math.PI * (1.25 + t * 2);
      return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry, height];
    }
    const side = Math.floor(t * 4) % 4;
    const part = t * 4 - Math.floor(t * 4);
    const from = corners[side] ?? corners[0];
    const to = corners[(side + 1) % 4] ?? corners[0];
    return [x + (from[0] + (to[0] - from[0]) * part) * rx, y + (from[1] + (to[1] - from[1]) * part) * ry, height];
  };
  const outline = (height: number): [number, number][] => Array.from({ length: 40 }, (_, i) => project(edge(i / 40, height)) as [number, number]);
  poly(b.ctx, outline(z - 3), '#4c2f26');
  poly(b.ctx, outline(z), css(lit(color, 0.74)));
  // Bohlen laufen nach vorn links.
  for (let i = 1; i < 8; i += 1) {
    const across = -1 + i / 4;
    const reach = round ? Math.sqrt(Math.max(0, 1 - across * across)) : 1;
    line(b.ctx, [project([x + across * rx, y - reach * ry, z]), project([x + across * rx, y + reach * ry, z])], css(lit(color, 0.36)), 0.8);
  }
  line(b.ctx, [...outline(z), project(edge(0, z))], '#4c2f26', 1.1);
  const posts = 8;
  for (let i = 0; i < posts; i += 1) {
    const t = i / posts;
    const foot = project(edge(t, z));
    const top = project(edge(t, z + RAIL));
    line(b.ctx, [foot, top], '#4c2f26', 3);
    line(b.ctx, [foot, top], css(lit(color, 0.8)), 1.6);
    // Der vordere Handlauf fehlt noch.
    if (i >= 3 && i <= 4) continue;
    const rail = [0, 0.5, 1].map((k) => project(edge((t + k / posts) % 1, z + RAIL)));
    line(b.ctx, rail, '#4c2f26', 2.6);
    line(b.ctx, rail, css(lit(color, 0.86)), 1.4);
  }
}
