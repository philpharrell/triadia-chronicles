import type { NodeKind } from '../../core/contracts';
import { createRng } from '../../core/random';
import { css, jitter, lit, mix } from '../kit/color';
import type { Ctx, Surface } from '../kit/surface';
import { createSurface, dab, finish, line, poly } from '../kit/surface';
import type { Clump } from './foliage';
import { paintFoliage, paintTrunk } from './foliage';

export const NODE_VARIANTS = 4;
const SCALE = 4;

type Painter = (ctx: Ctx, variant: number, rng: () => number) => void;

const BROADLEAF = [
  { color: '#5d9c42', accent: '#86bb4a' }, { color: '#4b8f4a', accent: '#74ae50' },
  { color: '#75a63d', accent: '#a7c751' }, { color: '#c98a35', accent: '#e2b047' },
] as const;

function broadleaf(ctx: Ctx, variant: number, rng: () => number): void {
  const height = 30 + variant * 2;
  paintTrunk(ctx, 0, height, 5.2, '#7a5238', (rng() - 0.5) * 4, rng);
  for (const side of [-1, 1]) line(ctx, [[0, -height * 0.62], [side * 9, -height * 0.98]], '#4f3428', 2.1);
  const crowns: readonly (readonly Clump[])[] = [
    [{ x: -13, y: -36, r: 12 }, { x: 13, y: -37, r: 12.5 }, { x: 0, y: -33, r: 13 }, { x: -7, y: -50, r: 13 }, { x: 8, y: -52, r: 12 }, { x: 0, y: -61, r: 11 }],
    [{ x: -15, y: -40, r: 11 }, { x: 14, y: -38, r: 12 }, { x: -2, y: -37, r: 14 }, { x: 6, y: -53, r: 13 }, { x: -10, y: -54, r: 11.5 }, { x: 2, y: -65, r: 10 }],
    [{ x: -17, y: -37, r: 12 }, { x: 16, y: -40, r: 13 }, { x: 0, y: -38, r: 14 }, { x: -5, y: -51, r: 14 }, { x: 11, y: -54, r: 10.5 }],
    [{ x: -12, y: -38, r: 12 }, { x: 13, y: -40, r: 11.5 }, { x: 0, y: -36, r: 13 }, { x: 0, y: -53, r: 14 }, { x: -8, y: -61, r: 9 }],
  ];
  const style = BROADLEAF[variant] ?? BROADLEAF[0];
  paintFoliage(ctx, crowns[variant] ?? [], { ...style, leaf: 2.3, density: 1.25 }, rng);
}

function conifer(ctx: Ctx, variant: number, rng: () => number): void {
  const color = ['#2f7050', '#3a7a4a', '#2c6a5c', '#45804a'][variant] ?? '#2f7050';
  const height = 70 + variant * 5;
  const width = 19 + (variant % 2) * 3;
  paintTrunk(ctx, 0, 18, 4.4, '#6b4734', 0, rng);
  const tiers = 7;
  for (let tier = 0; tier < tiers; tier += 1) {
    const t = tier / tiers;
    const base = -9 - t * (height - 16);
    const top = base - (height / tiers) * 2.05;
    const reach = width * (1 - t) ** 0.86 + 3;
    ctx.fillStyle = css(mix(color, '#101a3a', 0.6));
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.quadraticCurveTo(reach * 0.4, base - 8, reach, base + 1);
    ctx.quadraticCurveTo(0, base + reach * 0.42, -reach, base + 1);
    ctx.quadraticCurveTo(-reach * 0.4, base - 8, 0, top);
    ctx.fill();
    const strokes = Math.round(95 * (1 - t * 0.55));
    for (let i = 0; i < strokes; i += 1) {
      const depth = i / strokes;
      const side = rng() * 2 - 1;
      const along = 0.25 + rng() * 0.75;
      const x = side * reach * along;
      const y = top + (base - top) * along + Math.sqrt(Math.max(0, 1 - side * side)) * reach * 0.34 * along;
      const light = 0.38 - side * 0.3 + depth * 0.22 - along * 0.05;
      const needle = 2.6 + rng() * 2.8;
      ctx.strokeStyle = css(lit(jitter(color, 0.16, rng), light));
      ctx.lineWidth = 1.05 + rng() * 0.6;
      ctx.beginPath();
      ctx.moveTo(x - side * needle * 0.4, y - needle * 0.7);
      ctx.quadraticCurveTo(x, y, x + side * needle * 0.75, y + needle * 0.42);
      ctx.stroke();
    }
  }
  line(ctx, [[0, -height - 3], [0.4, -height - 11]], css(lit(color, 0.7)), 1.6);
}

function birch(ctx: Ctx, variant: number, rng: () => number): void {
  const stems = variant === 1 ? [[-3, 40, -5], [4, 36, 7]] as const : [[0, 42, variant * 2 - 3]] as const;
  for (const [x, height, lean] of stems) {
    paintTrunk(ctx, x, height, 3.5, '#efe8dc', lean, rng);
    for (let i = 0; i < 9; i += 1) {
      const y = -4 - rng() * (height - 8);
      const cx = x + (lean * -y) / height + (rng() - 0.6) * 1.4;
      line(ctx, [[cx - 0.8, y], [cx + 0.9, y + 0.3]], 'rgba(58,44,54,0.85)', 0.9);
    }
  }
  const style = [
    { color: '#94b94a', accent: '#c5d463' }, { color: '#83b152', accent: '#b9cf60' },
    { color: '#a9bd45', accent: '#d8d264' }, { color: '#dba93d', accent: '#f0cd5e' },
  ][variant] ?? { color: '#94b94a', accent: '#c5d463' };
  const lean = variant * 2 - 3;
  paintFoliage(ctx, [
    { x: -9 + lean, y: -38, r: 8.5 }, { x: 9 + lean, y: -41, r: 9 }, { x: lean, y: -45, r: 10 },
    { x: -6 + lean, y: -54, r: 8.5 }, { x: 6 + lean, y: -57, r: 8.5 }, { x: lean, y: -66, r: 7.5 },
  ], { ...style, leaf: 1.7, density: 1.5 }, rng);
}

/** Felsbrocken aus einzelnen, unterschiedlich beleuchteten Bruchflächen. */
export function boulder(ctx: Ctx, x: number, y: number, r: number, tall: number, color: string, rng: () => number): void {
  const n = 9;
  const hull = Array.from({ length: n }, (_, i): [number, number] => {
    const a = (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.3;
    const k = 0.86 + rng() * 0.22;
    const py = Math.sin(a) * r * k;
    return [x + Math.cos(a) * r * k, y - r * 0.48 + (py > 0 ? py * 0.5 : py * (tall / r) * 0.62)];
  });
  const peak: [number, number] = [x - r * 0.16, y - tall * 0.66];
  poly(ctx, hull, css(lit(color, 0.2)));
  hull.forEach((p, i) => {
    const q = hull[(i + 1) % n];
    if (!q) return;
    const mx = (p[0] + q[0]) / 2 - x;
    const my = (p[1] + q[1]) / 2 - (y - r * 0.48);
    const light = 0.52 - (mx / r) * 0.36 - (my / tall) * 0.62 + (rng() - 0.5) * 0.1;
    const inner: [number, number] = [peak[0] + (rng() - 0.5) * r * 0.16, peak[1] + (rng() - 0.5) * tall * 0.1];
    poly(ctx, [p, q, inner], css(lit(jitter(color, 0.05, rng), light)));
    line(ctx, [p, inner], 'rgba(255,248,228,0.16)', 0.6);
  });
  ctx.save();
  ctx.beginPath();
  hull.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.clip();
  for (let i = 0; i < r * 5; i += 1) {
    const px = x + (rng() * 2 - 1) * r;
    const py = y - rng() * tall * 1.1;
    dab(ctx, px, py, 0.4 + rng() * 1.2, 0.3 + rng() * 0.6, rng() * 3, rng() > 0.5 ? 'rgba(255,250,232,0.2)' : 'rgba(34,24,58,0.16)');
  }
  for (let i = 0; i < 2; i += 1) {
    const sx = x + (rng() - 0.5) * r;
    line(ctx, [[sx, y - tall * 0.8], [sx + rng() * 3, y - tall * 0.5], [sx - 1 + rng() * 4, y - tall * 0.22]], 'rgba(34,24,52,0.4)', 0.7);
  }
  // Moos auf der Sonnenseite.
  for (let i = 0; i < r * 3; i += 1) {
    const px = x - r * 0.3 + (rng() - 0.5) * r * 1.1;
    dab(ctx, px, y - tall * (0.72 + rng() * 0.3), 1.5, 0.8, rng(), css(lit(jitter('#7f9a45', 0.2, rng), 0.5 + rng() * 0.3), 0.8));
  }
  ctx.restore();
}

function rock(ctx: Ctx, variant: number, rng: () => number): void {
  const color = ['#a39cab', '#a89f98', '#98a0ac', '#b0a48f'][variant] ?? '#a39cab';
  const layout = [
    [[9, -5, 9, 13], [-7, -3, 12, 24], [9, 3, 7, 9]], [[-9, -4, 9, 14], [6, -2, 13, 21], [-6, 4, 6, 8]],
    [[0, -3, 14, 30], [13, 2, 7, 10], [-12, 3, 6, 8]], [[-7, -4, 11, 17], [8, -3, 10, 23], [1, 5, 8, 10]],
  ][variant] ?? [];
  for (const [x = 0, y = 0, r = 8, tall = 12] of layout) boulder(ctx, x, y, r, tall, color, rng);
  for (let i = 0; i < 7; i += 1) {
    const x = (rng() * 2 - 1) * 18;
    dab(ctx, x, 2.5 + rng() * 3, 1.4 + rng(), 0.9 + rng() * 0.4, 0, css(lit(jitter(color, 0.12, rng), 0.35 + rng() * 0.4)));
  }
}

function berries(ctx: Ctx, variant: number, rng: () => number): void {
  const fruit = ['#d8344a', '#5a62d0', '#e0572f', '#c43a78'][variant] ?? '#d8344a';
  paintFoliage(ctx, [
    { x: -9, y: -6, r: 8 }, { x: 9, y: -6, r: 8.5 }, { x: 0, y: -4.5, r: 9 }, { x: -3, y: -13, r: 8.5 }, { x: 6, y: -13, r: 7 },
  ], { color: '#4f8f45', accent: '#8dba50', leaf: 1.7, density: 1.7 }, rng);
  for (let i = 0; i < 26; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng());
    const x = Math.cos(a) * d * 14;
    const y = -9 + Math.sin(a) * d * 9;
    dab(ctx, x + 0.3, y + 0.4, 1.7, 1.7, 0, css(mix(fruit, '#20102c', 0.55)));
    dab(ctx, x, y, 1.45, 1.45, 0, css(jitter(fruit, 0.1, rng)));
    dab(ctx, x - 0.5, y - 0.5, 0.5, 0.45, 0, 'rgba(255,255,255,0.85)');
  }
}

const PAINTERS: Record<NodeKind, { paint: Painter; width: number; height: number; foot: number }> = {
  broadleaf: { paint: broadleaf, width: 68, height: 88, foot: 8 },
  conifer: { paint: conifer, width: 56, height: 108, foot: 8 },
  birch: { paint: birch, width: 56, height: 90, foot: 8 },
  rock: { paint: rock, width: 54, height: 48, foot: 12 },
  berries: { paint: berries, width: 44, height: 34, foot: 8 },
};

export function paintNode(kind: NodeKind, variant: number): Surface {
  const { paint, width, height, foot } = PAINTERS[kind];
  const surface = createSurface(width, height, width / 2, height - foot, SCALE);
  paint(surface.ctx, variant, createRng(kind.length * 977 + variant * 131 + 5));
  finish(surface, { rim: kind === 'rock' ? 0.35 : 0.22, outline: 0.42, sun: 0.1 });
  return surface;
}
