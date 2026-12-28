import { css, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import type { Outfit } from './outfits';
import type { Rig } from './rig';
import type { BodyPoint, Figure } from './skeleton';

/** Brustpanzer und Schulterplatten über der gewöhnlichen Kleidung. */
export function drawArmor({ figure, outfit, build, hip, chest: [chestF, chestZ] }: Rig): void {
  const { armor, trim } = outfit;
  if (!armor) return;
  const { belly, chest, armWidth } = build;
  figure.limb([0.3, 0, hip + 3], [chestF + 0.3, 0, chestZ - chest * 0.5], belly * 0.99, chest * 1.06, armor, 0.35);
  figure.limb([belly * 0.5, -belly * 0.62, hip + 1.5], [belly * 0.5, belly * 0.62, hip + 1.5], 1.1, 1.1, '#4a2f26', 1.4);
  figure.ball([belly * 1.02, 0, hip + 1.6], 1.15, trim, 1.8);
  for (const side of [-1, 1]) {
    const at: BodyPoint = [chestF, side * (chest + armWidth * 0.55), chestZ - 0.9];
    figure.ball(at, armWidth * 1.35 + 0.8, armor, 1.3);
    figure.limb([at[0], at[1] + side * 0.5, at[2] - 1.7], [at[0], at[1] + side * 0.5, at[2] - 1.7], armWidth * 0.9 + 0.5, armWidth * 0.9 + 0.5, trim, 1);
  }
}

/** Helme, Zauberhut und Stachelkranz über dem Kopfmittelpunkt. */
export function drawHelmet(body: Figure, ctx: Ctx, r: number, [f, z]: readonly [number, number], { hat, hatColor, trim }: Outfit): void {
  const figure = body.shifted(f);
  const top = z + r * 0.55;
  switch (hat) {
    case 'kettle':
      // Eisenhut mit breiter Krempe und Nieten.
      figure.mark([0, 0, top - 0.2], (x, y) => {
        dab(ctx, x, y + 0.7, r * 1.42, r * 0.76, 0, css(mix(hatColor, '#1b1326', 0.62)));
        dab(ctx, x, y, r * 1.36, r * 0.7, 0, css(hatColor));
        dab(ctx, x - r * 0.36, y - r * 0.14, r * 0.84, r * 0.36, -0.1, css(mix(hatColor, '#fff6d8', 0.5)));
      }, 0.7);
      figure.limb([0, 0, top + 0.2], [-0.1, 0, top + r * 0.42], r * 0.88, r * 0.7, hatColor, 1.2);
      figure.ball([0, 0, top + r * 1.12], 0.9, trim, 1.6);
      break;
    case 'crested':
      // Rundhelm mit Nasenschutz und Federbusch.
      figure.limb([-0.3, 0, top - 0.6], [-0.3, 0, top + r * 0.3], r * 1.08, r * 0.86, hatColor, 0.6);
      figure.limb([r * 0.95, 0, top + 0.4], [r * 1.04, 0, z - r * 0.18], 0.72, 0.6, trim, 3.4);
      figure.limb([r * 0.6, -r * 0.72, top - 0.6], [r * 0.6, r * 0.72, top - 0.6], 0.7, 0.7, trim, 1.8);
      for (const [a, up, w] of [[1.8, 1, 1.5], [-0.8, 2.3, 1.9], [-3.4, 1.7, 1.8], [-5.4, -0.6, 1.4], [-6.2, -3.4, 0.9]] as const) figure.ball([a, 0, top + r * 0.92 + up], w, trim === '#f0c452' ? '#c8432f' : trim, 2);
      break;
    case 'wizard': {
      // Hoher geknickter Zauberhut mit Stern.
      figure.mark([0, 0, top - 0.2], (x, y) => {
        dab(ctx, x, y + 0.7, r * 1.56, r * 0.82, 0, css(mix(hatColor, '#1b1326', 0.6)));
        dab(ctx, x, y, r * 1.5, r * 0.76, 0, css(hatColor));
        dab(ctx, x - r * 0.3, y - r * 0.18, r, r * 0.4, 0, css(mix(hatColor, '#ffffff', 0.18)));
      }, 0.7);
      figure.limb([0, 0, top + 0.6], [-1, 0, top + r * 1.3], r * 0.9, r * 0.5, hatColor, 1.2);
      figure.limb([-1, 0, top + r * 1.3], [-r * 0.9, 0, top + r * 2.1], r * 0.5, 0.7, hatColor, 1.3);
      figure.limb([r * 0.4, -r * 0.62, top + 1], [r * 0.4, r * 0.62, top + 1], 0.8, 0.8, trim, 2.4);
      figure.ball([-r * 0.95, 0, top + r * 2.25], 1.1, trim, 2.2);
      if (figure.toward(1, 0) > -0.1) figure.mark([r * 0.62, 0, top + r * 0.86], (x, y) => star(ctx, x, y, 2.1, trim), 3);
      break;
    }
    case 'spikes':
      // Hornkranz auf einer Panzerkappe.
      figure.limb([-0.9, 0, top], [-1.2, 0, top + r * 0.3], r * 0.98, r * 0.8, hatColor, 0.6);
      for (const [a, s, up] of [[2.2, 0, 5.6], [0.2, -2.4, 4.8], [0.2, 2.4, 4.8], [-2.4, 0, 5.2]] as const) figure.limb([a, s, top + r * 0.7], [a - 1.4, s * 1.7, top + r * 0.6 + up], 1.35, 0.25, trim, 1.6);
      break;
    default:
      break;
  }
}

export function star(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  poly(ctx, Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.45 : r;
    return [x + Math.cos(a) * k, y + Math.sin(a) * k] as const;
  }), color);
}

/** Pulverfass, Glasbrenner oder Glutkessel auf dem Rücken. */
export function drawBackpack(figure: Figure, ctx: Ctx, outfit: Outfit, { hip, chest, width, lean }: { hip: number; chest: number; width: number; lean: number }): void {
  const back = -width - 2.6 + lean * 0.5;
  const straps = (): void => { for (const side of [-1, 1]) figure.limb([width * 0.5 + lean * 0.6, side * width * 0.72, chest - 0.4], [width * 0.42 + lean * 0.4, side * width * 0.8, hip + 3.4], 0.62, 0.62, '#5d3a28', 1.1); };
  switch (outfit.gear) {
    case 'powder':
      straps();
      figure.limb([back, 0, hip + 0.8], [back - 0.4, 0, chest + 0.6], 3.3, 3.3, '#a5683a', -0.8);
      for (const z of [hip + 1.4, chest]) figure.mark([back - 0.2, 0, z], (x, y) => { line(ctx, [[x - 3.4, y], [x, y + 1.3], [x + 3.4, y]], '#4d5464', 1.4); }, -0.3);
      figure.mark([back - 0.4, 0, chest + 3.4], (x, y) => { line(ctx, [[x, y + 1], [x + 1.4, y - 2.6], [x + 3, y - 3.4]], '#efe0b8', 1.1); dab(ctx, x + 3.2, y - 3.6, 1.5, 1.5, 0, '#ff9d2e'); dab(ctx, x + 3.2, y - 3.6, 0.7, 0.7, 0, '#fff6c4'); }, 0.4);
      break;
    case 'still':
      // Kupferkessel mit Glaskolben, in dem es grün leuchtet.
      straps();
      figure.limb([back, 0, hip + 1], [back - 0.2, 0, hip + 3], 3.4, 3.2, '#c9743a', -0.8);
      figure.mark([back - 0.4, 0, chest + 1], (x, y) => {
        dab(ctx, x, y, 4.2, 4.4, 0, '#3a2430');
        dab(ctx, x, y, 3.6, 3.8, 0, '#e4f4ee');
        dab(ctx, x, y + 1, 3.3, 2.6, 0, outfit.glow ?? '#7ee08a');
        dab(ctx, x - 1.2, y - 1.6, 0.9, 1.2, 0.4, '#ffffff');
        line(ctx, [[x, y - 3.8], [x + 0.6, y - 7], [x + 4.4, y - 6.6], [x + 5, y - 3]], '#c9743a', 1.4);
      }, 0.2);
      break;
    case 'ember':
      straps();
      figure.limb([back, 0, hip + 1], [back - 0.2, 0, chest - 1.6], 3.1, 3.6, '#6b3a26', -0.8);
      figure.mark([back - 0.2, 0, chest + 1], (x, y) => {
        dab(ctx, x, y, 3.8, 2, 0, '#3a1c18');
        dab(ctx, x, y, 3.2, 1.5, 0, '#ff8a2a');
        dab(ctx, x - 0.8, y - 0.2, 1.3, 0.7, 0, '#ffe690');
        for (const [dx, dy, s] of [[-1.6, -2.6, 0.8], [1.2, -3.8, 0.6]] as const) dab(ctx, x + dx, y + dy, s, s, 0, '#ffb347');
      }, 0.2);
      break;
    default:
      break;
  }
}
