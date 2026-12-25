import type { NationId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, lit } from '../kit/color';
import type { Shape, Vec3 } from '../kit/iso3d';
import { paintSurface, project } from '../kit/iso3d';
import type { Profile } from '../kit/shapes';
import { cylinder, leftWall, revolve, rightWall, topFace } from '../kit/shapes';
import { dab, line } from '../kit/surface';
import { AZ } from './azurierKit';
import { dome, KH, ribs } from './khitariKit';
import { stairs, SY } from './sylvarisKit';

/** Baukörper einer Baustelle, passend zum späteren Gebäude: Mitte, Breite und Tiefe in Kacheln, Höhen in Pixeln. */
export interface SiteBody { x: number; y: number; w: number; d: number; h: number; rise: number }

export interface ShellPainter {
  /** Rohbau bis zum Anteil `share` der Wandhöhe, von oben offen. */
  walls(b: Brush, body: SiteBody, share: number): void;
  /** Dachstuhl ohne Deckung. */
  roof(b: Brush, body: SiteBody): void;
}

/** Vom Betrachter sichtbare Innenseite eines Rundkörpers: links beginnend hinten herum nach rechts. */
const insideOf = (profile: Profile, x: number, y: number, share: number): Shape => {
  const full = revolve(x, y, profile, true);
  return (u, v) => full(0.25 - 0.5 * u, v * share);
};

function beam(b: Brush, points: readonly Vec3[], color: string, width: number): void {
  const path = points.map(project);
  line(b.ctx, path, '#4c2f26', width + 1.1);
  line(b.ctx, path.map(([x, y]) => [x - 0.4, y - 0.3] as const), css(lit(color, 0.78)), width * 0.62);
}

const post = (b: Brush, x: number, y: number, z: number, color: string, width = 2.2): void => beam(b, [[x, y, 0], [x, y, z]], color, width);

const azurier: ShellPainter = {
  walls(b, { x, y, w, h }, share) {
    const r = w / 2;
    const top = h * share;
    const [px, py] = project([x, y, 0]);
    dab(b.ctx, px, py, r * 45.25, r * 22.6, 0, '#8f6b4c');
    dab(b.ctx, px - 1, py - 1, r * 40, r * 19.6, 0, '#b08a63');
    const posts = Math.max(5, Math.round(r * 9));
    const post3 = (angle: number): void => post(b, x + Math.cos(angle) * r, y + Math.sin(angle) * r, h, AZ.timber);
    if (share > 0.2) for (let i = 1; i < posts; i += 1) post3(Math.PI * (0.75 + i / posts));
    const rows = Math.max(1, Math.round(top / 4.4));
    const columns = Math.max(8, Math.round(r * 24));
    paintSurface(b.ctx, insideOf([[r, 0], [r, h]], x, y, share), {
      color: '#b89470', style: 'brick', rows, columns, rng: b.rng, jitter: 0.1, gap: 0.4, shade: () => 0.74,
    });
    paintSurface(b.ctx, cylinder(x, y, r, 0, top), {
      color: '#d9bfa0', style: 'brick', rows, columns, rng: b.rng, jitter: 0.13, gap: 0.5, accent: { color: AZ.stone, chance: 0.24 },
    });
    if (share > 0.2) for (let i = 0; i <= posts; i += 1) post3(Math.PI * (0.8 - (i / posts) * 1.1));
    for (const [width, color] of [[3.6, '#6b4632'], [2, share < 1 ? '#ead3ae' : '#b57d4e']] as const) {
      b.ctx.strokeStyle = color;
      b.ctx.lineWidth = width;
      b.ctx.beginPath();
      b.ctx.ellipse(px, py - top, r * 45.25, r * 22.6, 0, 0, Math.PI * 2);
      b.ctx.stroke();
    }
  },
  roof(b, { x, y, w, h, rise }) {
    const radius = w / 2 + 0.15;
    // Dieselbe Wölbung wie das fertige Pilzdach.
    const curve = [[1, 0], [0.97, 0.14], [0.84, 0.4], [0.62, 0.65], [0.38, 0.83], [0.17, 0.95], [0.03, 1]] as const;
    const rafter = (angle: number): void => beam(b, curve.map(([k, t]): Vec3 => [x + Math.cos(angle) * radius * k, y + Math.sin(angle) * radius * k, h + rise * t]), '#b57d4e', 2);
    const ring = (k: number, t: number, from: number): void => beam(b, Array.from({ length: 13 }, (_, i): Vec3 => {
      const angle = Math.PI * (from + i / 12);
      return [x + Math.cos(angle) * radius * k, y + Math.sin(angle) * radius * k, h + rise * t];
    }), '#c99560', 1.4);
    for (const i of [2, 1, 3, 0, 4]) rafter(Math.PI * (0.85 + i * 0.2));
    for (const [k, t] of [[0.97, 0.14], [0.8, 0.45], [0.5, 0.74]] as const) { ring(k, t, 0.75); ring(k, t, -0.25); }
    for (const i of [0, 4, 1, 3, 2]) rafter(Math.PI * (-0.15 + i * 0.2));
  },
};

const sylvaris: ShellPainter = {
  walls(b, { x, y, w, d, h }, share) {
    const top = 5 + (h - 5) * share;
    stairs(b, x, y, w + 0.14, d + 0.14, 1, 5);
    const block = { x, y, w, d, z: 5, h: top - 5 };
    paintSurface(b.ctx, topFace({ ...block, h: 0.4 }), { color: SY.stoneDark, style: 'brick', rows: 5, columns: 6, rng: b.rng, gap: 0.4, shade: () => 0.86 });
    const bricks = (span: number): { style: 'brick'; rows: number; columns: number; rng: () => number; jitter: number; gap: number } =>
      ({ style: 'brick', rows: Math.max(1, Math.round((top - 5) / 5)), columns: Math.max(3, Math.round(span * 6)), rng: b.rng, jitter: 0.07, gap: 0.35 });
    paintSurface(b.ctx, leftWall({ ...block, y: y - d / 2, d: 0 }), { ...bricks(w), color: SY.stoneDark, shade: () => 0.8 });
    paintSurface(b.ctx, rightWall({ ...block, x: x - w / 2, w: 0 }), { ...bricks(d), color: SY.stoneDark, shade: () => 0.92 });
    const corners = [[-0.5, -0.5], [-0.5, 0.5], [0.5, -0.5], [0.5, 0.5]] as const;
    const posts = (front: boolean): void => {
      if (share <= 0.2) return;
      const inner = front ? [[0, 0.5], [0.5, 0]] as const : [[0, -0.5], [-0.5, 0]] as const;
      for (const [sx, sy] of [...inner, ...corners.filter((_, i) => (i > 0) === front)]) post(b, x + sx * w, y + sy * d, h, SY.wood, 2.4);
    };
    posts(false);
    paintSurface(b.ctx, rightWall(block), { ...bricks(d), color: SY.stone });
    paintSurface(b.ctx, leftWall(block), { ...bricks(w), color: SY.stone });
    const rim = [[-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([sx = 0, sy = 0]) => project([x + sx * w, y + sy * d, top]));
    line(b.ctx, rim, '#8d7a5c', 3.2);
    line(b.ctx, rim, share < 1 ? '#fbf4e2' : SY.woodLight, 1.9);
    posts(true);
  },
  roof(b, { x, y, w, d, h, rise }) {
    const ridge = Math.max(0, w - d) / 2 + w * 0.12;
    const over = 0.15;
    /** Punkt auf der geschwungenen Dachfläche: v = 0 Traufe, 1 First. */
    const at = (sx: number, sy: number, v: number): Vec3 =>
      [x + sx * (w / 2 + over + (ridge - w / 2 - over) * v), y + sy * (d / 2 + over) * (1 - v), h + rise * (v * 0.5 + v * v * 0.5)];
    const steps = Array.from({ length: 7 }, (_, i) => i / 6);
    const hip = (sx: number, sy: number): void => beam(b, steps.map((v) => at(sx, sy, v)), SY.woodLight, 2.2);
    const batten = (v: number, sides: readonly (readonly [number, number])[]): void => beam(b, sides.map(([sx, sy]) => at(sx, sy, v)), '#c08a55', 1.3);
    hip(-1, -1);
    for (const v of [0, 0.35, 0.65]) batten(v, [[-1, 1], [-1, -1], [1, -1]]);
    for (const v of [0, 0.35, 0.65]) batten(v, [[-1, 1], [1, 1], [1, -1]]);
    for (const s of [-0.34, 0.34]) beam(b, steps.map((v) => { const p = at(s, 1, v); return p; }), SY.woodLight, 1.5);
    hip(-1, 1);
    hip(1, -1);
    hip(1, 1);
    beam(b, [at(-1, 0, 1), at(1, 0, 1)], SY.gold, 2.2);
  },
};

const khitari: ShellPainter = {
  walls(b, { x, y, w, h, rise }, share) {
    const r = w / 2;
    const height = h + rise;
    const profile = dome(r, 0, height);
    const reach = share;
    const [px, py] = project([x, y, 0]);
    dab(b.ctx, px, py, r * 45.25, r * 22.6, 0, '#5a3626');
    dab(b.ctx, px - 1, py - 1, r * 39, r * 19, 0, '#8d5c34');
    const skeleton = revolve(x, y, profile);
    if (share > 0.2) ribs(b, insideOf(profile, x, y, 1), 5, 2.6);
    const cells = Math.max(9, Math.round(r * 30));
    const rows = Math.max(1, Math.round((height * reach + r * 14) / 6.4));
    paintSurface(b.ctx, insideOf(profile, x, y, reach), {
      color: KH.shell, style: 'hex', rows, columns: Math.round(cells * 0.8), rng: b.rng, jitter: 0.12, gap: 0.7, shade: () => 0.78,
    });
    paintSurface(b.ctx, (u, v) => skeleton(u, v * reach), {
      color: KH.comb, style: 'hex', rows, columns: cells, rng: b.rng, jitter: 0.13, gap: 0.7, accent: { color: KH.combLight, chance: 0.2 },
    });
    // Frisches Wachs auf der obersten Zellreihe.
    const full = revolve(x, y, profile, true);
    const rim = Array.from({ length: 33 }, (_, i) => project(full(i / 32, reach)));
    line(b.ctx, rim, '#8a5226', 3.4);
    line(b.ctx, rim, '#ffdc8c', 1.9);
    if (share > 0.2) ribs(b, skeleton, 6, 3.2);
  },
  roof(b, { x, y, w, h, rise }) {
    // Dünne Wachshaut schließt die Kuppel fast.
    const profile = dome(w / 2, 0, h + rise);
    const full = revolve(x, y, profile, true);
    paintSurface(b.ctx, (u, v) => full(u, 0.74 + v * 0.26), {
      color: '#f7cf78', style: 'hex', rows: 4, columns: 11, rng: b.rng, jitter: 0.1, gap: 0.6,
    });
    ribs(b, revolve(x, y, profile), 6, 3.2);
  },
};

export const SHELLS: Record<NationId, ShellPainter> = { azurier, sylvaris, khitari };
