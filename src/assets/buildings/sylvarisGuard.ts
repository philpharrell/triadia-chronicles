import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { disc, flask, foliage } from '../kit/civic';
import { css, lit, mix } from '../kit/color';
import { paintSurface, project, readable } from '../kit/iso3d';
import { barrel, chimney, contactShadow, crate, doorOn, flagPole, hanging, logPile, shrub, torch, windowOn } from '../kit/props';
import { trainingDummy, weaponRack } from '../kit/setpieces';
import type { Block } from '../kit/shapes';
import { gableRoof, leftWall, rightWall, topFace } from '../kit/shapes';
import { dab, line, poly } from '../kit/surface';
import { archeryTarget, heater } from './guardProps';
import { DECK_HEIGHT } from './outposts';
import { cannon, halfCatapult, shotPile, spokeWheel } from './siegeProps';
import { cocoaTree } from './sylvaris';
import { beam, column, spire, stairs, SY, sylvarisKit as kit, templeRoof, walls } from './sylvarisKit';

const GOTHIC = { frame: SY.gold, shape: 'gothic' } as const;

/** Goldener Flügelhelm mit grünem Busch, (px, py) ist der untere Rand. */
function wingedHelmet(b: Brush, px: number, py: number, s: number): void {
  const { ctx } = b;
  const blob = (start: readonly [number, number], curve: readonly (readonly [number, number, number, number])[], fill: string | CanvasGradient, edge = '#6d4714'): void => {
    ctx.beginPath();
    ctx.moveTo(px + start[0] * s, py + start[1] * s);
    for (const [cx, cy, x, y] of curve) ctx.quadraticCurveTo(px + cx * s, py + cy * s, px + x * s, py + y * s);
    ctx.closePath();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  readable(ctx, px, () => {
    // Helmbusch in einem Schwung nach hinten.
    blob([-2, -23], [[-3, -39, 12, -38], [27, -36, 25, -14], [20, -25, 10, -27], [6, -27, 4, -22]], css(lit(SY.roof, 0.66)), '#173a2a');
    for (const o of [0, 4, 8]) line(ctx, [[px + (2 + o) * s, py - (26 + o * 0.3) * s], [px + (8 + o * 1.4) * s, py - (34 - o * 0.6) * s]], '#8fd07c', 1.2 * s);
    // Flügel.
    for (const side of [-1, 1]) {
      for (const [len, lift] of [[21, 30], [19, 22], [15, 14]] as const) {
        blob([side * 9, -13], [[side * (len * 0.7), -lift - 4, side * len, -lift], [side * (len * 0.94), -lift * 0.56, side * 9, -7]], css(lit('#fff4d6', side < 0 ? 0.86 : 0.62)), '#8a6a34');
      }
    }
    const metal = ctx.createLinearGradient(px - 11 * s, 0, px + 11 * s, 0);
    metal.addColorStop(0, '#fff0ae');
    metal.addColorStop(0.42, SY.gold);
    metal.addColorStop(1, '#8a5c1e');
    blob([-11, -4], [[-12, -24, 0, -25], [12, -24, 11, -4], [10, 3, 6.4, 4], [6, -3, 3, -7], [0, -9, -3, -7], [-6, -3, -6.4, 4], [-10, 3, -11, -4]], metal);
    blob([-1.8, -24], [[0, -27, 1.8, -24], [2.4, -10, 1.2, -1], [0, 1, -1.2, -1], [-2.4, -10, -1.8, -24]], '#fff0ae');
    line(ctx, [[px - 11 * s, py - 10 * s], [px, py - 12.4 * s], [px + 11 * s, py - 10 * s]], '#7a531c', 1.4 * s);
    dab(ctx, px, py - 14.6 * s, 2.6 * s, 3 * s, 0, '#7a531c');
    dab(ctx, px, py - 14.8 * s, 1.8 * s, 2.2 * s, 0, '#58c47a');
  });
  b.emitters.push({ kind: 'glint', x: px - 4 * s, y: py - 20 * s, size: 10 * s });
}

/** Kriegerinnenhalle: lange Halle mit Flügelhelm auf dem First, Turm und Übungsplatz hinter der Steinmauer. */
function barracks(b: Brush): void {
  kit.ground(b);
  kit.fence(b, 1.4, true);
  kit.tower(b, { x: 0.98, y: -0.98, r: 0.26, h: 58, rise: 28, door: false, windows: 4 });
  const hall: Block = { x: -0.38, y: -0.56, w: 1.56, d: 0.98, z: 9, h: 31 };
  contactShadow(b, hall.x, hall.y, 0.94, 0.5);
  stairs(b, hall.x, hall.y, 1.9, 1.32, 2, 9);
  const { left, right } = walls(b, hall, 5);
  doorOn(b, left, 0.4, 16, 24, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  for (const u of [0.1, 0.72, 0.9]) windowOn(b, left, u, 0.26, 5.4, 15, GOTHIC);
  for (const u of [0.28, 0.72]) windowOn(b, right, u, 0.26, 5.4, 15, GOTHIC);
  for (const u of [0.22, 0.58]) hanging(b, left, u, 0.84, 6.4, 20);
  templeRoof(b, { ...hall, z: 8 }, { over: 0.19, rise: 24, sweep: 0.45, flare: 5 }, 0.8);
  const loft: Block = { x: hall.x, y: hall.y, w: 0.86, d: 0.42, z: 52, h: 15 };
  const upper = walls(b, loft, 3);
  for (const u of [0.2, 0.5, 0.8]) windowOn(b, upper.left, u, 0.2, 5, 9, GOTHIC);
  windowOn(b, upper.right, 0.5, 0.2, 5, 9, GOTHIC);
  templeRoof(b, loft, { over: 0.18, rise: 19, sweep: 0.42, flare: 5 }, 0.42, SY.roofDeep);
  const [hx, hy] = project([hall.x, hall.y, 88]);
  wingedHelmet(b, hx, hy, 1.1);
  torch(b, -0.92, 0.32, 15);
  torch(b, -0.2, 0.32, 15);
  // Übungsplatz.
  const [px, py] = project([0.36, 0.6, 0]);
  dab(b.ground, px, py, 45, 20, 0, 'rgba(232,212,160,0.85)');
  archeryTarget(b, 0.96, -0.1, 1.15);
  archeryTarget(b, 1.0, 0.36, 1.15);
  for (const [x, y] of [[-0.9, 0.82], [0.18, 0.86]] as const) trainingDummy(b, x, y);
  weaponRack(b, 0.9, 0.82);
  const [sx, sy] = project([-0.62, 1.04, 0]);
  heater(b.ctx, sx, sy - 8, 0.8, SY.roof, SY.gold, 'leaf');
  shrub(b, -1.18, 1.18, 4.8, SY.leaf, '#fff2c9');
  kit.fence(b, 1.4, false);
}

/** Holzplattform mit Goldgeländer. Vorn endet es auf Höhe der Füße, damit die Schützinnen ganz zu sehen sind. */
function platform(b: Brush, half: number, z: number): void {
  const plate: Block = { x: 0, y: 0, w: half * 2, d: half * 2, z: z - 6, h: 6 };
  for (const t of [-0.8, 0, 0.8]) {
    beam(b, [[half * t, half * 0.62, z - 18], [half * t, half * 0.98, z - 5]], 2.8);
    beam(b, [[half * 0.62, half * t, z - 18], [half * 0.98, half * t, z - 5]], 2.8, SY.wood);
  }
  for (const face of [rightWall(plate), leftWall(plate)]) paintSurface(b.ctx, face, { color: SY.woodLight, style: 'plank', rows: 1, columns: Math.round(half * 22), rng: b.rng, gap: 0.5 });
  paintSurface(b.ctx, topFace(plate), { color: '#c99762', style: 'plank', rows: 1, columns: Math.round(half * 26), rng: b.rng, gap: 0.4 });
  const rail = (at: readonly (readonly [number, number])[], h: number): void => {
    for (let i = 0; i < at.length - 1; i += 1) {
      const [p, q] = [at[i], at[i + 1]];
      if (!p || !q) continue;
      const steps = Math.max(3, Math.round(half * 9));
      for (let k = 0; k <= steps; k += 1) {
        const [x, y] = [p[0] + ((q[0] - p[0]) * k) / steps, p[1] + ((q[1] - p[1]) * k) / steps];
        beam(b, [[x, y, z], [x, y, z + h]], 1.5, SY.stone);
      }
    }
    beam(b, at.map(([x, y]) => [x, y, z + h] as const), 2.6, SY.gold);
  };
  rail([[half, -half], [-half, -half], [-half, half]], 11);
  rail([[-half, half], [half, half], [half, -half]], 5.5);
  for (const [x, y, s] of [[-half, -half, 1], [half, -half, 0.9], [-half, half, 0.9], [half, half, 0.8]] as const) {
    if (x > 0 && y > 0) continue;
    column(b, x, y, z - 2, 15, 0.035);
    spire(b, [x, y, z + 13], s * 0.72);
  }
}

/** Gemauerter Schaft mit Efeu. */
function shaft(b: Brush, half: number, h: number): ReturnType<typeof walls> {
  contactShadow(b, 0, 0, half * 1.35, 0.5);
  stairs(b, 0, 0, half * 2 + 0.2, half * 2 + 0.2, 1, 4);
  const faces = walls(b, { x: 0, y: 0, w: half * 2, d: half * 2, z: 4, h: h - 4 }, 2);
  for (const [u, v, rx, ry] of [[0.98, 0.12, 5, 5], [0.9, 0.4, 4, 5]] as const) {
    const [px, py] = project(faces.right(u, v));
    foliage(b, px, py, rx, ry, SY.leaf, 26, 1.7);
  }
  return faces;
}

/** Kleiner Waldposten: schlanker Steinturm mit Goldgeländer für zwei Schützinnen. */
function smallOutpost(b: Brush): void {
  kit.ground(b);
  const z = DECK_HEIGHT.sylvaris.smallOutpost;
  cocoaTree(b, -0.3, -0.34, 1.1, false);
  const { left, right } = shaft(b, 0.23, z - 6);
  doorOn(b, left, 0.5, 7, 13, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  windowOn(b, right, 0.5, 0.4, 4.6, 11, GOTHIC);
  flagPole(b, 0.3, -0.34, z, z + 44, 11);
  platform(b, 0.37, z);
  shrub(b, 0.36, 0.3, 3.4, SY.leaf, '#fff2c9');
}

/** Großer Waldposten: breiter Turm mit Aussichtstürmchen, oben Platz für drei Schützinnen. */
function largeOutpost(b: Brush): void {
  kit.ground(b);
  const z = DECK_HEIGHT.sylvaris.largeOutpost;
  cocoaTree(b, -0.86, -0.1, 1.5, false);
  kit.tower(b, { x: 0.06, y: -0.74, r: 0.19, h: z + 30, rise: 24, door: false, windows: 0 });
  windowOn(b, leftWall({ x: 0.06, y: -0.74, w: 0.38, d: 0.38, z: 4, h: z + 30 }), 0.5, 0.78, 4.6, 10, GOTHIC);
  const { left, right } = shaft(b, 0.48, z - 6);
  doorOn(b, left, 0.4, 12, 21, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  windowOn(b, left, 0.82, 0.34, 5, 13, GOTHIC);
  for (const u of [0.28, 0.72]) windowOn(b, right, u, 0.34, 5, 13, GOTHIC);
  hanging(b, right, 0.5, 0.88, 8, 24);
  platform(b, 0.68, z);
  weaponRack(b, -0.56, 0.74);
  torch(b, 0.2, 0.8, 14);
  // Köcher am Sockel.
  const [px, py] = project([0.72, 0.46, 0]);
  for (const o of [-2.6, 0, 2.6]) { line(b.ctx, [[px + o * 0.6, py - 10], [px + o, py - 19]], SY.wood, 1); poly(b.ctx, [[px + o - 1.4, py - 17], [px + o, py - 21.4], [px + o + 1.4, py - 17]], '#d9efc4'); }
  barrel(b, 0.72, 0.46, 0, 0.8);
  shrub(b, 0.82, -0.28, 4.6, SY.leaf, '#fff2c9');
}

/** Belagerungswerkstatt: offene Zimmermannshalle, davor ein halbfertiges Katapult und eine Bronzekanone. */
function beastFarm(b: Brush): void {
  kit.ground(b);
  kit.fence(b, 1.4, true);
  const hall: Block = { x: -0.5, y: -0.72, w: 1.42, d: 0.9, z: 5, h: 36 };
  contactShadow(b, hall.x, hall.y, 0.9, 0.5);
  stairs(b, hall.x, hall.y, 1.62, 1.1, 1, 5);
  chimney(b, 0.34, -1.02, 0, 82, SY.stoneDark, 0.1);
  // Geschlossene Meisterstube links, rechts offene Halle mit Werkbank.
  const rear = leftWall({ ...hall, y: hall.y - 0.3, d: 0 });
  paintSurface(b.ctx, rear, { color: SY.stoneDark, style: 'brick', rows: 7, columns: 9, rng: b.rng, gap: 0.4, shade: () => 0.62 });
  spokeWheel(b, -0.02, hall.y - 0.28, 25, 9, 'left');
  spokeWheel(b, 0.14, -0.6, 17, 11, 'left');
  const { left } = walls(b, { x: -0.86, y: hall.y, w: 0.68, d: 0.86, z: 5, h: 36 }, 2);
  doorOn(b, left, 0.5, 13, 22, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  for (const x of [-0.12, 0.18]) beam(b, [[x, hall.y + 0.42, 5], [x, hall.y + 0.42, 41]], 4);
  beam(b, [[0.18, hall.y - 0.4, 5], [0.18, hall.y - 0.4, 41]], 4, SY.wood);
  beam(b, [[-0.52, hall.y + 0.44, 38], [0.2, hall.y + 0.44, 38]], 4);
  const roof = gableRoof(hall, { over: 0.17, rise: 32, sweep: 0.35, flare: 7 });
  paintSurface(b.ctx, roof.back, { color: SY.roof, style: 'shingle', rows: 8, columns: 16, rng: b.rng, gap: 0.4, jitter: 0.12 });
  // Dunkle Unterseite des hinteren Dachs am überstehenden Giebel.
  poly(b.ctx, [...Array.from({ length: 9 }, (_, i) => project(roof.back(0, i / 8))), project(roof.gable(0.5, 1)), project(roof.gable(0.98, 1))], '#4a2d26');
  paintSurface(b.ctx, roof.gable, { color: SY.woodLight, style: 'plank', rows: 1, columns: 9, rng: b.rng, gap: 0.5 });
  paintSurface(b.ctx, roof.front, { color: SY.roof, style: 'shingle', rows: 9, columns: 16, rng: b.rng, gap: 0.4, jitter: 0.12, accent: { color: SY.roofAlt, chance: 0.14 } });
  const edge = Array.from({ length: 13 }, (_, i) => i / 12);
  for (const path of [edge.map((u) => project(roof.front(u, 0.005))), edge.map((v) => project(roof.front(1, v))), edge.map((v) => project(roof.front(0, v))), edge.map((v) => project(roof.back(0, v))), edge.map((u) => project(roof.front(u, 1)))]) {
    line(b.ctx, path, '#7a531c', 2.8);
    line(b.ctx, path.map(([x, y]) => [x - 0.3, y - 0.4] as const), css(lit(SY.gold, 0.82)), 1.7);
  }
  for (const u of [0, 1]) spire(b, roof.front(u, 1), 0.8);
  logPile(b, 1.02, -0.72, 5);
  halfCatapult(b, 0.5, 0.2, 1.24);
  // Das fehlende Rad lehnt am Gerät.
  spokeWheel(b, 0.96, 0.82, 11, 11);
  cannon(b, -0.74, 0.7, 1.1);
  shotPile(b, -0.24, 1.04, 0.9);
  crate(b, 0.42, 1.14, 0, 0.2);
  torch(b, -1.16, 0.98, 15);
  kit.fence(b, 1.4, false);
}

/** Alchemiebau: weißer Turm, der einen riesigen brodelnden Glaskolben auf goldenen Klauen trägt. */
function mageTower(b: Brush): void {
  kit.ground(b);
  const glow = '#4fd07f';
  contactShadow(b, 0, -0.06, 0.86, 0.5);
  stairs(b, 0, -0.04, 1.62, 1.56, 2, 8);
  const base: Block = { x: -0.04, y: -0.12, w: 0.96, d: 0.9, z: 8, h: 30 };
  const { left, right } = walls(b, base, 3);
  doorOn(b, left, 0.42, 12, 21, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  windowOn(b, left, 0.84, 0.3, 5, 13, GOTHIC);
  for (const u of [0.3, 0.7]) windowOn(b, right, u, 0.3, 5, 13, GOTHIC);
  templeRoof(b, { ...base, z: 7 }, { over: 0.19, rise: 20, sweep: 0.45, flare: 6 }, 0);
  const neck: Block = { x: -0.04, y: -0.12, w: 0.42, d: 0.42, z: 44, h: 20 };
  const drum = walls(b, neck, 2);
  for (const wall of [drum.left, drum.right]) windowOn(b, wall, 0.5, 0.24, 5, 12, GOTHIC);
  disc(b, -0.04, -0.12, 0.34, 62, 4, SY.gold);
  // Kolben zwischen vier goldenen Klauen.
  const [px, py] = project([-0.04, -0.12, 66]);
  const claw = (side: number, front: boolean): void => {
    for (const [w, tone] of [[4.6, '#6d4714'], [2.8, front ? '#f6d679' : css(mix(SY.gold, '#5a3a1c', 0.4))]] as const) {
      b.ctx.strokeStyle = tone;
      b.ctx.lineWidth = w;
      b.ctx.beginPath();
      b.ctx.moveTo(px + side * 6, py + (front ? 3 : -2));
      b.ctx.quadraticCurveTo(px + side * (front ? 17 : 24), py + (front ? 0 : -6), px + side * (front ? 13 : 20.6), py - (front ? 15 : 24));
      b.ctx.stroke();
    }
  };
  claw(-1, false);
  claw(1, false);
  flask(b, px, py + 1, 20, glow, 0.62);
  claw(-1, true);
  claw(1, true);
  dab(b.ctx, px, py - 53, 7.6, 3, 0, '#6d4714');
  dab(b.ctx, px, py - 54, 6.6, 2.4, 0, '#f6d679');
  // Kupferrohr führt vom Hals zum Destillierkessel im Hof.
  const [kx, ky] = project([0.8, 0.3, 0]);
  const pipe = (w: number, tone: string, o: number): void => {
    b.ctx.strokeStyle = tone;
    b.ctx.lineWidth = w;
    b.ctx.lineJoin = 'round';
    b.ctx.beginPath();
    b.ctx.moveTo(px + 5 - o, py - 46 - o);
    b.ctx.lineTo(px + 22 - o, py - 46 - o);
    b.ctx.quadraticCurveTo(px + 34 - o, py - 46 - o, px + 34 - o, py - 34);
    b.ctx.lineTo(px + 34 - o, ky - 30);
    b.ctx.quadraticCurveTo(px + 34 - o, ky - 22, kx - o, ky - 20);
    b.ctx.stroke();
  };
  pipe(5, '#5a2c1c', 0);
  pipe(3.2, '#c9743c', 0.2);
  pipe(1, '#ffd3a0', 0.9);
  contactShadow(b, 0.8, 0.3, 0.2, 0.5);
  for (const o of [-7, 0, 7]) line(b.ctx, [[kx + o, ky - 4], [kx + o * 1.3, ky + 5 - Math.abs(o) * 0.3]], '#4a2418', 2.6);
  dab(b.ctx, kx, ky + 3, 6, 2.6, 0, b.lit ? '#ff9d2e' : '#544b5a');
  b.emitters.push({ kind: 'window', x: kx, y: ky + 2, size: 16 });
  dab(b.ctx, kx, ky - 9, 10.6, 11.4, 0, '#4a2418');
  const kettle = b.ctx.createRadialGradient(kx - 3, ky - 14, 1, kx, ky - 8, 12);
  kettle.addColorStop(0, '#ffdcae');
  kettle.addColorStop(0.45, '#cf7a40');
  kettle.addColorStop(1, '#7a3c24');
  dab(b.ctx, kx, ky - 9, 9.6, 10.4, 0, kettle);
  for (const oy of [-5, -13]) line(b.ctx, [[kx - 9, ky + oy], [kx - 4, ky + oy + 2.2], [kx + 4, ky + oy + 2.2], [kx + 9, ky + oy]], '#7a3c24', 1.2);
  dab(b.ctx, kx - 1, ky - 9, 3.6, 3.8, 0, '#4a2418');
  dab(b.ctx, kx - 1, ky - 9, 2.6, 2.8, 0, b.lit ? '#8df0a8' : '#8593a8');
  // Kleine Kolben auf den Stufen.
  const shelf: readonly (readonly [number, number, number, string])[] = [[-0.62, 0.62, 4.6, '#d86fb0'], [0.44, 0.7, 3.8, '#f0b93c'], [0.62, 0.62, 4.8, '#58b6e0']];
  for (const [x, y, r, tone] of shelf) { const [fx, fy] = project([x, y, 8]); flask(b, fx, fy, r, tone, 0.8); }
  shrub(b, -0.86, 0.5, 4.6, SY.leaf, '#e6b8ff');
  shrub(b, 0.62, 0.9, 4.4, SY.leaf, '#fff2c9');
}

export const sylvarisGuard: Partial<Record<BuildingId, (b: Brush) => void>> = { barracks, smallOutpost, largeOutpost, beastFarm, mageTower };
