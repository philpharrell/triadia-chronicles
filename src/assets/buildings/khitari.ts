import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import { css, jitter, lit, mix } from '../kit/color';
import { paintSurface, project } from '../kit/iso3d';
import { contactShadow, flagPole, hanging, logPile, sack, shrub, stonePile, torch } from '../kit/props';
import { cylinder, facing, revolve } from '../kit/shapes';
import { dab, line } from '../kit/surface';
import { burrow, combWindow, hive, horn, KH, khitariKit as kit, ribs } from './khitariKit';
import { plotBrushes } from './plots';

function townHall(b: Brush): void {
  kit.ground(b);
  kit.house(b, { x: -0.86, y: 0.02, r: 0.46, h: 14, rise: 30, roof: '#cf8d35', door: false, windows: 2 });
  kit.house(b, { x: 0.1, y: -0.9, r: 0.46, h: 14, rise: 30, roof: '#cf8d35', door: false, windows: 1 });
  contactShadow(b, 0.05, 0.02, 0.95);
  // Drei übereinander gewachsene Kuppeln.
  const base = hive(b, 0.05, 0.02, [[0.92, 0], [0.99, 11], [0.95, 26], [0.8, 41], [0.56, 53], [0.4, 58]], KH.comb, 6.6);
  ribs(b, base, 8, 4.6);
  for (const [side, v] of [[-0.92, 0.36], [0.92, 0.36], [0.52, 0.62], [-0.55, 0.64]] as const) {
    combWindow(b, base, 0.5 + (facing(side) - facing(0)) * 0.62, v, 5.4);
  }
  const middle = hive(b, 0.05, 0.02, [[0.42, 55], [0.6, 63], [0.55, 78], [0.36, 90], [0.24, 94]], '#e8ad45', 5.8);
  ribs(b, middle, 6, 3.6);
  for (const side of [-0.55, 0.05, 0.62]) combWindow(b, middle, 0.5 + side * 0.17, 0.44, 4.8);
  const crown = hive(b, 0.05, 0.02, [[0.24, 92], [0.34, 99], [0.28, 110], [0.12, 119], [0.01, 122]], KH.combLight, 5);
  ribs(b, crown, 5, 2.6);
  combWindow(b, crown, 0.5, 0.42, 4);
  const [tx, ty] = project([0.05, 0.02, 121]);
  for (const side of [-1, 1]) {
    horn(b, tx + side * 3, ty + 4, tx + side * 12, ty - 17, side * 13, 2.8);
    const [sx, sy] = project([0.05, 0.02, 56]);
    horn(b, sx + side * 25, sy + 1, sx + side * 37, sy - 27, side * 13, 3.6);
  }
  flagPole(b, 0.05, 0.02, 118, 143, 15);
  const wall = cylinder(0.05, 0.02, 0.99, 0, 40);
  hanging(b, wall, facing(-0.46), 0.86, 7, 18);
  hanging(b, wall, facing(0.46), 0.86, 7, 18);
  burrow(b, 0.76, 0.76, 0.29, 25);
  torch(b, 0.42, 1.24, 13);
  torch(b, 1.24, 0.42, 13);
  amberCrystal(b, -0.8, 1.1, 1.1);
  amberCrystal(b, 1.24, -0.6, 0.9);
}

/** Bernsteinbrocken als leuchtender Schmuck. */
export function amberCrystal(b: Brush, x: number, y: number, s: number): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(ctx, px + 2, py, 8 * s, 3.4 * s, 0, 'rgba(36,20,30,0.4)');
  for (const [ox, w, h, lean] of [[-3.6, 2.6, 9, -2.4], [3.4, 2.8, 11, 2.6], [0, 3.6, 16, 0.4]] as const) {
    const x0 = px + ox * s;
    ctx.beginPath();
    ctx.moveTo(x0 - w * s, py);
    ctx.lineTo(x0 - w * s + lean * s * 0.6, py - h * s * 0.7);
    ctx.lineTo(x0 + lean * s, py - h * s);
    ctx.lineTo(x0 + w * s + lean * s * 0.6, py - h * s * 0.66);
    ctx.lineTo(x0 + w * s, py + 0.8);
    ctx.closePath();
    const fill = ctx.createLinearGradient(x0 - w * s, 0, x0 + w * s, 0);
    fill.addColorStop(0, '#fff0ad');
    fill.addColorStop(0.42, '#ffb52e');
    fill.addColorStop(0.5, '#e07f1c');
    fill.addColorStop(1, '#9c4414');
    ctx.fillStyle = fill;
    ctx.fill();
  }
  emit(b, 'window', [x, y, 6 * s], 9 * s);
}

function smallHouse(b: Brush): void {
  kit.ground(b);
  kit.house(b, { x: 0.36, y: -0.5, r: 0.29, h: 9, rise: 21, roof: '#cf8d35', door: false, windows: 1 });
  kit.house(b, { x: -0.12, y: -0.04, r: 0.56, h: 18, rise: 36, chimney: true, windows: 3 });
  stonePile(b, 0.72, 0.14, '#c79a63');
  shrub(b, 0.42, 0.66, 4.4, KH.moss, '#ffcf5c');
  pot(b, -0.72, 0.56, 0.9);
  pot(b, -0.56, 0.68, 0.7);
}

/** Honigtopf mit überlaufendem Rand. */
function pot(b: Brush, x: number, y: number, s: number): void {
  contactShadow(b, x, y, 0.11 * s, 0.4);
  paintSurface(b.ctx, revolve(x, y, [[0.07 * s, 0], [0.13 * s, 4 * s], [0.12 * s, 8 * s], [0.08 * s, 10 * s], [0.095 * s, 11.6 * s]]), {
    color: KH.shell, style: 'plain', rows: 1, columns: 1, rng: b.rng,
  });
  const [px, py] = project([x, y, 11.6 * s]);
  dab(b.ctx, px, py, 4.3 * s, 2.1 * s, 0, '#7c3f16');
  dab(b.ctx, px, py + 0.2, 3.6 * s, 1.6 * s, 0, KH.amber);
  dab(b.ctx, px - 1.6 * s, py + 2.4 * s, 0.9 * s, 2.4 * s, 0, KH.amber);
  dab(b.ctx, px - 1 * s, py - 0.2, 1.3 * s, 0.4 * s, 0, '#fff0b4');
}

/** Leuchtende Puppe an einem Gestell. */
function cocoon(b: Brush, x: number, y: number, s: number): void {
  const { ctx } = b;
  const glow = ctx.createRadialGradient(x - 1.5 * s, y - 2 * s, 0, x, y, 9 * s);
  glow.addColorStop(0, b.lit ? '#fffbd6' : '#e6d3b0');
  glow.addColorStop(0.45, b.lit ? '#ffd05e' : '#b08a5c');
  glow.addColorStop(1, b.lit ? '#b86420' : '#6d4630');
  line(ctx, [[x, y - 12 * s], [x, y - 7 * s]], '#e9d6ae', 1);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.moveTo(x, y - 9 * s);
  ctx.bezierCurveTo(x + 6.5 * s, y - 5 * s, x + 5 * s, y + 6 * s, x, y + 9 * s);
  ctx.bezierCurveTo(x - 5 * s, y + 6 * s, x - 6.5 * s, y - 5 * s, x, y - 9 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,62,24,0.6)';
  ctx.lineWidth = 0.7;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x, y + i * 3 * s, (4.6 - Math.abs(i) * 0.7) * s, 1.3 * s, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
  }
  b.emitters.push({ kind: 'window', x, y, size: 9 * s });
}

function school(b: Brush): void {
  kit.ground(b);
  kit.house(b, { x: 0.3, y: -0.42, r: 0.36, h: 12, rise: 26, roof: '#c98a3c', door: false, windows: 1 });
  kit.house(b, { x: -0.3, y: -0.2, r: 0.52, h: 16, rise: 33, windows: 2 });
  // Puppengestelle vor der Kuppel.
  for (const [x, y, s] of [[0.5, 0.18, 0.9], [0.28, 0.6, 1]] as const) {
    const [px, py] = project([x, y, 0]);
    dab(b.ctx, px + 1, py + 1, 13 * s, 5 * s, 0, 'rgba(36,20,30,0.36)');
    horn(b, px - 12 * s, py - 1, px + 2 * s, py - 31 * s, -10 * s, 2.4);
    horn(b, px + 12 * s, py + 3, px - 2 * s, py - 31 * s, 10 * s, 2.4);
    cocoon(b, px, py - 14 * s, 0.95 * s);
  }
  pot(b, -0.74, 0.62, 0.8);
  amberCrystal(b, 0.84, -0.12, 0.6);
}

function warehouse(b: Brush): void {
  kit.ground(b);
  const store = (x: number, y: number, r: number, h: number, color: string): void => {
    contactShadow(b, x, y, r);
    const shape = hive(b, x, y, [[r * 0.86, 0], [r * 1.05, h * 0.3], [r, h * 0.72], [r * 0.72, h * 0.95], [r * 0.62, h]], color, 5.6);
    ribs(b, shape, 5, 3);
    // Aufgesetzter Chitindeckel mit Griff.
    paintSurface(b.ctx, revolve(x, y, [[r * 0.84, h - 2], [r * 0.86, h + 1.6], [r * 0.6, h + 7], [r * 0.16, h + 10], [0.01, h + 10.4]], true), {
      color: KH.shell, style: 'shingle', rows: 4, columns: 14, rng: b.rng, gap: 0.6,
    });
    const [px, py] = project([x, y, h + 10]);
    dab(b.ctx, px, py - 1.4, 3, 2.4, 0, KH.chitinDark);
    dab(b.ctx, px - 0.6, py - 2, 1.7, 1.2, 0, KH.amber);
    combWindow(b, shape, 0.56, 0.46, 3.8);
  };
  store(-0.38, -0.44, 0.42, 34, '#cf8d35');
  store(0.44, -0.4, 0.36, 27, KH.combLight);
  store(-0.24, 0.24, 0.5, 38, KH.comb);
  burrow(b, -0.3, 0.72, 0.19, 17);
  pot(b, 0.44, 0.34, 1.1);
  pot(b, 0.66, 0.26, 0.9);
  sack(b, 0.4, 0.68, '#c9a05e');
  sack(b, 0.58, 0.62, '#dcb878');
  logPile(b, 0.82, -0.04, 2);
}

/** Dicke Rauchmade, die sich durch das Beet frisst. */
export function grub(b: Brush, x: number, y: number, s: number, flip: number): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(ctx, px + 1.4, py + 1.2, 11 * s, 3.6 * s, 0, 'rgba(30,18,28,0.42)');
  for (let i = 0; i < 7; i += 1) {
    const t = i / 6;
    const cx = px + flip * (-8.5 + 17 * t) * s;
    const arch = Math.sin(t * Math.PI) * 3.4 * s;
    const r = (2.7 + Math.sin(t * Math.PI * 0.86 + 0.5) * 1.6) * s;
    const cy = py - r - arch * 0.7;
    const fill = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.5, 0, cx, cy, r * 1.2);
    fill.addColorStop(0, '#fff8df');
    fill.addColorStop(0.55, '#f0cf96');
    fill.addColorStop(1, '#a8683c');
    dab(ctx, cx, cy, r * 1.12, r * 1.1, 0, '#6d3f2a');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const hx = px + flip * 9.4 * s;
  dab(ctx, hx, py - 3.6 * s, 2.6 * s, 2.5 * s, 0, '#7c4123');
  dab(ctx, hx + flip * 0.9 * s, py - 4.2 * s, 0.7 * s, 0.8 * s, 0, '#ffd978');
}

function plantation(b: Brush): void {
  const { base, crop, front } = plotBrushes(b);
  kit.ground(base);
  kit.fence(base, 1.4, true);
  const cells: { x: number; y: number }[] = [];
  for (let i = 0; i < 4; i += 1) for (let k = 0; k < 4; k += 1) cells.push({ x: -1.0 + i * 0.66, y: -0.98 + k * 0.66 });
  cells.filter(({ x, y }) => x + y > -1.2).sort((a, c) => a.x + a.y - c.x - c.y).forEach(({ x, y }, index) => {
    // Sechseckige Brutwanne mit Wachsrand.
    const ring = revolve(x, y, [[0.29, 0], [0.31, 3.4], [0.27, 4.2]]);
    contactShadow(base, x, y, 0.28, 0.35);
    paintSurface(base.ctx, ring, { color: KH.combLight, style: 'hex', rows: 1, columns: 9, rng: b.rng, gap: 0.6 });
    const [px, py] = project([x, y, 3]);
    dab(base.ctx, px, py, 12.6, 6, 0, css(mix(KH.chitinDark, '#7d5a34', 0.45)));
    for (let i = 0; i < 22; i += 1) {
      const a = b.rng() * Math.PI * 2;
      const d = Math.sqrt(b.rng());
      dab(base.ctx, px + Math.cos(a) * d * 11, py + Math.sin(a) * d * 5, 2.2, 1.1, b.rng() * 3, css(lit(jitter(KH.moss, 0.2, b.rng), 0.4 + b.rng() * 0.4)));
    }
    const spot = { x: x + 0.05, y: y + 0.05, s: 0.86 + b.rng() * 0.3, variant: index % 2 };
    b.crops.push(spot);
    grub(crop, spot.x, spot.y, spot.s, spot.variant ? 1 : -1);
  });
  kit.house(base, { x: -0.86, y: -0.86, r: 0.42, h: 10, rise: 28, windows: 1, chimney: true });
  pot(front, 1.24, 1.22, 0.9);
  kit.fence(front, 1.4, false);
}

function watchtower(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, 0, 0.36);
  const stem = hive(b, 0, 0, [[0.36, 0], [0.2, 16], [0.15, 38], [0.18, 60], [0.26, 70]], '#b87a35', 5);
  ribs(b, stem, 5, 3);
  combWindow(b, stem, 0.56, 0.34, 3);
  // Facettenauge als Ausguck.
  const eye = hive(b, 0, 0, [[0.2, 68], [0.38, 78], [0.41, 90], [0.3, 102], [0.13, 109], [0.01, 111]], b.lit ? KH.amber : '#b98548', 5);
  const [ex, ey] = project([0, 0, 91]);
  const shine = b.ctx.createRadialGradient(ex - 6, ey - 7, 0, ex, ey, 21);
  shine.addColorStop(0, b.lit ? 'rgba(255,255,230,0.85)' : 'rgba(255,250,235,0.4)');
  shine.addColorStop(0.35, 'rgba(255,214,110,0.2)');
  shine.addColorStop(1, 'rgba(120,40,10,0.24)');
  b.ctx.fillStyle = shine;
  b.ctx.beginPath();
  b.ctx.ellipse(ex, ey, 18.4, 20, 0, 0, Math.PI * 2);
  b.ctx.save();
  b.ctx.clip();
  b.ctx.fillRect(ex - 19, ey - 21, 38, 42);
  b.ctx.restore();
  emit(b, 'window', eye(0.5, 0.45), 20);
  const collar = project([0, 0, 71]);
  for (const side of [-1, 1]) {
    horn(b, collar[0] + side * 8, collar[1] + 3, collar[0] + side * 17, collar[1] - 26, side * 12, 3);
    horn(b, collar[0] + side * 3, collar[1] + 7, collar[0] + side * 8, collar[1] - 14, side * 7, 2.6);
  }
  const top = project([0, 0, 110]);
  for (const side of [-1, 1]) horn(b, top[0] + side * 2, top[1] + 2, top[0] + side * 12, top[1] - 14, side * 3, 1.4);
  flagPole(b, 0, 0, 109, 128, 10);
  burrow(b, 0.03, 0.34, 0.12, 12);
}

export const khitariBuildings: Partial<Record<BuildingId, (b: Brush) => void>> = {
  townHall, smallHouse, school, warehouse, plantation, watchtower,
};
