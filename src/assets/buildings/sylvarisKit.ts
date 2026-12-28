import type { BodySpec, Brush, NationKit } from '../kit/brush';
import { emit } from '../kit/brush';
import { css, lit } from '../kit/color';
import type { Shape, Vec3 } from '../kit/iso3d';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { chimney, contactShadow, doorOn, groundPatch, windowOn } from '../kit/props';
import type { Block, RoofOptions } from '../kit/shapes';
import { cylinder, hipRoof, leftWall, revolve, rightWall, topFace } from '../kit/shapes';
import { dab, line } from '../kit/surface';

export const SY = {
  stone: '#ece2cc', stoneDark: '#cbbfa8', wood: '#7d4a2f', woodLight: '#b07a49', roof: '#2f8a4e', roofDeep: '#25704a',
  roofAlt: '#5cab5e', gold: '#e2b93b', leaf: '#4f9a4b', cocoa: '#7a3f2a', door: '#5c3524',
} as const;

export function stairs(b: Brush, x: number, y: number, w: number, d: number, steps: number, height: number): void {
  for (let i = 0; i < steps; i += 1) {
    const shrink = i * 0.13;
    const block: Block = { x, y, w: w - shrink, d: d - shrink, z: (i * height) / steps, h: height / steps };
    const options = { color: SY.stone, style: 'brick', rows: 1, columns: Math.round(w * 6), rng: b.rng, gap: 0.5, jitter: 0.06 } as const;
    paintSurface(b.ctx, rightWall(block), options);
    paintSurface(b.ctx, leftWall(block), options);
    paintSurface(b.ctx, topFace(block), { ...options, rows: Math.round(d * 5) });
  }
}

export function column(b: Brush, x: number, y: number, z: number, h: number, r = 0.05): void {
  const options = { color: SY.stone, style: 'plain', rows: 1, columns: 1, rng: b.rng } as const;
  paintSurface(b.ctx, cylinder(x, y, r, z, z + h), options);
  paintSurface(b.ctx, revolve(x, y, [[r * 1.6, z], [r * 1.5, z + 2], [r * 1.05, z + 3.4]]), options);
  paintSurface(b.ctx, revolve(x, y, [[r * 1.05, z + h - 4], [r * 1.7, z + h - 1.4], [r * 1.7, z + h]]), { ...options, color: SY.gold });
}

/** Ausladendes, geschwungenes Tempeldach mit goldenen Graten. */
export function templeRoof(b: Brush, block: Block, options: RoofOptions, ridge = 0, color: string = SY.roof): void {
  const faces = hipRoof(block, options, ridge);
  const rows = Math.max(5, Math.round((options.rise + (block.d / 2 + options.over) * 26) / 5));
  faces.forEach((face, i) => {
    const span = i % 2 ? block.w : block.d;
    paintSurface(b.ctx, face, {
      color, style: 'shingle', rows, columns: Math.max(6, Math.round((span + options.over * 2) * 9)), rng: b.rng,
      jitter: 0.12, gap: 0.4, accent: { color: SY.roofAlt, chance: 0.12 },
    });
  });
  const trace = (face: Shape, points: readonly (readonly [number, number])[], width: number): void => {
    const path = points.map(([u, v]) => project(face(u, v)));
    line(b.ctx, path, '#7a531c', width + 1);
    line(b.ctx, path.map(([x, y]) => [x - 0.3, y - 0.4] as const), css(lit(SY.gold, 0.82)), width);
  };
  const up = Array.from({ length: 9 }, (_, i) => i / 8);
  const right = faces[2];
  const left = faces[3];
  if (!right || !left) return;
  trace(right, up.map((u) => [u, 0.005] as const), 1.7);
  trace(left, up.map((u) => [u, 0.005] as const), 1.7);
  trace(left, up.map((v) => [0, v] as const), 1.4);
  trace(left, up.map((v) => [1, v] as const), 1.6);
  trace(right, up.map((v) => [1, v] as const), 1.4);
  if (ridge > 0) trace(left, up.map((u) => [u, 1] as const), 2.2);
  const top = block.z + block.h + options.rise;
  for (const side of ridge > 0 ? [-0.5, 0.5] : [0]) spire(b, [block.x + side * ridge, block.y, top - 1], ridge > 0 ? 0.7 : 1);
}

/** Goldene Blattspitze. */
export function spire(b: Brush, at: Vec3, s: number): void {
  const [x, y] = project(at);
  const { ctx } = b;
  const fill = ctx.createLinearGradient(x - 3 * s, 0, x + 3 * s, 0);
  fill.addColorStop(0, '#fff0ae');
  fill.addColorStop(0.5, SY.gold);
  fill.addColorStop(1, '#93641f');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x, y - 15 * s);
  ctx.bezierCurveTo(x + 5 * s, y - 8 * s, x + 2.4 * s, y - 5 * s, x + 1 * s, y - 3 * s);
  ctx.lineTo(x + 1.6 * s, y + 1);
  ctx.lineTo(x - 1.6 * s, y + 1);
  ctx.lineTo(x - 1 * s, y - 3 * s);
  ctx.bezierCurveTo(x - 2.4 * s, y - 5 * s, x - 5 * s, y - 8 * s, x, y - 15 * s);
  ctx.fill();
}

export function walls(b: Brush, block: Block, posts: number): { left: Shape; right: Shape } {
  const left = leftWall(block);
  const right = rightWall(block);
  const eave = (_u: number, v: number): number => (v > 0.66 ? 1 - (v - 0.66) * 1.1 : 1);
  for (const [wall, span] of [[right, block.d], [left, block.w]] as const) {
    paintSurface(b.ctx, wall, { color: SY.stone, style: 'brick', rows: Math.max(3, Math.round(block.h / 5)), columns: Math.max(4, Math.round(span * 6)), rng: b.rng, jitter: 0.05, gap: 0.28, shade: eave });
    onSurface(b.ctx, wall, 0.5, 0.5, (light) => {
      const { ctx } = b;
      const w = span * 45.25;
      const h = block.h / 0.866;
      const beam = (x: number, y: number, bw: number, bh: number): void => {
        ctx.fillStyle = css(lit(SY.wood, light - 0.14));
        ctx.fillRect(x, y, bw, bh);
        ctx.fillStyle = css(lit(SY.woodLight, light));
        ctx.fillRect(x + 0.4, y + 0.3, Math.max(0.5, bw - 1.1), Math.max(0.5, bh - 0.9));
      };
      for (let i = 0; i <= posts; i += 1) beam(-w / 2 + (i / posts) * (w - 3), -h / 2, 3, h);
      beam(-w / 2, -h / 2 + h * 0.12, w, 2.6);
      beam(-w / 2, h / 2 - 3, w, 3);
    });
  }
  return { left, right };
}

const GOTHIC = { frame: SY.gold, shape: 'gothic' } as const;

function house(b: Brush, { x, y, r, h, rise, roof = SY.roof, door = true, windows = 2, chimney: smoke = false, stretch = 1.12 }: BodySpec): void {
  const block: Block = { x, y, w: r * 2 * stretch, d: (r * 2) / stretch, z: 5, h };
  contactShadow(b, x, y, r * 1.05);
  stairs(b, x, y, block.w + 0.14, block.d + 0.14, 1, 5);
  const { left, right } = walls(b, block, Math.max(2, Math.round(r * 5)));
  if (door) doorOn(b, left, 0.5, Math.min(12, 6 + r * 6), Math.min(20, h * 0.72), { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  const slots = [[right, 0.5], [left, 0.17], [left, 0.83], [right, 0.22], [right, 0.78]] as const;
  for (const [wall, u] of slots.slice(0, windows)) windowOn(b, wall, u, 0.26, 4.8, Math.min(13, h * 0.44), GOTHIC);
  if (smoke) chimney(b, x - block.w * 0.28, y - block.d * 0.12, h, h + rise + 3, SY.stoneDark, 0.06);
  templeRoof(b, { ...block, z: 4 }, { over: 0.17, rise, sweep: 0.5, flare: 5.5 }, block.w * 0.42, roof);
}

function tower(b: Brush, { x, y, r, h, rise, roof = SY.roof, door = true, windows = 2 }: BodySpec): void {
  contactShadow(b, x, y, r * 1.1);
  stairs(b, x, y, r * 2 + 0.12, r * 2 + 0.12, 1, 4);
  const block: Block = { x, y, w: r * 2, d: r * 2, z: 4, h };
  const { left, right } = walls(b, block, 2);
  if (door) doorOn(b, left, 0.5, 6.5, 13, { frame: SY.gold, fill: SY.door, shape: 'gothic' });
  for (let i = 0; i < windows; i += 1) windowOn(b, i % 2 ? left : right, 0.5, 0.42 + i * 0.2, 4, 9, GOTHIC);
  templeRoof(b, block, { over: 0.15, rise, sweep: 0.55, flare: 5 }, 0, roof);
}

function pavilion(b: Brush, { x, y, r, h, rise, roof = SY.roof }: BodySpec): void {
  contactShadow(b, x, y, r, 0.4);
  stairs(b, x, y, r * 2 + 0.16, r * 2 + 0.16, 1, 4);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) column(b, x + sx * r * 0.86, y + sy * r * 0.86, 4, h, 0.045);
  templeRoof(b, { x, y, w: r * 2, d: r * 2, z: 2, h }, { over: 0.14, rise, sweep: 0.5, flare: 5 }, 0, roof);
}

function fence(b: Brush, reach: number, back: boolean): void {
  const run = (block: Block): void => {
    const options = { color: SY.stone, style: 'brick', rows: 2, columns: Math.round(Math.max(block.w, block.d) * 5), rng: b.rng, gap: 0.4, jitter: 0.07 } as const;
    paintSurface(b.ctx, rightWall(block), { ...options, columns: Math.max(1, Math.round(block.d * 5)) });
    paintSurface(b.ctx, leftWall(block), { ...options, columns: Math.max(1, Math.round(block.w * 5)) });
    paintSurface(b.ctx, topFace(block), { ...options, color: '#f6efdd', rows: 1 });
  };
  const t = 0.09;
  if (back) {
    run({ x: 0, y: -reach, w: reach * 2, d: t, z: 0, h: 8 });
    run({ x: -reach, y: 0, w: t, d: reach * 2, z: 0, h: 8 });
    return;
  }
  run({ x: reach, y: 0, w: t, d: reach * 2, z: 0, h: 8 });
  for (const side of [-1, 1]) run({ x: side * reach * 0.62, y: reach, w: reach * 0.72, d: t, z: 0, h: 8 });
  for (const side of [-1, 1]) {
    const [px, py] = project([side * reach * 0.25, reach, 8]);
    column(b, side * reach * 0.25, reach, 0, 13, 0.045);
    dab(b.ctx, px, py - 7, 2.2, 2.2, 0, SY.gold);
  }
}

export const sylvarisKit: NationKit = {
  ground: (b) => {
    groundPatch(b, '#a59770', '#e6dcc4', 0.5);
    emit(b, 'glow', [0, b.size * 0.4, 4], b.size * 9);
  },
  house, tower, pavilion, fence,
};

/** Balken mit dunkler Kontur und Lichtkante. */
export function beam(b: Brush, points: readonly Vec3[], width: number, color: string = SY.woodLight): void {
  const path = points.map(project);
  line(b.ctx, path, '#4a2d26', width + 1.2);
  line(b.ctx, path.map(([x, y]) => [x - 0.4, y - 0.4] as const), css(lit(color, 0.72)), width * 0.7);
}
