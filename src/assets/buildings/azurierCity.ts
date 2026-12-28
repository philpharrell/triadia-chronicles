import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import { bars, bench, bigCoin, disc, flask, mug, paperRoll, paperStack, stripes, table, vaultDoor } from '../kit/civic';
import { css, lit } from '../kit/color';
import { isTurned, onSurface, paintSurface, project } from '../kit/iso3d';
import { barrel, box, chimney, contactShadow, crate, flagPole, sack, shrub, torch, windowOn } from '../kit/props';
import { coinHeap } from '../kit/setpieces';
import { cylinder, facing, revolve } from '../kit/shapes';
import { signPost } from '../kit/signs';
import { dab, line, poly } from '../kit/surface';
import { AZ, azurierKit as kit, gear, lampString, softRoof } from './azurierKit';

const ROUND = { frame: AZ.timber, shape: 'round' } as const;
const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;

/** Zwei Stockwerke unter gestapelten Pilzdächern, dazu Anbau und Blumenbalkon. */
function largeHouse(b: Brush): void {
  kit.ground(b);
  kit.house(b, { x: 0.42, y: -0.5, r: 0.36, h: 26, rise: 26, roof: AZ.straw, door: false, windows: 1 });
  kit.house(b, { x: -0.12, y: -0.08, r: 0.62, h: 29, rise: 24, windows: 3, roof: AZ.roof });
  chimney(b, -0.42, -0.34, 44, 98, AZ.brick);
  const drum = cylinder(-0.12, -0.08, 0.45, 42, 68);
  paintSurface(b.ctx, drum, { ...PLAIN, color: AZ.plaster, rng: b.rng, shade: (_u, v) => (v > 0.7 ? 0.84 : 1) });
  for (let i = 0; i < 6; i += 1) line(b.ctx, [project(drum(0.05 + i * 0.18, 0)), project(drum(0.05 + i * 0.18, 1))], AZ.timber, 1.7);
  for (const side of [-0.95, -0.02, 0.9]) windowOn(b, drum, facing(side), 0.42, 7.4, 8, ROUND);
  // Balkon mit Blumen rund um das obere Stockwerk.
  paintSurface(b.ctx, cylinder(-0.12, -0.08, 0.5, 43, 48), { color: '#b57d4e', style: 'plank', rows: 1, columns: 20, rng: b.rng, gap: 0.5 });
  const rail = cylinder(-0.12, -0.08, 0.5, 43, 48.5);
  for (let i = 0; i < 34; i += 1) {
    const [px, py] = project(rail(0.05 + b.rng() * 0.9, 1));
    dab(b.ctx, px, py - b.rng() * 2, 1.5, 1.2, 0, i % 3 ? AZ.leaf : ['#ff8fa3', '#ffd35c', '#fff1d8'][i % 9 / 3 | 0] ?? '#ff8fa3');
  }
  softRoof(b, -0.12, -0.08, 0.62, 68, 36, '#e27a3f');
  lampString(b, [0.34, 0.5, 26], [0.8, 0.12, 22], 5);
  shrub(b, 0.42, 0.72, 5.4, AZ.leaf, '#ffe07a');
  shrub(b, -0.78, 0.5, 4.8, AZ.leaf, '#ff9fb0');
  barrel(b, 0.8, 0.34, 0, 0.9);
}

/** Sternwarte mit Kupferkuppel, davor blubbert der Labortisch. */
function laboratory(b: Brush): void {
  kit.ground(b);
  const x = -0.2;
  const y = -0.24;
  contactShadow(b, x, y, 0.6);
  kit.house(b, { x, y, r: 0.58, h: 33, rise: 10, roof: AZ.teal, door: true, windows: 1 });
  gear(b, cylinder(x, y, 0.6, 0, 33), facing(0.42), 0.6, 8);
  paintSurface(b.ctx, cylinder(x, y, 0.5, 38, 46), { color: AZ.timber, style: 'plank', rows: 1, columns: 20, rng: b.rng });
  const dome = revolve(x, y, [[0.52, 45], [0.52, 53], [0.46, 66], [0.32, 77], [0.14, 83], [0.01, 84]], true);
  paintSurface(b.ctx, dome, { color: '#4fae9c', style: 'brick', rows: 6, columns: 16, rng: b.rng, jitter: 0.09, gap: 0.5, accent: { color: '#c98a4b', chance: 0.12 } });
  // Offener Spalt mit großem Fernrohr.
  const slit = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84].map((v) => [project(dome(0.46, v)), project(dome(0.55, v))] as const);
  poly(b.ctx, [...slit.map(([p]) => p), ...slit.map(([, q]) => q).reverse()], b.lit ? '#7a3f1e' : '#2b2440');
  const [ox, oy] = project(dome(0.5, 0.36));
  const tube = (from: number, to: number, w: number, color: string): void =>
    line(b.ctx, [[ox + from, oy - from * 0.62], [ox + to, oy - to * 0.62]], color, w);
  b.ctx.lineCap = 'butt';
  tube(-7, 31, 12.4, '#5a3416');
  tube(-6, 30, 9.8, '#c98a34');
  b.ctx.save();
  b.ctx.translate(-1.6, -2.6);
  tube(-4, 29, 3.4, '#ffe29a');
  b.ctx.restore();
  tube(8, 11.4, 13.4, '#f0c04e');
  tube(23, 34, 16.4, '#5a3416');
  tube(24, 33, 13.8, '#f0c04e');
  b.ctx.lineCap = 'round';
  dab(b.ctx, ox + 34, oy - 21, 5, 8.2, 0.56, '#4b6f8c');
  dab(b.ctx, ox + 33.4, oy - 21.4, 3.8, 6.8, 0.56, '#bfeaf5');
  chimney(b, x - 0.46, y + 0.02, 34, 66, AZ.brick);
  const [tx, ty] = bench(b, 0.36, 0.64, 0.62, 0.24, 10);
  flask(b, tx - 9, ty - 3, 5.2, '#4fd08a');
  flask(b, tx + 3, ty + 1, 3.8, '#e8693f', 0.8);
  flask(b, tx + 12, ty + 5.4, 4.4, '#8a6fe0');
  b.emitters.push({ kind: 'gear', x: project([0.8, 0.1, 0])[0], y: project([0.8, 0.1, 13])[1], size: 9 });
  box(b, { x: 0.82, y: 0.06, w: 0.2, d: 0.26, z: 0, h: 9 }, '#a06f45', 'plank', 1, 3);
}

/** Wirtshaus mit Strohdach und einem riesigen Bierkrug als Schornstein. */
function tavern(b: Brush): void {
  kit.ground(b);
  // Liegendes Riesenfass als Anbau.
  const cask = (t: number): readonly [number, number] => project([0.3 + t * 0.5, -0.56, 17]);
  const [cx, cy] = cask(0);
  const [dx, dy] = cask(1);
  dab(b.ground, dx - (isTurned() ? 9 : 0), dy + 18, 24, 9, 0, 'rgba(36,24,48,0.4)');
  line(b.ctx, [[cx, cy], [dx, dy]], '#4c2f26', 34);
  line(b.ctx, [[cx, cy - 1], [dx, dy - 1]], '#a36a3a', 31);
  line(b.ctx, [[cx, cy - 9], [dx, dy - 9]], '#cf9a5c', 7);
  for (const t of [0.25, 0.8]) { const [px, py] = cask(t); dab(b.ctx, px, py, 7, 17, 0.12, 'rgba(70,56,66,0.8)'); dab(b.ctx, px - 2.6, py - 1.2, 6.8, 16.4, 0.12, '#a36a3a'); }
  dab(b.ctx, dx + 7, dy + 3, 10.5, 16.4, 0.1, '#4c2f26');
  dab(b.ctx, dx + 7, dy + 3, 9, 14.8, 0.1, '#c78d53');
  for (const o of [-5, 0, 5]) line(b.ctx, [[dx + 7 + o, dy - 9], [dx + 7 + o, dy + 15]], '#8b5a34', 0.9);
  dab(b.ctx, dx + 7, dy + 9, 2.2, 2.2, 0, '#f0c04e');
  kit.house(b, { x: -0.2, y: -0.12, r: 0.62, h: 28, rise: 40, roof: AZ.straw, windows: 3 });
  // Krug-Schornstein: Aus dem Schaum steigt der Küchenrauch.
  const [mx, my] = project([-0.2, -0.12, 60]);
  mug(b, mx + 1, my + 2, 2.9, '#c9702c');
  for (const o of [-13, -5]) line(b.ctx, [[mx - 10.4, my + o], [mx + 12.4, my + o]], '#f0c04e', 1.4);
  b.emitters.push({ kind: 'smoke', x: mx, y: my - 30, size: 7 });
  signPost(b, 0.06, 0.8, 'mug', 1.05);
  lampString(b, [-0.72, 0.5, 27], [0.02, 0.86, 28], 6);
  table(b, 0.62, 0.34);
  table(b, 0.72, 0.76);
  barrel(b, -0.76, 0.56);
  barrel(b, -0.6, 0.7);
  barrel(b, -0.68, 0.64, 9, 0.86);
  b.emitters.push({ kind: 'notes', x: project([-0.2, -0.12, 60])[0] - 20, y: my + 20, size: 8 });
}

/** Runder Kiosk mit gestreiftem Dach und einer gerollten Riesenzeitung obenauf. */
function newsstand(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, -0.04, 0.3);
  const counter = cylinder(0, -0.04, 0.29, 0, 12);
  for (const a of [-0.8, 0.45, 1.6, 2.6]) {
    const [px, py] = project([Math.cos(a) * 0.27, -0.04 + Math.sin(a) * 0.27, 0]);
    line(b.ctx, [[px, py], [px, py - 33]], '#5d3828', 2.6);
  }
  paintSurface(b.ctx, cylinder(0, -0.04, 0.24, 12, 32), { ...PLAIN, color: b.lit ? '#a8642c' : '#4b3a4c', rng: b.rng });
  paintSurface(b.ctx, counter, { color: AZ.blue, style: 'plank', rows: 1, columns: 15, rng: b.rng, gap: 0.5 });
  paintSurface(b.ctx, cylinder(0, -0.04, 0.32, 12, 14.4), { color: '#cf9a63', style: 'plank', rows: 1, columns: 9, rng: b.rng });
  emit(b, 'window', [0.2, 0.16, 22], 14);
  paperStack(b, 0.06, 0.22, 14, 4);
  paperStack(b, 0.27, -0.02, 14, 3);
  const cap = revolve(0, -0.04, [[0.43, 29], [0.41, 33], [0.27, 41], [0.12, 46], [0.02, 48]], true);
  stripes(b, cap, 14, [AZ.roof, '#fff1d8']);
  for (let i = 0; i <= 14; i += 1) {
    const [px, py] = project(revolve(0, -0.04, [[0.43, 29], [0.43, 30]])(i / 14, 0));
    dab(b.ctx, px, py + 0.8, 2.2, 2.6, 0, i % 2 ? '#fff1d8' : '#c9553d');
  }
  const [px, py] = project([0, -0.04, 53]);
  paperRoll(b, [px - 17, py + 5], [px + 16, py - 6], 7);
  paperStack(b, -0.3, 0.3, 0, 6);
  b.emitters.push({ kind: 'papers', x: project([0.3, 0.3, 0])[0], y: project([0.3, 0.3, 16])[1], size: 8 });
}

/** Wache unter einem riesigen blauen Schutzhelm mit Laterne. */
function police(b: Brush): void {
  kit.ground(b);
  // Kleiner Zellenbau aus Stein.
  const cell = { x: 0.52, y: -0.42, w: 0.56, d: 0.6, z: 0, h: 27 };
  contactShadow(b, 0.52, -0.42, 0.4);
  box(b, cell, AZ.stone, 'brick', 6, 7);
  box(b, { ...cell, w: 0.66, d: 0.7, z: 27, h: 3.4 }, '#8f98ac', 'brick', 1, 7);
  bars(b, (u, v) => [0.8, -0.12 - 0.6 * u, 27 * v], 0.5, 0.36, 12, 11);
  bars(b, (u, v) => [0.24 + 0.56 * u, -0.12, 27 * v], 0.6, 0.36, 9, 11);
  const x = -0.2;
  const y = -0.08;
  kit.house(b, { x, y, r: 0.56, h: 30, rise: 6, roof: '#28508f', windows: 2 });
  const steel = '#2f62a8';
  const plain = { ...PLAIN, rng: b.rng };
  disc(b, x, y, 0.84, 27, 3, '#1f3f76', 0);
  disc(b, x, y, 0.8, 30, 2, '#28508f', 0);
  const shell = revolve(x, y, [[0.6, 34], [0.62, 46], [0.56, 62], [0.4, 76], [0.18, 84], [0.01, 86]], true);
  paintSurface(b.ctx, shell, { ...plain, color: steel });
  for (const u of [0.2, 0.36, 0.64, 0.8]) line(b.ctx, Array.from({ length: 10 }, (_, i) => project(shell(u, i / 9))), 'rgba(20,34,78,0.55)', 1.3);
  paintSurface(b.ctx, cylinder(x, y, 0.625, 37, 42), { ...plain, color: '#f0c04e' });
  onSurface(b.ctx, revolve(x, y, [[0.62, 38], [0.62, 60]]), facing(0), 0.62, (light) => {
    const points = Array.from({ length: 16 }, (_, i): [number, number] => {
      const r = i % 2 ? 6.4 : 11.4;
      return [Math.sin((i / 8) * Math.PI) * r, -Math.cos((i / 8) * Math.PI) * r];
    });
    poly(b.ctx, points.map(([px, py]) => [px * 1.12, py * 1.12]), '#7a531c');
    poly(b.ctx, points, css(lit('#f3c94f', light + 0.16)));
    dab(b.ctx, 0, 0, 5, 5, 0, '#fff6da');
    dab(b.ctx, 0, 0, 3, 3, 0, AZ.blue);
  });
  const [kx, ky] = project([x, y, 86]);
  dab(b.ctx, kx, ky - 1, 5, 3.4, 0, '#c98f2c');
  const lamp = b.ctx.createRadialGradient(kx - 2, ky - 9, 0, kx, ky - 7, 8);
  lamp.addColorStop(0, b.lit ? '#ffffff' : '#9fb0c8');
  lamp.addColorStop(0.5, b.lit ? '#7fd0ff' : '#5d7494');
  lamp.addColorStop(1, '#1f5fae');
  b.ctx.fillStyle = lamp;
  b.ctx.beginPath();
  b.ctx.arc(kx, ky - 7, 6.4, 0, Math.PI * 2);
  b.ctx.fill();
  b.emitters.push({ kind: 'glint', x: kx, y: ky - 7, size: 12, color: '#8fd4ff' });
  signPost(b, 0.36, 0.66, 'shield', 1);
  torch(b, -0.72, 0.62, 14);
  shrub(b, 0.8, 0.36, 4.6, AZ.leaf);
}

/** Brennerei: kupferner Riesenkessel, dessen Schwanenhals in ein Fass führt. */
function luxuryFactory(b: Brush): void {
  kit.ground(b);
  kit.house(b, { x: -0.4, y: -0.34, r: 0.48, h: 27, rise: 27, roof: AZ.plum, windows: 2, door: true, chimney: true });
  const x = 0.36;
  const y = -0.02;
  contactShadow(b, x, y, 0.42);
  paintSurface(b.ctx, cylinder(x, y, 0.35, 0, 11), { color: AZ.brick, style: 'brick', rows: 3, columns: 13, rng: b.rng, gap: 0.6 });
  onSurface(b.ctx, cylinder(x, y, 0.35, 0, 11), facing(-0.2), 0.12, () => {
    dab(b.ctx, 0, -3.4, 5, 4.4, 0, '#2c1a22');
    dab(b.ctx, 0, -2.6, 3.7, 3, 0, b.lit ? '#ff9d2e' : '#4c3a44');
  });
  emit(b, 'window', [x + 0.1, y + 0.33, 5], 11);
  const pot = revolve(x, y, [[0.33, 10], [0.41, 18], [0.42, 30], [0.33, 42], [0.17, 50], [0.12, 56], [0.1, 66]], true);
  paintSurface(b.ctx, pot, { ...PLAIN, color: '#cf7a3c', rng: b.rng });
  for (const v of [0.2, 0.52]) {
    const ring = Array.from({ length: 21 }, (_, i) => project(revolve(x, y, [[0.33, 10], [0.41, 18], [0.42, 30], [0.33, 42], [0.17, 50], [0.12, 56], [0.1, 66]])(i / 20, v)));
    line(b.ctx, ring, '#7d3f1c', 2);
    line(b.ctx, ring.map(([px, py]) => [px, py - 0.7] as const), '#ffcf96', 0.8);
  }
  const shine = project(pot(0.42, 0.34));
  dab(b.ctx, shine[0] - 5, shine[1] - 3, 3.4, 8, 0.24, 'rgba(255,240,210,0.6)');
  // Schwanenhals hinunter in das Fass.
  const [hx, hy] = project([x, y, 66]);
  const [ex, ey] = project([0.62, 0.62, 13]);
  for (const [color, w, o] of [['#6d3517', 8.4, 0], ['#cf7a3c', 6, 0], ['#ffd3a0', 1.5, -1.6]] as const) {
    b.ctx.strokeStyle = color;
    b.ctx.lineWidth = w;
    b.ctx.beginPath();
    b.ctx.moveTo(hx, hy + 3 + o * 0.4);
    b.ctx.bezierCurveTo(hx + 2, hy - 20 + o, hx + 30 + o, hy - 14 + o, hx + 26 + o, hy + 14);
    b.ctx.bezierCurveTo(hx + 22 + o, hy + 38, ex + 2 + o, ey - 26, ex + o * 0.5, ey);
    b.ctx.stroke();
  }
  barrel(b, 0.62, 0.62, 0, 1.5);
  b.emitters.push({ kind: 'smoke', x: hx + 26, y: hy - 6, size: 4 });
  // Große Schnapsflasche als Wahrzeichen.
  const [bx, by] = project([-0.12, 0.66, 0]);
  dab(b.ground, bx + 2, by, 9, 4, 0, 'rgba(36,24,48,0.4)');
  const bottle = (g: number): [number, number][] => [[-6 - g, 1], [-6 - g, -14], [-2.4 - g, -20], [-2.4 - g, -28 - g], [2.4 + g, -28 - g], [2.4 + g, -20], [6 + g, -14], [6 + g, 1]].map(([ox = 0, oy = 0]) => [bx + ox, by + oy]);
  poly(b.ctx, bottle(1), '#3b2450');
  poly(b.ctx, bottle(0), '#8a56a8');
  poly(b.ctx, [[bx - 4.6, by], [bx - 4.6, by - 13], [bx - 1.6, by - 19], [bx - 1.6, by]], '#c79ddd');
  dab(b.ctx, bx, by - 29.4, 2.8, 2.2, 0, '#d9a45f');
  dab(b.ctx, bx, by - 7, 4.7, 4.7, 0, '#fff1d6');
  dab(b.ctx, bx, by - 7.8, 3.2, 2.2, 0, '#d8503f');
  line(b.ctx, [[bx, by - 7], [bx, by - 4]], '#c79a78', 1.6);
  barrel(b, -0.66, 0.56, 0, 1.05);
  crate(b, 0.24, 0.78, 0, 0.18);
}

/** Wehrhaftes Steinhaus mit goldenem Dach und runder Tresortür, obenauf eine Münze. */
function bank(b: Brush): void {
  kit.ground(b);
  const x = -0.06;
  const y = -0.1;
  contactShadow(b, x, y, 0.72);
  disc(b, x, y, 0.78, 0, 5, '#8f98ac');
  const wall = revolve(x, y, [[0.7, 5], [0.66, 14], [0.64, 42]]);
  paintSurface(b.ctx, wall, { color: '#c9beb4', style: 'brick', rows: 7, columns: 17, rng: b.rng, jitter: 0.08, gap: 0.7, shade: (_u, v) => (v > 0.84 ? 0.8 : 1) });
  for (const side of [-1, 1]) {
    windowOn(b, wall, facing(side * 0.98), 0.44, 6, 10, { frame: '#e2b24a', shape: 'arch' });
  }
  // Eisenbänder geben dem Bau Gewicht.
  for (const v of [0.12, 0.86]) line(b.ctx, Array.from({ length: 21 }, (_, i) => project(wall(0.02 + i * 0.048, v))), '#5d6474', 2.6);
  vaultDoor(b, wall, facing(-0.04), 0.5, 15);
  disc(b, x, y, 0.7, 42, 5, '#e2b24a');
  softRoof(b, x, y, 0.76, 48, 22, '#e3a92f');
  const [px, py] = project([x, y, 86]);
  bigCoin(b, px, py, 13);
  coinHeap(b, 0.82, 0.42);
  sack(b, 0.88, 0.16, '#d9b06a');
  sack(b, 0.36, 0.84, '#cfa35c');
  torch(b, -0.66, 0.7, 15);
  flagPole(b, 0.84, -0.34, 0, 44, 11);
}

export const azurierCity: Partial<Record<BuildingId, (b: Brush) => void>> = {
  largeHouse, laboratory, tavern, newsstand, police, luxuryFactory, bank,
};
