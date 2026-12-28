/** Goldhonig und Honigmet der Khitari: Glas, Krug, Bienenkorb und Wabe. */
import { css, lit, mix } from './color';
import type { Ctx } from './surface';
import { dab, line, poly } from './surface';

const GOLD = '#ffb52e';
const DEEP = '#b8641c';

const hexagon = (x: number, y: number, r: number, flat = 1): [number, number][] =>
  Array.from({ length: 6 }, (_, i) => [x + Math.sin((i / 3) * Math.PI) * r, y + Math.cos((i / 3) * Math.PI) * r * flat]);

/** Bauchiges Glas voll leuchtendem Honig mit Korken, (x, y) ist sein Boden. */
export function honeyJar(ctx: Ctx, x: number, y: number, s: number): void {
  const cy = y - 4.6 * s;
  dab(ctx, x, cy, 5.5 * s, 5.1 * s, 0, '#7c3f16');
  dab(ctx, x, cy, 4.9 * s, 4.5 * s, 0, '#e9f3ee');
  const fill = ctx.createRadialGradient(x - 1.4 * s, cy - 1.2 * s, 0, x, cy, 5 * s);
  fill.addColorStop(0, '#fff3a8');
  fill.addColorStop(0.45, '#ffc53a');
  fill.addColorStop(1, '#e07a18');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, cy, 4.5 * s, 4.1 * s, 0, -0.42, Math.PI + 0.42);
  ctx.closePath();
  ctx.fill();
  poly(ctx, [[x - 3 * s, cy - 3.6 * s], [x + 3 * s, cy - 3.6 * s], [x + 2.6 * s, cy - 6.4 * s], [x - 2.6 * s, cy - 6.4 * s]], '#6d432c');
  poly(ctx, [[x - 2.4 * s, cy - 4.4 * s], [x + 2.4 * s, cy - 4.4 * s], [x + 2.1 * s, cy - 5.9 * s], [x - 2.1 * s, cy - 5.9 * s]], '#c98f58');
  line(ctx, [[x - 2.9 * s, cy - 3.6 * s], [x + 2.9 * s, cy - 3.6 * s]], '#fff0cc', 0.9 * s);
  dab(ctx, x - 2.3 * s, cy - 0.6 * s, 0.8 * s, 1.9 * s, 0.3, 'rgba(255,255,255,0.9)');
}

/** Dickbauchiger Tonkrug Honigmet mit Schaum und Wabensiegel. */
export function meadJug(ctx: Ctx, x: number, y: number, s: number): void {
  for (const [w, color] of [[2.4, '#4a2a1c'], [1.2, '#d99a4e']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w * s;
    ctx.beginPath();
    ctx.ellipse(x + 4.4 * s, y - 5.2 * s, 2.5 * s, 2.8 * s, 0, -1.7, 1.7);
    ctx.stroke();
  }
  poly(ctx, [[x - 2.7 * s, y - 7 * s], [x + 2.7 * s, y - 7 * s], [x + 2.9 * s, y - 10 * s], [x - 2.9 * s, y - 10 * s]], '#4a2a1c');
  dab(ctx, x, y - 4 * s, 5.3 * s, 4.6 * s, 0, '#4a2a1c');
  dab(ctx, x, y - 4 * s, 4.6 * s, 3.9 * s, 0, '#a85f2c');
  dab(ctx, x - 1.4 * s, y - 5.2 * s, 2.4 * s, 1.8 * s, 0, '#d08a48');
  poly(ctx, [[x - 2 * s, y - 7 * s], [x + 2 * s, y - 7 * s], [x + 2.2 * s, y - 9.4 * s], [x - 2.2 * s, y - 9.4 * s]], '#a85f2c');
  poly(ctx, hexagon(x, y - 3.8 * s, 2.5 * s), '#fff0b4');
  poly(ctx, hexagon(x, y - 3.8 * s, 1.8 * s), GOLD);
  for (const [ox, oy, r] of [[-2, -10, 1.7], [0.2, -10.8, 2.1], [2.2, -10, 1.6]] as const) dab(ctx, x + ox * s, y + oy * s, r * s, r * 0.85 * s, 0, '#fff6df');
}

/** Wabenstück aus drei bis sieben Zellen, `full` Zellen davon mit Honig. */
export function comb(ctx: Ctx, x: number, y: number, r: number, cells: number, full: number): void {
  const spots = [[0, 0], [1.74, 0], [0.87, 1.5], [-0.87, 1.5], [-1.74, 0], [-0.87, -1.5], [0.87, -1.5]].slice(0, cells);
  for (const [cx = 0, cy = 0] of spots) poly(ctx, hexagon(x + cx * r, y + cy * r * 0.62, r * 1.42, 0.66), '#8a4f1e');
  spots.forEach(([cx = 0, cy = 0], i) => {
    const px = x + cx * r;
    const py = y + cy * r * 0.62;
    poly(ctx, hexagon(px, py, r * 1.02, 0.66), '#f2c25a');
    poly(ctx, hexagon(px, py + r * 0.08, r * 0.76, 0.66), i < full ? GOLD : '#9a5c24');
    if (i < full) dab(ctx, px - r * 0.24, py - r * 0.18, r * 0.3, r * 0.15, 0, '#fff6c8');
  });
}

/** Geflochtener Bienenkorb auf seinem Fußpunkt. Reif läuft der Honig über und eine volle Wabe lehnt davor. */
export function skep(ctx: Ctx, x: number, y: number, s: number, ripe: boolean, flip: number): void {
  dab(ctx, x + 1.6 * s, y + 1, 12.4 * s, 4.6 * s, 0, 'rgba(30,18,28,0.4)');
  const straw = ripe ? '#eda934' : '#d9b169';
  const coils = [[10.4, 0], [10.9, 4], [10, 8], [8.2, 12], [5.6, 15.6], [2.6, 18.2]] as const;
  for (const [w, z] of coils) dab(ctx, x, y - (z + 2.2) * s, w * s + 0.9, 3.7 * s + 0.9, 0, '#6d3f1c');
  coils.forEach(([w, z]) => {
    const cy = y - (z + 2.2) * s;
    const shade = ctx.createLinearGradient(x - w * s, cy - 3 * s, x + w * s, cy + 3 * s);
    shade.addColorStop(0, css(lit(straw, 1)));
    shade.addColorStop(0.45, css(lit(straw, 0.66)));
    shade.addColorStop(1, css(lit(straw, 0.24)));
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(x, cy, w * s, 3.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = css(mix(straw, '#5a2f18', 0.6), 0.55);
    ctx.lineWidth = 0.7 * s;
    ctx.beginPath();
    for (let i = -3; i <= 3; i += 1) {
      const px = x + (i / 3.6) * w * s;
      ctx.moveTo(px - 0.8 * s, cy + 0.4 * s);
      ctx.lineTo(px + 0.8 * s, cy + 3 * s);
    }
    ctx.stroke();
  });
  dab(ctx, x + flip * 1.6 * s, y - 4.4 * s, 3.3 * s, 3.5 * s, 0, '#6d3f1c');
  dab(ctx, x + flip * 1.6 * s, y - 4.1 * s, 2.5 * s, 2.8 * s, 0, '#2f1a1c');
  if (!ripe) return;
  // Überlaufender Honig vom Scheitel, davor die Ernte.
  dab(ctx, x, y - 21.2 * s, 5 * s, 2.6 * s, 0, DEEP);
  for (const [ox, len] of [[-4, 8], [-0.6, 5], [3.4, 10.4]] as const) {
    line(ctx, [[x + ox * s, y - 20.4 * s], [x + ox * 1.3 * s, y - (20.4 - len) * s]], DEEP, 3.6 * s);
    line(ctx, [[x + ox * s, y - 20.6 * s], [x + ox * 1.3 * s, y - (20.6 - len) * s]], GOLD, 2.4 * s);
  }
  dab(ctx, x, y - 21.6 * s, 4.3 * s, 2 * s, 0, GOLD);
  dab(ctx, x - 1.4 * s, y - 22.2 * s, 1.7 * s, 0.6 * s, 0, '#fff6c8');
  comb(ctx, x - flip * 7.4 * s, y - 1.2 * s, 2.7 * s, 7, 7);
}
