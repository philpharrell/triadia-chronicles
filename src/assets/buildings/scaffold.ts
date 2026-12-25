import type { NationId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, lit } from '../kit/color';
import type { Vec3 } from '../kit/iso3d';
import { project } from '../kit/iso3d';
import { dab, line, poly } from '../kit/surface';
import { horn } from './khitariKit';
import type { SiteBody } from './siteShells';
import { SY } from './sylvarisKit';

interface ScaffoldStyle {
  plank: string;
  edge: string;
  /** Senkrechte Stange von (x, y) bis zur Höhe z. */
  pole(b: Brush, x: number, y: number, z: number): void;
}

function timberPole(b: Brush, x: number, y: number, z: number, light: string, dark: string): void {
  const [px, py] = project([x, y, 0]);
  line(b.ctx, [[px, py], [px, py - z]], dark, 2.8);
  line(b.ctx, [[px - 0.5, py], [px - 0.5, py - z]], light, 1.3);
}

export const LEVEL = 17;

const STYLES: Record<NationId, ScaffoldStyle> = {
  azurier: {
    plank: '#cf9d66', edge: '#7a4f34',
    pole(b, x, y, z) {
      timberPole(b, x, y, z, '#c99560', '#5d3828');
      const [px, py] = project([x, y, 0]);
      for (let level = LEVEL; level < z; level += LEVEL) line(b.ctx, [[px - 1.6, py - level + 1], [px + 1.6, py - level - 0.6]], '#efdcae', 1.5);
    },
  },
  sylvaris: {
    plank: '#b8834f', edge: '#5c3524',
    pole(b, x, y, z) {
      timberPole(b, x, y, z, '#a86f44', '#4d2c20');
      const [px, py] = project([x, y, z]);
      dab(b.ctx, px, py, 1.9, 1.9, 0, '#7a531c');
      dab(b.ctx, px - 0.4, py - 0.4, 1.2, 1.2, 0, SY.gold);
    },
  },
  khitari: {
    plank: '#e5b04c', edge: '#7c4a22',
    pole(b, x, y, z) {
      const [px, py] = project([x, y, 0]);
      horn(b, px, py + 0.6, px + 1.2, py - z - 3, x > y ? 4 : -4, 2);
    },
  },
};

/** Abstand des Gerüsts zur Wand, höchstens bis zum Rand der Grundfläche. */
function frameOf({ x, y, w, d }: SiteBody, size: number): { x0: number; x1: number; y0: number; y1: number } {
  const limit = size / 2 - 0.05;
  const gap = 0.17;
  return {
    x0: Math.max(-limit, x - w / 2 - gap), x1: Math.min(limit, x + w / 2 + gap),
    y0: Math.max(-limit, y - d / 2 - gap), y1: Math.min(limit, y + d / 2 + gap),
  };
}

/** Laufsteg entlang einer Kante, `out` zeigt nach außen. */
function deck(b: Brush, { plank, edge }: ScaffoldStyle, from: Vec3, to: Vec3, out: readonly [number, number]): void {
  const shift = ([x, y, z]: Vec3, k: number, drop = 0): Vec3 => [x + out[0] * k, y + out[1] * k, z - drop];
  const quad = (points: readonly Vec3[], color: string): void => poly(b.ctx, points.map(project), color);
  quad([shift(from, 0.1), shift(to, 0.1), shift(to, 0.1, 2.4), shift(from, 0.1, 2.4)], edge);
  quad([shift(from, -0.05), shift(to, -0.05), shift(to, 0.1), shift(from, 0.1)], css(lit(plank, out[1] > 0 ? 0.76 : 0.6)));
  const a = project(shift(from, 0.03));
  const z = project(shift(to, 0.03));
  line(b.ctx, [a, z], 'rgba(70,40,28,0.4)', 0.6);
}

function ladder(b: Brush, x: number, y: number, z: number): void {
  const foot = project([x, y + 0.16, 0]);
  const head = project([x, y, z + 3]);
  for (const side of [-2, 2]) line(b.ctx, [[foot[0] + side, foot[1]], [head[0] + side, head[1]]], '#5d3828', 1.7);
  const rungs = Math.round(z / 3.6);
  for (let i = 1; i < rungs; i += 1) {
    const t = i / rungs;
    const cx = foot[0] + (head[0] - foot[0]) * t;
    const cy = foot[1] + (head[1] - foot[1]) * t;
    line(b.ctx, [[cx - 2, cy], [cx + 2, cy]], '#d9ab73', 1);
  }
}

/** Hintere Stangen, sie stehen hinter dem Rohbau. */
export function scaffoldBack(b: Brush, nation: NationId, body: SiteBody, top: number): void {
  const style = STYLES[nation];
  const { x0, x1, y0, y1 } = frameOf(body, b.size);
  for (const [x, y] of [[x0, y0], [(x0 + x1) / 2, y0], [x0, (y0 + y1) / 2]] as const) style.pole(b, x, y, top);
  for (let z = LEVEL; z < top - 4; z += LEVEL) {
    const rail = [[x0, y1, z], [x0, y0, z], [x1, y0, z]] as const;
    line(b.ctx, rail.map(project), style.edge, 2);
  }
}

/** Vordere Stangen mit Laufstegen, Streben und einer Leiter. */
export function scaffoldFront(b: Brush, nation: NationId, body: SiteBody, top: number): void {
  const style = STYLES[nation];
  const { x0, x1, y0, y1 } = frameOf(body, b.size);
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const wide = b.size > 1;
  line(b.ctx, [[x0, y1, 0], [wide ? mx : x1, y1, Math.min(LEVEL, top)]].map(([x = 0, y = 0, z = 0]) => project([x, y, z])), style.edge, 1.2);
  line(b.ctx, [[x1, y0, 0], [x1, wide ? my : y1, Math.min(LEVEL, top)]].map(([x = 0, y = 0, z = 0]) => project([x, y, z])), style.edge, 1.2);
  for (let z = LEVEL; z < top - 4; z += LEVEL) {
    deck(b, style, [x1, y1, z], [x1, y0, z], [1, 0]);
    deck(b, style, [x0, y1, z], [x1, y1, z], [0, 1]);
  }
  const feet = wide ? [[x0, y1], [x1, y0], [mx, y1], [x1, my], [x1, y1]] as const : [[x0, y1], [x1, y0], [x1, y1]] as const;
  for (const [x, y] of feet) style.pole(b, x, y, top);
  if (top > LEVEL + 4) ladder(b, x0 + (x1 - x0) * 0.28, y1 + 0.1, LEVEL);
}

