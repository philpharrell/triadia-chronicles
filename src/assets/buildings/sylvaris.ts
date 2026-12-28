import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, jitter, lit, mix } from '../kit/color';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { box, contactShadow, crate, doorOn, flagPole, hanging, logPile, sack, shrub, torch, windowOn } from '../kit/props';
import { leftWall, revolve, rightWall, topFace } from '../kit/shapes';
import { dab, line } from '../kit/surface';
import { sylvarisCity } from './sylvarisCity';
import { sylvarisCulture } from './sylvarisCulture';
import { sylvarisTrade } from './sylvarisTrade';
import { column, SY, spire, stairs, sylvarisKit as kit, templeRoof, walls } from './sylvarisKit';
import { plotBrushes } from './plots';

function townHall(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, 0, 1.15, 0.5);
  stairs(b, 0, 0, 2.62, 2.5, 3, 13);
  const block = { x: -0.04, y: -0.06, w: 1.62, d: 1.44, z: 13, h: 32 };
  const { left, right } = walls(b, block, 4);
  doorOn(b, left, 0.5, 15, 25, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  for (const u of [0.2, 0.5, 0.8]) windowOn(b, right, u, 0.24, 5.6, 17, { frame: SY.gold, shape: 'gothic' });
  hanging(b, left, 0.24, 0.9, 7.5, 22);
  hanging(b, left, 0.76, 0.9, 7.5, 22);
  for (const y of [-0.82, -0.28, 0.3]) column(b, 1.0, y, 13, 31, 0.055);
  for (const x of [-0.98, -0.5, 0.42, 0.92]) column(b, x, 0.88, 13, 31, 0.055);
  templeRoof(b, { x: 0, y: 0, w: 2.02, d: 1.84, z: 12, h: 32 }, { over: 0.16, rise: 25, sweep: 0.45, flare: 8 }, 0.9);
  // Aufgesetztes zweites Geschoss.
  const upper = { x: 0, y: -0.02, w: 0.82, d: 0.7, z: 60, h: 21 };
  const top = walls(b, upper, 3);
  for (const u of [0.3, 0.7]) windowOn(b, top.left, u, 0.24, 4.4, 11, { frame: SY.gold, shape: 'gothic' });
  windowOn(b, top.right, 0.5, 0.24, 4.4, 11, { frame: SY.gold, shape: 'gothic' });
  templeRoof(b, upper, { over: 0.24, rise: 32, sweep: 0.55, flare: 8 }, 0, SY.roofDeep);
  flagPole(b, 0, -0.02, 122, 144, 15);
  torch(b, 0.36, 1.32, 14);
  torch(b, -0.46, 1.32, 14);
  shrub(b, 1.3, -0.95, 6.5, SY.leaf, '#fff2c9');
  shrub(b, 1.32, 1.1, 6, SY.leaf, '#ffe07a');
  shrub(b, -1.28, 1.2, 6, SY.leaf, '#fff2c9');
}

function smallHouse(b: Brush): void {
  kit.ground(b);
  kit.house(b, { x: -0.08, y: -0.12, r: 0.56, h: 25, rise: 31, chimney: true, windows: 3 });
  // Kleine Laube mit Kletterpflanzen.
  for (const x of [0.14, 0.62]) {
    const [px, py] = project([x, 0.72, 0]);
    line(b.ctx, [[px, py], [px, py - 19]], SY.wood, 2.1);
    line(b.ctx, [[px - 0.5, py], [px - 0.5, py - 19]], '#c08a55', 0.9);
  }
  const [ax, ay] = project([0.06, 0.72, 19]);
  const [cx, cy] = project([0.7, 0.72, 19]);
  line(b.ctx, [[ax, ay], [cx, cy]], SY.woodLight, 2.2);
  for (let i = 0; i < 46; i += 1) {
    const t = b.rng();
    dab(b.ctx, ax + (cx - ax) * t, ay + (cy - ay) * t + b.rng() * 6 - 3, 1.7, 1.1, b.rng() * 3, css(lit(jitter(SY.leaf, 0.15, b.rng), 0.45 + b.rng() * 0.4)));
  }
  for (let i = 0; i < 8; i += 1) dab(b.ctx, ax + (cx - ax) * b.rng(), ay + (cy - ay) * b.rng() + 1, 1, 1, 0, '#fff3cf');
  shrub(b, -0.74, 0.5, 5, SY.leaf, '#ffd35c');
  shrub(b, 0.8, -0.2, 5, SY.leaf);
  sack(b, 0.72, 0.32);
}

function school(b: Brush): void {
  kit.ground(b);
  contactShadow(b, -0.1, -0.2, 0.82, 0.45);
  stairs(b, -0.08, -0.14, 1.62, 1.18, 2, 7);
  const block = { x: -0.16, y: -0.26, w: 1.22, d: 0.66, z: 7, h: 27 };
  const { left, right } = walls(b, block, 4);
  for (const u of [0.14, 0.86]) windowOn(b, left, u, 0.24, 5, 13, { frame: SY.gold, shape: 'gothic' });
  doorOn(b, left, 0.5, 11, 19, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  windowOn(b, right, 0.5, 0.24, 5, 13, { frame: SY.gold, shape: 'gothic' });
  for (const x of [-0.8, -0.38, 0.06, 0.48]) column(b, x, 0.26, 7, 26, 0.045);
  templeRoof(b, { x: -0.14, y: -0.14, w: 1.42, d: 0.92, z: 6, h: 27 }, { over: 0.12, rise: 26, sweep: 0.5, flare: 6 }, 0.74, '#3f8f7c');
  // Goldenes aufgeschlagenes Buch auf einem Sockel.
  column(b, 0.34, 0.76, 0, 12, 0.07);
  const [px, py] = project([0.34, 0.76, 15]);
  for (const side of [-1, 1]) {
    b.ctx.fillStyle = side < 0 ? '#fffaf0' : '#e7d9ba';
    b.ctx.beginPath();
    b.ctx.moveTo(px, py + 1.5);
    b.ctx.quadraticCurveTo(px + side * 4, py - 3, px + side * 9, py - 1.6);
    b.ctx.lineTo(px + side * 9, py - 8.6);
    b.ctx.quadraticCurveTo(px + side * 4, py - 10, px, py - 6);
    b.ctx.fill();
    for (const o of [-2.6, -4.8]) line(b.ctx, [[px + side * 2, py + o], [px + side * 7, py + o - 1.6]], '#a58d62', 0.7);
  }
  line(b.ctx, [[px, py + 2], [px, py - 6]], SY.gold, 1.2);
  for (const [x, y] of [[-0.42, 0.72], [-0.1, 0.78]] as const) box(b, { x, y, w: 0.22, d: 0.12, z: 0, h: 5 }, '#c9b48c', 'brick', 1, 2);
  shrub(b, 0.78, 0.2, 5, SY.leaf, '#fff2c9');
  shrub(b, -0.82, 0.62, 4.6, SY.leaf);
}

function warehouse(b: Brush): void {
  kit.ground(b);
  contactShadow(b, -0.05, -0.12, 0.86, 0.5);
  const block = { x: -0.06, y: -0.14, w: 1.42, d: 1.02, z: 3, h: 27 };
  box(b, { x: -0.06, y: -0.14, w: 1.54, d: 1.14, z: 0, h: 3 }, SY.stoneDark, 'brick', 1, 10);
  for (const [wall, columns] of [[rightWall(block), 7], [leftWall(block), 10]] as const) {
    paintSurface(b.ctx, wall, { color: SY.woodLight, style: 'plank', rows: 1, columns: columns * 1.6, rng: b.rng, jitter: 0.12, gap: 0.45, shade: (_u, v) => (v > 0.7 ? 0.82 : 1) });
  }
  doorOn(b, leftWall(block), 0.5, 22, 22, { frame: SY.gold, fill: SY.wood, shape: 'arch' });
  for (const u of [0.13, 0.87]) windowOn(b, leftWall(block), u, 0.4, 5, 9, { frame: SY.gold, shape: 'gothic' });
  hanging(b, rightWall(block), 0.5, 0.86, 8, 18);
  templeRoof(b, { ...block, z: 2 }, { over: 0.17, rise: 25, sweep: 0.35, flare: 5 }, 0.9, '#6f9a45');
  crate(b, 0.62, 0.66, 0, 0.24);
  crate(b, 0.84, 0.58, 0, 0.18);
  crate(b, 0.62, 0.66, 9.6, 0.17);
  sack(b, -0.62, 0.72);
  sack(b, -0.44, 0.78, '#cfa876');
  sack(b, -0.6, 0.86, '#e2cfa2');
  logPile(b, 0.86, 0.02, 2);
}

/** Kakaobaum mit bunten Früchten am Stamm. */
export function cocoaTree(b: Brush, x: number, y: number, s: number, fruit = true): void {
  contactShadow(b, x, y, 0.2 * s, 0.4);
  const [px, py] = project([x, y, 0]);
  line(b.ctx, [[px, py], [px + 0.6, py - 15 * s]], '#4a2d26', 3.2 * s);
  line(b.ctx, [[px - 0.6, py], [px, py - 15 * s]], '#94623f', 1.4 * s);
  for (const [ox, oy, r] of [[-6, -17, 7], [6, -17, 7], [0, -23, 8.4]] as const) {
    dab(b.ctx, px + ox * s, py + oy * s, r * s, r * 0.78 * s, 0, css(mix('#2f7a3e', '#1a2044', 0.5)));
  }
  for (let i = 0; i < 120; i += 1) {
    const a = b.rng() * Math.PI * 2;
    const d = Math.sqrt(b.rng());
    const dx = Math.cos(a) * d * 12.5 * s;
    const dy = Math.sin(a) * d * 8.6 * s;
    const light = 0.52 - (dx + dy * 1.7) / (46 * s);
    dab(b.ctx, px + dx, py - 20.5 * s + dy, 2.5 * s, 1.15 * s, 0.7 + b.rng(), css(lit(jitter('#3f9a49', 0.13, b.rng), light + 0.1)));
  }
  if (!fruit) return;
  for (const [ox, oy, color] of [[-3.6, -9, '#e08a2f'], [3.8, -11, '#c4502f'], [-7, -13, '#d8a13a'], [6.6, -8, '#b5482f']] as const) {
    dab(b.ctx, px + ox * s, py + oy * s, 1.9 * s, 3.1 * s, 0.15, css(mix(color, '#2b1730', 0.35)));
    dab(b.ctx, px + ox * s - 0.4, py + oy * s - 0.3, 1.5 * s, 2.6 * s, 0.15, color);
    dab(b.ctx, px + ox * s - 0.8, py + oy * s - 1.1, 0.5 * s, 1 * s, 0.15, 'rgba(255,240,200,0.7)');
  }
}

function plantation(b: Brush): void {
  const { base, crop, front } = plotBrushes(b);
  kit.ground(base);
  kit.fence(base, 1.4, true);
  for (const bx of [-0.95, -0.3, 0.35, 1.0]) {
    for (let i = 0; i < 80; i += 1) {
      const [px, py] = project([bx + (b.rng() - 0.5) * 0.3, (b.rng() - 0.5) * 2.4, 1]);
      dab(base.ctx, px, py, 3.4, 1.8, 0, css(lit(jitter('#7c5138', 0.15, b.rng), 0.5 + b.rng() * 0.22)));
    }
  }
  const items: { depth: number; draw: () => void }[] = [];
  [-0.95, -0.3, 0.35, 1.0].forEach((x, i) => {
    for (let k = 0; k < 4; k += 1) {
      const y = -1.0 + k * 0.62 + (i % 2) * 0.16;
      if (x < 0 && y < -0.3) continue;
      const s = 0.95 + b.rng() * 0.28;
      items.push({ depth: x + y, draw: () => {
        b.crops.push({ x, y, s, variant: b.crops.length % 3 });
        cocoaTree(crop, x, y, s);
      } });
    }
  });
  items.push({ depth: -1.3, draw: () => kit.pavilion(base, { x: -0.72, y: -0.76, r: 0.4, h: 21, rise: 25 }) });
  items.push({ depth: 1.9, draw: () => { sack(front, 0.7, 1.2, SY.cocoa); crate(front, 0.98, 1.2, 0, 0.17); } });
  items.sort((a, z) => a.depth - z.depth).forEach((item) => item.draw());
  kit.fence(front, 1.4, false);
}

function watchtower(b: Brush): void {
  kit.ground(b);
  stairs(b, 0, 0, 0.72, 0.72, 2, 7);
  const shaft = { x: 0, y: 0, w: 0.36, d: 0.36, z: 7, h: 62 };
  const { left, right } = walls(b, shaft, 1);
  doorOn(b, left, 0.5, 7, 14, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  windowOn(b, right, 0.5, 0.36, 4, 9, { frame: SY.gold, shape: 'gothic' });
  windowOn(b, left, 0.5, 0.55, 4, 9, { frame: SY.gold, shape: 'gothic' });
  templeRoof(b, { ...shaft, h: 42 }, { over: 0.13, rise: 8, sweep: 0.2, flare: 3 }, 0, SY.roofDeep);
  paintSurface(b.ctx, rightWall({ ...shaft, z: 55, h: 16 }), { color: SY.stone, style: 'brick', rows: 3, columns: 3, rng: b.rng, gap: 0.3 });
  paintSurface(b.ctx, leftWall({ ...shaft, z: 55, h: 16 }), { color: SY.stone, style: 'brick', rows: 3, columns: 3, rng: b.rng, gap: 0.3 });
  // Aussichtsplattform mit Säulen.
  box(b, { x: 0, y: 0, w: 0.7, d: 0.7, z: 70, h: 4 }, SY.woodLight, 'plank', 1, 6);
  const deck = topFace({ x: 0, y: 0, w: 0.7, d: 0.7, z: 70, h: 4 });
  onSurface(b.ctx, deck, 0.5, 0.5, () => dab(b.ctx, 0, 0, 9, 9, 0, 'rgba(44,28,48,0.35)'));
  for (const [x, y] of [[-0.29, -0.29], [0.29, -0.29], [-0.29, 0.29], [0.29, 0.29]] as const) column(b, x, y, 74, 17, 0.034);
  const rail = [[-0.31, 0.31, 81], [0.31, 0.31, 81], [0.31, -0.31, 81]] as const;
  line(b.ctx, rail.map(project), SY.wood, 2);
  line(b.ctx, rail.map(([x, y, z]) => project([x, y, z + 0.5])), SY.gold, 0.9);
  templeRoof(b, { x: 0, y: 0, w: 0.62, d: 0.62, z: 73, h: 18 }, { over: 0.13, rise: 26, sweep: 0.55, flare: 6 }, 0);
  flagPole(b, 0, 0, 122, 133, 10);
  hanging(b, left, 0.5, 0.96, 6, 14);
  shrub(b, 0.36, 0.1, 3.6, SY.leaf);
}

/** Kleine Blattstatue, auch für andere Gebäude nutzbar. */
export function leafStatue(b: Brush, x: number, y: number, s: number): void {
  column(b, x, y, 0, 9 * s, 0.07 * s);
  spire(b, [x, y, 9 * s], 1.3 * s);
  const base = revolve(x, y, [[0.1 * s, 0], [0.09 * s, 3 * s]]);
  paintSurface(b.ctx, base, { color: SY.stoneDark, style: 'plain', rows: 1, columns: 1, rng: b.rng });
}

export const sylvarisBuildings: Partial<Record<BuildingId, (b: Brush) => void>> = {
  townHall, smallHouse, school, warehouse, plantation, watchtower, ...sylvarisCity, ...sylvarisTrade, ...sylvarisCulture,
};
