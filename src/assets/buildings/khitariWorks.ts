import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { disc } from '../kit/civic';
import { css, lit, mix } from '../kit/color';
import { honeyJar } from '../kit/honey';
import type { Point } from '../kit/iso3d';
import { isTurned, paintSurface, project } from '../kit/iso3d';
import { contactShadow, shrub, torch } from '../kit/props';
import { weaponRack } from '../kit/setpieces';
import { cylinder, facing, revolve } from '../kit/shapes';
import { dab, line } from '../kit/surface';
import type { Ware } from './craftProps';
import { anvil, crag, greatScales, hearth, oreCart, rails, ware } from './craftProps';
import { ALL_NATIONS, gonfalon, sword } from './guardProps';
import { burrow, combWindow, dome, hive, horn, KH, khitariKit as kit, ribs } from './khitariKit';
import { amberCrystal, pot } from './khitariProps';

/** Umrechnung von der halben Drehfläche auf die ganze der Waben. */
const around = (side: number): number => 0.5 + (facing(side) - facing(0)) * 0.62;

/** Marktstand unter zwei schillernden Käferflügeln auf Hornbeinen. */
function wingStall(b: Brush, x: number, y: number, color: string, goods: readonly (readonly [Ware, string])[]): void {
  const { ctx } = b;
  contactShadow(b, x, y, 0.33, 0.45);
  const [gx, gy] = project([x, y, 0]);
  for (const side of [-1, 1]) horn(b, gx + side * 15, gy - 2, gx + side * 9, gy - 30, side * 6, 2.2);
  paintSurface(ctx, cylinder(x, y, 0.28, 0, 10), { color: KH.comb, style: 'hex', rows: 2, columns: 9, rng: b.rng, gap: 0.6 });
  dab(ctx, gx, gy - 10, 14, 7, 0, KH.chitinDark);
  dab(ctx, gx, gy - 10.6, 13, 6.2, 0, '#c98f4f');
  goods.forEach(([kind, tone], i) => {
    const a = Math.PI * (0.94 - (i / Math.max(1, goods.length - 1)) * 0.88);
    ware(ctx, gx + Math.cos(a) * 9.6, gy - 11 + Math.sin(a) * 3.4 - 1.4, kind, tone);
  });
  // Zwei Deckflügel mit Naht, hinten verbunden, vorn leicht gespreizt.
  const rim = css(mix(color, '#1c1026', 0.7));
  const wing = (side: number): void => {
    const path = (g: number): void => {
      ctx.beginPath();
      ctx.moveTo(gx, gy - 43 - g);
      ctx.bezierCurveTo(gx + side * (16 + g), gy - 45 - g, gx + side * (25 + g), gy - 33, gx + side * (22 + g), gy - 21 + g);
      ctx.quadraticCurveTo(gx + side * 15, gy - 19 + g, gx + side * (3 - g * 0.4), gy - 23 + g);
      ctx.quadraticCurveTo(gx + side * (0.6 - g * 0.6), gy - 32, gx, gy - 43 - g);
      ctx.closePath();
    };
    path(1.1);
    ctx.fillStyle = rim;
    ctx.fill();
    path(0);
    const sunny = (isTurned() ? -side : side) < 0;
    const fill = ctx.createLinearGradient(gx + side * 4, gy - 42, gx + side * 20, gy - 20);
    fill.addColorStop(0, css(lit(color, sunny ? 1 : 0.8)));
    fill.addColorStop(0.55, css(lit(color, sunny ? 0.74 : 0.5)));
    fill.addColorStop(1, css(lit(mix(color, '#5a2a78', 0.3), sunny ? 0.5 : 0.3)));
    ctx.fillStyle = fill;
    ctx.fill();
    for (const k of [0.36, 0.68]) {
      ctx.strokeStyle = 'rgba(40,16,40,0.4)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(gx + side * 3 * k, gy - 42);
      ctx.quadraticCurveTo(gx + side * 24 * k, gy - 38, gx + side * 21 * k, gy - 21.4);
      ctx.stroke();
    }
    dab(ctx, gx + side * 13, gy - 29, 2.6, 2.4, 0, '#ffd770');
    dab(ctx, gx + side * 13, gy - 29, 1.4, 1.3, 0, rim);
    if (sunny) dab(ctx, gx + side * 9, gy - 38, 5, 1.7, side * 0.5, 'rgba(255,255,240,0.6)');
  };
  wing(1);
  wing(-1);
  for (const side of [-1, 1]) horn(b, gx + side, gy - 42, gx + side * 8, gy - 51, side * 1.6, 1.4);
  dab(ctx, gx, gy - 42.6, 3.8, 3, 0, KH.chitinDark);
  dab(ctx, gx - 0.4, gy - 43.4, 2.6, 1.9, 0, KH.shell);
}

/** Tauschwabe: Handelsstock mit Riesenwaage, davor Stände unter Käferflügeln und Honigtöpfe. */
function market(b: Brush): void {
  kit.ground(b);
  const [cx, cy] = project([0.24, 0.3, 0]);
  dab(b.ground, cx, cy, 54, 27, 0, 'rgba(226,184,116,0.6)');
  // Wabenpflaster.
  for (let i = -5; i <= 5; i += 1) for (let j = -4; j <= 4; j += 1) {
    const [px, py] = [cx + i * 9.4, cy + (j + (i % 2) * 0.5) * 6.2];
    if (((px - cx) / 48) ** 2 + ((py - cy) / 24) ** 2 > 1) continue;
    const ring = Array.from({ length: 7 }, (_, k): Point => [px + Math.cos((k / 3) * Math.PI) * 5.8, py + Math.sin((k / 3) * Math.PI) * 3.2]);
    line(b.ground, ring, 'rgba(120,72,34,0.42)', 1);
  }
  wingStall(b, 0.62, -1.02, '#b8453a', [['apple', '#d8503f'], ['amber', '#ffb52e'], ['apple', '#e08a3c']]);
  wingStall(b, -1.06, 0.06, '#3a8f86', [['jar', '#c9702c'], ['bread', '#d99a52'], ['jar', '#c9702c']]);
  const x = -0.44;
  const y = -0.48;
  contactShadow(b, x, y, 0.7);
  const shell = hive(b, x, y, dome(0.66, 0, 58), KH.comb, 5.8);
  ribs(b, shell, 6, 3.6);
  for (const [side, v] of [[-0.98, 0.3], [0.5, 0.26], [1, 0.32], [-0.1, 0.6], [0.72, 0.6]] as const) combWindow(b, shell, around(side), v, 4.6);
  burrow(b, x - 0.12, y + 0.66, 0.2, 18);
  disc(b, x, y, 0.3, 54, 4, KH.shell);
  const [sx, sy] = project([x, y, 58]);
  for (const side of [-1, 1]) horn(b, sx + side * 9, sy + 3, sx + side * 17, sy - 14, side * 9, 2.4);
  greatScales(b, sx, sy, 1.12, ['#ffd257', '#b8453a'], '#e8a83a');
  wingStall(b, 1.06, -0.3, '#8a55a8', [['cloth', '#c9507a'], ['cloth', '#3f8fc4'], ['amber', '#ffb52e']]);
  wingStall(b, -0.96, 0.92, '#6f9a35', [['mushroom', '#d8503f'], ['cheese', '#f0bf4a'], ['mushroom', '#a8527a']]);
  wingStall(b, 1.0, 0.56, '#d98a24', [['jar', '#e0902c'], ['amber', '#ffb52e'], ['fish', '#8fb6cc'], ['jar', '#e0902c']]);
  for (const [px, py, s] of [[0.2, 1.2, 1.2], [0.44, 1.14, 0.95]] as const) { const at = project([px, py, 0]); honeyJar(b.ctx, at[0], at[1], s); }
  pot(b, 0.36, 1.32, 0.9);
  torch(b, -0.5, 1.22, 14);
  amberCrystal(b, 1.2, 1.12, 0.8);
}

/** Riesige Duftblüte, (px, py) ist ihr Kelchboden. */
function scentBlossom(b: Brush, px: number, py: number, s: number): void {
  const { ctx } = b;
  const petal = (angle: number, len: number, w: number, inner: string, outer: string): void => {
    ctx.save();
    ctx.translate(px, py - 9 * s);
    ctx.rotate(angle);
    const path = (g: number): void => {
      ctx.beginPath();
      ctx.moveTo(0, 2 + g);
      ctx.bezierCurveTo(-w * s - g, -len * 0.3 * s, -w * 0.9 * s - g, -len * 0.86 * s, 0, -len * s - g * 1.6);
      ctx.bezierCurveTo(w * 0.9 * s + g, -len * 0.86 * s, w * s + g, -len * 0.3 * s, 0, 2 + g);
      ctx.closePath();
    };
    path(1.1);
    ctx.fillStyle = '#5a1f3c';
    ctx.fill();
    path(0);
    const fill = ctx.createLinearGradient(0, 0, 0, -len * s);
    fill.addColorStop(0, inner);
    fill.addColorStop(1, outer);
    ctx.fillStyle = fill;
    ctx.fill();
    line(ctx, [[0, 0], [0, -len * 0.8 * s]], 'rgba(110,30,70,0.5)', 0.9 * s);
    for (const [ox, oy] of [[-2.6, 0.5], [2.6, 0.5], [-1.8, 0.66], [2, 0.7]] as const) dab(ctx, ox * s, -len * oy * s, 0.9 * s, 0.9 * s, 0, 'rgba(120,30,70,0.6)');
    ctx.restore();
  };
  for (const a of [-1.5, 1.5]) petal(a, 23, 7, '#ffc45c', '#b83a72');
  for (const a of [-0.36, 0.36]) petal(a, 27, 8, '#ffc45c', '#c94a80');
  for (const a of [-0.95, 0.95]) petal(a, 26, 8, '#ffd070', '#dd6594');
  const heart = ctx.createRadialGradient(px, py - 11 * s, 0, px, py - 10 * s, 10 * s);
  heart.addColorStop(0, b.lit ? '#fffbd0' : '#c9b79a');
  heart.addColorStop(0.5, b.lit ? KH.amber : '#a8804c');
  heart.addColorStop(1, '#a8471f');
  dab(ctx, px, py - 9 * s, 10.6 * s, 7.4 * s, 0, '#5a1f3c');
  dab(ctx, px, py - 9.4 * s, 9.6 * s, 6.6 * s, 0, heart);
  for (const o of [-5, -1.8, 1.8, 5]) { line(ctx, [[px + o * 0.5 * s, py - 9 * s], [px + o * s, py - 19 * s + Math.abs(o) * 0.6 * s]], '#f6d679', 1.1 * s); dab(ctx, px + o * s, py - 19.4 * s + Math.abs(o) * 0.6 * s, 1.6 * s, 1.2 * s, 0, '#ffb52e'); }
  for (const a of [-2.1, 2.1]) petal(a, 15, 6, '#ffd88a', '#e77fa6');
  for (const side of [-1, 1]) horn(b, px + side * 2, py + 5 * s, px + side * 11 * s, py - 4 * s, side * 4 * s, 2.2 * s);
  b.emitters.push({ kind: 'window', x: px, y: py - 10 * s, size: 24 * s });
}

/** Duftbotschaft: Stock mit riesiger Duftblüte, die in den Farben aller drei Völker spricht. */
function embassy(b: Brush): void {
  kit.ground(b);
  const x = -0.08;
  const y = -0.14;
  contactShadow(b, x, y, 0.66);
  const foot = hive(b, x, y, [[0.62, 0], [0.67, 10], [0.62, 24], [0.46, 34]], KH.comb, 5.6);
  ribs(b, foot, 6, 3.4);
  for (const side of [-0.98, 0.42, 1]) combWindow(b, foot, around(side), 0.4, 4.6);
  const [mx, my] = project([x, y, 34]);
  dab(b.ctx, mx, my, 21, 10.4, 0, KH.chitinDark);
  const top = hive(b, x, y, [[0.36, 32], [0.44, 42], [0.36, 54], [0.16, 62]], KH.combLight, 5);
  ribs(b, top, 5, 2.8);
  for (const side of [-0.6, 0.6]) combWindow(b, top, around(side), 0.42, 4);
  for (const side of [-1, 1]) horn(b, mx + side * 19, my + 2, mx + side * 29, my - 16, side * 8, 2.6);
  const [tx, ty] = project([x, y, 62]);
  scentBlossom(b, tx, ty, 1.16);
  // Duftwolken in den Farben der drei Völker.
  for (const [ox, oy, color] of [[-20, -30, '#8fc7ff'], [2, -44, '#8ff0a0'], [22, -30, '#ffd36b']] as const) b.emitters.push({ kind: 'motes', x: tx + ox, y: ty + oy, size: 15, color });
  burrow(b, x - 0.14, y + 0.64, 0.17, 17);
  ([[-0.68, 0.6], [0.88, -0.14], [0.84, 0.46]] as const).forEach(([px, py], i) => {
    const [gx, gy] = project([px, py, 0]);
    dab(b.ctx, gx + 2, gy + 0.6, 4.6, 2, 0, 'rgba(36,20,30,0.4)');
    horn(b, gx, gy, gx - 3, gy - 53, 5, 2.4);
    gonfalon(b, gx, gy - 42, 12, 28, ALL_NATIONS[i] ?? 'khitari');
  });
  torch(b, 0.24, 0.86, 14);
  shrub(b, 0.5, 0.86, 4.4, KH.moss, '#ff9fc0');
}

/** Grabstollen: Erdhügel mit Hornkiefern um den Schacht, Grabklauen und Bernstein ragen aus der Kuppe. */
function mine(b: Brush): void {
  kit.ground(b);
  crag(b, 0.4, -0.4, 0.5, 38, '#a87c55');
  // Grabklauen hinter der Kuppe.
  const [cx, cy] = project([-0.18, -0.34, 52]);
  horn(b, cx - 6, cy + 6, cx - 13, cy - 27, -17, 5);
  horn(b, cx + 8, cy + 6, cx + 16, cy - 25, 17, 5);
  crag(b, -0.18, -0.34, 0.66, 56, '#b98a5e');
  for (const [ox, oy, s] of [[-0.12, -0.28, 1.25]] as const) {
    const [px, py] = project([ox, oy, 48]);
    b.ctx.save();
    b.ctx.translate(0, -48);
    amberCrystal(b, ox, oy, s);
    b.ctx.restore();
    b.emitters.push({ kind: 'glint', x: px, y: py - 14, size: 9 });
  }
  crag(b, 0.72, 0.1, 0.26, 18, '#9c7450');
  // Offene Waben im Hang, eine tropft vor Harz.
  for (const [px, py, z, r] of [[0.42, 0.06, 20, 5], [0.5, -0.06, 29, 4.2]] as const) {
    const hill = (u: number, v: number): readonly [number, number, number] => [px + (u - 0.5) * 0.5, py - (u - 0.5) * 0.1, z + v * 12 - 6];
    combWindow(b, hill, 0.5, 0.5, r);
  }
  burrow(b, -0.2, 0.44, 0.25, 25);
  const [gx, gy] = project([-0.2, 0.44, 0]);
  // Zwei Paar Kiefer greifen über den Eingang.
  for (const side of [-1, 1]) {
    horn(b, gx + side * 16, gy + 1, gx + side * 14, gy - 34, side * 14, 4.2);
    horn(b, gx + side * 15, gy - 12, gx + side * 23, gy - 24, side * 6, 2.4);
  }
  rails(b, -0.2, 0.6, 0.98);
  oreCart(b, -0.2, 0.8, KH.shell, '#e8b04a', '#ffb52e');
  pot(b, 0.36, 0.78, 1);
  amberCrystal(b, 0.66, 0.62, 0.85);
  torch(b, 0.12, 0.54, 13);
}

/** Klauenschmiede: dunkler Stock, dessen Zangen eine glühende Klinge halten, davor ein Glutbecken. */
function weaponsmith(b: Brush): void {
  kit.ground(b);
  const x = -0.22;
  const y = -0.26;
  contactShadow(b, x, y, 0.62);
  // Schlote aus Chitin.
  for (const [ox, oy, h] of [[0.56, -0.5, 58], [0.72, -0.28, 44]] as const) {
    contactShadow(b, ox, oy, 0.16, 0.4);
    paintSurface(b.ctx, revolve(ox, oy, [[0.17, 0], [0.12, h * 0.5], [0.1, h - 5], [0.15, h]], true), { color: KH.chitin, style: 'hex', rows: 9, columns: 9, rng: b.rng, gap: 0.6, jitter: 0.14 });
    const [px, py] = project([ox, oy, h]);
    dab(b.ctx, px, py, 6.6, 3.2, 0, '#2a161c');
    dab(b.ctx, px, py + 0.4, 4.6, 1.9, 0, b.lit ? '#e8641e' : '#4a3a44');
    b.emitters.push({ kind: 'smoke', x: px, y: py - 1, size: 6 });
  }
  const shell = hive(b, x, y, dome(0.58, 0, 50), '#a8542c', 5.8);
  ribs(b, shell, 6, 4);
  for (const [side, v] of [[-0.95, 0.3], [0.72, 0.34], [0.1, 0.62]] as const) combWindow(b, shell, around(side), v, 4.6);
  burrow(b, x - 0.16, y + 0.58, 0.18, 17);
  // Zangen mit glühender Klinge als Wahrzeichen.
  const [tx, ty] = project([x, y, 50]);
  sword(b.ctx, tx, ty + 2, -0.08, 47, 1.5, { blade: b.lit ? '#ff9a3c' : '#a8a0a8', hilt: KH.shell, grip: KH.chitinDark, hot: b.lit });
  for (const side of [-1, 1]) {
    horn(b, tx + side * 6, ty + 5, tx + side * 5, ty - 31, side * 26, 5.4);
    horn(b, tx + side * 15, ty - 11, tx + side * 7, ty - 14, side * 1, 2.2);
  }
  dab(b.ctx, tx, ty + 3, 9, 4.6, 0, KH.chitinDark);
  dab(b.ctx, tx - 0.6, ty + 1.8, 7, 3.2, 0, KH.shell);
  b.emitters.push({ kind: 'window', x: tx, y: ty - 26, size: 34 }, { kind: 'glint', x: tx + 2, y: ty - 40, size: 11, color: '#ffd27a' });
  hearth(b, 0.72, 0.24, 0.25, 12, KH.shell, 'hex', 10);
  const [hx, hy] = project([0.72, 0.24, 0]);
  for (const side of [-1, 1]) horn(b, hx + side * 10, hy + 2, hx + side * 17, hy - 18, side * 7, 2.6);
  const [ax, ay] = project([0.4, 0.72, 0]);
  anvil(b, ax, ay, 1.12, true);
  weaponRack(b, -0.7, 0.6);
  pot(b, -0.1, 0.94, 0.9);
}

export const khitariWorks: Partial<Record<BuildingId, (b: Brush) => void>> = { market, embassy, mine, weaponsmith };
