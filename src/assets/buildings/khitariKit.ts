import type { BodySpec, Brush, NationKit } from '../kit/brush';
import { emit } from '../kit/brush';
import { css, lit, mix } from '../kit/color';
import type { Shape } from '../kit/iso3d';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { contactShadow, groundPatch } from '../kit/props';
import type { Profile } from '../kit/shapes';
import { facing, revolve } from '../kit/shapes';
import { dab } from '../kit/surface';

export const KH = {
  comb: '#e0a03a', combLight: '#f3c667', chitin: '#6b4024', chitinDark: '#4a2a22', shell: '#a8622c',
  cream: '#f0d9a6', amber: '#ffb52e', moss: '#7f8f3a', resin: '#c9701f', violet: '#6d4a78',
} as const;

/** Leuchtende Wabenöffnung. */
export function combWindow(b: Brush, shape: Shape, u: number, v: number, r: number): void {
  onSurface(b.ctx, shape, u, v, () => {
    const { ctx } = b;
    const hex = (radius: number): void => {
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) ctx.lineTo(Math.sin((i / 3) * Math.PI) * radius, Math.cos((i / 3) * Math.PI) * radius);
      ctx.closePath();
    };
    hex(r * 1.32);
    ctx.fillStyle = KH.chitinDark;
    ctx.fill();
    hex(r * 1.12);
    ctx.fillStyle = css(lit(KH.shell, 0.72));
    ctx.fill();
    hex(r * 0.92);
    const glow = ctx.createRadialGradient(0, r * 0.2, 0, 0, 0, r);
    glow.addColorStop(0, b.lit ? '#fff3b8' : '#8a7a78');
    glow.addColorStop(0.55, b.lit ? KH.amber : '#5b4a56');
    glow.addColorStop(1, b.lit ? '#c4601a' : '#33222f');
    ctx.fillStyle = glow;
    ctx.fill();
  });
  emit(b, 'window', shape(u, v), r * 2.3);
}

/** Gebogenes Horn aus Chitin zwischen zwei Bildpunkten. */
export function horn(b: Brush, x0: number, y0: number, x1: number, y1: number, bend: number, width: number): void {
  const { ctx } = b;
  const mx = (x0 + x1) / 2 + bend;
  const my = (y0 + y1) / 2;
  const angle = Math.atan2(my - y0, mx - x0) + Math.PI / 2;
  const dx = Math.cos(angle) * width;
  const dy = Math.sin(angle) * width;
  const shape = (k: number): void => {
    ctx.beginPath();
    ctx.moveTo(x0 - dx * k, y0 - dy * k);
    ctx.quadraticCurveTo(mx - dx * 0.8 * k, my - dy * 0.8 * k, x1, y1);
    ctx.quadraticCurveTo(mx + dx * 0.8 * k, my + dy * 0.8 * k, x0 + dx * k, y0 + dy * k);
    ctx.closePath();
  };
  shape(1);
  ctx.fillStyle = KH.chitinDark;
  ctx.fill();
  const fill = ctx.createLinearGradient(x0 - width, y0, x0 + width, y0);
  fill.addColorStop(0, '#d99b58');
  fill.addColorStop(0.5, KH.shell);
  fill.addColorStop(1, KH.chitinDark);
  shape(0.72);
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Dunkle Panzerrippen, die eine Kuppel vom Boden bis zur Spitze umgreifen. */
export function ribs(b: Brush, shape: Shape, count: number, width: number): void {
  for (let i = 0; i < count; i += 1) {
    const u = 0.06 + (i / (count - 1)) * 0.88;
    const points = Array.from({ length: 15 }, (_, k) => project(shape(u, k / 14)));
    const { ctx } = b;
    const stroke = (color: string, scale: number, ox: number): void => {
      for (let k = 0; k < points.length - 1; k += 1) {
        const p = points[k];
        const q = points[k + 1];
        if (!p || !q) continue;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(0.5, width * scale * (1 - k / 17));
        ctx.beginPath();
        ctx.moveTo(p[0] + ox, p[1]);
        ctx.lineTo(q[0] + ox, q[1]);
        ctx.stroke();
      }
    };
    stroke(KH.chitinDark, 1, 0);
    stroke(css(lit(KH.shell, 0.86 - u * 0.42)), 0.58, -width * 0.12);
  }
}

export function hive(b: Brush, x: number, y: number, profile: Profile, color: string, cell = 5.4): Shape {
  const shape = revolve(x, y, profile, true);
  const widest = Math.max(...profile.map(([r]) => r));
  const rise = (profile[profile.length - 1]?.[1] ?? 0) - (profile[0]?.[1] ?? 0);
  paintSurface(b.ctx, shape, {
    color, style: 'hex', rows: Math.max(4, Math.round((rise + widest * 16) / cell)), columns: Math.max(9, Math.round((widest * 45 * 4.9) / (cell * 1.45))),
    rng: b.rng, jitter: 0.12, gap: 0.7, accent: { color: KH.combLight, chance: 0.16 },
    shade: (_u, v) => 0.84 + Math.min(0.18, v * 0.6),
  });
  return shape;
}

export const dome = (r: number, z: number, height: number): Profile => [
  [r * 0.96, z], [r * 1.05, z + height * 0.2], [r * 0.99, z + height * 0.46], [r * 0.79, z + height * 0.7], [r * 0.45, z + height * 0.91], [0.01, z + height],
];

/** Runder Tunneleingang, der aus der Kuppel nach vorn ragt. */
export function burrow(b: Brush, x: number, y: number, r: number, h: number): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  const w = r * 45;
  const arch = (k: number, lift: number): void => {
    ctx.beginPath();
    ctx.moveTo(px - w * k, py + w * 0.18 * k);
    ctx.bezierCurveTo(px - w * 1.14 * k, py - h * 1.24 * k - lift, px + w * 1.14 * k, py - h * 1.24 * k - lift, px + w * k, py + w * 0.18 * k);
    ctx.quadraticCurveTo(px, py + w * 0.62 * k, px - w * k, py + w * 0.18 * k);
    ctx.closePath();
  };
  arch(1.34, 1);
  ctx.fillStyle = KH.chitinDark;
  ctx.fill();
  const shell = ctx.createLinearGradient(px - w * 1.3, py - h, px + w * 1.3, py);
  shell.addColorStop(0, '#dca35d');
  shell.addColorStop(0.45, KH.shell);
  shell.addColorStop(1, KH.chitin);
  arch(1.22, 0.5);
  ctx.fillStyle = shell;
  ctx.fill();
  arch(0.92, 0);
  const inside = ctx.createLinearGradient(0, py - h, 0, py + w * 0.4);
  inside.addColorStop(0, '#2c161c');
  inside.addColorStop(0.6, b.lit ? '#8a4318' : '#3c2430');
  inside.addColorStop(1, b.lit ? '#ffb947' : '#6b5458');
  ctx.fillStyle = inside;
  ctx.fill();
  for (const side of [-1, 1]) horn(b, px + side * w * 1.2, py + w * 0.16, px + side * w * 0.62, py - h * 1.28, side * w * 0.72, 2);
  emit(b, 'window', [x, y, h * 0.3], w * 1.5);
}

function house(b: Brush, { x, y, r, h, rise, roof = KH.comb, door = true, windows = 2, chimney = false }: BodySpec): void {
  contactShadow(b, x, y, r);
  const height = (h + rise) * 0.92;
  const shape = hive(b, x, y, dome(r, 0, height), roof);
  ribs(b, shape, 6, 3.4);
  const spots = door ? [0.62, -0.95, 0.98, 0.1] : [-0.35, 0.45, -0.95, 0.95];
  spots.slice(0, windows).forEach((side, i) => combWindow(b, shape, 0.5 + (facing(side) - facing(0)) * 0.62, 0.3 + (i % 2) * 0.14, 4.4));
  const [tx, ty] = project([x, y, height]);
  for (const side of [-1, 1]) horn(b, tx + side * 2, ty + 2, tx + side * 6.5, ty - 11, side * 6, 1.8);
  dab(b.ctx, tx, ty, 3.6, 2.4, 0, KH.chitinDark);
  dab(b.ctx, tx - 0.4, ty - 0.6, 2.4, 1.4, 0, KH.amber);
  if (chimney) emit(b, 'smoke', [x, y, height + 2], 5);
  if (door) burrow(b, x - r * 0.24, y + r * 0.98, Math.min(0.24, 0.1 + r * 0.17), Math.min(20, 10 + r * 11));
}

function tower(b: Brush, { x, y, r, h, rise, roof = KH.comb, door = true, windows = 2 }: BodySpec): void {
  contactShadow(b, x, y, r * 1.1);
  const stem = hive(b, x, y, [[r * 1.25, 0], [r * 0.9, h * 0.22], [r * 0.72, h * 0.55], [r * 0.86, h * 0.9], [r * 0.9, h]], mix2(roof), 4.8);
  ribs(b, stem, 5, 2.8);
  const bulb = hive(b, x, y, [[r * 0.8, h - 3], [r * 1.22, h + rise * 0.3], [r * 1.08, h + rise * 0.62], [r * 0.6, h + rise * 0.9], [0.01, h + rise]], roof, 4.8);
  ribs(b, bulb, 5, 2.4);
  for (let i = 0; i < windows; i += 1) combWindow(b, i ? stem : bulb, 0.42 + i * 0.1, 0.42, 3.8);
  const [tx, ty] = project([x, y, h + rise]);
  for (const side of [-1, 1]) horn(b, tx + side, ty + 2, tx + side * 6, ty - 12, side * 7, 1.6);
  if (door) burrow(b, x - r * 0.1, y + r * 1.08, 0.12, 12);
}

const mix2 = (color: string): string => {
  const [red, green, blue] = mix(color, KH.shell, 0.5);
  return `#${[red, green, blue].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
};

function pavilion(b: Brush, { x, y, r, h, rise, roof = KH.comb }: BodySpec): void {
  contactShadow(b, x, y, r, 0.4);
  const top = project([x, y, h]);
  for (let i = 0; i < 6; i += 1) {
    const a = Math.PI * 1.25 + (i / 6) * Math.PI * 2 + 0.3;
    const foot = project([x + Math.cos(a) * r * 1.02, y + Math.sin(a) * r * 1.02, 0]);
    horn(b, foot[0], foot[1], foot[0] + (top[0] - foot[0]) * 0.3, foot[1] - h - 4, (foot[0] - top[0]) * 0.24, 2.2);
  }
  const cap = hive(b, x, y, dome(r * 1.02, h, rise), roof, 5);
  ribs(b, cap, 5, 2.6);
}

function fence(b: Brush, reach: number, back: boolean): void {
  const sides = back
    ? [[-reach, reach, -reach, -reach], [-reach, -reach, reach, -reach]] as const
    : [[-reach, reach, reach, reach], [reach, reach, reach, -reach]] as const;
  for (const [x0, y0, x1, y1] of sides) {
    const count = Math.round(reach * 7);
    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      if (!back && y0 === y1 && t > 0.36 && t < 0.64) continue;
      const [px, py] = project([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0]);
      const lean = (b.rng() - 0.5) * 2 + (y0 === y1 ? 3 : -3) * (back ? -1 : 1);
      dab(b.ctx, px, py, 3.4, 1.8, 0, css(mix(KH.chitinDark, '#8d6a44', 0.4)));
      horn(b, px, py, px + lean, py - 10 - b.rng() * 3, lean * 0.8 - 1, 1.9);
    }
  }
}

export const khitariKit: NationKit = {
  ground: (b) => {
    groundPatch(b, '#a87840', '#d9ac62', 0.26);
    emit(b, 'glow', [0, b.size * 0.4, 4], b.size * 9);
  },
  house, tower, pavilion, fence,
};
