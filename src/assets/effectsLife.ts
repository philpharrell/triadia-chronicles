/** Kleinteile, die das Leben in den Gebäuden zeigen: Blasen, Zahnräder, Noten, Zeitungsblätter und Glanz. */
import { css, mix } from './kit/color';
import type { Surface } from './kit/surface';
import { createSurface, dab, line, poly } from './kit/surface';

export type LifeKey = 'bubble' | 'gear' | 'note/0' | 'note/1' | 'sheet' | 'twinkle' | 'dust';

/** Hell gemalt, die Engine färbt sie ein. */
function bubble(): Surface {
  const s = createSurface(14, 14, 7, 7, 5);
  dab(s.ctx, 0, 0, 5.6, 5.6, 0, 'rgba(255,255,255,0.42)');
  s.ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  s.ctx.lineWidth = 1.3;
  s.ctx.beginPath();
  s.ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  s.ctx.stroke();
  dab(s.ctx, -1.8, -2, 1.7, 1.2, -0.6, '#ffffff');
  return s;
}

function gear(): Surface {
  const s = createSurface(28, 28, 14, 14, 5);
  const { ctx } = s;
  const wheel = (grow: number, color: string): void => poly(ctx, Array.from({ length: 40 }, (_, i) => {
    const r = ([10, 12.6, 12.6, 10][i % 4] ?? 10) + grow;
    const a = ((i + (i % 4 === 1 ? 0.3 : i % 4 === 2 ? -0.3 : 0)) / 40) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }), color);
  wheel(1, '#4a2a22');
  wheel(0, '#e2a93b');
  dab(ctx, 0, 0, 7.4, 7.4, 0, '#8a5a24');
  for (let i = 0; i < 3; i += 1) line(ctx, [[-Math.cos(i * 1.047) * 8, -Math.sin(i * 1.047) * 8], [Math.cos(i * 1.047) * 8, Math.sin(i * 1.047) * 8]], '#e2a93b', 2.2);
  dab(ctx, 0, 0, 3.2, 3.2, 0, '#4a2a22');
  dab(ctx, 0, 0, 2.2, 2.2, 0, '#f6d47a');
  return s;
}

function note(double: boolean): Surface {
  const s = createSurface(18, 20, 9, 10, 5);
  for (const [grow, color] of [[1.1, '#fff6df'], [0, '#5a3048']] as const) {
    const heads: readonly number[] = double ? [-4, 3.4] : [-1];
    for (const x of heads) {
      dab(s.ctx, x, 5, 2.7 + grow, 2 + grow, -0.4, color);
      line(s.ctx, [[x + 2.2, 4.6], [x + 2.2, -6]], color, 1.3 + grow * 2);
    }
    if (double) line(s.ctx, [[-1.8, -5.8], [5.6, -6.6]], color, 2.6 + grow * 2);
    else line(s.ctx, [[1.2, -6], [4.6, -3], [4.2, -0.4]], color, 1.7 + grow * 2);
  }
  return s;
}

function sheet(): Surface {
  const s = createSurface(16, 18, 8, 9, 5);
  poly(s.ctx, [[-5.4, -6.6], [5.2, -7.2], [5.8, 6.4], [-5, 7]], '#6b5648');
  poly(s.ctx, [[-4.7, -5.9], [4.5, -6.5], [5.1, 5.7], [-4.3, 6.3]], '#fffaf0');
  line(s.ctx, [[-3, -3.9], [3, -4.3]], '#5a4840', 1.7);
  for (const y of [-1, 1.2, 3.4]) line(s.ctx, [[-2.8, y], [3.2, y - 0.3]], '#a08c7c', 0.8);
  return s;
}

/** Vierstrahliger Lichtblitz. */
function twinkle(): Surface {
  const s = createSurface(24, 24, 12, 12, 4);
  const glow = s.ctx.createRadialGradient(0, 0, 0, 0, 0, 8);
  glow.addColorStop(0, 'rgba(255,255,255,0.8)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  s.ctx.fillStyle = glow;
  s.ctx.fillRect(-12, -12, 24, 24);
  poly(s.ctx, Array.from({ length: 8 }, (_, i) => {
    const r = i % 2 ? 1.5 : 11;
    return [Math.cos((i / 4) * Math.PI) * r, Math.sin((i / 4) * Math.PI) * r];
  }), '#ffffff');
  return s;
}

/** Dichte Staubwolke für einstürzende Häuser. */
function dust(): Surface {
  const s = createSurface(56, 56, 28, 28, 2);
  for (const [x, y, r] of [[0, 4, 17], [-10, 0, 13], [11, 1, 13], [-3, -9, 13], [6, -8, 11]] as const) {
    const fill = s.ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
    fill.addColorStop(0, css(mix('#f0dfc4', '#ffffff', 0.2), 0.85));
    fill.addColorStop(0.55, 'rgba(206,184,156,0.6)');
    fill.addColorStop(1, 'rgba(160,136,118,0)');
    s.ctx.fillStyle = fill;
    s.ctx.fillRect(-28, -28, 56, 56);
  }
  return s;
}

const PAINT: Record<LifeKey, () => Surface> = {
  bubble, gear, 'note/0': () => note(false), 'note/1': () => note(true), sheet, twinkle, dust,
};

export const isLifeKey = (key: string): key is LifeKey => key in PAINT;
export const paintLife = (key: LifeKey): Surface => PAINT[key]();
