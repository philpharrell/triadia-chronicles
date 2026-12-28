import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import type { Tome } from '../kit/civic';
import { bookStack, disc, openBook, stripes } from '../kit/civic';
import { css, lit } from '../kit/color';
import { paintSurface, project } from '../kit/iso3d';
import { barrel, contactShadow, doorOn, flagPole, hanging, shrub, torch, windowOn } from '../kit/props';
import { tent } from '../kit/setpieces';
import { cylinder, facing, revolve } from '../kit/shapes';
import { signPost } from '../kit/signs';
import { dab, line, poly } from '../kit/surface';
import { AZ, azurierKit as kit, lampString, softRoof } from './azurierKit';

const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;

/** Rundtempel: Stufen, Säulenkranz und eine Sternenkuppel mit goldenem Pilz. */
function temple(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, 0, 1.3, 0.5);
  [1.32, 1.18, 1.04].forEach((r, i) => {
    disc(b, 0, 0, r, i * 5, 5, '#cdbca6');
  });
  const post = (a: number): void => {
    const x = Math.cos(a) * 0.9;
    const y = Math.sin(a) * 0.9;
    const plain = { ...PLAIN, rng: b.rng };
    paintSurface(b.ctx, revolve(x, y, [[0.08, 15], [0.066, 34], [0.075, 53]]), { ...plain, color: '#f3dcb4' });
    paintSurface(b.ctx, cylinder(x, y, 0.1, 15, 19), { ...plain, color: AZ.blue });
    paintSurface(b.ctx, cylinder(x, y, 0.11, 50, 55), { ...plain, color: '#f0c04e' });
  };
  for (let i = 0; i < 6; i += 1) post(Math.PI * (0.92 + i * 0.13 + 0.03));
  const core = cylinder(0, 0, 0.64, 15, 54);
  paintSurface(b.ctx, core, { ...PLAIN, color: '#f3e2c0', rng: b.rng, shade: (_u, v) => (v > 0.66 ? 0.8 : 1) });
  doorOn(b, core, facing(0), 19, 29, { frame: '#e2b24a', fill: AZ.blue, shape: 'arch' });
  for (const side of [-0.9, 0.9]) windowOn(b, core, facing(side), 0.34, 8, 17, { frame: '#e2b24a', shape: 'arch' });
  for (let i = 0; i < 8; i += 1) post(Math.PI * (-0.4 + i * 0.1857));
  disc(b, 0, 0, 1.0, 54, 7, '#f3dcb4', 0);
  disc(b, 0, 0, 1.05, 60, 4, '#e2b24a');
  const profile = [[0.98, 63], [1.0, 73], [0.9, 88], [0.68, 102], [0.38, 112], [0.12, 116]] as const;
  const dome = revolve(0, 0, profile, true);
  paintSurface(b.ctx, dome, { color: '#2c6cb4', style: 'scallop', rows: 11, columns: 34, rng: b.rng, jitter: 0.12, gap: 0.42 });
  // Goldene Sterne auf der sichtbaren Kuppelhälfte.
  const front = revolve(0, 0, profile);
  for (const [u, v, r] of [[0.16, 0.3, 3], [0.3, 0.52, 3.6], [0.36, 0.2, 2.8], [0.5, 0.36, 4.4], [0.6, 0.62, 3], [0.68, 0.24, 3], [0.8, 0.44, 3.2], [0.46, 0.76, 2.6]] as const) {
    const [px, py] = project(front(u, v));
    const star = Array.from({ length: 10 }, (_, i): [number, number] => {
      const k = i % 2 ? r * 0.44 : r;
      return [px + Math.sin((i / 5) * Math.PI) * k, py - Math.cos((i / 5) * Math.PI) * k * 0.86];
    });
    poly(b.ctx, star, '#ffd968');
  }
  // Goldener Pilz als Glückszeichen.
  paintSurface(b.ctx, cylinder(0, 0, 0.16, 113, 119), { ...PLAIN, color: '#e2b24a', rng: b.rng });
  paintSurface(b.ctx, revolve(0, 0, [[0.08, 118], [0.06, 128], [0.08, 134]]), { ...PLAIN, color: '#fff1d6', rng: b.rng });
  paintSurface(b.ctx, revolve(0, 0, [[0.34, 131], [0.33, 137], [0.21, 146], [0.01, 150]], true), { ...PLAIN, color: '#f3b93a', rng: b.rng });
  for (const [ox, oy] of [[-6, -138], [3, -142], [8, -134], [-1, -133]] as const) dab(b.ctx, ox, oy, 1.7, 1.2, 0, '#fff6d8');
  b.emitters.push({ kind: 'motes', x: 0, y: -142, size: 26, color: '#ffe08a' });
  for (const [x, y] of [[0.4, 1.36], [1.36, 0.4]] as const) torch(b, x, y, 19);
  shrub(b, -1.26, 0.92, 7, AZ.leaf, '#8fc7ff');
  shrub(b, 1.22, -0.9, 7, AZ.leaf, '#fff1d8');
  shrub(b, 1.16, 1.16, 6, AZ.leaf, '#ffe07a');
}

/** Zirkus: großes gestreiftes Zelt, Nebenzelt, Manege-Eingang und Lichterketten. */
function theater(b: Brush): void {
  kit.ground(b);
  tent(b, 0.86, -0.92, 0.4, 18, 32, [AZ.teal, '#fff1d8']);
  flagPole(b, 0.86, -0.92, 49, 64, 9);
  tent(b, -0.1, -0.1, 1.0, 30, 34, ['#d8503f', '#fff1d8']);
  // Zweites, höheres Zeltdach mit Laternenkranz.
  const drum = cylinder(-0.1, -0.1, 0.46, 52, 64);
  stripes(b, drum, 14, ['#f0b35a', '#d8503f'], 0.9);
  const cap = revolve(-0.1, -0.1, [[0.56, 62], [0.38, 74], [0.2, 90], [0.08, 106], [0.01, 114]], true);
  stripes(b, cap, 16, [AZ.blue, '#fff1d8']);
  for (let i = 0; i <= 12; i += 1) {
    const [px, py] = project(cylinder(-0.1, -0.1, 0.56, 61, 62)(i / 12, 0));
    dab(b.ctx, px, py + 1, 2.4, 3, 0, i % 2 ? '#fff1d8' : '#f0c04e');
  }
  flagPole(b, -0.1, -0.1, 112, 136, 15);
  // Eingang mit gerafftem Vorhang und Sternbogen.
  const [px, py] = project([0.6, 0.62, 0]);
  const arch = (w: number, h: number, color: string): void => {
    b.ctx.fillStyle = color;
    b.ctx.beginPath();
    b.ctx.moveTo(px - w, py + 2);
    b.ctx.lineTo(px - w, py - h * 0.5);
    b.ctx.bezierCurveTo(px - w, py - h * 1.16, px + w, py - h * 1.16, px + w, py - h * 0.5);
    b.ctx.lineTo(px + w, py + 2);
    b.ctx.fill();
  };
  arch(20, 42, '#7a531c');
  arch(18, 40, '#f0c04e');
  arch(14, 34, b.lit ? '#7a2f2a' : '#2c1c34');
  for (const side of [-1, 1]) {
    b.ctx.fillStyle = css(lit(AZ.blue, side < 0 ? 0.7 : 0.46));
    b.ctx.beginPath();
    b.ctx.moveTo(px + side * 14, py + 2);
    b.ctx.lineTo(px + side * 14, py - 22);
    b.ctx.quadraticCurveTo(px + side * 7, py - 34, px, py - 31);
    b.ctx.quadraticCurveTo(px + side * 3, py - 16, px + side * 10, py - 12);
    b.ctx.quadraticCurveTo(px + side * 7, py - 4, px + side * 8, py + 2);
    b.ctx.fill();
  }
  for (let i = 0; i < 7; i += 1) {
    const a = Math.PI * (0.08 + i * 0.14);
    const lx = px + Math.cos(a) * 16;
    const ly = py - 22 - Math.sin(a) * 14;
    dab(b.ctx, lx, ly, 1.5, 1.5, 0, '#fffbe0');
    b.emitters.push({ kind: 'glint', x: lx, y: ly, size: 4 });
  }
  emit(b, 'window', [0.6, 0.62, 14], 22);
  lampString(b, [-1.28, 0.6, 30], [-0.1, 1.24, 30], 8);
  lampString(b, [1.24, -0.1, 28], [0.98, 0.9, 24], 6);
  for (const [x, y, h] of [[-1.28, 0.6, 31], [-0.1, 1.24, 31], [1.24, -0.1, 29], [0.98, 0.9, 25]] as const) {
    const [qx, qy] = project([x, y, 0]);
    line(b.ctx, [[qx, qy], [qx, qy - h]], '#7a4c33', 1.9);
  }
  // Balancierball und Podest der Artisten.
  paintSurface(b.ctx, revolve(-0.66, 1.06, [[0.2, 0], [0.15, 9]]), { ...PLAIN, color: AZ.blue, rng: b.rng });
  const [bx, by] = project([-0.66, 1.06, 9]);
  dab(b.ctx, bx, by, 6.8, 3.4, 0, '#f0c04e');
  dab(b.ctx, bx, by - 7, 7, 7, 0, '#7a2f24');
  dab(b.ctx, bx, by - 7, 6.3, 6.3, 0, '#e2573f');
  dab(b.ctx, bx, by - 7, 2.6, 6.3, 0.3, '#fff1d8');
  dab(b.ctx, bx - 2.4, by - 9.6, 1.6, 1.3, 0, 'rgba(255,255,255,0.7)');
  signPost(b, 0.12, 1.26, 'mask', 1.1);
  barrel(b, 1.18, 0.5, 0, 1.1);
  b.emitters.push({ kind: 'notes', x: px - 24, y: py - 40, size: 9 });
}

const TOWER: readonly Tome[] = [
  { x: 0, y: 0, w: 1.02, d: 0.86, h: 17, color: '#a84a46' },
  { x: 0.03, y: -0.02, w: 0.9, d: 0.8, h: 13, color: '#2f6ea8' },
  { x: -0.03, y: 0.02, w: 0.96, d: 0.78, h: 16, color: '#4d8f58' },
  { x: 0.03, y: 0, w: 0.82, d: 0.72, h: 12, color: '#d08a36' },
  { x: -0.01, y: 0.02, w: 0.86, d: 0.72, h: 15, color: '#7d4f94' },
  { x: 0.02, y: 0, w: 0.76, d: 0.66, h: 12, color: '#c9553d' },
];

/** Bibliothek: ein Turm aus Riesenbüchern neben dem runden Lesesaal. */
function library(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0.62, -0.66, 0.7);
  const shifted = (list: readonly Tome[], x: number, y: number): Tome[] => list.map((tome) => ({ ...tome, x: tome.x + x, y: tome.y + y }));
  const top = bookStack(b, 0, shifted(TOWER, 0.62, -0.7));
  // Studierstube auf dem Bücherturm.
  const study = cylinder(0.62, -0.7, 0.3, top, top + 22);
  paintSurface(b.ctx, study, { ...PLAIN, color: AZ.plaster, rng: b.rng, shade: (_u, v) => (v > 0.7 ? 0.82 : 1) });
  for (const side of [-0.6, 0.5]) windowOn(b, study, facing(side), 0.3, 7, 10, { frame: AZ.timber, shape: 'arch' });
  softRoof(b, 0.62, -0.7, 0.46, top + 22, 30, AZ.blue);
  // Fenster im Turm: Hier wohnt das Wissen.
  const face = (u: number, v: number): readonly [number, number, number] => [0.62 - 0.5 + u, -0.7 + 0.43, v * top];
  windowOn(b, face, 0.5, 0.3, 8, 11, { frame: '#f0c04e', shape: 'round' });
  windowOn(b, face, 0.52, 0.66, 8, 11, { frame: '#f0c04e', shape: 'round' });
  kit.house(b, { x: -0.36, y: 0.16, r: 0.84, h: 40, rise: 44, roof: AZ.teal, door: false, windows: 0 });
  const wall = cylinder(-0.36, 0.16, 0.84, 0, 40);
  doorOn(b, wall, facing(0.1), 17, 25, { frame: '#e2b24a', fill: '#8a4a2f', shape: 'arch' });
  for (const side of [-1.1, -0.62, 0.86]) windowOn(b, wall, facing(side), 0.3, 8, 17, { frame: AZ.timber, shape: 'arch' });
  hanging(b, wall, facing(-0.3), 0.82, 6.5, 18);
  const [dx, dy] = project([-0.36 + 0.6, 0.16 + 0.6, 47]);
  openBook(b, dx, dy + 5, 1.5);
  // Lehnende Folianten und eine Leselaterne vor der Tür.
  bookStack(b, 0, [{ x: 1.06, y: 0.5, w: 0.44, d: 0.36, h: 8, color: '#2f6ea8' }, { x: 1.04, y: 0.5, w: 0.38, d: 0.32, h: 7, color: '#d08a36' }, { x: 1.07, y: 0.49, w: 0.36, d: 0.3, h: 6, color: '#a84a46' }]);
  torch(b, 0.1, 1.26, 17);
  torch(b, 0.94, 0.94, 17);
  shrub(b, -1.26, 0.74, 7, AZ.leaf, '#ffe07a');
  b.emitters.push({ kind: 'motes', x: dx, y: dy - 6, size: 16, color: '#ffe9a8' });
  b.emitters.push({ kind: 'papers', x: 31 * 1.3, y: -70, size: 10 });
}

export const azurierCulture: Partial<Record<BuildingId, (b: Brush) => void>> = { temple, theater, library };
