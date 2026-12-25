import type { BodySpec, Brush, NationKit } from '../kit/brush';
import { emit } from '../kit/brush';
import { css, lit } from '../kit/color';
import { onSurface, paintSurface, project } from '../kit/iso3d';
import { chimney, contactShadow, doorOn, groundPatch, windowOn } from '../kit/props';
import { cylinder, facing, revolve } from '../kit/shapes';
import { dab, line } from '../kit/surface';

export const AZ = {
  plaster: '#f3dcb4', timber: '#8a5736', roof: '#d9623e', roofAlt: '#eb8a4c', blue: '#2f7fc4',
  teal: '#3d8fa8', straw: '#e3b258', stone: '#b4a49a', brick: '#b8664c', plum: '#a8527a', leaf: '#6da544',
} as const;

const WALL_STYLE = { frame: AZ.timber, shape: 'round' } as const;

/** Weiches, pilzartig gewölbtes Schindeldach mit umlaufendem Wulst. */
export function softRoof(b: Brush, x: number, y: number, radius: number, z: number, rise: number, color: string): void {
  const rows = Math.max(6, Math.round((radius * 26 + rise * 0.72) / 4.6));
  const columns = Math.max(12, Math.round(radius * 27));
  paintSurface(b.ctx, revolve(x, y, [[radius * 0.9, z - 4], [radius * 1.01, z - 2.4], [radius, z]]), {
    color: '#7a4a38', style: 'plain', rows: 1, columns: 1, rng: b.rng,
  });
  const profile = [
    [radius, z - 1], [radius * 0.97, z + rise * 0.14], [radius * 0.84, z + rise * 0.4], [radius * 0.62, z + rise * 0.65],
    [radius * 0.38, z + rise * 0.83], [radius * 0.17, z + rise * 0.95], [0.02, z + rise],
  ] as const;
  paintSurface(b.ctx, revolve(x, y, profile, rise < radius * 34), {
    color, style: 'scallop', rows, columns, rng: b.rng, jitter: 0.13, gap: 0.42,
    accent: { color: AZ.roofAlt, chance: 0.1 },
  });
  paintSurface(b.ctx, revolve(x, y, [[0.05, z + rise - 2], [0.075, z + rise], [0.03, z + rise + 3], [0.045, z + rise + 5], [0.005, z + rise + 9]]), {
    color: AZ.straw, style: 'plain', rows: 1, columns: 1, rng: b.rng,
  });
}

function roundWall(b: Brush, x: number, y: number, r: number, h: number): ReturnType<typeof cylinder> {
  const wall = cylinder(x, y, r, 0, h);
  paintSurface(b.ctx, wall, {
    color: AZ.plaster, style: 'plain', rows: 1, columns: 1, rng: b.rng,
    shade: (_u, v) => (v > 0.6 ? 1 - (v - 0.6) * 0.85 : 0.94 + v * 0.1),
  });
  for (let i = 0; i < r * 46; i += 1) {
    const [px, py] = project(wall(0.04 + b.rng() * 0.92, 0.2 + b.rng() * 0.7));
    dab(b.ctx, px, py, 1 + b.rng() * 2.4, 0.5 + b.rng() * 0.8, 0, b.rng() > 0.5 ? 'rgba(255,250,226,0.32)' : 'rgba(150,100,78,0.15)');
  }
  paintSurface(b.ctx, cylinder(x, y, r * 1.035, 0, Math.min(8, h * 0.3)), {
    color: AZ.stone, style: 'brick', rows: 2, columns: Math.round(r * 21), rng: b.rng, jitter: 0.15, gap: 0.7,
  });
  return wall;
}

function timberFrame(b: Brush, wall: ReturnType<typeof cylinder>, r: number): void {
  const posts = Math.max(5, Math.round(r * 9));
  for (let i = 0; i <= posts; i += 1) {
    const u = 0.03 + (i / posts) * 0.94;
    const low = project(wall(u, 0.24));
    const high = project(wall(u, 0.98));
    line(b.ctx, [low, high], '#5d3828', 2.4);
    line(b.ctx, [[low[0] - 0.4, low[1]], [high[0] - 0.4, high[1]]], css(lit(AZ.timber, 0.78 - u * 0.35)), 1.4);
  }
}

function house(b: Brush, { x, y, r, h, rise, roof = AZ.roof, door = true, windows = 2, chimney: smoke = false }: BodySpec): void {
  contactShadow(b, x, y, r);
  const wall = roundWall(b, x, y, r, h);
  timberFrame(b, wall, r);
  const open = h - 4;
  if (door) {
    doorOn(b, wall, facing(-0.42), Math.min(11, 5 + r * 7), Math.min(18, open * 0.7), { frame: AZ.timber, fill: AZ.blue, shape: 'arch' });
  }
  const spots = door ? [0.42, -0.98, 0.95, 0.02] : [-0.4, 0.42, -0.98, 0.95];
  for (const side of spots.slice(0, windows)) windowOn(b, wall, facing(side), 0.4, 6.6, 6.6, WALL_STYLE);
  if (smoke) chimney(b, x - r * 0.42, y - r * 0.3, h, h + rise * 1.02, AZ.brick);
  softRoof(b, x, y, r + 0.17, h, rise, roof);
}

function tower(b: Brush, { x, y, r, h, rise, roof = AZ.roof, door = true, windows = 2 }: BodySpec): void {
  contactShadow(b, x, y, r);
  const wall = revolve(x, y, [[r * 1.16, 0], [r * 1.02, h * 0.3], [r * 0.95, h * 0.7], [r * 1.04, h]]);
  paintSurface(b.ctx, wall, {
    color: '#d9bfa0', style: 'brick', rows: Math.round(h / 4.4), columns: Math.max(7, Math.round(r * 21)), rng: b.rng, jitter: 0.12, gap: 0.55,
    shade: (_u, v) => (v > 0.86 ? 0.78 : 1), accent: { color: AZ.stone, chance: 0.22 },
  });
  if (door) doorOn(b, wall, facing(-0.4), 7.5, 13, { frame: AZ.timber, fill: AZ.blue, shape: 'arch' });
  for (let i = 0; i < windows; i += 1) windowOn(b, wall, facing(i % 2 ? -0.36 : 0.36), 0.42 + i * 0.24, 5, 6.5, { frame: AZ.timber, shape: 'arch' });
  softRoof(b, x, y, r + 0.14, h, rise, roof);
}

function pavilion(b: Brush, { x, y, r, h, rise, roof = AZ.roof }: BodySpec): void {
  contactShadow(b, x, y, r, 0.36);
  const posts = 6;
  for (let i = 0; i < posts; i += 1) {
    const a = Math.PI * 1.25 + (i / posts) * Math.PI * 2 + 0.3;
    const foot = project([x + Math.cos(a) * r, y + Math.sin(a) * r, 0]);
    line(b.ctx, [foot, [foot[0], foot[1] - h]], '#5d3828', 3);
    line(b.ctx, [[foot[0] - 0.6, foot[1]], [foot[0] - 0.6, foot[1] - h]], '#b57d4e', 1.4);
  }
  softRoof(b, x, y, r + 0.14, h, rise, roof);
}

function fence(b: Brush, reach: number, back: boolean): void {
  const sides = back
    ? [[-reach, reach, -reach, -reach], [-reach, -reach, reach, -reach]] as const
    : [[-reach, reach, reach, reach], [reach, reach, reach, -reach]] as const;
  for (const [x0, y0, x1, y1] of sides) {
    const posts = Math.round(reach * 9);
    for (let i = 0; i <= posts; i += 1) {
      const t = i / posts;
      if (!back && y0 === y1 && t > 0.36 && t < 0.64) continue;
      const [px, py] = project([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0]);
      const height = 7.5 + b.rng() * 1.6;
      line(b.ctx, [[px, py], [px, py - height]], '#5d3828', 2.6);
      line(b.ctx, [[px - 0.4, py], [px - 0.4, py - height]], '#cf9a63', 1.4);
      if (i === posts) continue;
      const next = (i + 1) / posts;
      if (!back && y0 === y1 && next > 0.36 && next < 0.64) continue;
      const [qx, qy] = project([x0 + (x1 - x0) * next, y0 + (y1 - y0) * next, 0]);
      line(b.ctx, [[px, py - 5], [qx, qy - 5]], '#8a5736', 1.5);
    }
  }
}

/** Buntes, leicht schiefes Zahnrad als Tüftler-Zeichen. */
export function gear(b: Brush, shape: ReturnType<typeof cylinder>, u: number, v: number, r: number): void {
  onSurface(b.ctx, shape, u, v, (light) => {
    const { ctx } = b;
    ctx.fillStyle = css(lit('#d8a243', light + 0.14));
    ctx.strokeStyle = '#6a4326';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let i = 0; i < 32; i += 1) {
      const radius = i % 4 < 2 ? r : r * 0.78;
      ctx.lineTo(Math.cos((i / 32) * Math.PI * 2) * radius, Math.sin((i / 32) * Math.PI * 2) * radius);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    dab(ctx, 0, 0, r * 0.42, r * 0.42, 0, '#6a4326');
    dab(ctx, 0, 0, r * 0.26, r * 0.26, 0, '#ffd77a');
  });
}

export function lampString(b: Brush, from: readonly [number, number, number], to: readonly [number, number, number], count: number): void {
  const a = project(from);
  const c = project(to);
  b.ctx.strokeStyle = '#4c3029';
  b.ctx.lineWidth = 0.7;
  b.ctx.beginPath();
  b.ctx.moveTo(...a);
  b.ctx.quadraticCurveTo((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 9, ...c);
  b.ctx.stroke();
  const colors = ['#ffcf5c', '#e8693f', '#5fb0e6'];
  for (let i = 1; i < count; i += 1) {
    const t = i / count;
    const x = a[0] + (c[0] - a[0]) * t;
    const y = a[1] + (c[1] - a[1]) * t + 18 * t * (1 - t);
    dab(b.ctx, x, y + 1.6, 1.5, 1.9, 0, colors[i % 3] ?? '#ffcf5c');
    dab(b.ctx, x - 0.4, y + 1.1, 0.5, 0.6, 0, '#fff6d0');
    b.emitters.push({ kind: 'window', x, y: y + 1.6, size: 3.4 });
  }
}

export const azurierKit: NationKit = {
  ground: (b) => {
    groundPatch(b, '#b98d5f', '#cdbca6', 0.32);
    emit(b, 'glow', [0, b.size * 0.4, 4], b.size * 9);
  },
  house, tower, pavilion, fence,
};
