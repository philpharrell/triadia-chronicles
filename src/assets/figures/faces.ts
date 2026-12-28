import { dab } from '../kit/surface';
import type { Rig } from './rig';

/** Runde Augen mit weißem Augapfel. `at`: nach vorn, zur Seite, Höhe; `size`: halbe Breite und Höhe. */
export function round({ figure: body, ctx, head: [f] }: Rig, at: readonly [number, number, number], [w, h]: readonly [number, number], iris: string): void {
  const figure = body.shifted(f);
  const [forward, aside, z] = at;
  for (const side of [-1, 1]) {
    if (figure.toward(forward, side * aside) < 0.05) continue;
    figure.mark([forward, side * aside, z], (x, y) => {
      dab(ctx, x, y, w, h, 0, '#fffaf0');
      dab(ctx, x + w * 0.1, y + h * 0.1, w * 0.64, h * 0.74, 0, iris);
      dab(ctx, x - w * 0.18, y - h * 0.24, w * 0.26, w * 0.26, 0, '#ffffff');
    }, 3);
  }
}

/** Augenbinde rundum, die Augen liegen darüber. */
export function mask({ figure: body, ctx, build: { head: r }, outfit, head: [f, z] }: Rig): void {
  const figure = body.shifted(f);
  figure.mark([0, 0, z + r * 0.12], (x, y) => {
    if (figure.toward(1, 0) <= -0.1) return;
    ctx.strokeStyle = outfit.mask ?? '#221c2a';
    ctx.lineWidth = r * 0.62;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.84, r * 0.3, 0, 0.12, Math.PI - 0.12);
    ctx.stroke();
  }, 2);
}

/** Schutzbrille mit Messingrand, auf die Stirn geschoben. */
export function goggles({ figure: body, ctx, build: { head: r }, head: [f] }: Rig, z: number, size: number): void {
  const figure = body.shifted(f);
  for (const side of [-1, 1]) {
    const at = [r * 0.86, side * r * 0.36, z] as const;
    if (figure.toward(at[0], at[1]) < -0.1) continue;
    figure.mark(at, (x, y) => {
      dab(ctx, x, y, size + 0.45, size + 0.45, 0, '#4a2c1c');
      dab(ctx, x, y, size, size, 0, '#d99a3a');
      dab(ctx, x, y, size * 0.66, size * 0.66, 0, '#a9dcec');
      dab(ctx, x - size * 0.22, y - size * 0.24, size * 0.26, size * 0.26, 0, '#ffffff');
    }, 3.4);
  }
}
