import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { disc } from '../kit/civic';
import { css, jitter, lit } from '../kit/color';
import type { Shape, Vec3 } from '../kit/iso3d';
import { paintSurface, project } from '../kit/iso3d';
import { contactShadow, flagPole, shrub, torch } from '../kit/props';
import { revolve } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import { burrow, horn, KH, khitariKit as kit } from './khitariKit';
import { amberCrystal, pot } from './khitariProps';

/** Facettierter Riesenkristall, (px, py) ist sein Fuß. */
function giantAmber(b: Brush, px: number, py: number, w: number, h: number): void {
  const { ctx } = b;
  const outline: [number, number][] = [[-w * 0.62, 0], [-w, -h * 0.34], [-w * 0.66, -h * 0.78], [0, -h], [w * 0.7, -h * 0.74], [w, -h * 0.3], [w * 0.6, 2], [0, w * 0.3]];
  const at = (points: readonly (readonly [number, number])[], k = 1): [number, number][] => points.map(([x, y]) => [px + x * k, py + y * k]);
  poly(ctx, at(outline, 1.035), '#6d3010');
  const face = (points: readonly (readonly [number, number])[], from: string, to: string): void => {
    const fill = ctx.createLinearGradient(px, py - h, px, py);
    fill.addColorStop(0, from);
    fill.addColorStop(1, to);
    poly(ctx, at(points), fill);
  };
  const dull = !b.lit;
  const mid: [number, number][] = [[-w * 0.3, -h * 0.5], [w * 0.24, -h * 0.46]];
  const [m0, m1] = mid as [[number, number], [number, number]];
  face([[-w * 0.62, 0], [-w, -h * 0.34], m0, [-w * 0.2, w * 0.2]], dull ? '#c99a56' : '#ffd66a', dull ? '#8a5a2a' : '#e8901f');
  face([[-w, -h * 0.34], [-w * 0.66, -h * 0.78], [0, -h], m0], dull ? '#e0c890' : '#fff4c0', dull ? '#b98840' : '#ffc040');
  face([[0, -h], m0, m1], dull ? '#d8b878' : '#ffeaa0', dull ? '#a87434' : '#ffb52e');
  face([[0, -h], m1, [w, -h * 0.3], [w * 0.7, -h * 0.74]], dull ? '#b98844' : '#ffb93a', dull ? '#8a562a' : '#d8741c');
  face([m0, m1, [w * 0.1, w * 0.28], [-w * 0.2, w * 0.2]], dull ? '#b07c3a' : '#ffc64a', dull ? '#7a4a24' : '#cf6a18');
  face([m1, [w, -h * 0.3], [w * 0.6, 2], [w * 0.1, w * 0.28]], dull ? '#8a5a2c' : '#e08322', dull ? '#5c3620' : '#9c4414');
  for (const path of [[[-w, -h * 0.34], m0, [0, -h]], [m0, m1, [w, -h * 0.3]], [[0, -h], m1], [m0, [-w * 0.2, w * 0.2]], [m1, [w * 0.1, w * 0.28]]] as [number, number][][]) line(ctx, at(path), 'rgba(255,246,200,0.75)', 1.1);
  // Eingeschlossener Urkäfer.
  const [cx, cy] = [px - w * 0.04, py - h * 0.3];
  dab(ctx, cx, cy, w * 0.16, h * 0.1, 0.2, 'rgba(90,40,14,0.62)');
  dab(ctx, cx + 1, cy - h * 0.11, w * 0.09, h * 0.045, 0.2, 'rgba(90,40,14,0.62)');
  for (const side of [-1, 1]) for (const o of [-0.05, 0, 0.05]) line(ctx, [[cx, cy + o * h], [cx + side * w * 0.28, cy + o * h * 1.7 - 2]], 'rgba(90,40,14,0.5)', 1);
  b.emitters.push({ kind: 'window', x: px, y: py - h * 0.5, size: w * 3.4 }, { kind: 'motes', x: px, y: py - h * 0.56, size: w * 1.4, color: '#ffd060' });
}

/** Bernsteintempel: Hörnerkranz um einen haushohen Bernstein auf Stufen. */
function temple(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, 0, 1.32, 0.5);
  ([[1.34, '#8d5c34'], [1.16, '#a8703a'], [0.98, '#c98a3c']] as const).forEach(([r, color], i) => disc(b, 0, 0, r, i * 6, 6, color));
  const pillar = (t: number): void => {
    const a = Math.PI * t;
    const [px, py] = project([Math.cos(a) * 1.14, Math.sin(a) * 1.14, 12]);
    const inward = -Math.sign(px) * Math.min(17, Math.abs(px) * 0.36);
    dab(b.ctx, px, py + 1, 8, 4.4, 0, KH.chitinDark);
    horn(b, px, py + 2, px + inward, py - 84, -Math.sign(px || 1) * -13, 6.4);
    for (const k of [0.24, 0.44]) dab(b.ctx, px - Math.sign(px || 1) * -13 * k * 1.3 + inward * k * 0.4, py - 84 * k, 5.4 - k * 5, 2, 0, KH.amber);
  };
  for (const t of [0.98, 1.25, 1.52]) pillar(t);
  giantAmber(b, 0, project([0, 0, 18])[1] + 2, 25, 104);
  // Kleinere Kristalle wachsen am Fuß.
  amberCrystal(b, -0.52, 0.42, 1.5);
  amberCrystal(b, 0.5, -0.36, 1.4);
  for (const t of [0.72, -0.22]) pillar(t);
  // Prozessionstreppe mit Feuerschalen.
  for (let i = 0; i < 7; i += 1) {
    const [px, py] = project([0.64 + i * 0.062, 0.64 + i * 0.062, 18 - i * 3]);
    poly(b.ctx, [[px - 15, py - 2], [px + 15, py - 2], [px + 16, py + 2.4], [px - 16, py + 2.4]], css(lit(i % 2 ? '#d9ac62' : '#b98142', 0.66)));
  }
  for (const [x, y] of [[0.5, 1.28], [1.28, 0.5]] as const) torch(b, x, y, 20);
  pot(b, -1.1, 0.9, 1.3);
  shrub(b, 1.2, -0.92, 6, KH.moss, '#ffcf5c');
}

/** Arena: ovaler Kampfring mit Rängen, Stachelkranz und Sandboden. */
function theater(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, 0, 1.36, 0.5);
  const rings = [[1.36, 44], [1.18, 34], [1.0, 24], [0.82, 14]] as const;
  const [sx, sy] = project([0, 0, 2]);
  dab(b.ctx, sx, sy, 1.33 * 45.25, 1.33 * 22.6, 0, '#a97c46');
  dab(b.ctx, sx, sy, 0.8 * 45.25, 0.8 * 22.6, 0, '#b98a4e');
  dab(b.ctx, sx, sy, 0.72 * 45.25, 0.72 * 22.6, 0, '#ecc988');
  for (let i = 0; i < 50; i += 1) dab(b.ctx, sx + (b.rng() * 2 - 1) * 24, sy + (b.rng() * 2 - 1) * 10, 2.4, 0.8, 0, b.rng() > 0.5 ? 'rgba(150,100,50,0.35)' : 'rgba(255,240,200,0.5)');
  /** Hintere Hälfte des Rings von links über hinten nach rechts. */
  const rear = (r: number, u: number, z: number): Vec3 => {
    const a = Math.PI * (0.75 + u);
    return [Math.cos(a) * r, Math.sin(a) * r, z];
  };
  rings.forEach(([r, h], i) => {
    const inner = rings[i + 1]?.[0] ?? 0.72;
    const below = rings[i + 1]?.[1] ?? 2;
    const seat: Shape = (u, v) => rear(inner + (r - inner) * v, u, h);
    paintSurface(b.ctx, seat, { color: i % 2 ? KH.combLight : '#d9ac62', style: 'brick', rows: 1, columns: Math.round(r * 16), rng: b.rng, gap: 0.5, shade: () => 1.08 });
    const wall: Shape = (u, v) => rear(inner, u, below + (h - below) * v);
    paintSurface(b.ctx, wall, { color: KH.shell, style: 'hex', rows: 2, columns: Math.round(inner * 18), rng: b.rng, gap: 0.6, shade: () => 0.94 });
    const seats = Math.round(r * 15);
    for (let k = 1; k < seats; k += 1) {
      if (b.rng() > 0.7) continue;
      const [px, py] = project(rear((r + inner) / 2, k / seats, h));
      dab(b.ctx, px, py - 1.6, 2.6, 3, 0, '#4a2a22');
      dab(b.ctx, px - 0.2, py - 2, 2.1, 2.4, 0, ['#e08a3c', '#fff0b4', '#a8622c', '#7f8f3a', '#d8573f'][Math.floor(b.rng() * 5)] ?? '#e08a3c');
    }
  });
  // Wangen, an denen die Ränge enden.
  for (const u of [0, 1]) {
    const steps = rings.flatMap(([r, h], i) => [project(rear(r, u, h)), project(rear(rings[i + 1]?.[0] ?? 0.72, u, h))]);
    poly(b.ctx, [project(rear(1.36, u, 0)), ...steps, project(rear(0.72, u, 0))], css(lit(KH.shell, u ? 0.4 : 0.58)));
    line(b.ctx, steps, KH.combLight, 1.8);
  }
  const spike = (a: number, r: number, z: number, h: number): void => {
    const [px, py] = project([Math.cos(a) * r, Math.sin(a) * r, z]);
    horn(b, px, py + 2, px * 1.03, py - h, px * 0.22, 4);
  };
  for (let i = 1; i < 8; i += 1) spike(Math.PI * (0.75 + i / 8), 1.36, 44, 23);
  // Zwei Übungspuppen im Sand, umrahmt von der niedrigen Vorderwand.
  for (const [x, y] of [[-0.24, 0.1], [0.2, -0.2]] as const) {
    const [px, py] = project([x, y, 2]);
    dab(b.ctx, px + 1, py + 1, 5, 2, 0, 'rgba(60,34,20,0.4)');
    line(b.ctx, [[px, py], [px, py - 13]], KH.chitinDark, 2.6);
    line(b.ctx, [[px - 6, py - 13], [px + 6, py - 14]], KH.shell, 2.2);
    dab(b.ctx, px, py - 12, 4, 5.6, 0, '#dcb25c');
    dab(b.ctx, px, py - 12, 2, 2.4, 0, '#cf4a3a');
    dab(b.ctx, px, py - 20, 3, 3.2, 0, '#e8c070');
  }
  // Vordere Außenwand, niedriger, damit der Ring einsehbar bleibt.
  const front: Shape = (u, v) => {
    const a = Math.PI * (0.75 - u);
    const h = 13 + 31 * Math.abs(2 * u - 1) ** 2.4;
    return [Math.cos(a) * 1.36, Math.sin(a) * 1.36, h * v];
  };
  paintSurface(b.ctx, front, { color: KH.comb, style: 'hex', rows: 4, columns: 34, rng: b.rng, jitter: 0.12, gap: 0.7, accent: { color: KH.combLight, chance: 0.16 } });
  const lip = Array.from({ length: 33 }, (_, i) => project(front(i / 32, 1)));
  line(b.ctx, lip, KH.chitinDark, 5);
  line(b.ctx, lip.map(([x, y]) => [x, y - 0.6] as const), '#d99b58', 2.8);
  for (const u of [0.06, 0.16, 0.27, 0.73, 0.84, 0.94]) {
    const [px, py] = project(front(u, 1));
    const [qx, qy] = project(front(u, 0));
    line(b.ctx, [[qx, qy], [px, py]], KH.chitinDark, 5);
    line(b.ctx, [[qx - 0.8, qy], [px - 0.8, py]], KH.shell, 3);
    horn(b, px, py + 2, px * 1.04, py - 18, px * 0.16, 3.6);
  }
  burrow(b, 0.96, 0.96, 0.32, 26);
  for (const t of [0.93, 1.57]) flagPole(b, Math.cos(Math.PI * t) * 1.3, Math.sin(Math.PI * t) * 1.3, 44, 82, 13);
  torch(b, 0.62, 1.34, 16);
  torch(b, 1.34, 0.62, 16);
  b.emitters.push({ kind: 'notes', x: 0, y: -34, size: 10 });
}

/** Höhle der Weisheit: Felsberg mit leuchtendem Schlund, Schriftrollen in Wabenfächern und Kristallkrone. */
function library(b: Brush): void {
  kit.ground(b);
  contactShadow(b, -0.1, -0.1, 1.24, 0.55);
  const lump = (x: number, y: number, r: number, h: number, color: string): void => {
    const wobble = Array.from({ length: 48 }, () => 0.9 + b.rng() * 0.2);
    const base = revolve(x, y, [[r, 0], [r * 0.98, h * 0.3], [r * 0.8, h * 0.62], [r * 0.5, h * 0.88], [r * 0.2, h * 0.98], [0.01, h]], true);
    const rough: Shape = (u, v) => {
      const [sx, sy, sz] = base(u, v);
      const k = wobble[Math.floor(u * 11 + Math.floor(v * 5) * 9) % 48] ?? 1;
      return [x + (sx - x) * k, y + (sy - y) * k, sz * (0.94 + k * 0.06)];
    };
    paintSurface(b.ctx, rough, { color, style: 'brick', rows: 7, columns: 15, rng: b.rng, jitter: 0.13, gap: 0.5 });
  };
  lump(-0.86, -0.5, 0.5, 62, '#8a7488');
  lump(0.5, -0.86, 0.54, 74, '#94798a');
  lump(-0.16, -0.24, 0.92, 112, '#9d8290');
  lump(-0.98, 0.42, 0.42, 38, '#8a7488');
  lump(0.74, -0.16, 0.46, 44, '#8a7488');
  // Moospolster und leuchtende Pilze auf dem Fels.
  for (const [x, y, z, r] of [[-0.86, -0.4, 56, 8], [0.62, -0.7, 64, 8], [-0.5, 0.1, 84, 9], [0.36, 0.1, 66, 7]] as const) {
    const [px, py] = project([x, y, z]);
    for (let i = 0; i < 26; i += 1) dab(b.ctx, px + (b.rng() * 2 - 1) * r, py + (b.rng() * 2 - 1) * r * 0.4, 2.2, 1.2, b.rng() * 3, css(lit(jitter(KH.moss, 0.16, b.rng), 0.4 + b.rng() * 0.4)));
  }
  // Wabenregal voller Schriftrollen, links und rechts vom Schlund.
  const cell = (px: number, py: number, r: number, fill: number): void => {
    const hex = (k: number, color: string): void => poly(b.ctx, Array.from({ length: 6 }, (_, i) => [px + Math.sin((i / 3) * Math.PI) * r * k, py + Math.cos((i / 3) * Math.PI) * r * k]), color);
    hex(1.12, KH.chitinDark);
    hex(0.98, KH.comb);
    hex(0.78, b.lit ? '#7a3f1c' : '#3a2632');
    const rolls = [[-0.3, 0.26], [0.3, 0.26], [0, -0.18]] as const;
    rolls.slice(0, fill).forEach(([ox, oy], i) => {
      dab(b.ctx, px + ox * r, py + oy * r, r * 0.3, r * 0.3, 0, '#8d6a44');
      dab(b.ctx, px + ox * r, py + oy * r, r * 0.25, r * 0.25, 0, ['#fff3d4', '#ead6a4', '#ffd98a'][i] ?? '#fff3d4');
      dab(b.ctx, px + ox * r, py + oy * r, r * 0.09, r * 0.09, 0, '#8d6a44');
    });
  };
  const [gx, gy] = project([0.42, 0.42, 0]);
  for (const side of [-1, 1]) {
    for (const [ox, oy, n] of [[36, -17, 3], [50, -13, 2], [43, -28, 3], [29, -31, 2], [36, -42, 3], [51, -37, 1]] as const) cell(gx + side * ox, gy + oy - 8 - (side > 0 ? 0 : 2), 7.6, n);
  }
  b.emitters.push({ kind: 'window', x: gx - 40, y: gy - 34, size: 26 }, { kind: 'window', x: gx + 40, y: gy - 32, size: 26 });
  burrow(b, 0.42, 0.42, 0.5, 42);
  // Blick in die Halle: Lesepult mit leuchtendem Kristall.
  poly(b.ctx, [[gx - 7, gy + 4], [gx - 5, gy - 9], [gx + 5, gy - 9], [gx + 7, gy + 4]], KH.chitin);
  dab(b.ctx, gx, gy - 9, 7.4, 3, 0, '#f3d694');
  dab(b.ctx, gx, gy - 19, 5.4, 7.4, 0, b.lit ? '#ffcf4e' : '#a08a62');
  dab(b.ctx, gx - 1.6, gy - 21.4, 1.8, 2.8, 0.3, b.lit ? '#fffbe0' : '#c9bcae');
  b.emitters.push({ kind: 'motes', x: gx, y: gy - 20, size: 18, color: '#ffe08a' }, { kind: 'window', x: gx, y: gy - 18, size: 22 });
  // Kristallkrone auf dem Gipfel.
  const [cx, cy] = project([-0.16, -0.24, 104]);
  for (const [ox, h, lean] of [[-9, 20, -8], [9, 22, 8], [0, 34, 0]] as const) {
    poly(b.ctx, [[cx + ox - 5.6, cy + 5], [cx + ox - 6 + lean * 0.6, cy - h * 0.62], [cx + ox + lean, cy - h], [cx + ox + 6 + lean * 0.6, cy - h * 0.56], [cx + ox + 5.6, cy + 6]], '#7a3f1c');
    poly(b.ctx, [[cx + ox - 4.4, cy + 5], [cx + ox - 4.6 + lean * 0.6, cy - h * 0.6], [cx + ox + lean, cy - h + 2], [cx + ox + lean * 0.4, cy + 5]], b.lit ? '#ffe08a' : '#d0b47c');
    poly(b.ctx, [[cx + ox + lean * 0.4, cy + 5], [cx + ox + lean, cy - h + 2], [cx + ox + 4.6 + lean * 0.6, cy - h * 0.55], [cx + ox + 4.4, cy + 5]], b.lit ? '#e58a22' : '#96683a');
  }
  b.emitters.push({ kind: 'window', x: cx, y: cy - 12, size: 34 }, { kind: 'glint', x: cx - 3, y: cy - 22, size: 10 });
  torch(b, 0.36, 1.3, 18);
  torch(b, 1.3, 0.36, 18);
  pot(b, 1.2, -0.7, 1.2);
}

export const khitariCulture: Partial<Record<BuildingId, (b: Brush) => void>> = { temple, theater, library };
