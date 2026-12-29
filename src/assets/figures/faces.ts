import type { Rgb } from '../kit/color';
import { css, mix } from '../kit/color';
import { dab } from '../kit/surface';
import type { Rig } from './rig';

const LINE = '#33202a';

export interface EyeStyle {
  /** Nach vorn, zur Seite, Höhe über dem Boden. */
  at: readonly [number, number, number];
  /** Halbe Breite und Höhe. */
  size: readonly [number, number];
  iris: string;
  brow: string | Rgb;
  /** Abstand der Braue über dem Auge und ihre Dicke. */
  lift: number;
  thick: number;
  /** Dunkle Wimpern am äußeren Rand. */
  lashes?: boolean;
  /** Lidfarbe, meist etwas dunkler als die Haut. */
  lid: string | Rgb;
}

/** Augen mit Lid, Iris, Glanz und Braue. Beim Drehen des Kopfs werden sie schmaler. */
export function eyes({ skull: figure, ctx, outfit, blink }: Rig, { at: [forward, aside, z], size: [w, h], iris, brow, lift, thick, lashes, lid }: EyeStyle): void {
  const ahead = figure.toward(1, 0);
  const sideways = figure.toward(0, 1);
  for (const side of [-1, 1]) {
    const open = figure.toward(forward, side * aside * 1.2);
    if (open < 0.12) continue;
    figure.mark([forward, side * aside, z], (x, y) => {
      const wide = w * Math.min(1, 0.45 + open * 0.62);
      // Außen liegt links oder rechts, je nachdem, welches Auge man sieht.
      const outer = ahead > 0.9 ? -side : sideways > 0 ? 1 : -1;
      const look = ahead > 0.9 ? 0 : 0.22;
      ctx.save();
      ctx.translate(x, y);
      if (blink) {
        ctx.strokeStyle = LINE;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.arc(0, -h * 0.35, wide * 0.95, 0.35, Math.PI - 0.35);
        ctx.stroke();
      } else {
        dab(ctx, 0, 0, wide + (lashes ? 0.12 : 0.26), h + (lashes ? 0.12 : 0.26), 0, LINE);
        ctx.beginPath();
        ctx.ellipse(0, 0, wide, h, 0, 0, Math.PI * 2);
        ctx.clip();
        dab(ctx, 0, 0, wide, h, 0, '#fdf6e6');
        dab(ctx, wide * look, h * 0.1, h * 0.72, h * 0.78, 0, css(mix(iris, '#1b1020', 0.35)));
        dab(ctx, wide * look, h * 0.24, h * 0.56, h * 0.58, 0, iris);
        dab(ctx, wide * look, h * 0.12, h * 0.34, h * 0.4, 0, '#150c16');
        dab(ctx, wide * look - h * 0.24, -h * 0.22, h * 0.24, h * 0.24, 0, '#ffffff');
        // Oberes Lid.
        dab(ctx, 0, -h * 1.42, wide * 1.5, h * 0.76, 0, css(lid));
        ctx.restore();
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = LINE;
        ctx.lineWidth = lashes ? 0.55 : 0.42;
        ctx.beginPath();
        ctx.ellipse(0, h * 0.05, wide * 1.04, h * 0.86, 0, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
        if (lashes) {
          ctx.beginPath();
          ctx.moveTo(outer * wide * 0.92, -h * 0.2);
          ctx.lineTo(outer * wide * 1.6, -h * 0.72);
          ctx.stroke();
        }
      }
      if (!outfit.mask && thick > 0) {
        ctx.strokeStyle = css(brow);
        ctx.lineWidth = thick;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-outer * wide * 0.95, -h - lift + 0.15);
        ctx.quadraticCurveTo(0, -h - lift - 0.65, outer * wide * 1.15, -h - lift + 0.25);
        ctx.stroke();
      }
      ctx.restore();
    }, 1.6);
  }
}

/** Mund als geschwungene Linie, beim Reden oder Lachen offen. */
export function mouth({ skull: figure, ctx }: Rig, forward: number, z: number, width: number, skin: string, open = 0, lips?: string): void {
  if (figure.toward(1, 0) < 0.05) return;
  figure.mark([forward, 0, z], (x, y) => {
    const wide = width * (0.4 + 0.6 * Math.max(0, figure.toward(1, 0)));
    const dark = css(mix(skin, '#4a1c2a', 0.72));
    if (open > 0) {
      dab(ctx, x, y + 0.2, wide * 0.72, open, 0, '#4a1c24');
      dab(ctx, x, y + 0.2 + open * 0.45, wide * 0.42, open * 0.4, 0, '#c8605c');
    }
    if (lips) dab(ctx, x, y + 0.25, wide * 0.72, 0.46, 0, lips);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 0.42;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - wide, y - 0.35);
    ctx.quadraticCurveTo(x, y + 0.75, x + wide, y - 0.35);
    ctx.stroke();
  }, 1.5);
}

/** Augenbinde rundum, die Augen liegen darüber. */
export function mask({ skull: figure, build: { head: r }, outfit, head: [, z] }: Rig): void {
  figure.loop([0.2, 0, z + r * 0.1], r * 0.86, r * 0.84, r * 0.27, outfit.mask ?? '#221c2a', 0.2, { mat: 'cloth', ink: 0.2 });
}

/** Schutzbrille mit Messingrand und Lederband, auf die Stirn geschoben oder vor den Augen. */
export function goggles({ skull: figure, ctx, build: { head: r } }: Rig, z: number, size: number, aside = r * 0.38, forward = r * 0.9): void {
  figure.loop([0, 0, z], r * 0.93, r * 0.95, 0.55, '#5d3823', 0.1, { mat: 'leather', ink: 0.25 });
  for (const side of [-1, 1]) {
    const open = figure.toward(forward, side * aside);
    if (open < -0.05) continue;
    figure.mark([forward, side * aside, z], (x, y) => {
      const wide = size * Math.min(1, 0.42 + open * 0.62);
      dab(ctx, x, y, wide + 0.5, size + 0.5, 0, '#3f2418');
      dab(ctx, x, y, wide + 0.12, size + 0.12, 0, '#d99a3a');
      dab(ctx, x - wide * 0.12, y - size * 0.14, wide * 0.92, size * 0.9, 0, '#f3c767');
      dab(ctx, x, y, wide * 0.74, size * 0.74, 0, '#4d2c1a');
      const glass = ctx.createLinearGradient(x - wide, y - size, x + wide, y + size);
      glass.addColorStop(0, '#e9fbff');
      glass.addColorStop(0.45, '#9ed6e8');
      glass.addColorStop(1, '#4f8fb0');
      dab(ctx, x, y, wide * 0.64, size * 0.64, 0, glass);
      dab(ctx, x - wide * 0.22, y - size * 0.24, wide * 0.24, size * 0.16, -0.6, '#ffffff');
    }, 2.2);
  }
}
