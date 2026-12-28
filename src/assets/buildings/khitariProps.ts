/** Kleine Schmuckstücke der Khitari für mehrere Gebäude. */
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import { paintSurface, project } from '../kit/iso3d';
import { contactShadow } from '../kit/props';
import { revolve } from '../kit/shapes';
import { dab } from '../kit/surface';
import { KH } from './khitariKit';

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
