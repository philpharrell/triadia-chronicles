import type { Rgb } from '../kit/color';
import { css, jitter, lit, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab } from '../kit/surface';

export interface Clump { x: number; y: number; r: number }

export interface LeafStyle {
  color: string | Rgb;
  /** Zweiter Farbton für einzelne Blätter. */
  accent: string | Rgb;
  /** Blattlänge in Weltpixeln. */
  leaf: number;
  /** Blätter je Quadratpixel. */
  density: number;
}

/** Malt belaubte Kugeln aus hunderten einzelner Tupfer, oben links in der Sonne. */
export function paintFoliage(ctx: Ctx, clumps: readonly Clump[], style: LeafStyle, rng: () => number): void {
  const dark = mix(style.color, '#141c3e', 0.58);
  for (const { x, y, r } of clumps) dab(ctx, x + r * 0.06, y + r * 0.1, r * 1.02, r * 0.92, 0, css(dark));
  for (const { x, y, r } of clumps) {
    const count = Math.round(r * r * style.density);
    for (let i = 0; i < count; i += 1) {
      // Von innen unten nach außen oben, damit helle Blätter zuletzt liegen.
      const order = i / count;
      const angle = rng() * Math.PI * 2;
      const distance = Math.sqrt(rng()) * (1 - order * 0.28);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance;
      const lift = order * 0.3;
      const nx = dx - lift;
      const ny = dy - lift * 1.1;
      const light = 0.34 + order * 0.26 - (nx * 0.42 + ny * 0.62) * 0.42;
      const tone = jitter(rng() < 0.16 ? style.accent : style.color, 0.12, rng);
      const size = style.leaf * (0.7 + rng() * 0.6);
      dab(ctx, x + nx * r * 1.04, y + ny * r * 0.96, size, size * 0.52, angle + rng(), css(lit(tone, light)));
    }
  }
}

/** Stamm mit Rindenstruktur, unten breiter mit Wurzelansätzen. */
export function paintTrunk(ctx: Ctx, x: number, height: number, width: number, bark: string, lean: number, rng: () => number): void {
  const top = x + lean;
  const outline = (): void => {
    ctx.beginPath();
    ctx.moveTo(x - width * 1.5, 1.4);
    ctx.quadraticCurveTo(x - width * 0.6, -1.4, x - width * 0.52, -height * 0.3);
    ctx.lineTo(top - width * 0.32, -height);
    ctx.lineTo(top + width * 0.32, -height);
    ctx.lineTo(x + width * 0.52, -height * 0.3);
    ctx.quadraticCurveTo(x + width * 0.7, -1, x + width * 1.5, 1);
    ctx.quadraticCurveTo(x, 3.2, x - width * 1.5, 1.4);
    ctx.closePath();
  };
  outline();
  const fill = ctx.createLinearGradient(x - width * 0.6, 0, x + width * 0.7, 0);
  fill.addColorStop(0, css(lit(bark, 0.86)));
  fill.addColorStop(0.45, css(lit(bark, 0.5)));
  fill.addColorStop(1, css(lit(bark, 0.08)));
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  outline();
  ctx.clip();
  for (let i = 0; i < height * 1.2; i += 1) {
    const y = -rng() * height;
    const cx = x + (rng() - 0.5) * width * 1.1 + (lean * -y) / height;
    ctx.strokeStyle = css(lit(jitter(bark, 0.2, rng), rng() * 0.8), 0.55);
    ctx.lineWidth = 0.4 + rng() * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + (rng() - 0.5) * 1.2, y - 2 - rng() * 3);
    ctx.stroke();
  }
  ctx.restore();
}
