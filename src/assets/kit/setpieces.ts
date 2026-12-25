import type { Brush } from './brush';
import { emit } from './brush';
import { css, jitter, lit, mix } from './color';
import type { Shape } from './iso3d';
import { paintSurface, project } from './iso3d';
import { box, contactShadow, crate } from './props';
import { revolve } from './shapes';
import { dab, line, poly } from './surface';

/** Marktstand mit gestreiftem Tuchdach. */
export function stall(b: Brush, x: number, y: number, color: string, goods: readonly string[]): void {
  contactShadow(b, x, y, 0.28, 0.45);
  const w = 0.62;
  const d = 0.4;
  for (const [sx, sy] of [[-1, -1], [1, -1]] as const) post(b, x + (sx * w) / 2, y + (sy * d) / 2, 25);
  box(b, { x, y: y + 0.02, w: w * 0.94, d: d * 0.7, z: 0, h: 9 }, '#b07a49', 'plank', 1, 6);
  for (let i = 0; i < 16; i += 1) {
    const [px, py] = project([x + (b.rng() - 0.5) * w * 0.8, y + (b.rng() - 0.4) * d * 0.5, 10]);
    const tone = goods[i % goods.length] ?? '#e08a3c';
    dab(b.ctx, px, py, 2.3, 2, 0, css(mix(tone, '#2b1730', 0.4)));
    dab(b.ctx, px - 0.3, py - 0.4, 1.9, 1.6, 0, css(jitter(tone, 0.12, b.rng)));
    dab(b.ctx, px - 0.8, py - 0.9, 0.6, 0.4, 0, 'rgba(255,250,225,0.7)');
  }
  for (const [sx, sy] of [[-1, 1], [1, 1]] as const) post(b, x + (sx * w) / 2, y + (sy * d) / 2, 19);
  const stripes = 7;
  for (let i = 0; i < stripes; i += 1) {
    const at = (t: number, v: number): readonly [number, number] => {
      const [px, py] = project([x - w * 0.58 + w * 1.16 * t, y - d * 0.62 + d * 1.36 * v, 28 - v * 10 - Math.sin(v * Math.PI) * 1.6]);
      return [px, py];
    };
    const t0 = i / stripes;
    const t1 = (i + 1) / stripes;
    const tone = i % 2 ? '#fff1d8' : color;
    const [, top] = at(t0, 0);
    const [, low] = at(t1, 1);
    const fill = b.ctx.createLinearGradient(0, top, 0, low);
    fill.addColorStop(0, css(lit(tone, 0.84)));
    fill.addColorStop(1, css(lit(tone, 0.56)));
    poly(b.ctx, [at(t0, 0), at(t1, 0), at(t1, 0.5), at(t1, 1), at(t0, 1), at(t0, 0.5)], fill);
    const [ax, ay] = at(t0, 1);
    const [bx, by] = at(t1, 1);
    b.ctx.beginPath();
    b.ctx.moveTo(ax, ay);
    b.ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 7, bx, by);
    b.ctx.fillStyle = css(lit(tone, 0.44));
    b.ctx.fill();
  }
}

function post(b: Brush, x: number, y: number, h: number): void {
  const [px, py] = project([x, y, 0]);
  line(b.ctx, [[px, py], [px, py - h]], '#54332a', 2.2);
  line(b.ctx, [[px - 0.4, py], [px - 0.4, py - h]], '#b98350', 1);
}

export function hay(b: Brush, x: number, y: number, s = 1): void {
  contactShadow(b, x, y, 0.18 * s, 0.4);
  paintSurface(b.ctx, revolve(x, y, [[0.19 * s, 0], [0.18 * s, 6 * s], [0.1 * s, 12 * s], [0.01, 14 * s]], true), {
    color: '#e0b650', style: 'thatch', rows: 7, columns: 26, rng: b.rng, jitter: 0.2, gap: 0.25,
  });
}

export function trainingDummy(b: Brush, x: number, y: number): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ctx, px + 2, py + 0.5, 5, 2, 0, 'rgba(36,24,48,0.4)');
  line(b.ctx, [[px, py], [px, py - 12]], '#54332a', 2.4);
  line(b.ctx, [[px - 7.5, py - 16.5], [px + 7.5, py - 18]], '#8a5736', 2.2);
  dab(b.ctx, px, py - 15, 4.4, 6.2, 0, '#8d6630');
  dab(b.ctx, px - 0.6, py - 15.6, 3.6, 5.2, 0, '#dcb25c');
  for (const r of [2.9, 1.5]) dab(b.ctx, px - 0.3, py - 15, r, r * 1.1, 0, r > 2 ? '#fff1d8' : '#cf4a3a');
  dab(b.ctx, px, py - 24, 3.2, 3.5, 0, '#c99a4c');
  dab(b.ctx, px - 0.6, py - 24.7, 2.3, 2.4, 0, '#ecc876');
}

export function weaponRack(b: Brush, x: number, y: number): void {
  const [x0, y0] = project([x - 0.24, y, 0]);
  const [x1, y1] = project([x + 0.24, y, 0]);
  for (const [px, py] of [[x0, y0], [x1, y1]] as const) line(b.ctx, [[px, py], [px, py - 15]], '#6b4630', 2.2);
  for (const z of [6, 13]) line(b.ctx, [[x0, y0 - z], [x1, y1 - z]], '#a06f45', 1.8);
  for (let i = 0; i < 4; i += 1) {
    const t = 0.14 + i * 0.24;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    line(b.ctx, [[px + 1, py], [px - 1, py - 22]], '#6f4a34', 1.3);
    if (i % 2) poly(b.ctx, [[px - 2.8, py - 21], [px - 1, py - 28], [px + 0.8, py - 21]], '#dfe6ee');
    else dab(b.ctx, px - 1, py - 20, 3.4, 2.6, 0.2, '#b9c2d0');
  }
}

export function anvilForge(b: Brush, x: number, y: number): void {
  contactShadow(b, x, y, 0.28, 0.45);
  paintSurface(b.ctx, revolve(x, y, [[0.24, 0], [0.22, 8], [0.25, 11]]), { color: '#8b8390', style: 'brick', rows: 3, columns: 9, rng: b.rng, gap: 0.6 });
  const [px, py] = project([x, y, 11]);
  const fire = b.ctx.createRadialGradient(px, py, 0, px, py, 11);
  fire.addColorStop(0, '#fff3b0');
  fire.addColorStop(0.4, '#ff9d2e');
  fire.addColorStop(1, '#7d2c18');
  b.ctx.fillStyle = fire;
  b.ctx.beginPath();
  b.ctx.ellipse(px, py, 9.6, 4.8, 0, 0, Math.PI * 2);
  b.ctx.fill();
  emit(b, 'torch', [x, y, 12], 6);
  emit(b, 'smoke', [x, y, 20], 5);
  const [ax, ay] = project([x + 0.36, y + 0.26, 0]);
  dab(b.ctx, ax, ay - 2, 5, 4, 0, '#7a4c33');
  poly(b.ctx, [[ax - 8, ay - 11], [ax + 6, ay - 11], [ax + 5, ay - 7.4], [ax + 2.4, ay - 6.4], [ax + 3, ay - 3.6], [ax - 3, ay - 3.6], [ax - 2.4, ay - 6.6]], '#59606e');
  line(b.ctx, [[ax - 7, ay - 10.8], [ax + 5.6, ay - 10.8]], '#cfd6e0', 1.2);
}

export function coinHeap(b: Brush, x: number, y: number): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ctx, px + 1.5, py + 1, 10, 4, 0, 'rgba(36,24,48,0.4)');
  for (let i = 0; i < 44; i += 1) {
    const h = b.rng();
    const spread = (1 - h) * 9;
    const cx = px + (b.rng() * 2 - 1) * spread;
    const cy = py - h * 9 + (b.rng() - 0.5) * 3 * (1 - h);
    dab(b.ctx, cx, cy + 0.6, 2.2, 1.2, 0, '#9c5f1c');
    dab(b.ctx, cx, cy, 2.1, 1.1, 0, css(jitter('#f6c142', 0.1, b.rng)));
    dab(b.ctx, cx - 0.5, cy - 0.3, 0.9, 0.4, 0, '#fff1b4');
  }
}

/** Schwebende, leuchtende Kugel für Magier- und Forschungsbauten. */
export function orb(b: Brush, x: number, y: number, z: number, r: number, color: string): void {
  const [px, py] = project([x, y, z]);
  const { ctx } = b;
  const ball = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, 0, px, py, r);
  ball.addColorStop(0, '#ffffff');
  ball.addColorStop(0.35, css(mix(color, '#ffffff', 0.4)));
  ball.addColorStop(1, css(mix(color, '#24103c', 0.35)));
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.fill();
  b.emitters.push({ kind: 'window', x: px, y: py, size: r * 3.2 });
}

/** Fernrohr auf einem Dreibein. */
export function telescope(b: Brush, x: number, y: number): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ctx, px + 2, py + 1, 7, 2.6, 0, 'rgba(36,24,48,0.4)');
  for (const ox of [-5, 1, 6]) line(b.ctx, [[px + ox, py + (ox === 1 ? 2 : 0)], [px, py - 13]], '#7a4c33', 1.7);
  line(b.ctx, [[px - 8, py - 9], [px + 9, py - 22]], '#6d4420', 6);
  line(b.ctx, [[px - 8.4, py - 9.8], [px + 8.6, py - 22.8]], '#e3ae49', 3.6);
  line(b.ctx, [[px + 5, py - 19.4], [px + 10, py - 23]], '#7f4d22', 7.4);
  dab(b.ctx, px + 10.6, py - 23.4, 2.6, 3.8, 0.7, '#a9dcf0');
}

/** Zirkus- oder Theaterzelt mit Streifen. */
export function tent(b: Brush, x: number, y: number, r: number, h: number, rise: number, colors: readonly [string, string]): Shape {
  contactShadow(b, x, y, r);
  const paint = (shape: Shape, light: number): void => {
    const n = 18;
    for (let i = 0; i < n; i += 1) {
      const slice: Shape = (u, v) => shape((i + u) / n, v);
      paintSurface(b.ctx, slice, { color: colors[i % 2 ? 1 : 0], style: 'plain', rows: 1, columns: 1, rng: b.rng, shade: () => light });
    }
  };
  paint(revolve(x, y, [[r * 0.94, 0], [r * 0.94, h]]), 0.82);
  const cap = revolve(x, y, [[r * 1.06, h - 3], [r * 0.82, h + rise * 0.24], [r * 0.46, h + rise * 0.52], [r * 0.18, h + rise * 0.82], [0.01, h + rise]]);
  paint(cap, 1);
  for (let i = 0; i <= 22; i += 1) {
    const [px, py] = project(cap(i / 22, 0));
    dab(b.ctx, px, py + 1.2, 2.5, 3, 0, colors[i % 2 ? 0 : 1]);
  }
  return cap;
}

/** Felshügel mit Stolleneingang, Schienen und Lore. */
export function mineHill(b: Brush, rock: string): void {
  contactShadow(b, -0.1, -0.1, 0.86, 0.5);
  const lumps = [[-0.34, -0.4, 0.5, 40], [0.36, -0.42, 0.42, 30], [-0.46, 0.14, 0.38, 26], [0, -0.08, 0.56, 47]] as const;
  for (const [x, y, r, h] of lumps) {
    const wobble = Array.from({ length: 24 }, () => 0.86 + b.rng() * 0.28);
    const base = revolve(x, y, [[r, 0], [r * 0.96, h * 0.34], [r * 0.7, h * 0.7], [r * 0.34, h * 0.94], [0.01, h]], true);
    const rough: Shape = (u, v) => {
      const [sx, sy, sz] = base(u, v);
      const k = wobble[Math.floor(u * 9 + Math.floor(v * 4) * 5) % 24] ?? 1;
      return [x + (sx - x) * k, y + (sy - y) * k, sz * (0.9 + k * 0.1)];
    };
    paintSurface(b.ctx, rough, { color: rock, style: 'brick', rows: 5, columns: 10, rng: b.rng, jitter: 0.12, gap: 0.5 });
  }
  const [px, py] = project([0.2, 0.42, 0]);
  const { ctx } = b;
  poly(ctx, [[px - 13, py + 2], [px - 11, py - 21], [px + 11, py - 21], [px + 13, py + 2]], '#24161f');
  for (const side of [-1, 1]) {
    line(ctx, [[px + side * 13, py + 2], [px + side * 11.4, py - 22]], '#54332a', 4.4);
    line(ctx, [[px + side * 13 - 0.8, py + 2], [px + side * 11.4 - 0.8, py - 22]], '#b98350', 2);
  }
  line(ctx, [[px - 15, py - 22], [px + 15, py - 22]], '#54332a', 5);
  line(ctx, [[px - 15, py - 23], [px + 15, py - 23]], '#c89458', 2.2);
  emit(b, 'window', [0.2, 0.42, 14], 12);
  for (let i = 0; i < 6; i += 1) line(ctx, [[px - 7 + i * 2, py + 2 + i * 3], [px + 4 + i * 2, py + i * 3 + 1]], '#6b4630', 1.8);
  for (const o of [-5, 3]) line(ctx, [[px + o, py + 1], [px + o + 11, py + 17]], '#8b93a3', 1.2);
  crate(b, 0.5, 0.64, 3, 0.2);
  const [cx, cy] = project([0.5, 0.64, 12]);
  for (const [ox, oy] of [[-4, 0], [0, -2], [4, 0], [0, 2]] as const) dab(ctx, cx + ox, cy + oy, 3, 2.3, 0.3, css(jitter('#8c93a8', 0.2, b.rng)));
}
