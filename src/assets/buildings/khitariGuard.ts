import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, lit } from '../kit/color';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { contactShadow, flagPole, torch } from '../kit/props';
import { trainingDummy, weaponRack } from '../kit/setpieces';
import { cylinder, facing, leftWall, revolve, rightWall } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import { eggNest, larva, warBeetle } from './creatures';
import { archeryTarget, innerWall, roundDeck } from './guardProps';
import { burrow, combWindow, dome, hive, horn, KH, khitariKit as kit, ribs } from './khitariKit';
import { amberCrystal, pot } from './khitariProps';
import { DECK_HEIGHT } from './outposts';

/** Umrechnung von der halben Drehfläche auf die ganze der Waben. */
const around = (side: number): number => 0.5 + (facing(side) - facing(0)) * 0.62;

/** Facettenauge, (px, py) ist die Mitte. */
function facetEye(b: Brush, px: number, py: number, rx: number, ry: number, tone: string, rest: string): void {
  const { ctx } = b;
  dab(ctx, px, py, rx + 2, ry + 2, 0, KH.chitinDark);
  const fill = ctx.createRadialGradient(px - rx * 0.3, py - ry * 0.4, 0, px, py, Math.max(rx, ry));
  fill.addColorStop(0, b.lit ? '#fff7c8' : '#cfc3b0');
  fill.addColorStop(0.5, b.lit ? tone : rest);
  fill.addColorStop(1, css(lit(b.lit ? tone : rest, 0.24)));
  dab(ctx, px, py, rx, ry, 0, fill);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let j = -4; j <= 4; j += 1) for (let i = -4; i <= 4; i += 1) {
    const [x, y] = [px + (i + (j % 2) * 0.5) * 4, py + j * 3.4];
    line(ctx, Array.from({ length: 7 }, (_, k) => [x + Math.sin((k / 3) * Math.PI) * 2.2, y + Math.cos((k / 3) * Math.PI) * 2.2] as const), 'rgba(70,20,20,0.36)', 0.7);
  }
  ctx.restore();
  dab(ctx, px - rx * 0.36, py - ry * 0.5, rx * 0.26, ry * 0.18, -0.5, 'rgba(255,255,255,0.8)');
  b.emitters.push({ kind: 'window', x: px, y: py, size: rx * 2.2 });
}

/** Kriegstrommel mit gespannter Haut auf Hornfüßen. */
function warDrum(b: Brush, x: number, y: number): void {
  contactShadow(b, x, y, 0.22, 0.45);
  const [gx, gy] = project([x, y, 0]);
  for (const side of [-1, 1]) horn(b, gx + side * 6, gy - 5, gx + side * 12, gy + 3, side * 4, 2.2);
  const drum = revolve(x, y, [[0.16, 2], [0.23, 9], [0.21, 17]]);
  paintSurface(b.ctx, drum, { color: '#a8452f', style: 'plank', rows: 1, columns: 9, rng: b.rng, gap: 0.5 });
  for (let i = 0; i < 8; i += 1) line(b.ctx, [project(drum(i / 8, 0.95)), project(drum((i + 0.5) / 8, 0.12)), project(drum((i + 1) / 8, 0.95))], KH.cream, 0.9);
  dab(b.ctx, gx, gy - 17, 10.6, 5.4, 0, KH.chitinDark);
  dab(b.ctx, gx, gy - 17.6, 9.4, 4.6, 0, KH.cream);
  dab(b.ctx, gx, gy - 17.6, 3.4, 1.7, 0, '#c9702c');
  for (const side of [-1, 1]) { line(b.ctx, [[gx + side * 1, gy - 19], [gx + side * 9, gy - 26]], '#7a4c33', 1.7); dab(b.ctx, gx + side, gy - 19, 2, 1.8, 0, '#fff1d8'); }
}

/** Kriegernest: Der Stock blickt wie ein Hirschkäfer, sein Tor liegt zwischen gewaltigen Kiefern. */
function barracks(b: Brush): void {
  kit.ground(b);
  kit.fence(b, 1.4, true);
  kit.tower(b, { x: 0.94, y: -0.92, r: 0.26, h: 48, rise: 30, roof: '#c2702c', door: false, windows: 2 });
  kit.house(b, { x: -1.0, y: 0.06, r: 0.32, h: 10, rise: 22, roof: '#c2702c', door: false, windows: 1 });
  flagPole(b, -1.2, -0.9, 0, 74, 13);
  const x = -0.34;
  const y = -0.42;
  contactShadow(b, x, y, 0.88);
  const shell = hive(b, x, y, dome(0.84, 0, 74), '#b0592c', 6.4);
  ribs(b, shell, 7, 4.4);
  for (const side of [-1.02, 1.02]) combWindow(b, shell, around(side), 0.26, 5);
  // Rückenstacheln entlang der Kuppel.
  for (const [side, v, len] of [[-1, 0.5, 15], [1, 0.5, 15], [-0.8, 0.74, 13], [0.8, 0.74, 13]] as const) {
    const [px, py] = project(shell(around(side), v));
    horn(b, px, py + 3, px + Math.sign(side) * len * 0.8, py - len, Math.sign(side) * 6, 3);
  }
  const [cx, cy] = project([x, y, 0]);
  for (const side of [-1, 1]) facetEye(b, cx + side * 16, cy - 32, 9, 11, '#e8482e', '#7d5a58');
  const [tx, ty] = project([x, y, 74]);
  // Gegabeltes Stirnhorn.
  horn(b, tx, ty + 12, tx - 2, ty - 26, 7, 6);
  for (const side of [-1, 1]) horn(b, tx, ty - 12, tx + side * 14, ty - 32, side * 5, 3.4);
  const [gx, gy] = project([x + 0.02, y + 0.92, 0]);
  burrow(b, x + 0.02, y + 0.92, 0.25, 25);
  for (const side of [-1, 1]) {
    horn(b, gx + side * 16, gy - 4, gx + side * 15, gy - 41, side * 17, 5.4);
    horn(b, gx + side * 25, gy - 20, gx + side * 13, gy - 23, 0, 2.6);
  }
  // Übungsplatz.
  const [px, py] = project([0.6, 0.44, 0]);
  dab(b.ground, px, py, 40, 18, 0, 'rgba(230,190,120,0.75)');
  archeryTarget(b, 0.92, -0.1, 1.1);
  for (const [dx, dy] of [[0.56, 0.36], [1.02, 0.38]] as const) trainingDummy(b, dx, dy);
  weaponRack(b, 0.96, 0.84);
  warDrum(b, 0.34, 1.02);
  torch(b, -0.96, 0.98, 15);
  kit.fence(b, 1.4, false);
}

/** Offene Schale aus Waben: hinten Hornkranz, vorn nur ein niedriger Rand, damit die Schützen frei stehen. */
function platform(b: Brush, r: number, z: number, horns: number): void {
  const cup = hive(b, 0, 0, [[r * 0.6, z - 16], [r * 0.86, z - 9], [r, z - 1]], KH.comb, 5);
  ribs(b, cup, 7, 2.6);
  for (let i = 0; i < horns; i += 1) {
    const a = Math.PI * (0.8 + (i / (horns - 1)) * 0.9);
    const [px, py] = project([Math.cos(a) * r, Math.sin(a) * r, z]);
    const side = px / (r * 45);
    horn(b, px, py + 2, px + side * 5, py - 19, side * 8, 2.8);
  }
  paintSurface(b.ctx, innerWall(0, 0, r * 1.02, z - 1, z + 8), { color: KH.shell, style: 'hex', rows: 2, columns: Math.round(r * 30), rng: b.rng, gap: 0.6, shade: () => 0.8 });
  const rim = (points: readonly (readonly [number, number])[]): void => {
    line(b.ctx, points, KH.chitinDark, 3.8);
    line(b.ctx, points.map(([x, y]) => [x, y - 0.7] as const), '#d99b58', 1.9);
  };
  rim(Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (0.75 + i / 20); return project([Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, z + 8]); }));
  roundDeck(b, 0, 0, r, z, '#b8783f');
  const front = cylinder(0, 0, r * 1.03, z - 3, z + 7);
  paintSurface(b.ctx, front, { color: KH.comb, style: 'hex', rows: 2, columns: Math.round(r * 34), rng: b.rng, gap: 0.6, accent: { color: KH.combLight, chance: 0.3 } });
  rim(Array.from({ length: 25 }, (_, i) => project(front(i / 24, 1))));
}

/** Kleiner Schwarmposten: Wabenstiel mit offener Schale für zwei Schützen. */
function smallOutpost(b: Brush): void {
  kit.ground(b);
  const z = DECK_HEIGHT.khitari.smallOutpost;
  contactShadow(b, 0, 0, 0.34);
  flagPole(b, -0.24, -0.3, z, z + 45, 11);
  const stem = hive(b, 0, 0, [[0.34, 0], [0.25, 10], [0.2, 24], [0.25, z - 13]], '#c98338', 4.8);
  ribs(b, stem, 5, 3);
  combWindow(b, stem, around(0.45), 0.52, 3.6);
  platform(b, 0.41, z, 5);
  burrow(b, -0.05, 0.33, 0.12, 13);
  pot(b, 0.36, 0.24, 0.7);
}

/** Großer Schwarmposten: breiter Stock mit Hornkranz und Späherturm, oben Platz für drei Schützen. */
function largeOutpost(b: Brush): void {
  kit.ground(b);
  const z = DECK_HEIGHT.khitari.largeOutpost;
  kit.tower(b, { x: 0.1, y: -0.7, r: 0.21, h: z + 24, rise: 26, roof: KH.combLight, door: false, windows: 1 });
  contactShadow(b, 0, 0, 0.64);
  const body = hive(b, 0, 0, [[0.62, 0], [0.6, 12], [0.5, 28], [0.52, z - 13]], '#c98338', 5.6);
  ribs(b, body, 6, 3.6);
  for (const [side, v] of [[-0.98, 0.5], [0.3, 0.5], [0.95, 0.5]] as const) combWindow(b, body, around(side), v, 4.6);
  platform(b, 0.74, z, 7);
  burrow(b, -0.12, 0.62, 0.19, 19);
  weaponRack(b, -0.72, 0.62);
  torch(b, 0.24, 0.84, 14);
  amberCrystal(b, 0.82, 0.32, 0.9);
}

/** Brutfarm: Wabenwände voller Larven, ein Brutstock und ein Kampfkäfer im Gehege. */
function beastFarm(b: Brush): void {
  kit.ground(b);
  kit.fence(b, 1.4, true);
  // Zwei Wabenwände im Winkel, in den Zellen reift die Brut.
  const block = { x: 0.32, y: -1.14, w: 1.5, d: 0.16, z: 0, h: 46 };
  contactShadow(b, 0.3, -1.06, 0.7, 0.4);
  paintSurface(b.ctx, rightWall(block), { color: KH.chitin, style: 'plank', rows: 1, columns: 2, rng: b.rng });
  const wall = leftWall(block);
  paintSurface(b.ctx, wall, { color: KH.shell, style: 'plain', rows: 1, columns: 1, rng: b.rng });
  for (let row = 0; row < 4; row += 1) for (let i = 0; i < 6; i += 1) {
    const u = 0.1 + (i + (row % 2) * 0.5) * 0.155;
    if (u > 0.95) continue;
    combWindow(b, wall, u, 0.15 + row * 0.24, 5);
    if ((row * 5 + i * 3) % 4 !== 0) onSurface(b.ctx, wall, u, 0.15 + row * 0.24, () => larva(b.ctx, 0, 1, 0.56));
  }
  for (const u of [0, 0.25, 0.5, 0.75, 1]) { const [px, py] = project(wall(u, 1)); horn(b, px, py + 3, px + 2, py - 12, 3, 2.6); }
  const x = -0.68;
  const y = -0.52;
  contactShadow(b, x, y, 0.64);
  const shell = hive(b, x, y, dome(0.6, 0, 62), KH.comb, 5.8);
  ribs(b, shell, 6, 3.8);
  for (const [side, v] of [[-0.95, 0.3], [0.7, 0.32], [0.1, 0.56]] as const) combWindow(b, shell, around(side), v, 4.8);
  const [tx, ty] = project([x, y, 62]);
  for (const side of [-1, 1]) horn(b, tx + side * 3, ty + 4, tx + side * 11, ty - 17, side * 10, 3);
  // Ein großes leuchtendes Ei krönt den Brutstock.
  const egg = b.ctx.createRadialGradient(tx - 3, ty - 13, 0, tx, ty - 8, 13);
  egg.addColorStop(0, b.lit ? '#fffbe0' : '#d5cab4');
  egg.addColorStop(0.6, b.lit ? '#ffc65a' : '#a8916c');
  egg.addColorStop(1, b.lit ? '#d07a24' : '#6d5a4c');
  dab(b.ctx, tx, ty - 8, 9.2, 12.4, 0, KH.chitinDark);
  dab(b.ctx, tx, ty - 8, 8, 11.2, 0, egg);
  b.emitters.push({ kind: 'window', x: tx, y: ty - 8, size: 22 });
  burrow(b, x - 0.04, y + 0.64, 0.23, 22);
  warBeetle(b, 0.62, 0.3, 1.2, '#a8482c', KH.amber);
  eggNest(b, -0.92, 0.84, 1.1, ['#ffe0a0', '#ffc65a', '#f6d6b0'], '#b98a4a');
  pot(b, 1.12, 0.62, 1.1);
  pot(b, 1.16, 0.84, 0.85);
  eggNest(b, 0.62, 1.08, 0.8, ['#ffc65a', '#ffe0a0'], '#b98a4a');
  torch(b, -1.18, 0.4, 15);
  kit.fence(b, 1.4, false);
}

/** Beschwörerstätte: violetter Drehturm mit schwebendem Auge im Hornkranz, davor ein glühender Bannkreis. */
function mageTower(b: Brush): void {
  kit.ground(b);
  const x = -0.16;
  const y = -0.24;
  const tone = '#b77bff';
  contactShadow(b, x, y, 0.6);
  const foot = hive(b, x, y, [[0.56, 0], [0.55, 10], [0.4, 24], [0.31, 36]], '#7d5890', 5.4);
  ribs(b, foot, 6, 3.6);
  const shaft = hive(b, x, y, [[0.3, 35], [0.25, 52], [0.27, 68], [0.39, 80]], '#8d6796', 5);
  // Leuchtendes Band windet sich um den Turm.
  for (const start of [0, 0.5]) {
    const path = Array.from({ length: 15 }, (_, i) => project(shaft(0.24 + (i / 14) * 0.52, Math.min(1, start + (i / 14) * 0.48))));
    line(b.ctx, path, '#33203f', 4);
    line(b.ctx, path, b.lit ? '#d6a8ff' : '#7d7088', 2);
  }
  for (const side of [-0.9, 0.62]) combWindow(b, foot, around(side), 0.42, 4.4);
  const [tx, ty] = project([x, y, 80]);
  dab(b.ctx, tx, ty, 19, 9.4, 0, KH.chitinDark);
  dab(b.ctx, tx, ty - 0.8, 16.6, 7.8, 0, '#5b3f6b');
  dab(b.ctx, tx, ty - 0.8, 10, 4.4, 0, b.lit ? '#d6a8ff' : '#7d7088');
  for (const side of [-1, 1]) {
    horn(b, tx + side * 9, ty - 5, tx + side * 10, ty - 42, side * 18, 3.4);
    horn(b, tx + side * 17, ty + 1, tx + side * 14, ty - 50, side * 34, 4.4);
  }
  // Schwebendes Auge.
  facetEye(b, tx, ty - 25, 12, 12, tone, '#6d6478');
  dab(b.ctx, tx, ty - 25, 3, 8.4, 0, '#23122e');
  dab(b.ctx, tx - 1, ty - 29, 1, 1.8, 0, '#ffffff');
  b.emitters.push({ kind: 'motes', x: tx, y: ty - 24, size: 28, color: '#e2c2ff' }, { kind: 'window', x: tx, y: ty - 25, size: 40 });
  burrow(b, x - 0.12, y + 0.58, 0.16, 16);
  // Bannkreis aus Rippensteinen.
  const [cx, cy] = project([0.6, 0.42, 0]);
  const ring = (rx: number, color: string, width: number): void => line(b.ctx, Array.from({ length: 31 }, (_, i) => [cx + Math.cos((i / 15) * Math.PI) * rx, cy + Math.sin((i / 15) * Math.PI) * rx * 0.5] as const), color, width);
  dab(b.ctx, cx, cy, 21, 10.5, 0, '#4a3654');
  dab(b.ctx, cx, cy - 1, 20, 9.8, 0, '#6d5478');
  ring(16.6, b.lit ? '#d6a8ff' : '#8d8098', 1.7);
  for (let i = 0; i < 6; i += 1) line(b.ctx, [i, i + 2].map((k) => [cx + Math.sin((k / 3) * Math.PI) * 15, cy + Math.cos((k / 3) * Math.PI) * 7.5] as const), b.lit ? '#f0d8ff' : '#9a8fa3', 1.1);
  // Aufsteigender Geist im Kreis, nur in Betrieb.
  if (b.lit) {
    const ghost = b.ctx.createLinearGradient(0, cy - 26, 0, cy);
    ghost.addColorStop(0, 'rgba(238,214,255,0.95)');
    ghost.addColorStop(1, 'rgba(183,123,255,0.1)');
    b.ctx.fillStyle = ghost;
    b.ctx.beginPath();
    b.ctx.moveTo(cx - 6, cy);
    b.ctx.bezierCurveTo(cx - 13, cy - 13, cx - 8, cy - 27, cx, cy - 27);
    b.ctx.bezierCurveTo(cx + 8, cy - 27, cx + 13, cy - 13, cx + 6, cy);
    b.ctx.closePath();
    b.ctx.fill();
    for (const side of [-1, 1]) dab(b.ctx, cx + side * 3, cy - 18, 1.5, 2.2, 0, '#4a2a68');
  }
  b.emitters.push({ kind: 'motes', x: cx, y: cy - 10, size: 18, color: '#e2c2ff' });
  for (const [ox, oy] of [[-21, 1], [21, 1], [-11, 9], [11, 9]] as const) {
    poly(b.ctx, [[cx + ox - 2.6, cy + oy], [cx + ox - 1.8, cy + oy - 9], [cx + ox + 1, cy + oy - 11], [cx + ox + 2.8, cy + oy]], '#33203f');
    poly(b.ctx, [[cx + ox - 1.8, cy + oy - 0.6], [cx + ox - 1.2, cy + oy - 8.4], [cx + ox + 0.4, cy + oy - 9.6], [cx + ox + 0.6, cy + oy - 0.6]], '#a48bb5');
  }
  pot(b, -0.62, 0.5, 0.9);
  amberCrystal(b, 0.78, -0.3, 0.9);
}

export const khitariGuard: Partial<Record<BuildingId, (b: Brush) => void>> = { barracks, smallOutpost, largeOutpost, beastFarm, mageTower };
