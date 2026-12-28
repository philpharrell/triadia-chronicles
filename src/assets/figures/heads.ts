import type { NationId } from '../../core/contracts';
import { css, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab } from '../kit/surface';
import type { Outfit } from './outfits';
import type { Figure } from './skeleton';

/** Kopfbedeckung über dem Kopfmittelpunkt (f, 0, z). */
export function drawHat(body: Figure, ctx: Ctx, r: number, at: readonly [number, number], { hat, hatColor, trim }: Outfit): void {
  const z = at[1];
  const figure = body.shifted(at[0]);
  const top = z + r * 0.55;
  switch (hat) {
    case 'cap':
      figure.limb([-0.4, 0, top], [-1, 0, top + r * 0.42], r * 0.9, r * 0.62, hatColor, 0.6);
      figure.limb([r * 0.7, -1.4, top - 0.4], [r * 0.7, 1.4, top - 0.4], 1.1, 1.1, mix(hatColor, '#20142c', 0.25), 0.8);
      break;
    case 'pointed':
      figure.limb([0, 0, top], [-r * 1.1, 0, top + r * 1.5], r * 0.94, 0.8, hatColor, 0.6);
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
      figure.limb([0, -r * 0.8, top], [0, r * 0.8, top], 1.2, 1.2, hatColor, 0.5);
      figure.limb([0, 0, top + 0.6], [-0.4, 0, top + r * 1.05], r * 0.68, r * 0.74, hatColor, 0.9);
      break;
    case 'band':
      figure.limb([-0.3, 0, top - 0.2], [-0.6, 0, top + 0.5], r * 0.98, r * 0.8, hatColor, 0.4);
      figure.limb([-r * 0.9, 1, top - 0.6], [-r * 1.5, 1.6, top - 3.6], 0.9, 0.5, hatColor, 0);
      break;
    case 'mitre':
      figure.limb([0, 0, top], [0, 0, top + r * 1.25], r * 0.8, r * 0.3, hatColor, 0.7);
      figure.ball([r * 0.62, 0, top + r * 0.5], 0.9, trim, 1);
      break;
  }
}

/** Augen und Schnauze am Kopfmittelpunkt (f, 0, z). */
export function drawFace(body: Figure, ctx: Ctx, nation: NationId, r: number, at: readonly [number, number], skin: string, mask?: string): void {
  const z = at[1];
  const figure = body.shifted(at[0]);
  const eye = nation === 'khitari' ? 0.62 : 0.4;
  // Augenbinde rundum, die Augen liegen darüber.
  if (mask) figure.mark([0, 0, z + r * 0.12], (x, y) => {
    ctx.strokeStyle = mask;
    ctx.lineWidth = r * 0.62;
    ctx.beginPath();
    if (figure.toward(1, 0) > -0.1) ctx.ellipse(x, y, r * 0.84, r * 0.3, 0, 0.12, Math.PI - 0.12);
    ctx.stroke();
  }, 2);
  for (const side of [-1, 1]) {
    if (figure.toward(r * 0.86, side * r * eye) < 0.05) continue;
    figure.mark([r * 0.84, side * r * eye, z + r * 0.12], (x, y) => {
      if (nation === 'khitari') {
        dab(ctx, x, y, 1.75, 2.1, side * 0.3, '#2a1420');
        dab(ctx, x, y + 0.3, 1.35, 1.6, side * 0.3, '#7a2f1c');
        dab(ctx, x - 0.5, y - 0.7, 0.6, 0.6, 0, '#ffe7a6');
        return;
      }
      dab(ctx, x, y, 1.12, 1.3, 0, '#fffaf0');
      dab(ctx, x + 0.12, y + 0.12, 0.72, 0.95, 0, nation === 'sylvaris' ? '#2c5a34' : '#2a1c34');
      dab(ctx, x - 0.2, y - 0.3, 0.28, 0.28, 0, '#ffffff');
    }, 3);
  }
  if (figure.toward(1, 0) < -0.1) return;
  if (nation === 'azurier') {
    figure.ball([r * 1.04, 0, z - r * 0.16], 1.5, mix(skin, '#ff9fae', 0.34), 2.6);
    for (const side of [-1, 1]) if (figure.toward(1, side * 0.7) > 0) figure.mark([r * 0.78, side * r * 0.62, z - r * 0.36], (x, y) => dab(ctx, x, y, 1.1, 0.7, 0, 'rgba(255,140,160,0.5)'), 2.5);
  } else if (nation === 'sylvaris') {
    figure.mark([r * 0.96, 0, z - r * 0.48], (x, y) => dab(ctx, x, y, 0.9, 0.36, 0, '#b0504a'), 3);
  } else {
    for (const side of [-1, 1]) figure.limb([r * 0.9, side * 0.9, z - r * 0.62], [r * 1.34, side * 0.4, z - r * 0.95], 0.7, 0.34, '#4a2a22', 2.6);
  }
}
