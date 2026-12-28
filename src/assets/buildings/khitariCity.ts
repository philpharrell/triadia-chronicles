import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import { crest, disc, flask, mug } from '../kit/civic';
import { css, lit, mix } from '../kit/color';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { barrel, contactShadow, sack, shrub, torch } from '../kit/props';
import { cylinder, facing, revolve } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import { burrow, combWindow, dome, hive, horn, KH, khitariKit as kit, ribs } from './khitariKit';
import { pot } from './khitariProps';

const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;
/** Umrechnung von der halben Drehfläche auf die ganze der Waben. */
const around = (side: number): number => 0.5 + (facing(side) - facing(0)) * 0.62;

/** Große Wohnwabe: ein gestufter Bienenkorb mit umlaufenden Wülsten und vielen Fenstern. */
function largeHouse(b: Brush): void {
  kit.ground(b);
  kit.house(b, { x: 0.5, y: -0.46, r: 0.34, h: 12, rise: 26, roof: '#cf8d35', door: false, windows: 1 });
  const x = -0.12;
  const y = -0.06;
  contactShadow(b, x, y, 0.72);
  const tiers = [[0.66, 0, 24, KH.comb], [0.6, 22, 22, '#e8ad45'], [0.49, 42, 20, KH.comb], [0.35, 60, 17, KH.combLight], [0.2, 75, 13, '#e8ad45']] as const;
  tiers.forEach(([r, z, h, color], i) => {
    const ring = hive(b, x, y, [[r * 0.92, z], [r * 1.05, z + h * 0.34], [r * 1.02, z + h * 0.68], [r * 0.82, z + h]], color, 5.4);
    // Deckel der Etage, sonst blieben an den Schultern Lücken.
    const [lx, ly] = project([x, y, z + h]);
    dab(b.ctx, lx, ly, r * 0.84 * 45.25, r * 0.84 * 22.6, 0, css(lit(color, 0.7)));
    const sides = [[-0.95, 0.62], [-0.3, 0.42, 1.05], [-0.8, 0.02, 0.8], [-0.36, 0.42], [0]][i] ?? [0];
    for (const side of sides) combWindow(b, ring, around(side), 0.42, i > 3 ? 3.4 : 4.4);
  });
  const [tx, ty] = project([x, y, 88]);
  for (const side of [-1, 1]) horn(b, tx + side * 3, ty + 3, tx + side * 9, ty - 13, side * 9, 2.4);
  dab(b.ctx, tx, ty, 6, 3.4, 0, KH.chitinDark);
  dab(b.ctx, tx - 0.4, ty - 1.4, 4, 2.6, 0, KH.amber);
  b.emitters.push({ kind: 'smoke', x: tx, y: ty - 3, size: 5 });
  burrow(b, -0.3, 0.6, 0.2, 18);
  // Honig läuft über den dritten Ring.
  for (const [side, len] of [[-0.62, 9], [0.22, 12], [0.6, 7]] as const) {
    const [px, py] = project(cylinder(x, y, 0.5, 60, 61)(facing(side), 0));
    line(b.ctx, [[px, py], [px, py + len]], '#b8641c', 4.4);
    line(b.ctx, [[px - 0.4, py], [px - 0.4, py + len]], KH.amber, 2.8);
  }
  pot(b, 0.62, 0.42, 1.1);
  pot(b, 0.44, 0.62, 0.85);
  shrub(b, -0.8, 0.56, 4.6, KH.moss, '#ffcf5c');
}

/** Durchscheinende Glasblase mit brodelndem Inhalt auf Chitinfüßen. */
function vat(b: Brush, x: number, y: number, r: number, color: string): void {
  const [px, py] = project([x, y, 0]);
  const cy = py - r - 9;
  dab(b.ground, px + 2, py + 1, r * 1.1, r * 0.45, 0, 'rgba(36,20,30,0.42)');
  for (const side of [-1, 1]) horn(b, px + side * r * 0.9, py + 1, px + side * r * 0.6, cy + r * 0.2, side * r * 0.5, 2.4);
  dab(b.ctx, px, cy, r + 1.4, r * 1.12 + 1.4, 0, KH.chitinDark);
  const strong = b.lit ? color : css(mix(color, '#5a5060', 0.5));
  const fill = b.ctx.createRadialGradient(px - r * 0.34, cy - r * 0.4, 0, px, cy, r * 1.2);
  fill.addColorStop(0, b.lit ? '#ffffff' : '#c8c2c4');
  fill.addColorStop(0.4, strong);
  fill.addColorStop(1, css(mix(color, '#24103c', 0.5)));
  b.ctx.fillStyle = fill;
  b.ctx.beginPath();
  b.ctx.ellipse(px, cy, r, r * 1.12, 0, 0, Math.PI * 2);
  b.ctx.fill();
  for (const [ox, oy, k] of [[0.3, 0.36, 0.16], [-0.1, 0.5, 0.11], [0.1, 0.02, 0.13], [0.44, -0.14, 0.09]] as const) dab(b.ctx, px + ox * r, cy + oy * r, k * r, k * r, 0, 'rgba(255,255,255,0.55)');
  dab(b.ctx, px - r * 0.42, cy - r * 0.5, r * 0.18, r * 0.36, 0.6, 'rgba(255,255,255,0.8)');
  dab(b.ctx, px, cy - r * 1.1, r * 0.46, r * 0.22, 0, KH.shell);
  b.emitters.push({ kind: 'bubble', x: px, y: cy - r * 1.12, size: r * 0.9, color }, { kind: 'window', x: px, y: cy, size: r * 2.6 });
}

/** Forschungswabe: violette Kuppel mit Facettenauge, Röhren führen zu drei brodelnden Glasblasen. */
function laboratory(b: Brush): void {
  kit.ground(b);
  const x = -0.3;
  const y = -0.28;
  contactShadow(b, x, y, 0.6);
  const shell = hive(b, x, y, dome(0.58, 0, 52), '#8d6796', 5.8);
  ribs(b, shell, 6, 3.4);
  combWindow(b, shell, around(-0.8), 0.32, 4.6);
  combWindow(b, shell, around(0.7), 0.36, 4.6);
  // Facettenauge auf einem beweglichen Hals als Fernrohr.
  const [tx, ty] = project([x, y, 52]);
  horn(b, tx - 4, ty + 4, tx - 14, ty - 14, -9, 2.4);
  for (const [w, c] of [[9, KH.chitinDark], [6, KH.shell], [1.6, '#e0a566']] as const) {
    b.ctx.strokeStyle = c;
    b.ctx.lineWidth = w;
    b.ctx.beginPath();
    b.ctx.moveTo(tx, ty + 2);
    b.ctx.quadraticCurveTo(tx, ty - 18, tx + 13, ty - 23);
    b.ctx.stroke();
  }
  dab(b.ctx, tx + 19, ty - 26, 12, 12.6, 0.3, KH.chitinDark);
  const eye = b.ctx.createRadialGradient(tx + 17, ty - 31, 0, tx + 20, ty - 26, 12);
  eye.addColorStop(0, b.lit ? '#fffbe0' : '#cfc3b0');
  eye.addColorStop(0.5, b.lit ? '#58d8c0' : '#5e8a86');
  eye.addColorStop(1, '#1d5a66');
  b.ctx.fillStyle = eye;
  b.ctx.beginPath();
  b.ctx.ellipse(tx + 20.4, ty - 26.4, 10.2, 10.8, 0.3, 0, Math.PI * 2);
  b.ctx.fill();
  for (let i = -2; i <= 2; i += 1) {
    const half = Math.sqrt(1 - (i * 0.36) ** 2) * 9.4;
    line(b.ctx, [[tx + 20.4 - half, ty - 26.4 + i * 3.8], [tx + 20.4 + half, ty - 26.4 + i * 3.8]], 'rgba(20,50,60,0.34)', 0.7);
    line(b.ctx, [[tx + 20.4 + i * 3.6, ty - 26.4 - half], [tx + 20.4 + i * 3.6, ty - 26.4 + half]], 'rgba(20,50,60,0.34)', 0.7);
  }
  b.emitters.push({ kind: 'glint', x: tx + 16, y: ty - 31, size: 8 });
  // Leitungen von der Kuppel zu den Blasen.
  for (const [ex, ey] of [[0.56, -0.26], [-0.4, 0.6]] as const) {
    const [px, py] = project([ex, ey, 34]);
    const [sx, sy] = project([x + (ex - x) * 0.42, y + (ey - y) * 0.42, 34]);
    for (const [w, c] of [[4.4, KH.chitinDark], [2.6, KH.resin]] as const) {
      b.ctx.strokeStyle = c;
      b.ctx.lineWidth = w;
      b.ctx.beginPath();
      b.ctx.moveTo(sx, sy);
      b.ctx.quadraticCurveTo((sx + px) / 2, Math.min(sy, py) - 12, px, py + 3);
      b.ctx.stroke();
    }
  }
  vat(b, 0.56, -0.26, 13, '#58d08a');
  vat(b, -0.4, 0.6, 12, '#ffb52e');
  const [px, py] = project([0.86, 0.3, 0]);
  flask(b, px, py, 4.4, '#e07ab0');
  burrow(b, 0.24, 0.26, 0.21, 19);
}

/** Festhalle: breites Dach auf Hörnern, darunter Laternen, obenauf ein überlaufender Mettopf. */
function tavern(b: Brush): void {
  kit.ground(b);
  const x = -0.08;
  const y = -0.12;
  contactShadow(b, x, y, 0.84, 0.5);
  disc(b, x, y, 0.84, 0, 4, '#8d5c34');
  const post = (i: number, n: number, from: number, span: number): void => {
    const a = Math.PI * (from + (i / n) * span);
    const [px, py] = project([x + Math.cos(a) * 0.8, y + Math.sin(a) * 0.8, 3]);
    const [qx, qy] = project([x + Math.cos(a) * 0.68, y + Math.sin(a) * 0.68, 42]);
    horn(b, px, py, qx, qy, (px - qx) * 0.6, 3.4);
  };
  for (let i = 0; i <= 4; i += 1) post(i, 4, 0.9, 0.7);
  // Runde Festtafel mit Krügen in der Mitte.
  const glow = project([x, y, 14]);
  dab(b.ctx, glow[0], glow[1] - 4, 30, 18, 0, b.lit ? 'rgba(122,58,24,0.96)' : 'rgba(60,40,52,0.96)');
  disc(b, x, y + 0.02, 0.4, 4, 9, '#c98a4b', 0);
  const [mx, my] = project([x, y, 14]);
  for (const [ox, oy] of [[-11, 0], [-4, 4], [5, 5], [12, 1], [0, -3]] as const) mug(b, mx + ox, my + oy, 0.62, KH.amber);
  emit(b, 'window', [x, y, 18], 34);
  for (let i = 0; i <= 5; i += 1) post(i, 5, -0.22, 0.94);
  const roof = hive(b, x, y, [[0.98, 37], [0.98, 41], [0.82, 51], [0.55, 61], [0.36, 65]], '#d9742f', 6.4);
  dab(b.ctx, ...project([x, y, 65]), 0.37 * 45.25, 0.37 * 22.6, 0, '#a8552a');
  ribs(b, roof, 8, 4);
  // Laternen am Dachrand.
  const rim = cylinder(x, y, 0.96, 37, 38);
  for (const [i, u] of [0.14, 0.32, 0.5, 0.68, 0.86].entries()) {
    const [px, py] = project(rim(u, 0));
    line(b.ctx, [[px, py], [px, py + 4]], KH.chitinDark, 1);
    dab(b.ctx, px, py + 8, 3.7, 4.7, 0, KH.chitinDark);
    dab(b.ctx, px, py + 8, 2.9, 3.9, 0, b.lit ? (['#ffcf5c', '#ff8a4a', '#9fe07a'][i % 3] ?? '#ffcf5c') : '#7f7078');
    dab(b.ctx, px - 0.7, py + 6.8, 0.9, 1.2, 0, 'rgba(255,255,240,0.8)');
    b.emitters.push({ kind: 'window', x: px, y: py + 8, size: 9 });
  }
  const jar = revolve(x, y, [[0.24, 62], [0.38, 69], [0.36, 80], [0.24, 87], [0.28, 91]], true);
  paintSurface(b.ctx, jar, { ...PLAIN, color: KH.shell, rng: b.rng });
  const [jx, jy] = project([x, y, 91]);
  dab(b.ctx, jx, jy, 13, 6.5, 0, KH.chitinDark);
  dab(b.ctx, jx, jy + 0.6, 11, 5, 0, KH.amber);
  dab(b.ctx, jx - 3, jy - 0.4, 5, 1.6, 0, '#fff0b4');
  for (const [ox, len] of [[-9, 11], [1, 16], [8, 9]] as const) {
    line(b.ctx, [[jx + ox, jy + 3], [jx + ox, jy + 3 + len]], '#b8641c', 5.4);
    line(b.ctx, [[jx + ox, jy + 3], [jx + ox, jy + 3 + len]], KH.amber, 3.8);
    dab(b.ctx, jx + ox - 0.8, jy + 2 + len, 0.9, 1.6, 0, '#fff0b4');
  }
  b.emitters.push({ kind: 'notes', x: jx - 30, y: jy + 26, size: 9 });
  barrel(b, 0.86, 0.3, 0, 1.1);
  pot(b, 0.72, 0.62, 1);
}

/** Ordnungswabe: dunkle Panzerburg mit Stacheln, Bernsteinlaterne und Wabengitter. */
function police(b: Brush): void {
  kit.ground(b);
  const x = -0.1;
  const y = -0.12;
  contactShadow(b, x, y, 0.78, 0.55);
  const wall = hive(b, x, y, [[0.76, 0], [0.8, 8], [0.7, 24], [0.68, 32]], '#6b5668', 6);
  const top = project([x, y, 32]);
  dab(b.ctx, top[0], top[1], 30.6, 15.3, 0, '#4a3a4c');
  const spikes = (from: number, to: number, n: number): void => {
    for (let i = 0; i <= n; i += 1) {
      const a = Math.PI * (from + (i / n) * (to - from));
      const [px, py] = project([x + Math.cos(a) * 0.68, y + Math.sin(a) * 0.68, 31]);
      horn(b, px, py + 2, px + Math.cos(a - Math.PI * -0.25) * 9, py - 15, Math.cos(a + Math.PI * 0.25) * 6, 3);
    }
  };
  spikes(0.85, 1.65, 5);
  const keep = hive(b, x, y, [[0.4, 30], [0.42, 42], [0.36, 58], [0.4, 66]], '#7a6172', 5.6);
  ribs(b, keep, 6, 3.6);
  crest(b, revolve(x, y, [[0.42, 34], [0.4, 60]]), facing(0), 0.5, 1.75, 'shield');
  const socket = project([x, y, 78]);
  for (const side of [-1, 1]) {
    horn(b, socket[0] + side * 10, socket[1] + 12, socket[0] + side * 17, socket[1] - 18, side * 12, 3.6);
    horn(b, socket[0] + side * 6, socket[1] + 14, socket[0] + side * 7, socket[1] - 21, side * 10, 2.6);
  }
  // Sechseckige Facettenlaterne aus Bernstein.
  const facet = (r: number): [number, number][] => Array.from({ length: 6 }, (_, i) => [socket[0] + Math.sin((i / 3) * Math.PI) * r, socket[1] + Math.cos((i / 3) * Math.PI) * r]);
  poly(b.ctx, facet(15), KH.chitinDark);
  poly(b.ctx, facet(13.4), KH.shell);
  const outer = facet(12);
  const inner = facet(5.4);
  const tones = b.lit ? ['#d8741c', '#ef9a2a', '#ffcf5c', '#fff0b4', '#ffd66a', '#ee9828'] : ['#6e4c30', '#86623c', '#a8854f', '#c4a872', '#a8854f', '#80603c'];
  outer.forEach((p, i) => poly(b.ctx, [p, outer[(i + 1) % 6] ?? p, inner[(i + 1) % 6] ?? p, inner[i] ?? p], tones[i] ?? KH.amber));
  poly(b.ctx, inner, b.lit ? '#fffbe0' : '#cbb68a');
  b.emitters.push({ kind: 'glint', x: socket[0], y: socket[1], size: 14, color: '#ffc04a' }, { kind: 'window', x: socket[0], y: socket[1], size: 30 });
  ribs(b, wall, 8, 4);
  for (const side of [-0.98, 0.98]) {
    onSurface(b.ctx, wall, around(side), 0.44, () => {
      const hex = (r: number, color: string): void => poly(b.ctx, Array.from({ length: 6 }, (_, i) => [Math.sin((i / 3) * Math.PI) * r, Math.cos((i / 3) * Math.PI) * r]), color);
      hex(8, KH.chitinDark);
      hex(6.6, KH.shell);
      hex(5.4, b.lit ? '#ffb52e' : '#3c2c3a');
      for (const o of [-2.6, 0, 2.6]) line(b.ctx, [[o, -5], [o, 5]], '#2f1c26', 1.4);
    });
  }
  spikes(-0.3, 0.72, 6);
  burrow(b, 0.46, 0.46, 0.2, 18);
  torch(b, 0.16, 0.86, 15);
  torch(b, 0.86, 0.16, 15);
}

/** Manufaktur: drei glimmende Rauchstangen als Schlote, dazu Trockengestelle voller Blätter. */
function luxuryFactory(b: Brush): void {
  kit.ground(b);
  const cigar = (x: number, y: number, z: number, h: number, r: number): void => {
    const stick = revolve(x, y, [[r * 0.8, z], [r, z + h * 0.3], [r, z + h * 0.75], [r * 0.84, z + h]]);
    paintSurface(b.ctx, stick, { color: '#8a5230', style: 'plank', rows: 1, columns: 7, rng: b.rng, jitter: 0.14, gap: 0.5 });
    paintSurface(b.ctx, (u, v) => stick(u, 0.34 + v * 0.16), { ...PLAIN, color: '#d8402f', rng: b.rng });
    for (const v of [0.33, 0.51]) line(b.ctx, Array.from({ length: 11 }, (_, i) => project(stick(i / 10, v))), '#f3c94f', 1.4);
    const [px, py] = project([x, y, z + h]);
    dab(b.ctx, px, py + 1, r * 40, r * 27, 0, '#8d8690');
    dab(b.ctx, px, py, r * 34, r * 18, 0, b.lit ? '#ff8a2e' : '#5a4a52');
    dab(b.ctx, px - 0.6, py - 0.4, r * 18, r * 9, 0, b.lit ? '#ffe08a' : '#77666c');
    b.emitters.push({ kind: 'smoke', x: px, y: py - 3, size: 7 }, { kind: 'window', x: px, y: py, size: 12 });
  };
  cigar(-0.06, -0.7, 0, 88, 0.13);
  const x = -0.2;
  const y = -0.14;
  contactShadow(b, x, y, 0.64);
  const shell = hive(b, x, y, dome(0.62, 0, 44), '#c9863a', 5.8);
  ribs(b, shell, 7, 3.6);
  for (const side of [-1, 0.2, 0.9]) combWindow(b, shell, around(side), 0.34, 4.6);
  cigar(-0.36, -0.2, 34, 48, 0.12);
  cigar(0.06, -0.24, 30, 38, 0.11);
  burrow(b, -0.28, 0.5, 0.19, 17);
  // Gestelle mit trocknenden Blättern.
  for (const [ox, oy] of [[0.72, -0.22], [0.66, 0.26]] as const) {
    const a = project([ox - 0.2, oy + 0.2, 0]);
    const c = project([ox + 0.2, oy - 0.2, 0]);
    dab(b.ground, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 2, 16, 5, 0, 'rgba(36,20,30,0.36)');
    for (const [px, py] of [a, c]) horn(b, px, py, px, py - 28, px === a[0] ? -4 : 4, 2.2);
    line(b.ctx, [[a[0] - 1, a[1] - 25], [c[0] + 1, c[1] - 25]], KH.chitinDark, 2.6);
    for (let i = 0; i < 6; i += 1) {
      const t = 0.1 + i * 0.16;
      const px = a[0] + (c[0] - a[0]) * t;
      const py = a[1] - 24;
      const tone = ['#9a8a3a', '#b07a34', '#7f8f3a'][i % 3] ?? '#9a8a3a';
      dab(b.ctx, px, py + 8, 2.8, 8.4, 0.08, css(mix(tone, '#2b1730', 0.45)));
      dab(b.ctx, px - 0.4, py + 7.4, 2.2, 7.4, 0.08, tone);
      line(b.ctx, [[px - 0.4, py], [px - 0.2, py + 14]], 'rgba(60,40,20,0.5)', 0.6);
    }
  }
  sack(b, -0.72, 0.6, '#a8743a');
  sack(b, -0.56, 0.72, '#c9a05e');
}

export const khitariCity: Partial<Record<BuildingId, (b: Brush) => void>> = {
  largeHouse, laboratory, tavern, police, luxuryFactory,
};
