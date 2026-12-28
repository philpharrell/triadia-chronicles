import { css, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab } from '../kit/surface';
import { drawHelmet } from './armor';
import type { Outfit } from './outfits';
import type { Figure } from './skeleton';

/** Kopfbedeckung über dem Kopfmittelpunkt (f, 0, z). */
export function drawHat(body: Figure, ctx: Ctx, r: number, at: readonly [number, number], outfit: Outfit): void {
  const { hat, hatColor, trim } = outfit;
  const z = at[1];
  const figure = body.shifted(at[0]);
  const top = z + r * 0.55;
  switch (hat) {
    case 'cap':
      // Schiebermütze: flach, breit und nach vorn über den Schirm gezogen.
      figure.mark([-0.3, 0, z + r * 0.66], (x, y) => {
        dab(ctx, x, y, r * 1.2, r * 0.74, 0, css(mix(hatColor, '#1b1326', 0.62)));
        dab(ctx, x, y - 0.3, r * 1.12, r * 0.64, 0, css(hatColor));
        dab(ctx, x - r * 0.3, y - r * 0.26, r * 0.62, r * 0.26, -0.15, css(mix(hatColor, '#fff3cf', 0.36)));
      }, 1.6);
      figure.limb([r * 1.02, -r * 0.46, top - 0.9], [r * 1.02, r * 0.46, top - 0.9], 1.1, 1.1, mix(hatColor, '#20142c', 0.36), 1.2);
      figure.ball([-0.4, 0, z + r * 1.28], 0.85, mix(hatColor, '#20142c', 0.25), 2.6);
      break;
    case 'pointed':
      figure.limb([0, 0, top], [-r * 1.1, 0, top + r * 1.3], r * 0.98, 0.8, hatColor, r * 0.62);
      figure.limb([0, r * 0.9, top - 0.2], [-2, r, top + 4.4], 0.7, 0.4, '#fff1d8', 1);
      break;
    case 'straw':
      // Breite flache Krempe: ein Kreis erscheint in dieser Ansicht immer als halb so hohe Ellipse.
      figure.mark([0, 0, top - 0.3], (x, y) => {
        dab(ctx, x, y + 0.7, r * 1.66, r * 0.86, 0, css(mix(hatColor, '#4a2a22', 0.62)));
        dab(ctx, x, y, r * 1.6, r * 0.8, 0, css(hatColor));
        dab(ctx, x - r * 0.3, y - r * 0.16, r * 1.1, r * 0.46, 0, css(mix(hatColor, '#fff6d0', 0.42)));
        for (const k of [1.32, 1]) {
          ctx.strokeStyle = 'rgba(150,98,40,0.45)';
          ctx.lineWidth = 0.45;
          ctx.beginPath();
          ctx.ellipse(x, y, r * k, r * k * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }, 0.7);
      figure.limb([0, 0, top + 0.2], [0, 0, top + r * 0.55], r * 0.8, r * 0.6, hatColor, 1.2);
      figure.mark([0, 0, top + 0.6], (x, y) => {
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, y - 0.6, r * 0.8, r * 0.42, 0, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }, 3);
      break;
    case 'hood':
      figure.limb([-1.4, 0, z + 0.4], [-2.4, 0, top + 1], r * 1.06, r * 0.7, hatColor, -0.2);
      figure.limb([-0.8, 0, top], [-2, 0, top + 1.6], r * 0.92, r * 0.5, hatColor, 0.6);
      break;
    case 'helmet':
      figure.limb([-0.2, 0, top - 0.2], [-0.2, 0, top + r * 0.3], r * 1.02, r * 0.82, hatColor, 0.6);
      figure.ball([0, 0, top + r * 1.12], 1, trim, 1);
      break;
    case 'top':
      figure.mark([0, 0, top + 0.2], (x, y) => {
        dab(ctx, x, y + 0.6, r * 1.3, r * 0.68, 0, css(mix(hatColor, '#1b1326', 0.6)));
        dab(ctx, x, y, r * 1.24, r * 0.62, 0, css(hatColor));
      }, 0.7);
      figure.limb([0, 0, top + 0.8], [-0.4, 0, top + r * 0.78], r * 0.7, r * 0.76, hatColor, 1.2);
      figure.mark([0, 0, top + 1.2], (x, y) => {
        ctx.strokeStyle = trim;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(x, y, r * 0.7, r * 0.34, 0, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }, 3);
      break;
    case 'band':
      figure.limb([-0.3, 0, top - 0.2], [-0.6, 0, top + 0.5], r * 0.98, r * 0.8, hatColor, 0.4);
      figure.limb([-r * 0.9, 1, top - 0.6], [-r * 1.5, 1.6, top - 3.6], 0.9, 0.5, hatColor, 0);
      break;
    case 'mitre':
      figure.limb([0, 0, top], [0, 0, top + r * 1.25], r * 0.8, r * 0.3, hatColor, 0.7);
      figure.ball([r * 0.62, 0, top + r * 0.5], 0.9, trim, 1);
      break;
    default:
      drawHelmet(body, ctx, r, at, outfit);
  }
}
