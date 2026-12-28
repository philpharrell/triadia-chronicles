/** Kleine Schmuckstücke der Khitari für mehrere Gebäude. */
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import { css, mix } from '../kit/color';
import { paintSurface, project } from '../kit/iso3d';
import { contactShadow } from '../kit/props';
import { revolve } from '../kit/shapes';
import { dab } from '../kit/surface';
import { horn, KH } from './khitariKit';

/** Bernsteinbrocken als leuchtender Schmuck. */
export function amberCrystal(b: Brush, x: number, y: number, s: number): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(ctx, px + 2, py, 8 * s, 3.4 * s, 0, 'rgba(36,20,30,0.4)');
  for (const [ox, w, h, lean] of [[-3.6, 2.6, 9, -2.4], [3.4, 2.8, 11, 2.6], [0, 3.6, 16, 0.4]] as const) {
    const x0 = px + ox * s;
    ctx.beginPath();
    ctx.moveTo(x0 - w * s, py);
    ctx.lineTo(x0 - w * s + lean * s * 0.6, py - h * s * 0.7);
    ctx.lineTo(x0 + lean * s, py - h * s);
    ctx.lineTo(x0 + w * s + lean * s * 0.6, py - h * s * 0.66);
    ctx.lineTo(x0 + w * s, py + 0.8);
    ctx.closePath();
    const fill = ctx.createLinearGradient(x0 - w * s, 0, x0 + w * s, 0);
    fill.addColorStop(0, '#fff0ad');
    fill.addColorStop(0.42, '#ffb52e');
    fill.addColorStop(0.5, '#e07f1c');
    fill.addColorStop(1, '#9c4414');
    ctx.fillStyle = fill;
    ctx.fill();
  }
  emit(b, 'window', [x, y, 6 * s], 9 * s);
}

/** Honigtopf mit überlaufendem Rand. */
export function pot(b: Brush, x: number, y: number, s: number): void {
  contactShadow(b, x, y, 0.11 * s, 0.4);
  paintSurface(b.ctx, revolve(x, y, [[0.07 * s, 0], [0.13 * s, 4 * s], [0.12 * s, 8 * s], [0.08 * s, 10 * s], [0.095 * s, 11.6 * s]]), {
    color: KH.shell, style: 'plain', rows: 1, columns: 1, rng: b.rng,
  });
  const [px, py] = project([x, y, 11.6 * s]);
  dab(b.ctx, px, py, 4.3 * s, 2.1 * s, 0, '#7c3f16');
  dab(b.ctx, px, py + 0.2, 3.6 * s, 1.6 * s, 0, KH.amber);
  dab(b.ctx, px - 1.6 * s, py + 2.4 * s, 0.9 * s, 2.4 * s, 0, KH.amber);
  dab(b.ctx, px - 1 * s, py - 0.2, 1.3 * s, 0.4 * s, 0, '#fff0b4');
}

/** Durchscheinende Glasblase mit brodelndem Inhalt auf Chitinfüßen. */
export function vat(b: Brush, x: number, y: number, r: number, color: string): void {
  const [px, py] = project([x, y, 0]);
  const cy = py - r - 9;
  dab(b.ground, px + 2, py + 1, r * 1.1, r * 0.45, 0, 'rgba(36,20,30,0.42)');
  for (const side of [-1, 1]) horn(b, px + side * r * 0.9, py + 1, px + side * r * 0.6, cy + r * 0.2, side * r * 0.5, 2.4);
  dab(b.ctx, px, cy, r + 1.4, r * 1.12 + 1.4, 0, KH.chitinDark);
  const strong = b.lit ? color : css(mix(color, '#5a5060', 0.5));
  const fill = b.ctx.createRadialGradient(px - r * 0.34, cy - r * 0.4, 0, px, cy, r * 1.2);
  fill.addColorStop(0, b.lit ? '#ffffff' : '#c8c2c4');
  fill.addColorStop(0.4, strong);
  fill.addColorStop(1, css(mix(color, '#24103c', 0.5)));
  b.ctx.fillStyle = fill;
  b.ctx.beginPath();
  b.ctx.ellipse(px, cy, r, r * 1.12, 0, 0, Math.PI * 2);
  b.ctx.fill();
  for (const [ox, oy, k] of [[0.3, 0.36, 0.16], [-0.1, 0.5, 0.11], [0.1, 0.02, 0.13], [0.44, -0.14, 0.09]] as const) dab(b.ctx, px + ox * r, cy + oy * r, k * r, k * r, 0, 'rgba(255,255,255,0.55)');
  dab(b.ctx, px - r * 0.42, cy - r * 0.5, r * 0.18, r * 0.36, 0.6, 'rgba(255,255,255,0.8)');
  dab(b.ctx, px, cy - r * 1.1, r * 0.46, r * 0.22, 0, KH.shell);
  b.emitters.push({ kind: 'bubble', x: px, y: cy - r * 1.12, size: r * 0.9, color }, { kind: 'window', x: px, y: cy, size: r * 2.6 });
}
