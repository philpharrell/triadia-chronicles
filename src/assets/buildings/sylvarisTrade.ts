import type { BuildingId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { bars, bigCoin, paperStack } from '../kit/civic';
import { css, lit } from '../kit/color';
import type { Vec3 } from '../kit/iso3d';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { box, contactShadow, shrub, torch } from '../kit/props';
import { coinHeap } from '../kit/setpieces';
import type { Block } from '../kit/shapes';
import { gableRoof, leftWall } from '../kit/shapes';
import { dab, line } from '../kit/surface';
import { beam, column, spire, stairs, SY, sylvarisKit as kit, walls } from './sylvarisKit';

const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;

/** Zeitungsstand: Schriftrolle als Dach über der Anschlagtafel. */
function newsstand(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, -0.04, 0.32);
  stairs(b, 0, -0.04, 0.72, 0.6, 1, 4);
  const board = leftWall({ x: 0, y: -0.16, w: 0.56, d: 0, z: 4, h: 36 });
  for (const x of [-0.28, 0.28]) beam(b, [[x, -0.16, 4], [x, -0.16, 46]], 3.4);
  paintSurface(b.ctx, board, { color: SY.wood, style: 'plank', rows: 5, columns: 1, rng: b.rng });
  for (const [u, v, w, h, tilt] of [[0.24, 0.72, 8, 10, -0.08], [0.6, 0.76, 9, 8, 0.05], [0.82, 0.5, 6, 9, 0.1], [0.36, 0.42, 7, 6, 0.04]] as const) {
    onSurface(b.ctx, board, u, v, () => {
      b.ctx.rotate(tilt);
      b.ctx.fillStyle = '#fff6df';
      b.ctx.fillRect(-w / 2, -h / 2, w, h);
      b.ctx.fillStyle = '#6b5648';
      b.ctx.fillRect(-w / 2 + 1, -h / 2 + 1, w - 2, 1.4);
      for (let y = -h / 2 + 3.6; y < h / 2 - 0.8; y += 1.5) b.ctx.fillRect(-w / 2 + 1, y, w - 2.4, 0.5);
      dab(b.ctx, 0, -h / 2 + 0.4, 0.8, 0.8, 0, '#c9402f');
    });
  }
  box(b, { x: 0, y: 0.1, w: 0.6, d: 0.24, z: 4, h: 11 }, SY.woodLight, 'plank', 1, 7);
  paperStack(b, -0.14, 0.12, 15, 4);
  paperStack(b, 0.14, 0.12, 15, 3);
  // Pergamentdach, dessen Enden sich zu Rollen wickeln.
  const sheet = (u: number, v: number): Vec3 => [-0.36 + u * 0.72, 0.28 - v * 0.56, 46 + Math.sin(v * Math.PI) * 5 + v * 9];
  paintSurface(b.ctx, sheet, { ...PLAIN, color: '#f3e2b8', rng: b.rng });
  for (const v of [0.3, 0.46, 0.62]) line(b.ctx, [project(sheet(0.14, v)), project(sheet(0.86, v))], '#a58d62', 1.1);
  const [sx, sy] = project(sheet(0.8, 0.24));
  dab(b.ctx, sx, sy, 3.6, 2.6, 0, '#c9402f');
  for (const v of [1, 0]) {
    const path = [project(sheet(-0.06, v)), project(sheet(1.06, v))];
    line(b.ctx, path, '#7a531c', 8.4);
    line(b.ctx, path, '#e9d3a0', 6.4);
    line(b.ctx, path.map(([x, y]) => [x, y - 1.4] as const), '#fff8e2', 1.8);
    for (const [x, y] of path) { dab(b.ctx, x, y, 3, 4.4, 0, '#7a531c'); dab(b.ctx, x, y, 2, 3.2, 0, SY.gold); }
  }
  shrub(b, 0.38, 0.32, 3.4, SY.leaf, '#fff2c9');
  const [px, py] = project([0, 0.3, 26]);
  b.emitters.push({ kind: 'papers', x: px + 6, y: py, size: 8 });
}

/** Schatzhaus: massiver Tempelgiebel auf Säulen, im Giebelfeld prangt eine Münze. */
function bank(b: Brush): void {
  kit.ground(b);
  contactShadow(b, 0, -0.06, 0.92, 0.5);
  stairs(b, -0.02, -0.06, 1.72, 1.36, 3, 12);
  const block: Block = { x: -0.1, y: -0.06, w: 1.12, d: 0.86, z: 12, h: 30 };
  const { left, right } = walls(b, block, 3);
  for (const u of [0.17, 0.5, 0.83]) bars(b, left, u, 0.26, 7, 13);
  onSurface(b.ctx, right, 0.5, 0.02, (light) => {
    b.ctx.fillStyle = css(lit(SY.gold, light));
    b.ctx.fillRect(-9.6, -24, 19.2, 24);
    b.ctx.fillStyle = css(lit('#6f7889', light));
    b.ctx.fillRect(-8, -22.4, 16, 22.4);
    line(b.ctx, [[0, -22], [0, 0]], '#3d4456', 1);
    for (const x of [-6.4, 6.4]) for (const y of [-19, -12, -5]) dab(b.ctx, x, y, 0.9, 0.9, 0, '#dfe5ee');
    dab(b.ctx, 0, -11, 4, 4, 0, SY.gold);
    dab(b.ctx, 0, -11, 1.6, 2, 0, '#3d2a1c');
  });
  for (const y of [-0.42, -0.16, 0.1, 0.34]) column(b, 0.64, y, 12, 30, 0.062);
  for (const x of [-0.62, -0.2, 0.22]) column(b, x, 0.46, 12, 30, 0.05);
  const top: Block = { x: 0.0, y: -0.03, w: 1.4, d: 1.0, z: 42, h: 6 };
  box(b, top, SY.stone, 'brick', 1, 9);
  const { back, front, gable } = gableRoof(top, { over: 0.06, rise: 30, sweep: 0, flare: 0 });
  const tiles = { color: '#d9a832', style: 'shingle', rows: 7, columns: 18, rng: b.rng, jitter: 0.1, gap: 0.42, accent: { color: '#f3cf6a', chance: 0.2 } } as const;
  paintSurface(b.ctx, back, tiles);
  paintSurface(b.ctx, gable, { ...PLAIN, color: SY.stone, rng: b.rng });
  paintSurface(b.ctx, front, tiles);
  const edge = [project(gable(0, 0)), project(gable(0.5, 1)), project(gable(1, 0)), project(gable(0, 0))];
  line(b.ctx, edge, '#7a531c', 4);
  line(b.ctx, edge, '#f3cf6a', 2.4);
  const [gx, gy] = project(gable(0.5, 0.42));
  bigCoin(b, gx, gy + 1, 8);
  spire(b, front(1, 1), 0.9);
  spire(b, front(0, 1), 0.7);
  // Offene Schatztruhe.
  box(b, { x: 0.36, y: 0.82, w: 0.34, d: 0.2, z: 0, h: 8 }, SY.wood, 'plank', 2, 2);
  coinHeap(b, 0.24, 0.72);
  for (const u of [0.1, 0.9]) line(b.ctx, [project([0.19 + u * 0.34, 0.92, 0]), project([0.19 + u * 0.34, 0.92, 8])], SY.gold, 1.6);
  torch(b, 0.88, 0.62, 16);
  torch(b, -0.7, 0.84, 15);
}

export const sylvarisTrade: Partial<Record<BuildingId, (b: Brush) => void>> = { newsstand, bank };
