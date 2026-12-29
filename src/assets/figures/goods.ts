import type { GoodId, NationId } from '../../core/contracts';
import { createRng } from '../../core/random';
import { css, jitter, lit } from '../kit/color';
import { honeyJar, meadJug } from '../kit/honey';
import { icon } from '../kit/signs';
import type { Ctx, Surface } from '../kit/surface';
import { createSurface, dab, finish, line, poly } from '../kit/surface';

/** Erlegtes Wild zählt als Nahrung, sieht getragen aber anders aus. */
export type CarriedGood = GoodId | 'meat' | 'gold' | 'bundle';

type Paint = (ctx: Ctx, nation: NationId, rng: () => number) => void;

function basket(ctx: Ctx): void {
  poly(ctx, [[-5, -5], [5, -5], [3.8, 1.6], [-3.8, 1.6]], '#8a5a34');
  for (let row = 0; row < 3; row += 1) for (let i = 0; i < 6; i += 1) dab(ctx, -4 + i * 1.6 + (row % 2) * 0.6, -3.6 + row * 2, 0.95, 0.7, 0, row % 2 ? '#d9a45f' : '#c08a4b');
  line(ctx, [[-5.2, -5.2], [5.2, -5.2]], '#e8bb74', 1.4);
}

function heap(ctx: Ctx, colors: readonly string[], rng: () => number): void {
  for (let i = 0; i < 11; i += 1) {
    const tone = colors[i % colors.length] ?? '#d8503f';
    const x = (rng() * 2 - 1) * 3.8;
    const y = -6.2 - rng() * 2.8;
    dab(ctx, x + 0.3, y + 0.4, 1.8, 1.7, 0, css(lit(tone, 0.05)));
    dab(ctx, x, y, 1.6, 1.5, 0, css(jitter(tone, 0.1, rng)));
    dab(ctx, x - 0.5, y - 0.5, 0.5, 0.45, 0, 'rgba(255,255,240,0.8)');
  }
}

const PAINT: Record<CarriedGood, Paint> = {
  wood: (ctx, _nation, rng) => {
    for (const [x, y] of [[-1, -0.5], [1.4, -1.9], [0, -3.9]] as const) {
      line(ctx, [[x - 6, y + 1.6], [x + 5, y - 1.8]], '#4f3226', 4);
      line(ctx, [[x - 6, y + 1.3], [x + 5, y - 2.1]], css(jitter('#a87446', 0.12, rng)), 2.9);
      dab(ctx, x - 6.2, y + 1.5, 1.4, 1.75, 0.2, '#e8c08a');
      dab(ctx, x - 6.2, y + 1.5, 0.7, 0.9, 0.2, '#b98350');
    }
    line(ctx, [[-1.6, 1.3], [-0.2, -6.1]], '#e0c08a', 0.9);
  },
  stone: (ctx, _nation, rng) => {
    for (const [x, y, r] of [[-2.6, -0.4, 3.2], [2.8, -0.2, 3], [0, -3.8, 3.1]] as const) {
      dab(ctx, x + 0.3, y + 0.4, r, r * 0.84, 0.3, '#4d4658');
      dab(ctx, x, y, r * 0.92, r * 0.74, 0.3, css(jitter('#aaa4b4', 0.08, rng)));
      dab(ctx, x - 0.8, y - 0.8, r * 0.46, r * 0.28, 0.3, '#e6e2ea');
    }
  },
  food: (ctx, _nation, rng) => { heap(ctx, ['#d8344a', '#5a62d0', '#d8344a', '#c43a78'], rng); basket(ctx); },
  meat: (ctx) => {
    // Keule mit Knochen, daneben ein Rippenstück.
    line(ctx, [[-5.4, -7.4], [-0.6, -3.4]], '#6d4a3a', 3);
    line(ctx, [[-5.4, -7.4], [-0.6, -3.4]], '#fff3dc', 1.9);
    for (const [x, y] of [[-6.2, -7.2], [-5.3, -8.4]] as const) dab(ctx, x, y, 1.25, 1.2, 0, '#fff3dc');
    dab(ctx, 2.2, -1.9, 5.4, 4.3, 0.5, '#5d2420');
    dab(ctx, 2, -2.2, 4.8, 3.7, 0.5, '#b8503a');
    dab(ctx, 1.2, -3.1, 3, 1.7, 0.5, '#e08a5c');
    dab(ctx, 0.4, -3.7, 1.2, 0.6, 0.5, '#ffd9a8');
    dab(ctx, 4.8, 0.2, 1.7, 1.3, 0.5, '#8f3428');
  },
  iron: (ctx) => {
    for (const [x, y] of [[-2.4, 0.4], [2.6, 0], [0, -3]] as const) {
      poly(ctx, [[x - 3.4, y + 1.4], [x - 2.4, y - 1.4], [x + 2.4, y - 1.8], [x + 3.4, y + 1]], '#59607a');
      poly(ctx, [[x - 2.4, y - 1.4], [x + 2.4, y - 1.8], [x + 2, y - 0.4], [x - 2.2, y]], '#c6cede');
    }
  },
  weapons: (ctx) => { ctx.save(); ctx.translate(0, -3); icon(ctx, 'sword'); ctx.restore(); },
  special: (ctx, nation, rng) => {
    if (nation === 'khitari') { honeyJar(ctx, 0, 2, 1.12); return; }
    heap(ctx, nation === 'azurier' ? ['#d8503f', '#e08a3c'] : ['#b5562f', '#d88a35'], rng);
    basket(ctx);
  },
  gold: (ctx) => {
    pouch(ctx, '#b98042', '#e3b878', '#6d2f22');
    dab(ctx, 0.6, -1.4, 2.6, 2.6, 0, '#7a4f16');
    dab(ctx, 0.6, -1.4, 2.1, 2.1, 0, '#ffd75e');
    dab(ctx, 0.1, -2, 0.8, 0.7, 0, '#fff6cf');
  },
  bundle: (ctx) => {
    pouch(ctx, '#c9574a', '#f0988a', '#fff3dc');
    for (const [x, y] of [[-2.6, -0.6], [1.6, -3.2], [2.4, 0.4], [-0.4, 0.8]] as const) dab(ctx, x, y, 0.8, 0.8, 0, '#fff3dc');
  },
  luxury: (ctx, nation) => {
    if (nation === 'azurier') {
      poly(ctx, [[-3, 1.4], [-3, -4], [-1.2, -6.4], [-1.2, -9], [1.2, -9], [1.2, -6.4], [3, -4], [3, 1.4]], '#6d3f86');
      poly(ctx, [[-2.2, 0.6], [-2.2, -3.6], [-1, -5], [-1, 0.6]], '#b98ad0');
      dab(ctx, 0, -9.4, 1.5, 1, 0, '#d9a45f');
      dab(ctx, 0.4, -1.8, 1.9, 1.7, 0, '#fff1d6');
      return;
    }
    if (nation === 'khitari') { meadJug(ctx, -0.8, 2, 1.02); return; }
    ctx.save();
    ctx.translate(0, -3.4);
    icon(ctx, 'cake');
    ctx.restore();
  },
};

/** Praller Beutel, zugebunden mit einer Schnur. */
function pouch(ctx: Ctx, cloth: string, light: string, cord: string): void {
  poly(ctx, [[-2.4, -6.6], [-3, -9.4], [0, -8.4], [3, -9.4], [2.4, -6.6]], cloth);
  dab(ctx, 0, -1.9, 5.7, 5.1, 0, '#4d3226');
  dab(ctx, 0, -2, 5, 4.4, 0, cloth);
  dab(ctx, -1.6, -3.5, 2.1, 1.6, -0.5, light);
  line(ctx, [[-2.5, -6.4], [2.5, -6.4]], cord, 1.4);
}

export function paintGood(good: CarriedGood, nation: NationId): Surface {
  const surface = createSurface(20, 18, 10, 14, 4);
  PAINT[good](surface.ctx, nation, createRng(good.length * 71 + 3));
  finish(surface, { rim: 0.35, outline: 0.45 });
  return surface;
}
