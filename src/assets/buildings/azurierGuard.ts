import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { disc } from '../kit/civic';
import { css, jitter, lit } from '../kit/color';
import type { Shape } from '../kit/iso3d';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { barrel, contactShadow, crate, doorOn, flagPole, hanging, shrub, torch, windowOn } from '../kit/props';
import { hay, orb, telescope, trainingDummy, weaponRack } from '../kit/setpieces';
import { cylinder, facing, revolve } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import { AZ, azurierKit as kit, gear, softRoof } from './azurierKit';
import { blastBeetle, eggNest, skyDrake } from './creatures';
import { archeryTarget, crossedArms, innerWall, roundCrown, roundDeck } from './guardProps';
import { DECK_HEIGHT } from './outposts';

const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;
const ARCH = { frame: AZ.timber, shape: 'arch' } as const;
const MASONRY = '#d9bfa0';

/** Leicht bauchiger Wehrturm aus hellem Bruchstein. */
function bastion(b: Brush, x: number, y: number, r: number, h: number): Shape {
  contactShadow(b, x, y, r * 1.08);
  const wall = revolve(x, y, [[r * 1.1, 0], [r * 1.01, h * 0.3], [r * 0.97, h * 0.7], [r * 1.02, h]]);
  paintSurface(b.ctx, wall, {
    color: MASONRY, style: 'brick', rows: Math.round(h / 4.6), columns: Math.round(r * 22), rng: b.rng, jitter: 0.12, gap: 0.55,
    shade: (_u, v) => (v > 0.84 ? 0.78 : 1), accent: { color: AZ.stone, chance: 0.24 },
  });
  return wall;
}

/** Kaserne: runde Burg mit Zinnen, gekreuzten Schwertern über dem Tor und einem Übungsplatz davor. */
function barracks(b: Brush): void {
  kit.ground(b);
  kit.fence(b, 1.4, true);
  kit.tower(b, { x: 0.86, y: -0.92, r: 0.27, h: 60, rise: 28, roof: AZ.blue, door: false, windows: 3 });
  const x = -0.46;
  const y = -0.5;
  kit.house(b, { x: 0.36, y: -0.78, r: 0.44, h: 27, rise: 25, roof: '#b9783f', door: false, windows: 2 });
  const wall = bastion(b, x, y, 0.72, 40);
  // Holzbau über dem Zinnenkranz.
  disc(b, x, y, 0.76, 39, 5, '#c9ad90');
  roundCrown(b, x, y, 0.7, 44, 7, 16, '#d9c3a8', true);
  const upper = cylinder(x, y, 0.42, 44, 66);
  paintSurface(b.ctx, upper, { ...PLAIN, color: AZ.plaster, rng: b.rng, shade: (_u, v) => (v > 0.7 ? 0.8 : 1) });
  for (let i = 0; i < 6; i += 1) line(b.ctx, [project(upper(0.05 + i * 0.18, 0)), project(upper(0.05 + i * 0.18, 1))], AZ.timber, 1.8);
  for (const side of [-0.9, 0, 0.9]) windowOn(b, upper, facing(side), 0.36, 6.4, 8, ARCH);
  softRoof(b, x, y, 0.6, 66, 30, AZ.blue);
  roundCrown(b, x, y, 0.7, 44, 7, 16, '#d9c3a8', false);
  flagPole(b, x, y, 100, 122, 15);
  doorOn(b, wall, facing(-0.3), 16, 23, { frame: '#a8693e', fill: AZ.blue, shape: 'arch' });
  windowOn(b, wall, facing(-1.05), 0.4, 6, 10, ARCH);
  hanging(b, wall, facing(1), 0.86, 7, 20);
  onSurface(b.ctx, wall, facing(0.4), 0.52, () => crossedArms(b.ctx, 0, 0, 0.86, AZ.blue));
  // Übungsplatz mit Sandboden.
  const [px, py] = project([0.42, 0.56, 0]);
  dab(b.ground, px, py, 46, 21, 0, 'rgba(226,196,140,0.8)');
  for (const [dx, dy] of [[-0.5, 0.74], [0.02, 0.72]] as const) trainingDummy(b, dx, dy);
  archeryTarget(b, 0.84, 0.02, 1.15);
  weaponRack(b, 0.86, 0.62);
  trainingDummy(b, 0.52, 0.86);
  barrel(b, 1.18, 0.3);
  torch(b, -0.5, 0.42, 15);
  kit.fence(b, 1.4, false);
}

/** Hölzerne Plattform mit Brüstung, hinten zuerst, damit die Schützen davor stehen können. */
function platform(b: Brush, x: number, y: number, r: number, z: number, shields: readonly number[]): void {
  paintSurface(b.ctx, revolve(x, y, [[r * 0.6, z - 13], [r * 0.82, z - 6], [r, z - 1]]), { color: '#a8703f', style: 'plank', rows: 2, columns: Math.round(r * 44), rng: b.rng, gap: 0.5 });
  for (let i = 0; i <= 6; i += 1) {
    const a = Math.PI * (0.82 - (i / 6) * 1.14);
    line(b.ctx, [project([x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, z - 15]), project([x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98, z - 1])], '#5d3828', 2.2);
  }
  paintSurface(b.ctx, innerWall(x, y, r * 1.02, z - 1, z + 8), { color: '#a06f45', style: 'plank', rows: 1, columns: Math.round(r * 40), rng: b.rng, gap: 0.5, shade: () => 0.84 });
  const rim = (from: number, to: number): void => {
    const path = Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (from + (i / 20) * (to - from)); return project([x + Math.cos(a) * r * 1.03, y + Math.sin(a) * r * 1.03, z + 8]); });
    line(b.ctx, path, '#5d3828', 3.2);
    line(b.ctx, path.map(([px, py]) => [px, py - 0.6] as const), '#dfae74', 1.6);
  };
  rim(0.75, 1.75);
  roundDeck(b, x, y, r, z, '#c08a55');
  // Vorn reicht die Brüstung nur bis zu den Füßen, so bleibt die Besatzung ganz sichtbar.
  const front = cylinder(x, y, r * 1.03, z - 3, z + 7);
  paintSurface(b.ctx, front, { color: '#c08a55', style: 'plank', rows: 1, columns: Math.round(r * 40), rng: b.rng, gap: 0.55, jitter: 0.14 });
  const lip = Array.from({ length: 25 }, (_, i) => project(front(i / 24, 1)));
  line(b.ctx, lip, '#5d3828', 3.2);
  line(b.ctx, lip.map(([px, py]) => [px, py - 0.6] as const), '#e6b87e', 1.6);
  for (const side of shields) {
    const [px, py] = project(front(facing(side), 0.42));
    dab(b.ctx, px, py, 5.6, 6, 0, '#4c2f26');
    dab(b.ctx, px, py, 4.7, 5.1, 0, side > 0 ? css(lit(AZ.blue, 0.44)) : AZ.blue);
    dab(b.ctx, px, py, 2.6, 2.8, 0, '#f0c04e');
    dab(b.ctx, px, py, 1.2, 1.3, 0, '#7a531c');
  }
}

/** Kleiner Außenposten: schlanker Rundturm mit Holzplattform für zwei Schützen. */
function smallOutpost(b: Brush): void {
  kit.ground(b);
  const z = DECK_HEIGHT.azurier.smallOutpost;
  const wall = bastion(b, 0, 0, 0.27, z - 8);
  doorOn(b, wall, facing(-0.42), 7.4, 13, { frame: AZ.timber, fill: AZ.blue, shape: 'arch' });
  windowOn(b, wall, facing(0.4), 0.42, 4.6, 7, ARCH);
  flagPole(b, -0.24, -0.3, z, z + 45, 11);
  platform(b, 0, 0, 0.41, z, [-0.62, 0.62]);
  barrel(b, 0.34, 0.2, 0, 0.75);
}

/** Großer Außenposten: breiter Turm mit Aufzug und Ausguck, oben Platz für drei Schützen. */
function largeOutpost(b: Brush): void {
  kit.ground(b);
  const z = DECK_HEIGHT.azurier.largeOutpost;
  kit.tower(b, { x: 0.1, y: -0.66, r: 0.2, h: z + 34, rise: 24, roof: AZ.blue, door: false, windows: 0 });
  windowOn(b, cylinder(0.1, -0.66, 0.2, 0, z + 34), facing(0), 0.88, 5, 8, ARCH);
  flagPole(b, 0.1, -0.66, z + 60, z + 76, 11);
  const wall = bastion(b, 0, 0, 0.56, z - 9);
  doorOn(b, wall, facing(-0.36), 12, 20, { frame: '#a8693e', fill: AZ.blue, shape: 'arch' });
  for (const [side, v] of [[-1.02, 0.4], [0.94, 0.4]] as const) windowOn(b, wall, facing(side), v, 5, 10, ARCH);
  gear(b, wall, facing(0.3), 0.56, 7);
  platform(b, 0, 0, 0.74, z, [-0.98, -0.34, 0.34, 0.98]);
  weaponRack(b, -0.62, 0.7);
  // Körbe voller Pfeile neben dem Tor.
  for (const [x, y] of [[0.66, 0.42], [0.46, 0.68]] as const) {
    const [px, py] = project([x, y, 9]);
    for (const o of [-3, -1, 1.4, 3]) { line(b.ctx, [[px + o * 0.6, py], [px + o, py - 9]], '#7a4c33', 1); poly(b.ctx, [[px + o - 1.4, py - 7], [px + o, py - 11.4], [px + o + 1.4, py - 7]], '#fff1d8'); }
    barrel(b, x, y, 0, 0.8);
  }
  torch(b, 0.2, 0.86, 14);
  shrub(b, 0.84, -0.3, 4.6, AZ.leaf);
}

/** Kreaturenfarm: Rundstall mit großem Tor, Flugdrache auf der Stange, Sprengkäfer und ein Nest voller Eier. */
function beastFarm(b: Brush): void {
  kit.ground(b);
  kit.fence(b, 1.4, true);
  hay(b, 0.5, -1.06, 1.3);
  const x = -0.62;
  const y = -0.6;
  kit.house(b, { x, y, r: 0.68, h: 34, rise: 34, roof: '#c98b45', door: false, windows: 0 });
  const wall = cylinder(x, y, 0.68, 0, 34);
  // Zweiflügeliges Stalltor mit gekreuzten Brettern.
  doorOn(b, wall, facing(-0.24), 21, 24, { frame: '#a8693e', fill: '#a8452f', shape: 'arch' });
  onSurface(b.ctx, wall, facing(-0.24), 0.02, () => {
    for (const side of [-1, 1]) { line(b.ctx, [[side * 1.4, -1.6], [side * 9, -14]], '#fff1d8', 1.6); line(b.ctx, [[side * 9, -1.6], [side * 1.4, -14]], '#fff1d8', 1.6); }
    line(b.ctx, [[0, 0], [0, -24]], '#4c2f26', 1.2);
  });
  for (const side of [0.62, -1.06]) windowOn(b, wall, facing(side), 0.4, 7.4, 7.4, { frame: AZ.timber, shape: 'round' });
  // Sitzstange des Drachen.
  const [px, py] = project([0.72, -0.4, 0]);
  dab(b.ground, px, py, 15, 6, 0, 'rgba(36,24,48,0.42)');
  for (const o of [-11, 11]) { line(b.ctx, [[px + o, py + 1], [px + o * 0.8, py - 31]], '#4c2f26', 4.2); line(b.ctx, [[px + o - 0.8, py + 1], [px + o * 0.8 - 0.8, py - 31]], '#b98350', 2); }
  line(b.ctx, [[px - 16, py - 30], [px + 16, py - 30]], '#4c2f26', 5);
  line(b.ctx, [[px - 16, py - 31], [px + 16, py - 31]], '#cf9a63', 2.4);
  skyDrake(b, px, py - 32, 1.12, '#3d8fc0', '#f3c98a');
  eggNest(b, -0.86, 0.66, 1.1, ['#8fc7ff', '#fff1d8', '#ff9f8a']);
  // Futtertrog.
  const [tx, ty] = project([1.02, 0.5, 0]);
  poly(b.ctx, [[tx - 14, ty - 10], [tx + 12, ty - 3], [tx + 10, ty + 4], [tx - 11, ty - 2]], '#5d3828');
  poly(b.ctx, [[tx - 13, ty - 10.6], [tx - 8, ty - 13], [tx + 17, ty - 5.4], [tx + 12, ty - 3.6]], '#7a4c33');
  for (let i = 0; i < 16; i += 1) dab(b.ctx, tx - 9 + b.rng() * 20, ty - 10.4 + b.rng() * 2 + i * 0.34, 2.2, 1.6, 0, css(jitter(i % 3 ? '#8fbf4d' : '#e08a3c', 0.14, b.rng)));
  crate(b, 0.98, 1.06, 0, 0.24);
  hay(b, -1.14, 0.06, 0.9);
  blastBeetle(b, 0.42, 0.98, 1.15, AZ.roof);
  kit.fence(b, 1.4, false);
}

/** Magierturm: krummer Turm unter einem riesigen Zauberhut, umkreist von leuchtenden Kugeln. */
function mageTower(b: Brush): void {
  kit.ground(b);
  const x = -0.08;
  const y = -0.12;
  /** Schiefe Achse: waagerechter Versatz je Höhe. */
  const lean = (shape: Shape): Shape => (u, v) => {
    const [px, py, z] = shape(u, v);
    const k = Math.sin((z / 150) * Math.PI * 1.7) * 0.1 + Math.max(0, z - 112) ** 1.7 * 0.0011;
    return [px + k, py - k, z];
  };
  kit.house(b, { x: -0.56, y: 0.2, r: 0.29, h: 18, rise: 20, roof: AZ.plum, door: false, windows: 1 });
  contactShadow(b, x, y, 0.5);
  const wall = lean(revolve(x, y, [[0.5, 0], [0.38, 16], [0.32, 40], [0.33, 62]]));
  paintSurface(b.ctx, wall, { color: '#cbb6c4', style: 'brick', rows: 14, columns: 13, rng: b.rng, jitter: 0.12, gap: 0.55, accent: { color: '#a596c2', chance: 0.24 } });
  doorOn(b, wall, facing(-0.36), 9.4, 17, { frame: '#e2b24a', fill: '#5a4aa0', shape: 'arch' });
  windowOn(b, wall, facing(0.4), 0.4, 5, 9, { frame: '#e2b24a', shape: 'arch' });
  windowOn(b, wall, facing(-0.5), 0.62, 4.6, 8, { frame: '#e2b24a', shape: 'arch' });
  // Vorkragende Studierstube.
  const study = lean(revolve(x, y, [[0.32, 58], [0.44, 66], [0.45, 86]]));
  paintSurface(b.ctx, study, { ...PLAIN, color: AZ.plaster, rng: b.rng, shade: (_u, v) => (v > 0.72 ? 0.78 : 1) });
  for (let i = 0; i <= 7; i += 1) line(b.ctx, [0.34, 0.66, 1].map((v) => project(study(0.03 + i * 0.134, v))), AZ.timber, 1.8);
  for (const side of [-0.84, 0, 0.84]) windowOn(b, study, facing(side), 0.5, 6.6, 9, { frame: '#e2b24a', shape: 'round' });
  // Zauberhut mit Krempe, Band und geknickter Spitze.
  const brim = lean(revolve(x, y, [[0.6, 83], [0.72, 86], [0.7, 88.5], [0.46, 93]], true));
  paintSurface(b.ctx, brim, { ...PLAIN, color: '#3b57b4', rng: b.rng });
  const cone = lean(revolve(x, y, [[0.47, 91], [0.4, 104], [0.3, 119], [0.19, 134], [0.09, 146], [0.02, 154]], true));
  paintSurface(b.ctx, cone, { color: '#3f62c4', style: 'scallop', rows: 13, columns: 22, rng: b.rng, jitter: 0.12, gap: 0.42, accent: { color: '#6a55b8', chance: 0.14 } });
  const band = lean(revolve(x, y, [[0.475, 91.5], [0.45, 97.5]], true));
  paintSurface(b.ctx, band, { ...PLAIN, color: '#f0c04e', rng: b.rng });
  for (const [u, v, r] of [[0.4, 0.34, 4], [0.58, 0.5, 3.4], [0.5, 0.14, 0], [0.66, 0.2, 3], [0.46, 0.66, 2.4], [0.33, 0.18, 2.6]] as const) {
    const [sx, sy] = project(cone(u, v));
    poly(b.ctx, Array.from({ length: 10 }, (_, i): [number, number] => { const k = i % 2 ? r * 0.44 : r; return [sx + Math.sin((i / 5) * Math.PI) * k, sy - Math.cos((i / 5) * Math.PI) * k]; }), '#ffd968');
  }
  const [tx, ty] = project(cone(0.5, 1));
  poly(b.ctx, Array.from({ length: 10 }, (_, i): [number, number] => { const k = i % 2 ? 3.4 : 7.8; return [tx + 1 + Math.sin((i / 5) * Math.PI) * k, ty - 4 - Math.cos((i / 5) * Math.PI) * k]; }), b.lit ? '#ffe98a' : '#d9b45a');
  b.emitters.push({ kind: 'glint', x: tx + 1, y: ty - 4, size: 12, color: '#fff0a0' }, { kind: 'window', x: tx + 1, y: ty - 4, size: 18 });
  const glow = b.lit ? '#6fc6ff' : '#7d8ba6';
  for (const [ox, oy, z, r] of [[-0.72, -0.1, 66, 4.6], [0.7, -0.08, 80, 5.4], [0.5, 0.36, 46, 3.8]] as const) orb(b, ox, oy, z, r, glow);
  const [mx, my] = project([x, y, 74]);
  b.emitters.push({ kind: 'motes', x: mx, y: my, size: 34, color: '#9fdcff' });
  telescope(b, 0.68, 0.3);
  // Leuchtende Kristalle weisen den Weg zur Tür.
  for (const [ox, oy, s] of [[-0.3, 0.74, 1], [0.34, 0.7, 0.8]] as const) crystal(b, ox, oy, s);
}

/** Blauer Kristall in einem Steinring. */
function crystal(b: Brush, x: number, y: number, s: number): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ground, px + 2, py + 0.6, 8 * s, 3.4 * s, 0, 'rgba(36,24,48,0.4)');
  for (const [ox, h, w] of [[-3, 10, 2.4], [3.2, 12, 2.6], [0, 18, 3.4]] as const) {
    poly(b.ctx, [[px + (ox - w) * s, py], [px + (ox - w) * s, py - h * 0.7 * s], [px + ox * s, py - h * s], [px + ox * s, py + 1.4]], b.lit ? '#d3f1ff' : '#a7b4c6');
    poly(b.ctx, [[px + ox * s, py + 1.4], [px + ox * s, py - h * s], [px + (ox + w) * s, py - h * 0.66 * s], [px + (ox + w) * s, py]], b.lit ? '#4f9fe0' : '#66748e');
  }
  for (const o of [-5, -1.6, 2, 5.4]) dab(b.ctx, px + o * s, py + 1.6 - Math.abs(o) * 0.2, 2.2 * s, 1.6 * s, 0, o < 0 ? '#c9bcc4' : '#9f93a4');
  b.emitters.push({ kind: 'window', x: px, y: py - 9 * s, size: 12 * s });
}

export const azurierGuard: Partial<Record<BuildingId, (b: Brush) => void>> = { barracks, smallOutpost, largeOutpost, beastFarm, mageTower };
