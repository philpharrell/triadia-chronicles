/** Kreaturen der Farmen: Flugdrache, Sprengkäfer, Kampfkäfer, Larven und Nester. Alle blicken nach vorn links. */
import type { Brush } from '../kit/brush';
import { css, lit, mix } from '../kit/color';
import { isTurned, project } from '../kit/iso3d';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';

/** Kurvenzug: Startpunkt, danach je Abschnitt Kontrollpunkt und Ziel. */
type Curve = readonly (readonly [number, number, number, number])[];

function trace(ctx: Ctx, x: number, y: number, s: number, [sx, sy]: readonly [number, number], curve: Curve): void {
  ctx.beginPath();
  ctx.moveTo(x + sx * s, y + sy * s);
  for (const [cx, cy, ex, ey] of curve) ctx.quadraticCurveTo(x + cx * s, y + cy * s, x + ex * s, y + ey * s);
}

/** Weich beleuchteter Körperteil mit dunkler Kontur. */
function limb(ctx: Ctx, x: number, y: number, s: number, start: readonly [number, number], curve: Curve, color: string, light = 0.74): void {
  trace(ctx, x, y, s, start, curve);
  ctx.closePath();
  ctx.strokeStyle = css(mix(color, '#1c1430', 0.72));
  ctx.lineWidth = 2 * s;
  ctx.stroke();
  const sunny = isTurned() ? -1 : 1;
  const fill = ctx.createLinearGradient(x - 14 * s * sunny, y - 34 * s, x + 12 * s * sunny, y);
  fill.addColorStop(0, css(lit(color, light + 0.22)));
  fill.addColorStop(0.5, css(lit(color, light - 0.08)));
  fill.addColorStop(1, css(lit(color, light - 0.38)));
  ctx.fillStyle = fill;
  ctx.fill();
}

function eye(ctx: Ctx, x: number, y: number, r: number): void {
  dab(ctx, x, y, r, r * 1.15, 0, '#fff4c8');
  dab(ctx, x - r * 0.24, y + r * 0.1, r * 0.56, r * 0.78, 0, '#1d1220');
  dab(ctx, x - r * 0.44, y - r * 0.3, r * 0.24, r * 0.24, 0, '#ffffff');
}

/** Kleiner Flugdrache, der auf einer Stange bei (px, py) sitzt. */
export function skyDrake(b: Brush, px: number, py: number, s: number, color: string, belly: string): void {
  const { ctx } = b;
  const wing = css2(mix(color, belly, 0.34));
  // Schwanz hängt hinter der Stange herab.
  for (const [w, tone] of [[6, css(mix(color, '#1c1430', 0.72))], [4, css(lit(color, 0.44))]] as const) {
    ctx.strokeStyle = tone;
    ctx.lineWidth = w * s;
    trace(ctx, px, py, s, [4, -4], [[10, 6, 6, 15], [3, 21, -4, 18]]);
    ctx.stroke();
  }
  limb(ctx, px, py, s, [-9.6, 18], [[-6, 13, -2, 17], [-5, 19, -4, 23], [-7, 19, -9.6, 18]], belly);
  // Hinterer Flügel.
  limb(ctx, px, py, s, [-2, -18], [[-12, -30, -21, -35], [-20, -24, -22, -13], [-16, -18, -14, -10], [-9, -15, -4, -8]], css2(mix(wing, '#2a2450', 0.28)), 0.6);
  limb(ctx, px, py, s, [-6, 0], [[-12, -9, -6, -19], [0, -25, 6, -18], [11, -8, 6, 0], [0, 3, -6, 0]], color);
  // Heller Bauch mit Schuppenreihen.
  trace(ctx, px, py, s, [-6, -1], [[-10.4, -9, -5.6, -18], [0, -17, 0.6, -9], [0, -2, -6, -1]]);
  ctx.fillStyle = css(lit(belly, 0.8));
  ctx.fill();
  for (const y of [-4, -7.4, -10.8, -14]) line(ctx, [[px - 7.4 * s, py + y * s], [px - 0.6 * s, py + (y + 0.7) * s]], css(mix(belly, '#5a3626', 0.42)), 0.7 * s);
  for (const x of [-4, 3]) { dab(ctx, px + x * s, py + 0.4 * s, 3.4 * s, 2.1 * s, 0, css(mix(color, '#1c1430', 0.72))); dab(ctx, px + x * s, py, 2.6 * s, 1.5 * s, 0, css(lit(color, 0.72))); }
  // Hals und Kopf.
  limb(ctx, px, py, s, [-5, -16], [[-8, -24, -8, -29], [-3, -34, 0, -29], [0.4, -22, 5, -16]], color);
  limb(ctx, px, py, s, [1, -33], [[-4, -39.6, -10, -35.4], [-17, -33.4, -18.4, -30], [-17, -26.6, -9, -27], [-1, -26, 1, -33]], color, 0.82);
  line(ctx, [[px - 17.4 * s, py - 29.4 * s], [px - 10 * s, py - 28.8 * s]], css(mix(color, '#1c1430', 0.6)), 0.9 * s);
  dab(ctx, px - 16.4 * s, py - 31.6 * s, 0.8 * s, 0.6 * s, 0, '#1d1220');
  eye(ctx, px - 8 * s, py - 33 * s, 2.2 * s);
  for (const [x, y, dx, dy] of [[-3.4, -36.6, 7, -5.4], [0, -34, 8, -2.4]] as const) {
    poly(ctx, [[px + x * s, py + (y - 1.4) * s], [px + (x + dx) * s, py + (y + dy) * s], [px + (x + 0.6) * s, py + (y + 1.6) * s]], '#5a3626');
    poly(ctx, [[px + x * s, py + (y - 0.8) * s], [px + (x + dx * 0.86) * s, py + (y + dy * 0.86) * s], [px + (x + 0.4) * s, py + (y + 0.9) * s]], '#ffe3a6');
  }
  // Vorderer Flügel, halb gefaltet, mit Fingern in der Flughaut.
  limb(ctx, px, py, s, [2, -19], [[13, -33, 25, -38], [22, -28, 26, -17], [20, -21, 19, -10], [14, -16, 11, -5], [6, -12, 1, -13]], wing, 0.76);
  for (const [ex, ey] of [[26, -17], [19, -10], [11, -5]] as const) line(ctx, [[px + 22 * s, py - 34 * s], [px + ((22 + ex) / 2 - 2.4) * s, py + ((ey - 34) / 2 - 1) * s], [px + ex * s, py + ey * s]], css(lit(color, 0.42)), 1.1 * s);
  line(ctx, [[px + 2 * s, py - 18 * s], [px + 13 * s, py - 31 * s], [px + 25 * s, py - 38 * s]], css(mix(color, '#1c1430', 0.5)), 3 * s);
  line(ctx, [[px + 2 * s, py - 18.6 * s], [px + 13 * s, py - 31.6 * s], [px + 24.4 * s, py - 38 * s]], css(lit(color, 0.86)), 1.6 * s);
}

const css2 = (color: readonly [number, number, number]): string => `#${color.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Beine eines Käfers, je drei auf der sichtbaren Seite. */
function legs(ctx: Ctx, px: number, py: number, s: number, spots: readonly number[], color: string): void {
  for (const x of spots) {
    for (const [w, tone] of [[3.4, '#24141f'], [1.6, color]] as const) {
      ctx.strokeStyle = tone;
      ctx.lineWidth = w * s;
      trace(ctx, px, py, s, [x, -7], [[x - 5, -9, x - 5.4, 0.6]]);
      ctx.stroke();
    }
  }
}

/** Kugelrunder Sprengkäfer mit glimmender Lunte auf dem Panzer. */
export function blastBeetle(b: Brush, x: number, y: number, s: number, color: string): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(b.ground, px + 3, py + 1, 18 * s, 7 * s, 0, 'rgba(36,24,48,0.5)');
  legs(ctx, px, py, s, [-4, 3, 10], '#8a5a44');
  // Kopf mit Fühlern.
  for (const [ex, ey] of [[-19, -20], [-23, -14]] as const) {
    ctx.strokeStyle = '#3a2430';
    ctx.lineWidth = 1.6 * s;
    trace(ctx, px, py, s, [-13, -12], [[-14, -19, ex, ey]]);
    ctx.stroke();
    dab(ctx, px + ex * s, py + ey * s, 1.5 * s, 1.5 * s, 0, '#f0c04e');
  }
  limb(ctx, px, py, s, [-9, -14], [[-17, -15, -18, -8], [-17, -2, -9, -3], [-6, -8, -9, -14]], '#6b4650', 0.72);
  eye(ctx, px - 14 * s, py - 9 * s, 2.2 * s);
  // Gepanzerter Rücken mit Trennnaht, Punkten und Eisenband.
  limb(ctx, px, py, s, [-11, -5], [[-13, -23, 2, -25], [17, -24, 17, -7], [13, 0, 3, -0.6], [-7, 0, -11, -5]], color, 0.78);
  ctx.strokeStyle = 'rgba(48,18,30,0.7)';
  ctx.lineWidth = 1.2 * s;
  trace(ctx, px, py, s, [2, -25], [[8, -12, 4, -0.8]]);
  ctx.stroke();
  for (const [dx, dy, r] of [[-5, -16, 2.6], [-6, -8, 2.2], [11, -17, 2.4], [12, -8.6, 2.6]] as const) dab(ctx, px + dx * s, py + dy * s, r * s, r * 0.94 * s, 0, 'rgba(52,20,34,0.75)');
  dab(ctx, px + (isTurned() ? 8 : -4) * s, py - 20.4 * s, 3.8 * s, 1.7 * s, isTurned() ? 0.5 : -0.5, 'rgba(255,255,240,0.62)');
  // Lunte.
  ctx.strokeStyle = '#efe0b8';
  ctx.lineWidth = 1.8 * s;
  trace(ctx, px, py, s, [2, -24.6], [[2, -31, 8, -31]]);
  ctx.stroke();
  poly(ctx, [[px - 2 * s, py - 24.6 * s], [px + 6 * s, py - 24.8 * s], [px + 5 * s, py - 27.4 * s], [px - 1 * s, py - 27.2 * s]], '#5d6474');
  dab(ctx, px + 8.6 * s, py - 31 * s, 2 * s, 2 * s, 0, b.lit ? '#ff9d2e' : '#6d5a5c');
  if (b.lit) dab(ctx, px + 8.6 * s, py - 31 * s, 1 * s, 1 * s, 0, '#fff6c4');
  b.emitters.push({ kind: 'glint', x: px + 8.6 * s, y: py - 31 * s, size: 9 * s, color: '#ffc860' });
}

/** Nest aus Stroh mit bunten Eiern. */
export function eggNest(b: Brush, x: number, y: number, s: number, tones: readonly string[], straw = '#d9ac50'): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(b.ground, px + 2, py + 1, 14 * s, 6 * s, 0, 'rgba(36,24,48,0.45)');
  dab(ctx, px, py - 3 * s, 12.4 * s, 6.2 * s, 0, css(mix(straw, '#3a2024', 0.66)));
  tones.forEach((tone, i) => {
    const ex = px + (i - (tones.length - 1) / 2) * 6.6 * s;
    const ey = py - (i % 2 ? 6 : 8) * s;
    dab(ctx, ex, ey, 4.4 * s, 5.8 * s, 0, css(mix(tone, '#2b1730', 0.6)));
    dab(ctx, ex, ey, 3.7 * s, 5.1 * s, 0, tone);
    dab(ctx, ex + (isTurned() ? 1.2 : -1.2) * s, ey - 1.8 * s, 1.2 * s, 1.7 * s, 0.3, 'rgba(255,255,255,0.8)');
    for (const [ox, oy] of [[1.2, 1], [-0.6, 2.4], [1.8, -2]] as const) dab(ctx, ex + ox * s, ey + oy * s, 0.8 * s, 0.7 * s, 0, css(mix(tone, '#6b3a4a', 0.5)));
  });
  for (let i = 0; i < 46 * s; i += 1) {
    const a = Math.PI * (0.02 + b.rng() * 0.96);
    const k = 0.86 + b.rng() * 0.2;
    const [sx, sy] = [px + Math.cos(a) * 12 * s * k, py - 2 * s + Math.sin(a) * 5.4 * s * k];
    const turn = b.rng() * 1.2 - 0.6;
    line(ctx, [[sx - 3.4 * s, sy - turn * 2.4 * s], [sx + 3.4 * s, sy + turn * 2.4 * s]], css(lit(straw, 0.3 + b.rng() * 0.6)), 1.3 * s);
  }
}

/** Gewaltiger Kampfkäfer mit Zangen und Horn. */
export function warBeetle(b: Brush, x: number, y: number, s: number, shell: string, glow: string): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(b.ground, px + 3, py + 1, 26 * s, 9.4 * s, 0, 'rgba(36,20,30,0.5)');
  legs(ctx, px, py, s * 1.2, [-7, 0, 8, 14], '#8d5a34');
  // Zangen.
  for (const [cx, cy, ex, ey] of [[-32, -12, -30, -21], [-34, 2, -36, -8]] as const) {
    for (const [w, tone] of [[5.4, '#2f1a1c'], [3, '#d99b58']] as const) {
      ctx.strokeStyle = tone;
      ctx.lineWidth = w * s;
      trace(ctx, px, py, s, [-19, -9], [[cx, cy, ex, ey]]);
      ctx.stroke();
    }
  }
  limb(ctx, px, py, s, [-12, -19], [[-24, -20, -25, -10], [-23, -2, -12, -4], [-8, -11, -12, -19]], css2(mix(shell, '#3a2024', 0.42)), 0.74);
  // Stirnhorn.
  limb(ctx, px, py, s, [-20, -17], [[-24, -27, -20, -34], [-14, -26, -13, -18]], '#e0ab68', 0.8);
  eye(ctx, px - 19 * s, py - 12 * s, 2.4 * s);
  limb(ctx, px, py, s, [-14, -7], [[-17, -31, 5, -33], [27, -31, 25, -9], [20, 0, 5, -1], [-9, 0, -14, -7]], shell, 0.76);
  ctx.strokeStyle = 'rgba(48,22,18,0.72)';
  for (const [w, sx, cx, ex] of [[1.6, 5, 14, 7], [1, -4, 1, -3], [1, 14, 23, 16]] as const) {
    ctx.lineWidth = w * s;
    trace(ctx, px, py, s, [sx, -32 + Math.abs(sx - 5) * 0.12], [[cx, -16, ex, -1.4]]);
    ctx.stroke();
  }
  // Glühende Drüsen im Panzer.
  for (const [dx, dy, r] of [[-7, -17, 2.8], [2, -21, 3.2], [15, -20, 3], [20, -13, 2.4], [-7, -9, 2.2]] as const) {
    dab(ctx, px + dx * s, py + dy * s, (r + 1) * s, (r + 0.8) * s, 0, '#4a2418');
    dab(ctx, px + dx * s, py + dy * s, r * s, r * 0.9 * s, 0, b.lit ? glow : '#a08264');
    dab(ctx, px + (dx - 0.6) * s, py + (dy - 0.8) * s, r * 0.4 * s, r * 0.3 * s, 0, b.lit ? '#fffbe0' : '#cdbb9c');
  }
  dab(ctx, px + (isTurned() ? 12 : -4) * s, py - 28 * s, 5 * s, 1.9 * s, isTurned() ? 0.36 : -0.36, 'rgba(255,250,226,0.6)');
  b.emitters.push({ kind: 'window', x: px + 4 * s, y: py - 18 * s, size: 20 * s });
}

/** Pralle Larve, (px, py) ist ihr Bauch. */
export function larva(ctx: Ctx, px: number, py: number, s: number, tone = '#ffe9b8'): void {
  for (let i = 4; i >= 0; i -= 1) {
    const x = px + (i - 2) * 2.6 * s;
    const y = py - Math.sin((i / 4) * Math.PI) * 2.4 * s;
    dab(ctx, x, y, 3 * s, 3.2 * s, 0, css(mix(tone, '#7a3f1c', 0.55)));
    dab(ctx, x - 0.2 * s, y - 0.3 * s, 2.4 * s, 2.6 * s, 0, css(mix(tone, '#e0a050', i % 2 ? 0.12 : 0)));
  }
  dab(ctx, px - 6 * s, py + 0.2 * s, 0.7 * s, 0.9 * s, 0, '#2f1a1c');
  dab(ctx, px - 4 * s, py - 0.4 * s, 0.7 * s, 0.9 * s, 0, '#2f1a1c');
}
