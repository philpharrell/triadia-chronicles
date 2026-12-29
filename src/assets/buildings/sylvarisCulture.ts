import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { disc, foliage, openBook } from '../kit/civic';
import { css, lit } from '../kit/color';
import type { Shape, Vec3 } from '../kit/iso3d';
import { isTurned, paintSurface, project } from '../kit/iso3d';
import { box, contactShadow, doorOn, flagPole, hanging, shrub, torch, windowOn } from '../kit/props';
import type { Block, Profile } from '../kit/shapes';
import { cylinder, facing, revolve } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import { column, spire, stairs, SY, sylvarisKit as kit, templeRoof, walls } from './sylvarisKit';

const GOTHIC = { frame: SY.gold, shape: 'gothic' } as const;

/** Heiliger Baum am Rand des Tempels. */
function grove(b: Brush, x: number, y: number, s: number, color: string): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ground, px + (isTurned() ? -3 : 3), py + 1, 15 * s, 6 * s, 0, 'rgba(36,24,48,0.4)');
  line(b.ctx, [[px, py], [px + 1, py - 22 * s]], '#4a2d26', 5 * s);
  line(b.ctx, [[px - 1, py], [px, py - 22 * s]], '#a87a55', 2.2 * s);
  foliage(b, px - 8 * s, py - 27 * s, 10 * s, 8 * s, color, 60);
  foliage(b, px + 8 * s, py - 28 * s, 10 * s, 8 * s, color, 60);
  foliage(b, px, py - 37 * s, 13 * s, 11 * s, color, 110);
}

/** Waldtempel: schlanke Pagode mit drei goldenen Dächern im heiligen Hain. */
function temple(b: Brush): void {
  kit.ground(b);
  grove(b, -1.08, -0.86, 1.15, '#d8a33c');
  grove(b, 0.94, -1.12, 1.15, SY.leaf);
  contactShadow(b, 0, 0, 1.1, 0.5);
  stairs(b, 0, 0, 2.2, 2.2, 4, 18);
  const roofs = '#dba637';
  const hall: Block = { x: 0, y: 0, w: 1.02, d: 1.02, z: 18, h: 26 };
  const low = walls(b, hall, 3);
  doorOn(b, low.left, 0.5, 13, 21, { frame: SY.gold, fill: '#2f7a4a', shape: 'gothic' });
  hanging(b, low.left, 0.15, 0.9, 6, 20);
  hanging(b, low.left, 0.85, 0.9, 6, 20);
  for (const u of [0.24, 0.76]) windowOn(b, low.right, u, 0.24, 5.4, 14, GOTHIC);
  for (const [x, y] of [[0.68, -0.6], [0.68, 0], [-0.68, 0.68], [0, 0.68], [0.68, 0.68]] as const) if (x !== 0) column(b, x, y, 18, 26, 0.055);
  templeRoof(b, { ...hall, w: 1.3, d: 1.3 }, { over: 0.16, rise: 20, sweep: 0.5, flare: 9 }, 0, roofs);
  const second: Block = { x: 0, y: 0, w: 0.72, d: 0.72, z: 57, h: 18 };
  const mid = walls(b, second, 2);
  windowOn(b, mid.left, 0.5, 0.2, 6, 11, GOTHIC);
  windowOn(b, mid.right, 0.5, 0.2, 6, 11, GOTHIC);
  templeRoof(b, second, { over: 0.24, rise: 18, sweep: 0.5, flare: 8 }, 0, roofs);
  const third: Block = { x: 0, y: 0, w: 0.46, d: 0.46, z: 88, h: 15 };
  const high = walls(b, third, 1);
  windowOn(b, high.left, 0.5, 0.2, 5, 9, GOTHIC);
  windowOn(b, high.right, 0.5, 0.2, 5, 9, GOTHIC);
  templeRoof(b, third, { over: 0.22, rise: 32, sweep: 0.6, flare: 7 }, 0, roofs);
  spire(b, [0, 0, 134], 1.9);
  // Opferschalen an der Treppe.
  for (const [x, y] of [[-0.62, 1.26], [0.62, 1.26]] as const) {
    column(b, x, y, 0, 13, 0.08);
    b.emitters.push({ kind: 'torch', x: project([x, y, 15])[0], y: project([x, y, 15])[1], size: 6 });
  }
  b.emitters.push({ kind: 'motes', x: 0, y: -84, size: 48, color: '#fff0a0' });
  grove(b, 1.22, 0.62, 0.82, SY.leaf);
  grove(b, -1.22, 0.7, 0.8, SY.leaf);
  shrub(b, 1.16, 1.18, 6, SY.leaf, '#fff2c9');
}

/** Theater: ansteigendes Halbrund aus Stein vor der Bühne mit grünem Vorhang. */
function theater(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, 0, 1.36, 0.45);
  const x = 0.12;
  const y = 0.12;
  const radii = [1.42, 1.22, 1.02, 0.82, 0.62] as const;
  const heights = [46, 37, 28, 19, 10] as const;
  // Außenmauer von hinten nach vorn: Der Betrachter schaut über die vordere Kante auf die Ränge.
  const back = (r: number): ((t: number, z: number) => Vec3) => (t, z) => {
    const a = Math.PI * (0.78 + t * 0.94);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r, z];
  };
  disc(b, x, y, 1.0, 0, 1, '#d9c08a', 0);
  radii.forEach((r, i) => {
    const h = heights[i] ?? 10;
    const inner = radii[i + 1] ?? 0.44;
    const outer = back(r);
    const edge = back(inner);
    const top: Shape = (u, v) => { const p = outer(u, h); const q = edge(u, h); return [q[0] + (p[0] - q[0]) * v, q[1] + (p[1] - q[1]) * v, h]; };
    paintSurface(b.ctx, top, { color: i % 2 ? SY.stone : '#d9ccb0', style: 'brick', rows: 1, columns: Math.round(r * 22), rng: b.rng, jitter: 0.07, gap: 0.45, shade: () => 1.12 });
    const riser: Shape = (u, v) => edge(u, h - 10 + v * 10);
    paintSurface(b.ctx, riser, { color: SY.stoneDark, style: 'brick', rows: 2, columns: Math.round(inner * 22), rng: b.rng, jitter: 0.08, gap: 0.4, shade: (u) => 0.82 + u * 0.18 });
    // Bunte Sitzkissen für die Zuschauer.
    for (let k = 1; k < Math.round(r * 13); k += 1) {
      if (b.rng() > 0.6) continue;
      const mid = back((r + inner) / 2);
      const [px, py] = project(mid(k / Math.round(r * 13), h + 0.6));
      dab(b.ctx, px, py, 3, 1.7, 0, 'rgba(60,40,50,0.4)');
      dab(b.ctx, px, py - 0.8, 2.7, 1.5, 0, ['#c9503c', SY.gold, SY.roof, '#5f86b8'][k % 4] ?? SY.gold);
    }
  });
  // Wangen, an denen die Ränge enden.
  for (const t of [0, 1]) {
    const profile = radii.flatMap((r, i) => [project(back(r)(t, heights[i] ?? 10)), project(back(radii[i + 1] ?? 0.44)(t, heights[i] ?? 10))]);
    poly(b.ctx, [project(back(1.42)(t, 0)), ...profile, project(back(0.44)(t, 0))], css(lit(SY.stoneDark, t ? 0.5 : 0.62)));
    line(b.ctx, profile, '#fbf4e2', 1.6);
  }
  // Treppengasse zwischen den Rängen.
  for (let i = 0; i < 18; i += 1) {
    const t = i / 17;
    const p = back(1.42 - t * 0.92)(0.5, 46 - t * 40);
    const [px, py] = project(p);
    poly(b.ctx, [[px - 6.4, py - 1], [px + 6.4, py - 1], [px + 6.4, py + 1.6], [px - 6.4, py + 1.6]], i % 2 ? '#f3ead2' : '#b9ab90');
  }
  // Außenkante mit Masten und Fahnen.
  for (const [t, size] of [[0.06, 11], [0.34, 13], [0.66, 13], [0.94, 11]] as const) {
    const [fx, fy, fz] = back(1.42)(t, 46);
    flagPole(b, fx, fy, fz, fz + 32, size);
  }
  // Bühne mit Säulen, Balken und gerafftem Vorhang.
  const corner = (k: number): Vec3 => [0.98 - k * 1.5, -0.52 + k * 1.5, 0];
  const at = (k: number, z: number): Vec3 => { const p = corner(k); return [p[0] + 0.24, p[1] + 0.24, z]; };
  const deck = (u: number, v: number): Vec3 => { const p = at(1 - u, 0); return [p[0] - v * 0.36, p[1] - v * 0.36, 9]; };
  paintSurface(b.ctx, deck, { color: SY.woodLight, style: 'plank', rows: 1, columns: 17, rng: b.rng, shade: () => 1.1 });
  paintSurface(b.ctx, (u, v) => at(1 - u, v * 9), { color: SY.wood, style: 'plank', rows: 1, columns: 17, rng: b.rng });
  for (const k of [0, 1]) {
    const [cx, cy] = at(k, 0);
    column(b, cx - 0.12, cy - 0.12, 9, 42, 0.07);
  }
  const p0 = project([at(0, 0)[0] - 0.12, at(0, 0)[1] - 0.12, 51]);
  const p1 = project([at(1, 0)[0] - 0.12, at(1, 0)[1] - 0.12, 51]);
  line(b.ctx, [p1, p0], '#6e4715', 8);
  line(b.ctx, [p1, p0], SY.gold, 5.4);
  for (const [side, p, q] of [[1, p1, p0], [-1, p0, p1]] as const) {
    const reach = (q[0] - p[0]) * 0.27;
    const cloth = b.ctx.createLinearGradient(p[0], 0, p[0] + reach, 0);
    for (let i = 0; i <= 6; i += 1) cloth.addColorStop(i / 6, css(lit(SY.roof, i % 2 ? 0.44 : side > 0 ? 0.86 : 0.7)));
    b.ctx.fillStyle = cloth;
    b.ctx.beginPath();
    b.ctx.moveTo(p[0], p[1] + 2);
    b.ctx.lineTo(p[0] + reach, p[1] + 2);
    b.ctx.quadraticCurveTo(p[0] + reach * 0.9, p[1] + 20, p[0] + reach * 0.3, p[1] + 25);
    b.ctx.quadraticCurveTo(p[0] + reach * 0.42, p[1] + 34, p[0] + reach * 0.4, p[1] + 42);
    b.ctx.lineTo(p[0], p[1] + 42);
    b.ctx.fill();
    dab(b.ctx, p[0] + reach * 0.3, p[1] + 25, 3, 2, 0, SY.gold);
  }
  // Doppelmaske über der Bühne.
  const mx = (p0[0] + p1[0]) / 2;
  const my = (p0[1] + p1[1]) / 2 - 6;
  for (const [ox, color, mood] of [[-7, '#fff3dc', 1], [7, SY.gold, -1]] as const) {
    dab(b.ctx, mx + ox, my, 8.4, 9.2, 0, '#5d3828');
    dab(b.ctx, mx + ox, my, 7.3, 8.1, 0, color);
    for (const e of [-2.7, 2.7]) dab(b.ctx, mx + ox + e, my - 2, 1.3, 1.7, 0, '#3a2430');
    b.ctx.strokeStyle = '#3a2430';
    b.ctx.lineWidth = 1.5;
    b.ctx.beginPath();
    if (mood > 0) b.ctx.arc(mx + ox, my + 1, 3.6, 0.3, Math.PI - 0.3);
    else b.ctx.arc(mx + ox, my + 6.4, 3.6, Math.PI + 0.3, -0.3);
    b.ctx.stroke();
  }
  b.emitters.push({ kind: 'notes', x: mx, y: my + 26, size: 10 }, { kind: 'window', x: mx, y: my + 38, size: 26 });
  torch(b, 1.36, 0.1, 17);
  torch(b, 0.1, 1.36, 17);
}

const CUPOLA: Profile = [[0.6, 75], [0.63, 81], [0.57, 92], [0.42, 102], [0.2, 110], [0.07, 113]];

/** Bibliothek: kreuzförmiger Lesesaal unter einer kupfergrünen Kuppel, ein Goldbuch über dem Portal. */
function library(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, 0, 1.2, 0.5);
  stairs(b, 0, 0, 2.56, 2.5, 2, 9);
  const roofs = '#2f7f74';
  const long: Block = { x: -0.02, y: -0.32, w: 2.1, d: 0.84, z: 9, h: 28 };
  const rear = walls(b, long, 7);
  for (const u of [0.08, 0.2, 0.8, 0.92]) windowOn(b, rear.left, u, 0.2, 5.4, 18, GOTHIC);
  for (const u of [0.3, 0.7]) windowOn(b, rear.right, u, 0.2, 5.4, 18, GOTHIC);
  templeRoof(b, long, { over: 0.12, rise: 20, sweep: 0.4, flare: 6 }, 1.4, roofs);
  // Vieleckiger Tambour mit Fensterband und Kuppel.
  const drum = cylinder(0, -0.16, 0.56, 48, 72);
  paintSurface(b.ctx, drum, { color: SY.stone, style: 'brick', rows: 4, columns: 15, rng: b.rng, jitter: 0.05, gap: 0.35 });
  for (const side of [-1.1, -0.55, 0, 0.55, 1.1]) windowOn(b, drum, facing(side), 0.22, 6, 14, GOTHIC);
  disc(b, 0, -0.16, 0.64, 71, 5, SY.gold);
  const dome = revolve(0, -0.16, CUPOLA, true);
  paintSurface(b.ctx, dome, { color: '#58b09a', style: 'brick', rows: 8, columns: 22, rng: b.rng, jitter: 0.08, gap: 0.45 });
  const front = revolve(0, -0.16, CUPOLA);
  for (const u of [0.12, 0.32, 0.52, 0.72, 0.92]) line(b.ctx, Array.from({ length: 13 }, (_, i) => project(front(u, i / 12))), SY.gold, 1.6);
  spire(b, [0, -0.16, 112], 1.5);
  // Portalvorbau mit Säulen, darauf das Goldbuch.
  const porch: Block = { x: 0, y: 0.44, w: 0.86, d: 0.72, z: 9, h: 27 };
  const gate = walls(b, porch, 3);
  doorOn(b, gate.left, 0.5, 14, 22, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  windowOn(b, gate.right, 0.5, 0.2, 5.4, 16, GOTHIC);
  for (const x of [-0.5, 0.5]) column(b, x, 0.94, 9, 27, 0.06);
  templeRoof(b, porch, { over: 0.12, rise: 18, sweep: 0.4, flare: 5 }, 0.3, roofs);
  const [px, py] = project([0, 0.94, 46]);
  openBook(b, px, py, 1.25, '#b9862a');
  for (const [x, y] of [[-0.86, 0.72], [0.98, 0.7]] as const) box(b, { x, y, w: 0.34, d: 0.16, z: 9, h: 5 }, SY.stoneDark, 'brick', 1, 3);
  torch(b, -0.5, 1.36, 17);
  torch(b, 0.5, 1.36, 17);
  shrub(b, -1.26, 1.2, 6.4, SY.leaf, '#fff2c9');
  shrub(b, 1.3, 1.02, 6.4, SY.leaf, '#ffe07a');
  b.emitters.push({ kind: 'motes', x: px, y: py - 10, size: 18, color: '#fff0a0' });
}

export const sylvarisCulture: Partial<Record<BuildingId, (b: Brush) => void>> = { temple, theater, library };
