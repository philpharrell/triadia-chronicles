import type { Rgb } from '../kit/color';
import { css, lit, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import type { BodyPoint, Brush } from './skeleton';

type Spot = readonly [number, number];
export const INK = '#3a2228';

/** Geschlossene Form aus Bildpunkten, `round` macht aus Ecken Bögen. */
export function trace(ctx: Ctx, points: readonly Spot[], round = false): void {
  ctx.beginPath();
  if (!round) {
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  } else {
    const n = points.length;
    const at = (i: number): Spot => points[(i + n) % n] ?? [0, 0];
    points.forEach((point, i) => {
      const next = at(i + 1);
      const middle: Spot = [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2];
      if (i === 0) {
        const last = at(-1);
        ctx.moveTo((last[0] + point[0]) / 2, (last[1] + point[1]) / 2);
      }
      ctx.quadraticCurveTo(point[0], point[1], middle[0], middle[1]);
    });
  }
  ctx.closePath();
}

export interface PlateStyle { round?: boolean; ink?: number; shine?: number }

/** Füllt die gezogene Form mit Lichtverlauf von links oben und legt eine dunkle Kontur darum. */
export function fillPlate(ctx: Ctx, points: readonly Spot[], color: string | Rgb, { round = false, ink = 0.36, shine = 0.3 }: PlateStyle = {}): void {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const light = ctx.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  light.addColorStop(0, css(lit(color, 0.7 + shine)));
  light.addColorStop(0.5, css(lit(color, 0.6)));
  light.addColorStop(1, css(lit(color, 0.36)));
  trace(ctx, points, round);
  if (ink > 0) {
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.lineWidth = ink * 2;
    ctx.stroke();
  }
  ctx.fillStyle = light;
  ctx.fill();
}

/** Flaches Teil im Raum, etwa eine Klinge oder ein Schild. `extra` zeichnet Einzelheiten darauf. */
export function plate(figure: Pick<Brush, 'sheet'>, points: readonly BodyPoint[], color: string | Rgb, bias = 0.4, style: PlateStyle = {}, extra?: (ctx: Ctx, spots: readonly Spot[]) => void): void {
  figure.sheet(points, (spots, ctx) => {
    fillPlate(ctx, spots, color, style);
    extra?.(ctx, spots);
  }, bias);
}

/** Feine Linie auf einem flachen Teil. */
export function scratch(ctx: Ctx, points: readonly Spot[], color: string | Rgb, width: number): void {
  ctx.strokeStyle = typeof color === 'string' ? color : css(color);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

/** Glänzende Kugel oder Flasche mit Lichtfleck, `glow` lässt sie von innen leuchten. */
export function gleam(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string | Rgb, glow = false): void {
  const fill = ctx.createRadialGradient(x - rx * 0.3, y - ry * 0.4, rx * 0.1, x, y, Math.max(rx, ry) * 1.1);
  fill.addColorStop(0, css(mix(color, '#ffffff', glow ? 0.85 : 0.5)));
  fill.addColorStop(0.45, css(color));
  fill.addColorStop(1, css(mix(color, '#2a1630', glow ? 0.18 : 0.45)));
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(x, y, rx + 0.34, ry + 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.36, y - ry * 0.42, rx * 0.24, ry * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fill();
}
