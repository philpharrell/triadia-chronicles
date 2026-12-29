import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, jitter, lit, mix } from '../kit/color';
import type { Vec3 } from '../kit/iso3d';
import { paintSurface, project, readable } from '../kit/iso3d';
import { box, chimney, contactShadow, crate, doorOn, flagPole, sack, shrub, torch, windowOn } from '../kit/props';
import { weaponRack } from '../kit/setpieces';
import type { Block } from '../kit/shapes';
import { hipRoof, leftWall } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import type { Ware } from './craftProps';
import { anvil, crag, greatScales, hearth, oreCart, portal, rails, vault, ware } from './craftProps';
import { ALL_NATIONS, gonfalon, heater, sword } from './guardProps';
import { beam, column, stairs, SY, sylvarisKit as kit, templeRoof, walls } from './sylvarisKit';

const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;
const GOTHIC = { frame: SY.gold, shape: 'gothic' } as const;

/** Marktstand unter einem gebogenen Riesenblatt auf goldenen Stäben. */
function leafStall(b: Brush, x: number, y: number, color: string, goods: readonly (readonly [Ware, string])[]): void {
  contactShadow(b, x, y, 0.3, 0.45);
  for (const [ox, oy, z] of [[-0.3, -0.2, 27], [0.3, -0.2, 27]] as const) beam(b, [[x + ox, y + oy, 0], [x + ox, y + oy, z]], 1.9, SY.gold);
  box(b, { x, y: y + 0.02, w: 0.6, d: 0.28, z: 0, h: 10 }, SY.woodLight, 'plank', 1, 7);
  goods.forEach(([kind, tone], i) => {
    const [px, py] = project([x - 0.22 + (i / Math.max(1, goods.length - 1)) * 0.44, y + 0.04, 11]);
    ware(b.ctx, px, py - 1, kind, tone);
  });
  for (const ox of [-0.3, 0.3]) beam(b, [[x + ox, y + 0.2, 0], [x + ox, y + 0.2, 21]], 1.9, SY.gold);
  /** Blattfläche: Spitzen an beiden Enden, in der Mitte breit und hochgewölbt. */
  const leaf = (u: number, v: number): Vec3 => {
    const t = u * 2 - 1;
    const half = Math.max(0, 1 - Math.abs(t) ** 2.3) * 0.4;
    return [x + t * 0.52, y + 0.02 + (1 - 2 * v) * half, 34 - Math.abs(2 * v - 1) ** 1.6 * 10 - Math.abs(t) ** 2.4 * 7];
  };
  const edge = (v: number): (readonly [number, number])[] => Array.from({ length: 19 }, (_, i) => project(leaf(i / 18, v)));
  paintSurface(b.ctx, (u, v) => leaf(u, 0.5 + v * 0.5), { ...PLAIN, color, rng: b.rng, shade: () => 0.86 });
  paintSurface(b.ctx, (u, v) => leaf(u, v * 0.5), { ...PLAIN, color, rng: b.rng });
  line(b.ctx, [...edge(0), ...edge(1).reverse()], css(mix(color, '#1c2436', 0.55)), 1.6);
  for (let i = 2; i < 17; i += 2) line(b.ctx, [project(leaf(i / 18 - 0.05, 0.5)), project(leaf(i / 18 + 0.03, 0.04))], css(mix(color, '#fff6cf', 0.5)), 0.8);
  line(b.ctx, edge(0.5), '#7a531c', 2.6);
  line(b.ctx, edge(0.5), SY.gold, 1.4);
  for (const u of [0, 1]) { const [px, py] = project(leaf(u, 0.5)); dab(b.ctx, px, py, 1.8, 1.8, 0, SY.gold); }
}

/** Marktplatz: Säulenhalle mit goldener Waage auf dem First, davor Stände unter Riesenblättern. */
function market(b: Brush): void {
  kit.ground(b);
  stairs(b, 0, 0, 2.74, 2.74, 1, 3);
  leafStall(b, 0.72, -1.02, '#e8c95a', [['apple', '#d8503f'], ['bread', '#d99a52'], ['apple', '#8fbf4d']]);
  const hall: Block = { x: -0.42, y: -0.5, w: 1.44, d: 0.96, z: 9, h: 27 };
  contactShadow(b, hall.x, hall.y, 0.86, 0.5);
  stairs(b, hall.x, hall.y, 1.72, 1.26, 2, 9);
  // Hinterwand mit Regal, davor offene Säulen.
  const rear = walls(b, { ...hall, x: hall.x - 0.1, y: hall.y - 0.24, w: 1.2, d: 0.5 }, 4);
  doorOn(b, rear.left, 0.32, 11, 19, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  for (const u of [0.7, 0.9]) windowOn(b, rear.left, u, 0.26, 5, 13, GOTHIC);
  windowOn(b, rear.right, 0.5, 0.26, 5, 13, GOTHIC);
  for (const y of [-0.9, -0.5]) column(b, hall.x + 0.74, y, 9, 27, 0.055);
  for (const x of [-0.72, -0.24, 0.26, 0.74]) column(b, hall.x + x, hall.y + 0.52, 9, 27, 0.055);
  templeRoof(b, { ...hall, z: 8 }, { over: 0.2, rise: 28, sweep: 0.42, flare: 4 }, 0.76);
  const [sx, sy] = project([hall.x, hall.y, 62]);
  greatScales(b, sx, sy, 1.12, ['#ffd257', '#8fbf4d'], SY.gold);
  leafStall(b, 1.02, -0.2, SY.roof, [['jar', '#7a3f2a'], ['cloth', '#c9507a'], ['jar', '#e2b93b']]);
  leafStall(b, -0.92, 0.62, '#5a9a45', [['cheese', '#f0bf4a'], ['jar', '#6a3a26'], ['bread', '#d99a52']]);
  leafStall(b, 0.86, 0.66, '#d9efc4', [['fish', '#8fb6cc'], ['apple', '#e08a3c'], ['fish', '#8fb6cc']]);
  // Kakaosäcke und ein Blütenkübel am Eingang.
  sack(b, 0.28, 0.98, SY.cocoa);
  sack(b, 0.44, 1.06, '#e2cfa2');
  crate(b, 0.22, 1.2, 0, 0.19);
  torch(b, -0.5, 1.26, 15);
  torch(b, 0.04, 1.26, 15);
  shrub(b, 1.24, 1.2, 5.4, SY.leaf, '#fff2c9');
  shrub(b, -1.28, 1.24, 5, SY.leaf, '#ffd35c');
}

/** Goldene Taube mit Zweig, (px, py) ist ihr Fuß. */
function dove(b: Brush, px: number, py: number, s: number): void {
  const { ctx } = b;
  const shape = (points: readonly (readonly [number, number, number, number])[], start: readonly [number, number], fill: string): void => {
    ctx.beginPath();
    ctx.moveTo(px + start[0] * s, py + start[1] * s);
    for (const [cx, cy, x, y] of points) ctx.quadraticCurveTo(px + cx * s, py + cy * s, px + x * s, py + y * s);
    ctx.closePath();
    ctx.strokeStyle = '#7a531c';
    ctx.lineWidth = 1.8 * s;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  readable(ctx, px, () => {
    shape([[20, -34, 17, -40], [16, -30, 19, -27], [14, -22, 14, -18], [8, -14, 1, -12]], [-1, -20], '#e2c36a');
    shape([[14, -8, 20, -9], [14, -4, 17, -1], [8, -3, 3, -4]], [4, -10], '#f3d683');
    shape([[-12, -23, -13, -17], [-10, -4, 0, -3], [10, -5, 8, -12], [2, -18, -5, -16], [-6, -21, -8, -22]], [-8, -22], '#fff8e2');
    shape([[-12, -32, -24, -36], [-20, -30, -22, -26], [-16, -26, -16, -21], [-12, -20, -10, -15], [-2, -10, 3, -14]], [1, -20], '#fff0c0');
    for (const [x, y] of [[-20, -31], [-16, -25], [-10, -19]] as const) line(ctx, [[px + x * s, py + y * s], [px + (x * 0.4 - 0.6) * s, py + (y * 0.5 - 8) * s]], '#c99a3a', 0.9 * s);
    dab(ctx, px - 10 * s, py - 18.6 * s, 0.9 * s, 0.9 * s, 0, '#3d2a1c');
    poly(ctx, [[px - 12.4 * s, py - 18.4 * s], [px - 16.4 * s, py - 16.6 * s], [px - 12.4 * s, py - 16 * s]], '#e08a2f');
    line(ctx, [[px - 15 * s, py - 16.6 * s], [px - 21 * s, py - 12 * s]], '#4a6b2c', 1.1 * s);
    for (const [x, y] of [[-17, -16.4], [-17.4, -12.8], [-20, -14.6], [-21, -10.4]] as const) dab(ctx, px + x * s, py + y * s, 2 * s, 1.1 * s, 0.7, SY.leaf);
  });
  b.emitters.push({ kind: 'glint', x: px, y: py - 24 * s, size: 10 * s });
}

/** Botschaft: weiße Halle mit den Bannern der drei Völker zwischen den Säulen, auf dem Dach eine goldene Taube. */
function embassy(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, -0.04, 0.92, 0.5);
  stairs(b, 0, 0, 1.78, 1.7, 2, 8);
  const block: Block = { x: -0.06, y: -0.14, w: 1.08, d: 0.92, z: 8, h: 34 };
  const { left, right } = walls(b, block, 3);
  doorOn(b, left, 0.5, 12, 22, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  for (const u of [0.28, 0.72]) windowOn(b, right, u, 0.26, 5.4, 17, GOTHIC);
  for (const y of [-0.52, -0.06, 0.4]) column(b, 0.66, y, 8, 33, 0.05);
  for (const x of [-0.66, -0.26, 0.26]) column(b, x, 0.56, 8, 33, 0.05);
  templeRoof(b, { x: 0, y: -0.02, w: 1.4, d: 1.2, z: 7, h: 34 }, { over: 0.14, rise: 19, sweep: 0.45, flare: 7 }, 0.3);
  const loft: Block = { x: 0, y: -0.02, w: 0.5, d: 0.46, z: 52, h: 14 };
  const upper = walls(b, loft, 2);
  for (const wall of [upper.left, upper.right]) windowOn(b, wall, 0.5, 0.2, 5, 9, GOTHIC);
  templeRoof(b, loft, { over: 0.2, rise: 17, sweep: 0.4, flare: 6 }, 0, SY.roofDeep);
  const [dx, dy] = project([0, -0.02, 82]);
  dab(b.ctx, dx, dy, 6.4, 3.2, 0, '#7a531c');
  dab(b.ctx, dx, dy - 1, 5.4, 2.6, 0, SY.gold);
  dove(b, dx, dy, 0.86);
  // Banner an der Traufe: Hier ist jedes Volk willkommen.
  ALL_NATIONS.forEach((nation, i) => {
    const [px, py] = project([[-0.46, 0.46, 0.7][i] ?? 0, [0.6, 0.6, 0.16][i] ?? 0, 38]);
    gonfalon(b, px, py, 10.4, 27, nation, i > 1 ? 0.52 : 0.76);
  });
  // Teppich über die Stufen.
  const carpet = (x0: number, x1: number, color: string): void => poly(b.ctx, [project([x0, 0.36, 8.4]), project([x1, 0.36, 8.4]), project([x1, 0.78, 8.4]), project([x1, 0.96, 0]), project([x0, 0.96, 0]), project([x0, 0.78, 8.4])], color);
  carpet(-0.19, 0.09, SY.gold);
  carpet(-0.16, 0.06, '#2f7a4c');
  flagPole(b, 0.86, -0.7, 0, 62, 12);
  flagPole(b, -0.84, 0.72, 0, 56, 12);
  shrub(b, 0.84, 0.86, 4.8, SY.leaf, '#fff2c9');
}

/** Mine: heller Fels mit gotischem Steinportal, silbernen Erzadern und einer goldbeschlagenen Lore. */
function mine(b: Brush): void {
  kit.ground(b);
  crag(b, 0.34, -0.46, 0.5, 46, '#b3ab98');
  crag(b, -0.38, -0.42, 0.54, 62, '#c4bca8');
  crag(b, 0.62, 0.12, 0.3, 24, '#aea690');
  // Silberne Adern und Farn auf dem Fels.
  for (const [x, y, z, turn] of [[-0.24, -0.1, 34, 1], [0.44, -0.16, 26, -1], [-0.5, -0.06, 18, -1]] as const) {
    const [px, py] = project([x, y, z]);
    const vein = [[px, py - 9], [px + 3 * turn, py - 4], [px + 1 * turn, py + 1], [px + 5 * turn, py + 7]] as const;
    line(b.ctx, vein, '#5d6680', 3);
    line(b.ctx, vein, '#dfe9f6', 1.4);
    b.emitters.push({ kind: 'glint', x: px + 2 * turn, y: py - 2, size: 6, color: '#dcecff' });
  }
  for (const [x, y, z, r] of [[-0.44, -0.26, 54, 8], [0.38, -0.3, 40, 8], [0.62, 0.16, 22, 6], [-0.74, -0.1, 14, 6]] as const) {
    const [px, py] = project([x, y, z]);
    for (let i = 0; i < 30; i += 1) dab(b.ctx, px + (b.rng() * 2 - 1) * r, py + (b.rng() * 2 - 1) * r * 0.5, 2.3, 1.1, b.rng() * 3, css(lit(jitter(SY.leaf, 0.15, b.rng), 0.36 + b.rng() * 0.44)));
  }
  // Steinernes Tonnengewölbe mit goldenem Rahmen.
  const tunnel = vault(-0.14, -0.1, 0.36, 0.7, 34);
  paintSurface(b.ctx, tunnel, { color: SY.stone, style: 'brick', rows: 11, columns: 5, rng: b.rng, jitter: 0.06, gap: 0.4 });
  portal(b, -0.14, 0.36, 20, 28, { dark: '#7a531c', light: SY.stone, shape: 'gothic' });
  const [kx, ky] = project([-0.14, 0.38, 35]);
  // Zwei gekreuzte Hacken über dem Tor.
  for (const side of [-1, 1]) {
    line(b.ctx, [[kx + side * 10, ky + 10], [kx - side * 11, ky - 9]], '#4a2d26', 3.2);
    line(b.ctx, [[kx + side * 10, ky + 10], [kx - side * 11, ky - 9]], SY.woodLight, 1.7);
    for (const [w, color] of [[4, '#7a531c'], [2.4, '#f3cf6a']] as const) {
      b.ctx.strokeStyle = color;
      b.ctx.lineWidth = w;
      b.ctx.beginPath();
      b.ctx.moveTo(kx - side * 18, ky);
      b.ctx.quadraticCurveTo(kx - side * 14.6, ky - 11.4, kx - side * 3.6, ky - 15.6);
      b.ctx.stroke();
    }
  }
  for (const x of [-0.6, 0.32]) {
    column(b, x, 0.42, 0, 15, 0.05);
    const [px, py] = project([x, 0.42, 19]);
    dab(b.ctx, px, py, 3.6, 4.2, 0, '#7a531c');
    dab(b.ctx, px, py, 2.6, 3.2, 0, b.lit ? '#ffe08a' : '#8593a8');
    b.emitters.push({ kind: 'window', x: px, y: py, size: 11 });
  }
  rails(b, -0.14, 0.4, 0.94);
  oreCart(b, -0.14, 0.72, SY.woodLight, SY.gold, '#9aa8c4');
  crate(b, 0.42, 0.78, 0, 0.2);
  crate(b, 0.62, 0.68, 0, 0.17);
  shrub(b, 0.84, 0.5, 4.8, SY.leaf, '#fff2c9');
}

/** Waffenschmiede: Steinhaus mit offener Schmiedehalle, davor steckt ein Riesenschwert im Fels. */
function weaponsmith(b: Brush): void {
  kit.ground(b);
  chimney(b, 0.22, -0.72, 0, 82, SY.stoneDark, 0.13);
  const block: Block = { x: -0.34, y: -0.26, w: 0.88, d: 0.86, z: 5, h: 28 };
  contactShadow(b, 0, -0.2, 0.9);
  stairs(b, 0.02, -0.24, 1.66, 1.06, 1, 5);
  // Rückwand der offenen Schmiedehalle mit aufgehängten Klingen.
  const wall = leftWall({ x: 0.46, y: -0.62, w: 0.78, d: 0, z: 5, h: 26 });
  paintSurface(b.ctx, wall, { color: SY.stoneDark, style: 'brick', rows: 6, columns: 6, rng: b.rng, gap: 0.4, shade: () => 0.74 });
  for (const u of [0.34, 0.56, 0.78]) { const [px, py] = project(wall(u, 0.86)); sword(b.ctx, px, py, Math.PI, 15, 0.62, { hilt: SY.gold }); }
  const { left } = walls(b, block, 3);
  doorOn(b, left, 0.34, 11, 19, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  windowOn(b, left, 0.78, 0.28, 5.4, 12, GOTHIC);
  for (const [px, py] of [[0.8, -0.62], [0.8, -0.1], [0.24, -0.1]] as const) column(b, px, py, 5, 25, 0.05);
  // Pultdach der Halle und Hauptdach.
  const lean: Block = { x: 0.5, y: -0.38, w: 0.72, d: 0.62, z: 5, h: 25 };
  const shed = hipRoof(lean, { over: 0.1, rise: 13, sweep: 0.3, flare: 4 }, 0.5);
  shed.forEach((face, i) => paintSurface(b.ctx, face, { color: '#3f8f7c', style: 'shingle', rows: 5, columns: 9, rng: b.rng, jitter: 0.12, gap: 0.4, accent: { color: SY.roofAlt, chance: i % 2 ? 0.14 : 0.1 } }));
  for (const [face, v] of [[2, 0.005], [3, 0.005]] as const) {
    const surface = shed[face];
    if (!surface) continue;
    const path = Array.from({ length: 9 }, (_, i) => project(surface(i / 8, v)));
    line(b.ctx, path, '#7a531c', 2.6);
    line(b.ctx, path, '#f3cf6a', 1.4);
  }
  templeRoof(b, { ...block, z: 4 }, { over: 0.17, rise: 30, sweep: 0.5, flare: 6 }, 0.34);
  // Esse und Amboss im Freien, damit die Glut zu sehen ist.
  hearth(b, 0.74, 0.18, 0.21, 13, SY.stoneDark, 'brick', 9);
  const [ax, ay] = project([0.24, 0.56, 0]);
  anvil(b, ax, ay, 1.12, true);
  // Riesenschwert im Stein als Wahrzeichen.
  const [sx, sy] = project([0.8, 0.7, 0]);
  contactShadow(b, 0.8, 0.7, 0.18, 0.5);
  sword(b.ctx, sx, sy - 50, Math.PI, 46, 1.2, { hilt: '#f3c94f', grip: '#2f7a4c' });
  for (const [ox, oy, r, color] of [[-7, 0, 5.4, '#a79f8c'], [6.4, 0.6, 5.8, '#989080'], [0, 3, 6.6, '#c4bca8']] as const) {
    dab(b.ctx, sx + ox, sy + oy - 2, r + 0.7, r * 0.8 + 0.7, 0, '#4a4350');
    dab(b.ctx, sx + ox, sy + oy - 2, r, r * 0.8, 0, color);
    dab(b.ctx, sx + ox - 1, sy + oy - 4, r * 0.5, r * 0.26, 0, 'rgba(255,250,230,0.6)');
  }
  b.emitters.push({ kind: 'glint', x: sx, y: sy - 24, size: 10 });
  weaponRack(b, -0.5, 0.66);
  const [hx, hy] = project([-0.24, 0.72, 0]);
  heater(b.ctx, hx, hy - 9, 0.8, SY.roof, SY.gold, 'leaf');
}

export const sylvarisWorks: Partial<Record<BuildingId, (b: Brush) => void>> = { market, embassy, mine, weaponsmith };
