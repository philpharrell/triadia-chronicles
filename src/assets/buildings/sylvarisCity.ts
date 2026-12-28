import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import { armillary, bars, bench, crest, disc, flask, foliage, mug } from '../kit/civic';
import { css, jitter, lit } from '../kit/color';
import type { Vec3 } from '../kit/iso3d';
import { isTurned, onSurface, paintSurface, project } from '../kit/iso3d';
import { barrel, box, chimney, contactShadow, crate, doorOn, flagPole, hanging, sack, shrub, torch, windowOn } from '../kit/props';
import { telescope } from '../kit/setpieces';
import type { Block } from '../kit/shapes';
import { gableRoof, leftWall, rightWall } from '../kit/shapes';
import { signPost } from '../kit/signs';
import { dab, line, poly } from '../kit/surface';
import { beam, stairs, SY, sylvarisKit as kit, templeRoof, walls } from './sylvarisKit';

const GOTHIC = { frame: SY.gold, shape: 'gothic' } as const;
const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;

/** Baumhaus: Ein uralter Baum wächst durch die Terrasse und trägt die obere Stube. */
function largeHouse(b: Brush): void {
  kit.ground(b);
  const [tx, ty] = project([0.42, -0.46, 0]);
  dab(b.ground, tx - (isTurned() ? 6 : 0), ty, 22, 10, 0, 'rgba(36,24,48,0.45)');
  // Mächtiger Stamm mit Wurzeln hinter dem Haus.
  const trunk = (w: number, color: string, side: number): void => {
    b.ctx.fillStyle = color;
    b.ctx.beginPath();
    b.ctx.moveTo(tx - 19 * w + side, ty + 6);
    b.ctx.quadraticCurveTo(tx - 9 * w + side, ty - 4, tx - 8.4 * w + side, ty - 30);
    b.ctx.quadraticCurveTo(tx - 7 * w + side, ty - 58, tx - 19 * w + side, ty - 86);
    b.ctx.lineTo(tx - 9 * w + side, ty - 86);
    b.ctx.quadraticCurveTo(tx + side, ty - 66, tx + 3 * w + side, ty - 70);
    b.ctx.quadraticCurveTo(tx + 8 * w + side, ty - 78, tx + 13 * w + side, ty - 86);
    b.ctx.lineTo(tx + 21 * w + side, ty - 84);
    b.ctx.quadraticCurveTo(tx + 8 * w + side, ty - 62, tx + 9 * w + side, ty - 32);
    b.ctx.quadraticCurveTo(tx + 10 * w + side, ty - 6, tx + 21 * w + side, ty + 5);
    b.ctx.quadraticCurveTo(tx + 6 * w + side, ty + 1, tx + side, ty + 9);
    b.ctx.quadraticCurveTo(tx - 6 * w + side, ty + 1, tx - 19 * w + side, ty + 6);
    b.ctx.fill();
  };
  trunk(1, '#4a2d26', 0);
  trunk(0.7, '#94623f', -2.2);
  for (const o of [-3, 0.5, 4]) line(b.ctx, [[tx + o * 1.6, ty], [tx + o * 0.8, ty - 30], [tx + o, ty - 66]], 'rgba(58,32,28,0.45)', 1);
  foliage(b, tx + 20, ty - 88, 17, 12, SY.leaf, 120);
  foliage(b, tx - 20, ty - 94, 18, 13, SY.leaf, 120);
  foliage(b, tx + 1, ty - 108, 27, 19, '#5aa64c', 240);
  const block: Block = { x: -0.14, y: 0.02, w: 1.2, d: 0.94, z: 5, h: 26 };
  contactShadow(b, -0.14, 0.02, 0.72);
  stairs(b, -0.14, 0.02, 1.36, 1.1, 1, 5);
  const { left, right } = walls(b, block, 4);
  doorOn(b, left, 0.5, 12, 19, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  for (const u of [0.17, 0.83]) windowOn(b, left, u, 0.26, 5, 12, GOTHIC);
  for (const u of [0.28, 0.72]) windowOn(b, right, u, 0.26, 5, 12, GOTHIC);
  templeRoof(b, { ...block, z: 4 }, { over: 0.17, rise: 17, sweep: 0.35, flare: 5 }, 0.76);
  // Obere Stube auf dem Dachfirst.
  const loft: Block = { x: -0.14, y: 0.02, w: 0.68, d: 0.52, z: 41, h: 20 };
  const upper = walls(b, loft, 2);
  for (const u of [0.28, 0.72]) windowOn(b, upper.left, u, 0.24, 4.8, 10, GOTHIC);
  windowOn(b, upper.right, 0.5, 0.24, 4.8, 10, GOTHIC);
  templeRoof(b, loft, { over: 0.2, rise: 27, sweep: 0.5, flare: 6 }, 0.26, '#5a9a45');
  // Laternen in den Ästen.
  for (const [ox, oy] of [[22, -72], [-24, -80]] as const) {
    line(b.ctx, [[tx + ox, ty + oy - 8], [tx + ox, ty + oy]], '#4a2d26', 0.8);
    dab(b.ctx, tx + ox, ty + oy + 2, 2.4, 3, 0, '#7a531c');
    dab(b.ctx, tx + ox, ty + oy + 2, 1.7, 2.3, 0, b.lit ? '#ffe08a' : '#8593a8');
    b.emitters.push({ kind: 'window', x: tx + ox, y: ty + oy + 2, size: 8 });
  }
  shrub(b, 0.7, 0.6, 5.4, SY.leaf, '#fff2c9');
  shrub(b, -0.8, 0.7, 4.8, SY.leaf, '#ffd35c');
  sack(b, 0.74, 0.3);
}

/** Forschungslabor: Gewächshaus aus Glas neben dem Turm mit goldener Ringkugel. */
function laboratory(b: Brush): void {
  kit.ground(b);
  const tower: Block = { x: -0.46, y: -0.4, w: 0.66, d: 0.66, z: 5, h: 56 };
  contactShadow(b, -0.46, -0.4, 0.5);
  stairs(b, -0.46, -0.4, 0.8, 0.8, 1, 5);
  const { left, right } = walls(b, tower, 2);
  doorOn(b, left, 0.5, 10, 18, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  windowOn(b, left, 0.5, 0.54, 6, 15, GOTHIC);
  windowOn(b, right, 0.5, 0.54, 6, 15, GOTHIC);
  templeRoof(b, tower, { over: 0.17, rise: 13, sweep: 0.2, flare: 5 }, 0, '#3f8f7c');
  const [ax, ay] = project([-0.46, -0.4, 96]);
  dab(b.ctx, ax, ay + 24, 8, 4, 0, SY.gold);
  armillary(b, ax, ay, 13);
  telescope(b, 0.8, -0.56);
  // Gläsernes Haus mit goldenen Sprossen, darin wachsen Heilkräuter.
  const glass: Block = { x: 0.36, y: 0.06, w: 0.92, d: 0.78, z: 6, h: 22 };
  contactShadow(b, 0.36, 0.06, 0.56);
  stairs(b, 0.36, 0.06, 1.02, 0.88, 1, 6);
  const { front, gable, back } = gableRoof(glass, { over: 0.02, rise: 22, sweep: -0.3, flare: 0 });
  const pane = b.lit ? '#a9dccb' : '#7f9aa4';
  const options = { ...PLAIN, rng: b.rng } as const;
  paintSurface(b.ctx, back, { ...options, color: pane });
  for (const wall of [rightWall(glass), leftWall(glass), gable, front]) paintSurface(b.ctx, wall, { ...options, color: pane });
  for (const [u, v, r] of [[0.2, 0.3, 8], [0.45, 0.26, 7], [0.76, 0.34, 9]] as const) {
    const [px, py] = project(leftWall(glass)(u, v));
    foliage(b, px, py, r, r * 0.8, '#58a85a', 26, 2);
  }
  for (const [u, v] of [[0.24, 0.3], [0.7, 0.36]] as const) { const [px, py] = project(rightWall(glass)(u, v)); foliage(b, px, py, 7, 6, '#4b9455', 24, 2); }
  for (const wall of [rightWall(glass), leftWall(glass), front]) {
    for (let i = 0; i <= 5; i += 1) line(b.ctx, [project(wall(i / 5, 0)), project(wall(i / 5, 1))], i % 5 ? '#d9b24a' : '#8a5f1c', i % 5 ? 1.1 : 2);
    for (const v of [0, 0.5, 1]) line(b.ctx, [project(wall(0, v)), project(wall(1, v))], '#d9b24a', 1.3);
  }
  line(b.ctx, [project(gable(0.02, 0)), project(gable(0.5, 1)), project(gable(0.98, 0))], '#d9b24a', 1.8);
  line(b.ctx, [project(front(0.1, 0.72)), project(front(0.34, 0.24))], 'rgba(255,255,255,0.75)', 3);
  line(b.ctx, [project(front(0.18, 0.72)), project(front(0.42, 0.24))], 'rgba(255,255,255,0.5)', 1.4);
  emit(b, 'window', [0.4, 0.45, 18], 26);
  const [px, py] = bench(b, -0.3, 0.7, 0.56, 0.2, 9);
  flask(b, px - 9, py - 3, 5, '#6fd08a');
  flask(b, px + 1, py + 1, 3.8, '#e8b13c', 0.8);
  flask(b, px + 10, py + 5, 4.6, '#c86a9a');
}

/** Kriegertafel: offene Halle auf Balken, lange Festtafel, Schilde und Bratfeuer. */
function tavern(b: Brush): void {
  kit.ground(b);
  const hall: Block = { x: -0.04, y: -0.24, w: 1.5, d: 0.9, z: 5, h: 27 };
  contactShadow(b, -0.04, -0.24, 0.84);
  stairs(b, -0.04, -0.22, 1.7, 1.08, 1, 5);
  paintSurface(b.ctx, leftWall({ ...hall, y: hall.y - 0.45, d: 0 }), { color: SY.wood, style: 'plank', rows: 1, columns: 16, rng: b.rng, shade: () => 0.8 });
  emit(b, 'window', [-0.1, 0, 20], 26);
  for (const x of [-0.74, -0.24, 0.26, 0.66]) beam(b, [[x, 0.18, 5], [x, 0.18, 32]], 4);
  for (const y of [-0.62, -0.2]) beam(b, [[0.68, y, 5], [0.68, y, 32]], 4);
  // Festtafel im Inneren mit Krügen.
  const [hx, hy] = bench(b, -0.06, -0.02, 1.1, 0.2, 15, '#c99258');
  for (const o of [-18, -8, 2, 12]) mug(b, hx + o, hy + o * 0.5 + 1, 0.62);
  const { back, front, gable } = gableRoof(hall, { over: 0.2, rise: 42, sweep: 0.34, flare: 8 });
  const thatch = { color: '#a8643a', style: 'shingle', rows: 11, columns: 20, rng: b.rng, jitter: 0.12, gap: 0.42, accent: { color: '#c98a4b', chance: 0.14 } } as const;
  paintSurface(b.ctx, back, thatch);
  paintSurface(b.ctx, gable, { color: SY.woodLight, style: 'plank', rows: 1, columns: 11, rng: b.rng });
  crest(b, gable, 0.5, 0.42, 1.5, 'mug');
  paintSurface(b.ctx, front, thatch);
  // Gekreuzte Giebelhörner in Gold.
  const roof = (u: number, v: number): Vec3 => front(u, v);
  for (const u of [0, 1]) {
    line(b.ctx, Array.from({ length: 9 }, (_, i) => project(roof(u, i / 8))), '#6e4715', 4);
    line(b.ctx, Array.from({ length: 9 }, (_, i) => project(roof(u, i / 8))), SY.gold, 2.2);
    const [px, py] = project(roof(u, 1));
    for (const side of [-1, 1]) {
      for (const [color, w] of [['#6e4715', 4.6], [SY.gold, 2.8]] as const) {
        b.ctx.strokeStyle = color;
        b.ctx.lineWidth = w;
        b.ctx.beginPath();
        b.ctx.moveTo(px - side * 3, py + 3);
        b.ctx.quadraticCurveTo(px + side * 9, py - 6, px + side * 8, py - 17);
        b.ctx.stroke();
      }
    }
  }
  line(b.ctx, Array.from({ length: 15 }, (_, i) => project(roof(i / 14, 1))), SY.gold, 2.6);
  // Rundschilde an der Traufe.
  [0.16, 0.38, 0.6, 0.82].forEach((u, i) => {
    const [px, py] = project(roof(u, 0.02));
    dab(b.ctx, px, py + 3, 7, 7.4, 0, '#4a2d26');
    dab(b.ctx, px, py + 3, 6, 6.4, 0, i % 2 ? SY.roof : '#c9503c');
    dab(b.ctx, px, py + 3, 3.4, 3.7, 0, '#fff1d8');
    dab(b.ctx, px, py + 3, 1.6, 1.8, 0, SY.gold);
  });
  // Bratfeuer vor der Halle.
  const [fx, fy] = project([-0.36, 0.66, 0]);
  for (const [ox, oy] of [[-8, 1], [-4, 4], [2, 5], [8, 2], [5, -2], [-3, -3]] as const) dab(b.ctx, fx + ox, fy + oy, 3, 2.2, 0, css(jitter('#8d857f', 0.12, b.rng)));
  for (const s of [-1, 1]) line(b.ctx, [[fx + s * 12, fy + 2], [fx + s * 11, fy - 17]], '#5d3828', 2);
  line(b.ctx, [[fx - 13, fy - 16], [fx + 13, fy - 16]], '#4d5464', 1.6);
  dab(b.ctx, fx, fy - 16, 8, 4.4, 0, '#6d2f22');
  dab(b.ctx, fx - 1, fy - 17, 6.4, 3, 0, '#c4683a');
  b.emitters.push({ kind: 'torch', x: fx, y: fy - 2, size: 6 }, { kind: 'smoke', x: fx, y: fy - 22, size: 5 }, { kind: 'notes', x: fx + 30, y: fy - 46, size: 8 });
  barrel(b, 0.62, 0.56, 0, 1.15);
  barrel(b, 0.8, 0.44, 0, 1);
  bench(b, 0.16, 0.78, 0.5, 0.12, 6);
}

/** Wachhaus: wehrhafter Torturm mit Zinnen, Fallgitter und großem Schild. */
function police(b: Brush): void {
  kit.ground(b);
  const crown = (at: Block, h: number): void => {
    box(b, { ...at, w: at.w + 0.14, d: at.d + 0.14, z: at.z + at.h, h: 5 }, SY.stoneDark, 'brick', 1, 8);
    const z = at.z + at.h + 5;
    const teeth: [number, number][] = [];
    for (let i = 0; i < 4; i += 1) {
      const t = -0.5 + (i + 0.5) / 4;
      teeth.push([at.x + t * (at.w + 0.1), at.y - at.d / 2], [at.x - at.w / 2, at.y + t * (at.d + 0.1)], [at.x + at.w / 2 + 0.01, at.y + t * (at.d + 0.1)], [at.x + t * (at.w + 0.1), at.y + at.d / 2 + 0.01]);
    }
    teeth.sort((p, q) => p[0] + p[1] - q[0] - q[1]).forEach(([x, y]) => box(b, { x, y, w: 0.12, d: 0.12, z, h }, SY.stone, 'brick', 2, 1));
  };
  const wing: Block = { x: 0.4, y: 0.12, w: 0.72, d: 0.7, z: 0, h: 22 };
  const keep: Block = { x: -0.32, y: -0.3, w: 0.82, d: 0.82, z: 0, h: 58 };
  contactShadow(b, 0.4, 0.12, 0.5);
  contactShadow(b, -0.32, -0.3, 0.6);
  const main = walls(b, keep, 2);
  windowOn(b, main.left, 0.5, 0.62, 5.6, 15, GOTHIC);
  crest(b, main.right, 0.5, 0.78, 2.1, 'shield');
  crown(keep, 7);
  flagPole(b, keep.x, keep.y, 63, 96, 13);
  // Tor mit Fallgitter.
  onSurface(b.ctx, main.left, 0.5, 0.02, (light) => {
    const { ctx } = b;
    ctx.fillStyle = css(lit(SY.gold, light));
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(-9, -13); ctx.quadraticCurveTo(-8, -20, 0, -24); ctx.quadraticCurveTo(8, -20, 9, -13); ctx.lineTo(9, 0); ctx.fill();
    ctx.fillStyle = b.lit ? '#5a3322' : '#2a2034';
    ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(-7, -12); ctx.quadraticCurveTo(-6, -18, 0, -21); ctx.quadraticCurveTo(6, -18, 7, -12); ctx.lineTo(7, 0); ctx.fill();
    for (const x of [-4.4, 0, 4.4]) line(ctx, [[x, -18 + Math.abs(x)], [x, -5]], '#aab2c2', 1.3);
    for (const y of [-7, -12]) line(ctx, [[-6.6, y], [6.6, y]], '#aab2c2', 1.2);
  });
  const side = walls(b, wing, 3);
  bars(b, side.left, 0.7, 0.34, 9, 11);
  bars(b, side.right, 0.3, 0.34, 9, 11);
  bars(b, side.right, 0.72, 0.34, 9, 11);
  crown(wing, 5);
  hanging(b, main.left, 0.14, 0.94, 6, 24);
  hanging(b, main.left, 0.86, 0.94, 6, 24);
  torch(b, -0.66, 0.6, 16);
  torch(b, 0.02, 0.74, 16);
  shrub(b, 0.84, 0.72, 4.8, SY.leaf);
}

/** Konditorei: Das Dach ist eine dreistöckige Schokotorte mit Kirsche. */
function luxuryFactory(b: Brush): void {
  kit.ground(b);
  const block: Block = { x: -0.12, y: -0.14, w: 1.24, d: 1.08, z: 5, h: 25 };
  contactShadow(b, -0.12, -0.14, 0.74);
  stairs(b, -0.12, -0.14, 1.38, 1.22, 1, 5);
  const { left, right } = walls(b, block, 4);
  doorOn(b, left, 0.24, 11, 18, { frame: SY.gold, fill: '#c9507a', shape: 'gothic' });
  // Schaufenster mit Törtchen.
  onSurface(b.ctx, left, 0.68, 0.16, () => {
    const { ctx } = b;
    ctx.fillStyle = SY.gold;
    ctx.fillRect(-12.6, -14.6, 25, 15.6);
    ctx.fillStyle = b.lit ? '#ffd98a' : '#5b6480';
    ctx.fillRect(-11, -13, 22, 12.6);
    for (const [x, c] of [[-6.6, '#6a3a26'], [0, '#e08aa4'], [6.6, '#6a3a26']] as const) {
      poly(ctx, [[x - 2.6, -4.6], [x + 2.6, -4.6], [x + 1.9, -0.6], [x - 1.9, -0.6]], '#c98a4b');
      dab(ctx, x, -5, 3.1, 2.3, 0, c);
      dab(ctx, x, -7.6, 1.2, 1.2, 0, '#d83f3f');
    }
  });
  emit(b, 'window', [0.1, 0.42, 14], 16);
  for (const u of [0.28, 0.72]) windowOn(b, right, u, 0.24, 5, 13, GOTHIC);
  chimney(b, 0.36, -0.52, 26, 74, SY.stoneDark, 0.09);
  // Tortendach: Boden, Sahneguss und Kirschen je Etage.
  const cx = -0.12;
  const cy = -0.14;
  ([[0.86, 29, 17, '#6a3a26'], [0.6, 46, 16, '#8a4c30'], [0.36, 62, 14, '#6a3a26']] as const).forEach(([r, z, h, color], tier) => {
    disc(b, cx, cy, r, z, h, color, 0);
    const [px, py] = project([cx, cy, z + h]);
    const drip = tier % 2 ? '#f6b9c6' : '#fff3df';
    const n = Math.round(r * 24);
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 1.1 - Math.PI * 0.05;
      const len = 3 + ((i * 7) % 5) * 1.3;
      const x = px + Math.cos(a) * r * 44.6;
      const y = py + Math.sin(a) * r * 22.4;
      line(b.ctx, [[x, y - 1], [x, y + len]], css(lit(drip, 0.72 - Math.cos(a) * -0.02 - (Math.cos(a) > 0 ? Math.cos(a) * 0.24 : 0))), 4.6);
    }
    dab(b.ctx, px, py - 0.6, r * 45.6, r * 23, 0, css(lit(drip, 0.76)));
    for (let i = 0; i < n * 0.7; i += 1) {
      const a = (i / (n * 0.7)) * Math.PI * 2;
      const x = px + Math.cos(a) * r * 40;
      const y = py - 1.4 + Math.sin(a) * r * 19.6;
      if (i % 3 === 0) { dab(b.ctx, x, y - 2, 3, 2.9, 0, '#8e1f2c'); dab(b.ctx, x - 0.3, y - 2.3, 2.5, 2.4, 0, '#e0414a'); dab(b.ctx, x - 1.1, y - 3.2, 0.8, 0.6, 0, '#fff1f1'); } else dab(b.ctx, x, y - 1, 2.6, 1.9, 0, '#fffaf0');
    }
  });
  const [kx, ky] = project([cx, cy, 78]);
  dab(b.ctx, kx, ky, 10, 5.6, 0, '#fffaf0');
  dab(b.ctx, kx, ky - 8, 8.6, 8.4, 0, '#7e1826');
  dab(b.ctx, kx - 0.6, ky - 8.6, 7.7, 7.5, 0, '#dd3a44');
  dab(b.ctx, kx - 3, ky - 11.6, 2.2, 1.6, -0.5, 'rgba(255,240,240,0.9)');
  b.ctx.strokeStyle = '#4a6b2c';
  b.ctx.lineWidth = 1.8;
  b.ctx.beginPath();
  b.ctx.moveTo(kx, ky - 15);
  b.ctx.quadraticCurveTo(kx + 1, ky - 25, kx + 10, ky - 27);
  b.ctx.stroke();
  signPost(b, 0.5, 0.66, 'cake', 1);
  sack(b, -0.72, 0.62, SY.cocoa);
  sack(b, -0.54, 0.72, '#e2cfa2');
  crate(b, 0.82, 0.24, 0, 0.2);
}

export const sylvarisCity: Partial<Record<BuildingId, (b: Brush) => void>> = {
  largeHouse, laboratory, tavern, police, luxuryFactory,
};
