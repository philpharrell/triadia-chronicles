import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, jitter, lit } from '../kit/color';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { barrel, box, contactShadow, crate, doorOn, flagPole, hanging, logPile, sack, shrub, torch, windowOn } from '../kit/props';
import { cylinder, facing, leftWall, revolve } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import { azurierCity } from './azurierCity';
import { azurierCulture } from './azurierCulture';
import { AZ, azurierKit as kit, gear, lampString, softRoof } from './azurierKit';
import { plotBrushes } from './plots';

function townHall(b: Brush): void {
  kit.ground(b);
  shrub(b, -1.15, -0.7, 7, AZ.leaf, '#ff8fa3');
  // Zwei Seitenflügel hinter dem runden Hauptbau.
  kit.house(b, { x: -0.72, y: 0.1, r: 0.5, h: 27, rise: 30, roof: '#c9553d', door: false, windows: 2, chimney: true });
  kit.house(b, { x: 0.3, y: -0.78, r: 0.5, h: 27, rise: 30, roof: '#c9553d', door: false, windows: 3, chimney: true });
  kit.house(b, { x: 0.12, y: 0.12, r: 0.84, h: 44, rise: 30, windows: 0, door: false });
  const wall = cylinder(0.12, 0.12, 0.84, 0, 44);
  doorOn(b, wall, facing(0), 17, 24, { frame: '#a8693e', fill: AZ.blue, shape: 'arch' });
  for (const side of [-0.86, 0.86]) windowOn(b, wall, facing(side), 0.42, 9, 10, { frame: AZ.timber, shape: 'round' });
  hanging(b, wall, facing(-0.5), 0.74, 7, 17);
  hanging(b, wall, facing(0.5), 0.74, 7, 17);
  // Uhrturm mit Zahnrad auf dem Dach.
  const drum = cylinder(0.12, 0.12, 0.36, 58, 84);
  paintSurface(b.ctx, drum, { color: AZ.plaster, style: 'plain', rows: 1, columns: 1, rng: b.rng, shade: (_u, v) => (v > 0.7 ? 0.82 : 1) });
  paintSurface(b.ctx, cylinder(0.12, 0.12, 0.38, 57, 61), { color: AZ.timber, style: 'plank', rows: 1, columns: 14, rng: b.rng });
  gear(b, drum, facing(-0.5), 0.52, 7.4);
  windowOn(b, drum, facing(0.62), 0.3, 6, 9, { frame: AZ.timber, shape: 'arch' });
  softRoof(b, 0.12, 0.12, 0.5, 84, 34, AZ.blue);
  flagPole(b, 0.12, 0.12, 118, 142, 15);
  torch(b, 0.42, 1.12, 13);
  torch(b, 1.12, 0.42, 13);
  barrel(b, -0.62, 1.06);
  barrel(b, -0.42, 1.14, 0, 0.85);
  shrub(b, 1.2, -0.42, 6.5, AZ.leaf, '#ffd35c');
  shrub(b, -1.18, 0.86, 6, AZ.leaf, '#8fc7ff');
}

function smallHouse(b: Brush): void {
  kit.ground(b);
  shrub(b, -0.72, -0.4, 5.5, AZ.leaf, '#ff9fb0');
  kit.house(b, { x: -0.06, y: -0.06, r: 0.6, h: 27, rise: 40, chimney: true, windows: 2 });
  // Gemütlicher Vorgarten mit Wäscheleine und Brennholz.
  logPile(b, 0.7, 0.05, 2);
  lampString(b, [-0.72, 0.42, 24], [-0.1, 0.84, 17], 5);
  const pole = project([-0.1, 0.84, 0]);
  line(b.ctx, [pole, [pole[0], pole[1] - 18]], '#7a4c33', 1.7);
  shrub(b, 0.34, 0.74, 4.2, AZ.leaf, '#ffe07a');
  barrel(b, 0.74, 0.42, 0, 0.8);
}

function school(b: Brush): void {
  kit.ground(b);
  kit.house(b, { x: -0.28, y: -0.22, r: 0.56, h: 30, rise: 30, roof: AZ.teal, door: true, windows: 3 });
  // Glockenturm.
  kit.tower(b, { x: 0.46, y: -0.4, r: 0.22, h: 54, rise: 24, roof: AZ.roof, door: false, windows: 1 });
  const bell = project([0.46, -0.4, 48]);
  dab(b.ctx, bell[0], bell[1] + 8, 4.6, 5.4, 0, '#4c3029');
  poly(b.ctx, [[bell[0] - 3, bell[1] + 11], [bell[0] - 1.8, bell[1] + 5], [bell[0] + 1.8, bell[1] + 5], [bell[0] + 3, bell[1] + 11]], '#f2c14e');
  // Tafel und Werkbank im Hof.
  const board = leftWall({ x: 0.42, y: 0.56, w: 0.5, d: 0, z: 5, h: 17 });
  paintSurface(b.ctx, board, { color: '#2f5a4c', style: 'plain', rows: 1, columns: 1, rng: b.rng });
  onSurface(b.ctx, board, 0.5, 0.5, () => {
    b.ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    b.ctx.lineWidth = 0.8;
    b.ctx.strokeRect(-8, -5, 6, 6);
    b.ctx.beginPath();
    b.ctx.arc(3, -1, 3.2, 0, Math.PI * 2);
    b.ctx.moveTo(-8, 5); b.ctx.lineTo(8, 5);
    b.ctx.stroke();
  });
  for (const u of [0, 1]) line(b.ctx, [project(board(u, 1.12)), project([board(u, 0)[0], board(u, 0)[1], 0])], AZ.timber, 1.9);
  line(b.ctx, [project(board(0, 1)), project(board(1, 1))], '#c08a55', 1.9);
  for (const [x, y] of [[0.2, 0.84], [0.56, 0.84]] as const) box(b, { x, y, w: 0.16, d: 0.14, z: 0, h: 5 }, '#c08a55', 'plank', 1, 2);
  crate(b, 0.84, 0.34, 0, 0.17);
}

function warehouse(b: Brush): void {
  kit.ground(b);
  logPile(b, -0.62, -0.62, 3);
  kit.house(b, { x: -0.1, y: -0.12, r: 0.68, h: 30, rise: 26, roof: '#b9783f', door: false, windows: 0 });
  const wall = cylinder(-0.1, -0.12, 0.68, 0, 30);
  doorOn(b, wall, facing(-0.32), 18, 20, { frame: '#a8693e', fill: '#7f8f55', shape: 'arch' });
  windowOn(b, wall, facing(0.62), 0.42, 7, 7, { frame: AZ.timber, shape: 'round' });
  // Ladekran aus Holz.
  const arm = project([0.62, 0.1, 0]);
  line(b.ctx, [arm, [arm[0], arm[1] - 48]], '#5d3828', 3.6);
  line(b.ctx, [[arm[0] - 0.7, arm[1]], [arm[0] - 0.7, arm[1] - 48]], '#b57d4e', 1.7);
  line(b.ctx, [[arm[0] + 2, arm[1] - 47], [arm[0] - 21, arm[1] - 38]], '#8a5736', 2.6);
  line(b.ctx, [[arm[0], arm[1] - 30], [arm[0] - 13, arm[1] - 41]], '#8a5736', 1.8);
  line(b.ctx, [[arm[0] - 20, arm[1] - 38], [arm[0] - 20, arm[1] - 20]], '#4c3a3a', 0.8);
  crate(b, 0.36, 0.5, 13, 0.18);
  crate(b, 0.44, 0.72, 0, 0.24);
  crate(b, 0.72, 0.6, 0, 0.22);
  barrel(b, 0.14, 0.86);
  sack(b, -0.18, 0.9);
  sack(b, -0.34, 0.88, '#c9a873');
  barrel(b, 0.86, 0.3);
}

export const MUSHROOM_CAPS = ['#d8503f', '#e08a3c', '#a8527a'] as const;

/** Riesenpilz einer Beetreihe. */
export function mushroom(b: Brush, x: number, y: number, s: number, cap: string): void {
  contactShadow(b, x, y, 0.1 * s, 0.45);
  paintSurface(b.ctx, revolve(x, y, [[0.05 * s, 0], [0.035 * s, 5 * s], [0.045 * s, 9 * s]]), { color: '#f5e6cb', style: 'plain', rows: 1, columns: 1, rng: b.rng });
  const [gx, gy] = project([x, y, 8.4 * s]);
  dab(b.ctx, gx, gy, 6.6 * s, 3.2 * s, 0, '#c79a78');
  const shape = revolve(x, y, [[0.15 * s, 8 * s], [0.145 * s, 11 * s], [0.1 * s, 14.6 * s], [0.004, 16.4 * s]], true);
  paintSurface(b.ctx, shape, { color: jitter(cap, 0.1, b.rng), style: 'plain', rows: 1, columns: 1, rng: b.rng });
  for (const [u, v] of [[0.4, 0.3], [0.56, 0.45], [0.7, 0.24], [0.5, 0.75], [0.3, 0.55]] as const) {
    const [px, py] = project(shape(u, v));
    dab(b.ctx, px, py, 1.25 * s, 0.85 * s, 0, 'rgba(255,248,230,0.92)');
  }
}

function plantation(b: Brush): void {
  const { base, crop, front } = plotBrushes(b);
  kit.ground(base);
  kit.fence(base, 1.4, true);
  const beds = [-0.95, -0.35, 0.25, 0.85];
  for (const bx of beds) {
    for (let i = 0; i < 90; i += 1) {
      const [px, py] = project([bx + (b.rng() - 0.5) * 0.34, (b.rng() - 0.5) * 2.4, 1.5]);
      dab(base.ctx, px, py, 3.6, 1.9, 0, css(lit(jitter('#6b4432', 0.16, b.rng), 0.5 + b.rng() * 0.24)));
    }
  }
  const items: { depth: number; draw: () => void }[] = [];
  beds.forEach((bx, i) => {
    for (let k = 0; k < 6; k += 1) {
      const y = -1.08 + k * 0.42 + (i % 2) * 0.12;
      if (bx < -0.6 && y < -0.35) continue;
      const s = 0.95 + b.rng() * 0.5;
      const x = bx + (b.rng() - 0.5) * 0.1;
      const variant = Math.floor(b.rng() * 3);
      items.push({ depth: x + y, draw: () => {
        b.crops.push({ x, y, s, variant });
        mushroom(crop, x, y, s, MUSHROOM_CAPS[variant] ?? MUSHROOM_CAPS[0]);
      } });
    }
  });
  items.push({ depth: -1.5, draw: () => kit.house(base, { x: -0.9, y: -0.86, r: 0.36, h: 21, rise: 24, roof: '#a8527a', windows: 1 }) });
  items.push({ depth: 1.55, draw: () => { barrel(front, 1.22, 0.4); sack(front, 1.24, 0.62, '#d9a07c'); } });
  items.sort((a, z) => a.depth - z.depth).forEach((item) => item.draw());
  kit.fence(front, 1.4, false);
}

function watchtower(b: Brush): void {
  kit.ground(b);
  kit.tower(b, { x: 0, y: 0, r: 0.25, h: 66, rise: 0, windows: 2 });
  // Umlaufende Plattform mit Geländer, darüber das spitze blaue Dach.
  paintSurface(b.ctx, revolve(0, 0, [[0.26, 58], [0.38, 64], [0.4, 67]]), { color: AZ.timber, style: 'plank', rows: 2, columns: 16, rng: b.rng });
  const [cx, cy] = project([0, 0, 67]);
  dab(b.ctx, cx, cy, 18, 9, 0, '#b57d4e');
  dab(b.ctx, cx, cy - 6, 9, 8, 0, 'rgba(48,28,40,0.75)');
  for (let i = 0; i < 9; i += 1) {
    const a = Math.PI * 0.86 - (i / 8) * Math.PI * 1.22;
    const foot = project([Math.cos(a) * 0.38, Math.sin(a) * 0.38, 67]);
    const tall = i % 4 === 0;
    line(b.ctx, [foot, [foot[0], foot[1] - (tall ? 18 : 7)]], tall ? '#7a4c33' : '#a06f45', tall ? 2 : 1.2);
  }
  paintSurface(b.ctx, cylinder(0, 0, 0.385, 73, 75), { color: '#c08a55', style: 'plank', rows: 1, columns: 10, rng: b.rng });
  softRoof(b, 0, 0, 0.44, 85, 27, AZ.blue);
  flagPole(b, 0, 0, 112, 128, 11);
  barrel(b, 0.34, 0.18, 0, 0.7);
}

export const azurierBuildings: Partial<Record<BuildingId, (b: Brush) => void>> = {
  townHall, smallHouse, school, warehouse, plantation, watchtower, ...azurierCity, ...azurierCulture,
};
