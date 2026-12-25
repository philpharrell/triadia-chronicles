import { createRng } from '../../core/random';
import { css, jitter, lit, mix } from '../kit/color';
import type { Ctx, Surface } from '../kit/surface';
import { createSurface, dab, finish, line } from '../kit/surface';
import { paintFoliage } from './foliage';
import { boulder } from './nodes';

export const DECOR_KINDS = [
  'tuft', 'tallGrass', 'daisies', 'poppies', 'bluebells', 'mushrooms', 'pebbles', 'fern', 'reeds', 'lily', 'stump', 'shrub',
] as const;
export type DecorKind = (typeof DECOR_KINDS)[number];

function blades(ctx: Ctx, count: number, height: number, spread: number, color: string, rng: () => number): void {
  for (let i = 0; i < count; i += 1) {
    const x = (rng() * 2 - 1) * spread;
    const h = height * (0.55 + rng() * 0.5);
    const lean = (rng() - 0.45) * h * 0.7;
    ctx.strokeStyle = css(lit(jitter(color, 0.16, rng), 0.3 + (i / count) * 0.45 - (x / spread) * 0.1));
    ctx.lineWidth = 0.9 + rng() * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, (rng() - 0.5) * 2);
    ctx.quadraticCurveTo(x + lean * 0.2, -h * 0.6, x + lean, -h);
    ctx.stroke();
  }
}

function flowers(ctx: Ctx, petal: string, heart: string, count: number, rng: () => number): void {
  blades(ctx, 16, 7, 9, '#6fa544', rng);
  for (let i = 0; i < count; i += 1) {
    const x = (rng() * 2 - 1) * 9.5;
    const y = -3 - rng() * 7;
    line(ctx, [[x, y], [x * 0.9, 0]], '#4f8a3f', 0.7);
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * Math.PI * 2 + i;
      dab(ctx, x + Math.cos(a) * 1.15, y + Math.sin(a) * 0.95, 1, 0.75, a, css(lit(jitter(petal, 0.08, rng), 0.66 - Math.sin(a) * 0.12)));
    }
    dab(ctx, x, y, 0.75, 0.7, 0, heart);
  }
}

const PAINT: Record<DecorKind, (ctx: Ctx, rng: () => number) => void> = {
  tuft: (ctx, rng) => blades(ctx, 20, 8, 5.5, '#7fae48', rng),
  tallGrass: (ctx, rng) => {
    blades(ctx, 26, 13, 7, '#8db34f', rng);
    for (let i = 0; i < 6; i += 1) dab(ctx, (rng() * 2 - 1) * 8, -10 - rng() * 4, 0.8, 1.9, 0.3, css(jitter('#e0c777', 0.1, rng)));
  },
  daisies: (ctx, rng) => flowers(ctx, '#fff8ec', '#f4bd3a', 9, rng),
  poppies: (ctx, rng) => flowers(ctx, '#e2503c', '#3a2430', 7, rng),
  bluebells: (ctx, rng) => flowers(ctx, '#7f8fe8', '#fff1a8', 9, rng),
  mushrooms: (ctx, rng) => {
    blades(ctx, 9, 5, 7, '#6d9a45', rng);
    for (const [x, y, s] of [[-4, 0, 1], [2, 1, 1.35], [6, -0.5, 0.8]] as const) {
      line(ctx, [[x, y], [x, y - 4 * s]], '#f4e3c6', 1.6 * s);
      ctx.beginPath();
      ctx.moveTo(x - 3 * s, y - 3.4 * s);
      ctx.bezierCurveTo(x - 2.6 * s, y - 7.6 * s, x + 2.6 * s, y - 7.6 * s, x + 3 * s, y - 3.4 * s);
      ctx.closePath();
      ctx.fillStyle = css(jitter('#c8663a', 0.1, rng));
      ctx.fill();
      dab(ctx, x - 0.9 * s, y - 5.2 * s, 0.5 * s, 0.45 * s, 0, '#ffeeda');
      dab(ctx, x + 1 * s, y - 4.7 * s, 0.45 * s, 0.4 * s, 0, '#ffeeda');
    }
  },
  pebbles: (ctx, rng) => {
    boulder(ctx, -4, 1, 4, 5, '#a9a2ac', rng);
    boulder(ctx, 4, 2, 3, 3.6, '#b3a998', rng);
    boulder(ctx, 1, -2, 2.4, 3, '#a0a5b0', rng);
  },
  fern: (ctx, rng) => {
    for (let i = 0; i < 9; i += 1) {
      const a = Math.PI * (1.06 + (i / 8) * 0.88);
      const length = 9 + rng() * 3;
      for (let k = 1; k < 9; k += 1) {
        const t = k / 9;
        const x = Math.cos(a) * length * t;
        const y = Math.sin(a) * length * t * 0.95 + t * t * 5;
        const color = css(lit(jitter('#5f9a4c', 0.12, rng), 0.72 - t * 0.15 - Math.cos(a) * 0.18));
        dab(ctx, x + 0.8, y, (1 - t) * 2.2 + 0.4, 0.6, a + 0.9, color);
        dab(ctx, x - 0.8, y, (1 - t) * 2.2 + 0.4, 0.6, a - 0.9, color);
      }
    }
  },
  reeds: (ctx, rng) => {
    blades(ctx, 18, 17, 6.5, '#7d9f4e', rng);
    for (let i = 0; i < 5; i += 1) {
      const x = (rng() * 2 - 1) * 6;
      const h = 13 + rng() * 6;
      line(ctx, [[x, 0], [x + 0.6, -h]], '#6f8a45', 0.9);
      dab(ctx, x + 0.6, -h, 1.15, 2.8, 0, '#5c3a28');
      dab(ctx, x + 0.3, -h - 0.4, 0.5, 2, 0, '#94643f');
    }
  },
  lily: (ctx, rng) => {
    for (const [x, y, r] of [[-6, 0, 5], [4, -2, 4.2], [3, 4, 4.8]] as const) {
      ctx.fillStyle = css(mix('#2f6a55', '#142344', 0.4), 0.5);
      ctx.beginPath(); ctx.ellipse(x + 0.6, y + 0.8, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      const start = rng() * 6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.ellipse(x, y, r, r * 0.5, 0, start, start + 5.7); ctx.closePath();
      ctx.fillStyle = css(jitter('#6faa52', 0.1, rng)); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - r * 0.1, r * 0.6, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(214,236,140,0.35)'; ctx.fill();
    }
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      dab(ctx, 4 + Math.cos(a) * 1.5, -3.4 + Math.sin(a) * 0.9, 1.5, 0.8, a, k % 2 ? '#ffd9e6' : '#fff3f7');
    }
    dab(ctx, 4, -3.8, 0.8, 0.6, 0, '#ffd24a');
  },
  stump: (ctx, rng) => {
    for (const side of [-1, 1]) line(ctx, [[side * 2, 0], [side * 7, 2]], '#5f4030', 2.4);
    ctx.fillStyle = '#6f4a34'; ctx.fillRect(-5, -6, 10, 7);
    ctx.fillStyle = '#9b6d48'; ctx.fillRect(-5, -6, 3.4, 7);
    dab(ctx, 0, 1, 5, 2.4, 0, '#6f4a34');
    dab(ctx, 0, -6, 5, 2.6, 0, '#e3bd86');
    for (const r of [3.6, 2.2, 1]) { ctx.strokeStyle = 'rgba(138,90,54,0.7)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(0, -6, r, r * 0.52, 0, 0, Math.PI * 2); ctx.stroke(); }
    blades(ctx, 8, 5, 8, '#7fae48', rng);
  },
  shrub: (ctx, rng) => paintFoliage(ctx, [{ x: -5, y: -4, r: 5.5 }, { x: 5, y: -4, r: 5.5 }, { x: 0, y: -7.5, r: 6 }], { color: '#5f9a48', accent: '#93bb52', leaf: 1.6, density: 1.8 }, rng),
};

export function paintDecor(kind: DecorKind): Surface {
  const surface = createSurface(30, 32, 15, 23, 4);
  PAINT[kind](surface.ctx, createRng(kind.length * 53 + kind.charCodeAt(0)));
  finish(surface, { rim: 0, outline: kind === 'lily' ? 0 : 0.22 });
  return surface;
}
