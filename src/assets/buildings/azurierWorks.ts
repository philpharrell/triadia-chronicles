import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import { disc, stripes } from '../kit/civic';
import { css, lit, mix } from '../kit/color';
import { paintSurface, project } from '../kit/iso3d';
import { barrel, chimney, contactShadow, crate, doorOn, flagPole, shrub, stonePile, torch, windowOn } from '../kit/props';
import { stall, weaponRack } from '../kit/setpieces';
import { cylinder, facing, revolve } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import { AZ, azurierKit as kit, gear, lampString, softRoof } from './azurierKit';
import type { Ware } from './craftProps';
import { anvil, crag, embers, greatScales, oreCart, portal, rails, vault, ware } from './craftProps';
import { ALL_NATIONS, gonfalon } from './guardProps';

const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;
const ROUND = { frame: AZ.timber, shape: 'round' } as const;

/** Runder Stand unter einem gestreiften Pilzschirm. */
function capStall(b: Brush, x: number, y: number, color: string, goods: readonly (readonly [Ware, string])[]): void {
  contactShadow(b, x, y, 0.32, 0.45);
  const pole = project([x, y, 0]);
  paintSurface(b.ctx, cylinder(x, y, 0.27, 0, 10), { color: '#b57d4e', style: 'plank', rows: 1, columns: 13, rng: b.rng, gap: 0.5 });
  const [px, py] = project([x, y, 10]);
  dab(b.ctx, px, py, 13.6, 6.9, 0, '#7a4c33');
  dab(b.ctx, px, py - 0.6, 13, 6.4, 0, '#d3a06a');
  line(b.ctx, [[pole[0], py], [pole[0], py - 24]], '#5d3828', 3);
  line(b.ctx, [[pole[0] - 0.6, py], [pole[0] - 0.6, py - 24]], '#cf9a63', 1.2);
  goods.forEach(([kind, tone], i) => {
    const a = Math.PI * (0.94 - (i / Math.max(1, goods.length - 1)) * 0.88);
    ware(b.ctx, px + Math.cos(a) * 9.4, py + Math.sin(a) * 3.6 - 1.6, kind, tone);
  });
  const cap = revolve(x, y, [[0.45, 25], [0.42, 29], [0.28, 37], [0.12, 41], [0.02, 42]], true);
  stripes(b, cap, 12, [color, '#fff1d8']);
  for (let i = 0; i <= 13; i += 1) {
    const [qx, qy] = project(revolve(x, y, [[0.45, 25], [0.45, 26]])(i / 13, 0));
    dab(b.ctx, qx, qy + 0.8, 2.3, 2.8, 0, css(lit(i % 2 ? '#fff1d8' : color, 0.62 - i * 0.02)));
  }
  dab(b.ctx, px, py - 32.6, 2.2, 2.2, 0, '#f0c04e');
}

/** Marktplatz: runde Halle mit Riesenwaage, davor Stände unter Pilzschirmen und ein Handkarren. */
function market(b: Brush): void {
  kit.ground(b);
  const [cx, cy] = project([0.2, 0.3, 0]);
  dab(b.ground, cx, cy, 50, 25, 0, 'rgba(214,196,168,0.55)');
  stall(b, 0.62, -1.08, AZ.roof, ['#e08a3c', '#d8503f', '#8fbf4d']);
  capStall(b, -1.1, 0.02, AZ.teal, [['fish', '#8fb6cc'], ['jar', '#c9702c'], ['fish', '#8fb6cc']]);
  const x = -0.46;
  const y = -0.46;
  kit.house(b, { x, y, r: 0.66, h: 31, rise: 17, roof: AZ.blue, windows: 0, door: false });
  const wall = cylinder(x, y, 0.66, 0, 31);
  doorOn(b, wall, facing(-0.42), 13, 19, { frame: AZ.timber, fill: AZ.blue, shape: 'arch' });
  for (const side of [0.3, 0.84, -1]) windowOn(b, wall, facing(side), 0.36, 7.6, 8, ROUND);
  paintSurface(b.ctx, cylinder(x, y, 0.3, 41, 52), { ...PLAIN, color: AZ.plaster, rng: b.rng });
  disc(b, x, y, 0.36, 52, 4, '#e2b24a');
  const [sx, sy] = project([x, y, 56]);
  greatScales(b, sx, sy, 1.12, ['#ffd257', '#d8503f']);
  stall(b, 1.06, -0.26, '#4f93c8', ['#f3d38a', '#c98b4b', '#e8e0d0']);
  lampString(b, [-1.34, 0.72, 34], [-0.62, 1.3, 34], 6);
  for (const [px, py] of [[-1.34, 0.72], [-0.62, 1.3]] as const) { const foot = project([px, py, 0]); line(b.ctx, [foot, [foot[0], foot[1] - 35]], '#7a4c33', 1.9); }
  // Der Weg zur Tür bleibt frei, die Stände säumen ihn.
  capStall(b, -1.02, 0.84, AZ.roof, [['mushroom', '#d8503f'], ['mushroom', '#e08a3c'], ['jar', '#6f9fc8'], ['mushroom', '#a8527a']]);
  capStall(b, 1.04, 0.58, AZ.plum, [['cheese', '#f0bf4a'], ['bread', '#d99a52'], ['cloth', '#d8503f'], ['apple', '#8fbf4d']]);
  // Handkarren voller Säcke am Rand des Platzes.
  const [kx, ky] = project([0.44, 1.16, 0]);
  dab(b.ground, kx, ky + 1.6, 12, 3.6, 0, 'rgba(36,24,48,0.3)');
  line(b.ctx, [[kx - 18, ky - 4], [kx - 6, ky - 9]], '#7a4c33', 2);
  poly(b.ctx, [[kx - 9, ky - 13], [kx + 11, ky - 13], [kx + 8.6, ky - 4], [kx - 7, ky - 4]], '#5d3828');
  poly(b.ctx, [[kx - 8, ky - 12], [kx + 10, ky - 12], [kx + 7.8, ky - 5], [kx - 6.2, ky - 5]], '#c08a55');
  for (const [ox, tone] of [[-4, '#d9bd8c'], [2, '#c9a873'], [7, '#e2cfa2']] as const) { dab(b.ctx, kx + ox, ky - 15, 4.4, 4, 0, '#7a5a3c'); dab(b.ctx, kx + ox - 0.4, ky - 15.4, 3.7, 3.3, 0, tone); }
  for (const [r, color] of [[5.4, '#4c2f26'], [4, '#c08a55'], [1.5, '#4c2f26']] as const) dab(b.ctx, kx + 1, ky - 3, r, r, 0, color);
  crate(b, 1.24, 1.12, 0, 0.2);
  barrel(b, 1.3, 0.92, 0, 0.9);
}

/** Versiegelter Brief als Wahrzeichen der Diplomaten, (px, py) ist die Mitte. */
export function sealedLetter(b: Brush, px: number, py: number, s: number, seal: string): void {
  const { ctx } = b;
  const face = (g: number, color: string): void => poly(ctx, [[px - 15 * s - g, py - 9 * s - g], [px + 15 * s + g, py - 9 * s - g], [px + 15 * s + g, py + 10 * s + g], [px - 15 * s - g, py + 10 * s + g]], color);
  face(1.8, '#7a531c');
  face(0.8, '#f0c04e');
  face(0, '#fff7e2');
  poly(ctx, [[px - 15 * s, py + 10 * s], [px, py - 1 * s], [px + 15 * s, py + 10 * s]], '#ecdcb8');
  poly(ctx, [[px - 15 * s, py - 9 * s], [px, py + 4 * s], [px + 15 * s, py - 9 * s]], '#fffdf4');
  line(ctx, [[px - 15 * s, py - 9 * s], [px, py + 4 * s], [px + 15 * s, py - 9 * s]], '#c9ab74', 1);
  dab(ctx, px, py + 3 * s, 5.4 * s, 5.2 * s, 0, css(mix(seal, '#2b1016', 0.5)));
  dab(ctx, px - 0.3 * s, py + 2.6 * s, 4.6 * s, 4.4 * s, 0, seal);
  dab(ctx, px - 0.3 * s, py + 2.6 * s, 2.9 * s, 2.7 * s, 0, css(mix(seal, '#2b1016', 0.24)));
  dab(ctx, px - 1.8 * s, py + 0.6 * s, 1.3 * s, 0.8 * s, -0.5, 'rgba(255,240,230,0.8)');
}

/** Botschaft: Rundbau mit rotem Teppich, Fahnenkranz und den Bannern aller drei Völker. */
function embassy(b: Brush): void {
  kit.ground(b);
  const x = -0.1;
  const y = -0.16;
  shrub(b, -0.82, -0.2, 5, AZ.leaf, '#fff1d8');
  kit.house(b, { x, y, r: 0.6, h: 33, rise: 13, roof: AZ.teal, windows: 0, door: false });
  const wall = cylinder(x, y, 0.6, 0, 33);
  doorOn(b, wall, facing(-0.36), 13, 21, { frame: '#e2b24a', fill: AZ.blue, shape: 'arch' });
  for (const side of [0.32, 0.86, -1]) windowOn(b, wall, facing(side), 0.36, 7, 12, { frame: '#e2b24a', shape: 'arch' });
  // Obergeschoss mit goldenem Umgang und blauer Kuppel.
  disc(b, x, y, 0.5, 42, 4, '#e2b24a');
  const drum = cylinder(x, y, 0.38, 46, 66);
  paintSurface(b.ctx, drum, { ...PLAIN, color: AZ.plaster, rng: b.rng, shade: (_u, v) => (v > 0.7 ? 0.82 : 1) });
  for (const side of [-0.9, 0.9]) windowOn(b, drum, facing(side), 0.24, 5.4, 10, { frame: '#e2b24a', shape: 'arch' });
  softRoof(b, x, y, 0.52, 66, 28, AZ.blue);
  flagPole(b, x, y, 98, 116, 13);
  const [lx, ly] = project([x + 0.33, y + 0.33, 56]);
  sealedLetter(b, lx, ly, 0.86, '#c9403a');
  // Roter Teppich bis zum Platz.
  const carpet = (x0: number, x1: number, color: string): void => poly(b.ctx, [project([x0, 0.43, 1]), project([x1, 0.41, 1]), project([x1 + 0.04, 0.96, 0]), project([x0 + 0.04, 0.96, 0])], color);
  carpet(-0.05, 0.25, '#e2b24a');
  carpet(-0.02, 0.22, '#b8343a');
  carpet(0.05, 0.1, '#d95a50');
  // Drei Banner auf Masten: Hier ist jedes Volk willkommen.
  ([[-0.68, 0.62], [0.88, -0.16], [0.86, 0.42]] as const).forEach(([mx, my], i) => {
    const [px, py] = project([mx, my, 0]);
    dab(b.ctx, px + 2, py + 0.6, 4.4, 1.9, 0, 'rgba(36,24,48,0.4)');
    line(b.ctx, [[px, py], [px, py - 47]], '#4a3040', 2.8);
    line(b.ctx, [[px - 0.5, py], [px - 0.5, py - 47]], '#d9a75e', 1.2);
    dab(b.ctx, px, py - 48.6, 2.4, 2.4, 0, '#7a531c');
    dab(b.ctx, px - 0.3, py - 48.9, 1.7, 1.7, 0, '#ffd770');
    gonfalon(b, px, py - 43, 12, 29, ALL_NATIONS[i] ?? 'azurier');
  });
  torch(b, -0.2, 0.86, 14);
  shrub(b, 0.42, 0.9, 4.2, AZ.leaf, '#8fc7ff');
}

/** Mine: Felshügel mit rundem Stollenmund, Lore und einem Förderrad, das ein Tüftler gebaut hat. */
function mine(b: Brush): void {
  kit.ground(b);
  crag(b, 0.3, -0.5, 0.5, 40, '#948aa0');
  crag(b, -0.34, -0.38, 0.58, 58, '#a59aa6');
  crag(b, -0.68, 0.16, 0.28, 24, '#978c9c');
  for (const [mx, my, z, r] of [[-0.42, -0.2, 46, 7], [0.36, -0.34, 32, 6]] as const) {
    const [px, py] = project([mx, my, z]);
    for (let i = 0; i < 24; i += 1) dab(b.ctx, px + (b.rng() * 2 - 1) * r, py + (b.rng() * 2 - 1) * r * 0.42, 2.1, 1.1, b.rng() * 3, css(lit(AZ.leaf, 0.36 + b.rng() * 0.44)));
  }
  // Förderturm mit Speichenrad hinter dem Stollen.
  const [hx, hy] = project([0.5, 0.02, 0]);
  for (const [ox, oy] of [[-13, -5], [13, -4], [-11, 4], [12, 5]] as const) {
    line(b.ctx, [[hx + ox, hy + oy], [hx + Math.sign(ox) * 3, hy - 53]], '#4c2f26', 3.8);
    line(b.ctx, [[hx + ox - 0.7, hy + oy], [hx + Math.sign(ox) * 3 - 0.7, hy - 53]], '#c08a55', 1.8);
  }
  for (const [z, w] of [[16, 10], [33, 7]] as const) line(b.ctx, [[hx - w, hy - z], [hx + w, hy - z]], '#8a5736', 2.4);
  dab(b.ctx, hx, hy + 1, 9, 4.4, 0, '#24161f');
  line(b.ctx, [[hx + 1, hy - 50], [hx + 1, hy - 14]], '#4a3a40', 1);
  poly(b.ctx, [[hx - 4.6, hy - 14], [hx + 6.6, hy - 14], [hx + 5.4, hy - 4], [hx - 3.4, hy - 4]], '#4c2f26');
  poly(b.ctx, [[hx - 3.6, hy - 13], [hx + 5.6, hy - 13], [hx + 4.6, hy - 5], [hx - 2.6, hy - 5]], '#b98350');
  for (const [r, color] of [[14, '#5a3416'], [12.6, '#e0a23c'], [9.6, '#6d4420']] as const) dab(b.ctx, hx, hy - 56, r, r, 0, color);
  dab(b.ctx, hx, hy - 56, 9, 9, 0, '#8fae5e');
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI + 0.3;
    line(b.ctx, [[hx - Math.cos(a) * 11, hy - 56 - Math.sin(a) * 11], [hx + Math.cos(a) * 11, hy - 56 + Math.sin(a) * 11]], '#8a5736', 2.2);
  }
  dab(b.ctx, hx, hy - 56, 3.4, 3.4, 0, '#5a3416');
  dab(b.ctx, hx - 0.3, hy - 56.3, 2.2, 2.2, 0, '#ffd77a');
  // Gewölbter Vorbau mit Schindeln.
  const tunnel = vault(-0.12, -0.12, 0.36, 0.66, 31);
  paintSurface(b.ctx, tunnel, { color: AZ.roof, style: 'scallop', rows: 13, columns: 5, rng: b.rng, jitter: 0.13, gap: 0.45, accent: { color: AZ.roofAlt, chance: 0.12 } });
  portal(b, -0.12, 0.36, 20, 24, { dark: '#5d3828', light: '#c08a55', shape: 'round' });
  rails(b, -0.12, 0.4, 0.94);
  oreCart(b, -0.12, 0.7, '#a36a3a', '#7d869a');
  const lamp = project([0.34, 0.5, 0]);
  line(b.ctx, [lamp, [lamp[0], lamp[1] - 23], [lamp[0] + 5, lamp[1] - 25]], '#5d3828', 2);
  dab(b.ctx, lamp[0] + 5, lamp[1] - 20.6, 2.7, 3.4, 0, '#4a3040');
  dab(b.ctx, lamp[0] + 5, lamp[1] - 20.6, 1.9, 2.5, 0, b.lit ? '#ffe08a' : '#8593a8');
  b.emitters.push({ kind: 'window', x: lamp[0] + 5, y: lamp[1] - 20.6, size: 10 }, { kind: 'gear', x: hx + 13, y: hy - 32, size: 5 });
  stonePile(b, 0.56, 0.56, '#8c93a8');
  barrel(b, 0.84, 0.36, 0, 0.9);
  crate(b, 0.3, 0.82, 0, 0.18);
}

/** Waffenschmiede: gemauerte Esse mit Riesenschlot, Amboss und ein gewaltiger Hammer auf dem Dach. */
function weaponsmith(b: Brush): void {
  kit.ground(b);
  const x = -0.3;
  const y = -0.26;
  kit.house(b, { x, y, r: 0.54, h: 28, rise: 26, roof: '#a8563c', windows: 2, door: true });
  gear(b, cylinder(x, y, 0.56, 0, 28), facing(0.02), 0.62, 5.6);
  // Hammer, der mit dem Stiel im First steckt.
  const [px, py] = project([x, y, 95]);
  const [hx, hy] = [px - 13, py];
  b.ctx.save();
  b.ctx.translate(hx, hy);
  b.ctx.rotate(-0.3);
  for (const [w, color] of [[8, '#4c2f26'], [5.8, '#a36a3a'], [1.6, '#e0b27a']] as const) line(b.ctx, [[w < 2 ? -1.6 : 0, 0], [w < 2 ? -1.6 : 0, 42]], color, w);
  for (const o of [16, 21, 26]) line(b.ctx, [[-3.4, o + 1], [3.4, o - 1]], AZ.blue, 2.4);
  dab(b.ctx, 0, 42, 6.4, 3.6, 0.3, '#7a531c');
  dab(b.ctx, 0, 41, 5.2, 2.8, 0.3, '#f0c04e');
  poly(b.ctx, [[-22, -10], [-19, -12.6], [19, -12.6], [22, -10], [22, 10], [19, 12.6], [-19, 12.6], [-22, 10]], '#2b3048');
  const steel = b.ctx.createLinearGradient(0, -12, 0, 12);
  steel.addColorStop(0, '#dfe8f4');
  steel.addColorStop(0.35, '#9aa6be');
  steel.addColorStop(1, '#565f7c');
  poly(b.ctx, [[-20.6, -9.4], [-18.2, -11.2], [18.2, -11.2], [20.6, -9.4], [20.6, 9.4], [18.2, 11.2], [-18.2, 11.2], [-20.6, 9.4]], steel);
  for (const o of [-12, 12]) { line(b.ctx, [[o, -11.8], [o, 11.8]], '#7a531c', 4.4); line(b.ctx, [[o, -11.4], [o, 11.4]], '#f0c04e', 2.8); }
  dab(b.ctx, 0, 0, 5.2, 5.2, 0, '#7a531c');
  dab(b.ctx, 0, 0, 4, 4, 0, '#f0c04e');
  b.ctx.restore();
  // Esse: gemauerte Haube, deren Feuermaul nach vorn zeigt.
  const fx = 0.5;
  const fy = -0.06;
  chimney(b, fx - 0.06, fy - 0.12, 30, 84, AZ.brick, 0.13);
  contactShadow(b, fx, fy, 0.38, 0.5);
  const oven = revolve(fx, fy, [[0.36, 0], [0.37, 12], [0.33, 24], [0.2, 36], [0.12, 42]], true);
  paintSurface(b.ctx, oven, { color: AZ.brick, style: 'brick', rows: 9, columns: 18, rng: b.rng, jitter: 0.12, gap: 0.6, accent: { color: AZ.stone, chance: 0.16 } });
  const [mx, my] = project([fx + 0.2, fy + 0.24, 9]);
  dab(b.ctx, mx, my - 4, 12, 11.4, 0, '#7d3f30');
  dab(b.ctx, mx, my - 4, 10.4, 9.8, 0, '#2c1a22');
  embers(b, mx, my + 1, 9, 4.2, 8);
  emit(b, 'window', [fx + 0.2, fy + 0.24, 14], 26);
  const [ax, ay] = project([0.74, 0.62, 0]);
  anvil(b, ax, ay, 1.18, true);
  weaponRack(b, -0.52, 0.72);
  barrel(b, 0.14, 0.82, 0, 0.95);
}

export const azurierWorks: Partial<Record<BuildingId, (b: Brush) => void>> = { market, embassy, mine, weaponsmith };
