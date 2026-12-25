import type { NationId } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { css, lit, mix } from './kit/color';
import type { Surface } from './kit/surface';
import { createSurface, dab } from './kit/surface';

/** Gemalte Kleinteile, die die Engine selbst bewegt. */
export const FLAME_FRAMES = 6;
export const BANNER_FRAMES = 10;

export type EffectKey = 'blob' | 'glow' | 'puff' | 'ring' | 'footRing' | 'ripple' | 'goal' | 'chevron' | 'site' | `diamond/${1 | 2 | 3}` | `flame/${number}` | `banner/${NationId}/${number}`;

function blob(): Surface {
  const s = createSurface(40, 22, 18, 10, 2);
  const { ctx } = s;
  ctx.save();
  ctx.scale(1, 0.46);
  const fill = ctx.createRadialGradient(3, 2, 0, 3, 2, 17);
  fill.addColorStop(0, 'rgba(24,18,46,0.62)');
  fill.addColorStop(0.45, 'rgba(24,18,46,0.36)');
  fill.addColorStop(1, 'rgba(24,18,46,0)');
  ctx.fillStyle = fill;
  ctx.fillRect(-20, -24, 44, 50);
  ctx.restore();
  return s;
}

function radial(size: number, stops: readonly (readonly [number, string])[], ox = 0, oy = 0): Surface {
  const s = createSurface(size * 2, size * 2, size, size, 2);
  const fill = s.ctx.createRadialGradient(ox, oy, 0, 0, 0, size);
  for (const [at, color] of stops) fill.addColorStop(at, color);
  s.ctx.fillStyle = fill;
  s.ctx.fillRect(-size, -size, size * 2, size * 2);
  return s;
}

function puff(): Surface {
  const s = createSurface(32, 32, 16, 16, 3);
  for (const [x, y, r] of [[0, 2, 9], [-5, -1, 7], [5, 0, 7], [1, -6, 7]] as const) {
    const fill = s.ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
    fill.addColorStop(0, 'rgba(255,252,244,0.62)');
    fill.addColorStop(0.6, 'rgba(226,220,226,0.34)');
    fill.addColorStop(1, 'rgba(190,184,204,0)');
    s.ctx.fillStyle = fill;
    s.ctx.fillRect(-16, -16, 32, 32);
  }
  return s;
}

/** Ring am Boden mit warmem Schein, `weight` ist die Strichstärke. */
function ring(radiusX: number, radiusY: number, weight: number): Surface {
  const s = createSurface(radiusX * 2 + 14, radiusY * 2 + 10, radiusX + 7, radiusY + 5, 4);
  const { ctx } = s;
  for (const [width, color] of [[5, 'rgba(255,214,110,0.28)'], [2.6, 'rgba(64,36,20,0.55)'], [1.5, '#ffe9a6']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * weight;
    ctx.beginPath();
    ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  return s;
}

/** Weiße Welle, die Engine färbt sie ein. */
function ripple(): Surface {
  const s = createSurface(96, 54, 48, 27, 3);
  for (const [width, color] of [[7, 'rgba(255,255,255,0.22)'], [3.4, 'rgba(255,255,255,0.55)'], [1.7, '#ffffff']] as const) {
    s.ctx.strokeStyle = color;
    s.ctx.lineWidth = width;
    s.ctx.beginPath();
    s.ctx.ellipse(0, 0, 41, 21, 0, 0, Math.PI * 2);
    s.ctx.stroke();
  }
  return s;
}

/** Laufziel: gestrichelter Ring mit Punkt. */
function goal(): Surface {
  const s = createSurface(34, 20, 17, 10, 4);
  const { ctx } = s;
  ctx.setLineDash([5.2, 3.6]);
  ctx.lineCap = 'round';
  for (const [width, color] of [[3, 'rgba(64,36,20,0.55)'], [1.5, '#ffe9a6']] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 6.7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  dab(ctx, 0, 0, 3.4, 1.9, 0, 'rgba(64,36,20,0.55)');
  dab(ctx, 0, 0, 2.5, 1.3, 0, '#ffe9a6');
  return s;
}

/** Abgerundete Raute um eine Grundfläche von n Kacheln, Ursprung in der Mitte. */
function diamond(n: number): Surface {
  const s = createSurface(n * 64 + 20, n * 32 + 16, n * 32 + 10, n * 16 + 8, 3);
  const { ctx } = s;
  const w = n * 32 + 1;
  const h = n * 16 + 0.5;
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.arcTo(0, -h, w / 2, -h / 2, 9);
    ctx.arcTo(w, 0, w / 2, h / 2, 5);
    ctx.arcTo(0, h, -w / 2, h / 2, 9);
    ctx.arcTo(-w, 0, -w / 2, -h / 2, 5);
    ctx.closePath();
  };
  path();
  ctx.fillStyle = 'rgba(255,226,140,0.17)';
  ctx.fill();
  for (const [width, color] of [[6, 'rgba(255,214,110,0.24)'], [3, 'rgba(64,36,20,0.5)'], [1.7, '#ffe9a6']] as const) {
    path();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  return s;
}

function chevron(): Surface {
  const s = createSurface(20, 18, 10, 14, 4);
  const { ctx } = s;
  const shape = (grow: number): void => {
    ctx.beginPath();
    ctx.moveTo(-6 - grow, -9 - grow * 0.6);
    ctx.quadraticCurveTo(0, -5.6 - grow, 6 + grow, -9 - grow * 0.6);
    ctx.lineTo(0, 1 + grow * 1.4);
    ctx.closePath();
  };
  shape(1.4);
  ctx.fillStyle = 'rgba(64,36,20,0.85)';
  ctx.fill();
  shape(0);
  const fill = ctx.createLinearGradient(-5, -9, 4, 0);
  fill.addColorStop(0, '#fff6cf');
  fill.addColorStop(1, '#f5b53f');
  ctx.fillStyle = fill;
  ctx.fill();
  return s;
}

function flame(frame: number): Surface {
  const s = createSurface(16, 22, 8, 18, 5);
  const t = (frame / FLAME_FRAMES) * Math.PI * 2;
  for (const [k, color] of [[1, '#e2571e'], [0.74, '#ff9b2a'], [0.46, '#ffe07a'], [0.24, '#fffbe0']] as const) {
    const sway = Math.sin(t) * 1.8 * k;
    const height = (12.5 + Math.cos(t * 2) * 1.8) * k;
    s.ctx.fillStyle = color;
    s.ctx.beginPath();
    s.ctx.moveTo(sway, -height);
    s.ctx.bezierCurveTo(sway * 0.6 + 2 * k, -height * 0.6, 4.6 * k, -height * 0.4, 3.7 * k, -1.2 * k);
    s.ctx.quadraticCurveTo(0, 2.6 * k, -3.7 * k, -1.2 * k);
    s.ctx.bezierCurveTo(-4.6 * k, -height * 0.4, sway * 0.3 - 1.2 * k, -height * 0.55, sway, -height);
    s.ctx.fill();
  }
  return s;
}

/** Wehendes Tuch, Ursprung am Mast. */
function banner(nation: NationId, frame: number): Surface {
  const s = createSurface(32, 24, 3, 5, 5);
  const { ctx } = s;
  const { primary, secondary } = NATIONS[nation].colors;
  const phase = (frame / BANNER_FRAMES) * Math.PI * 2;
  const length = 25;
  const wave = (t: number): number => Math.sin(t * 5.4 - phase) * 2.3 * t + t * 1.6;
  const strips = 26;
  for (let i = 0; i < strips; i += 1) {
    const t0 = i / strips;
    const t1 = (i + 1.15) / strips;
    const light = 0.6 + Math.cos(t0 * 5.4 - phase) * 0.24;
    const notch = (t: number): number => (t > 0.76 ? (t - 0.76) * 22 : 0);
    const slab = (from: number, to: number, color: string): void => {
      ctx.fillStyle = css(lit(color, light));
      ctx.beginPath();
      ctx.moveTo(t0 * length, wave(t0) + from);
      ctx.lineTo(t1 * length, wave(t1) + from);
      ctx.lineTo(t1 * length, wave(t1) + to);
      ctx.lineTo(t0 * length, wave(t0) + to);
      ctx.fill();
    };
    const middle = 6.4;
    const half = 6.4;
    const cut = notch(t0);
    slab(middle - half, middle - cut, secondary);
    slab(middle + cut, middle + half, secondary);
    if (cut < half - 1.7) {
      slab(middle - half + 1.5, middle - cut, primary);
      slab(middle + cut, middle + half - 1.5, primary);
    }
  }
  const cx = length * 0.36;
  const cy = wave(0.36) + 6.4;
  dab(ctx, cx, cy, 3, 3, 0, css(mix(secondary, '#fff4d0', 0.3)));
  dab(ctx, cx, cy, 1.5, 1.5, 0, css(primary));
  return s;
}

/** Bauplatz mit Balken und Pflöcken für noch nicht fertige Gebäude, Größe einer Kachel. */
function site(): Surface {
  const s = createSurface(72, 46, 36, 26, 4);
  const { ctx } = s;
  for (const [x, y] of [[-26, 0], [0, -13], [26, 0], [0, 13]] as const) {
    ctx.fillStyle = '#5d3828';
    ctx.fillRect(x - 1.6, y - 10, 3.2, 11);
    ctx.fillStyle = '#c99a64';
    ctx.fillRect(x - 1.1, y - 10, 1.3, 11);
  }
  ctx.strokeStyle = '#ead7a8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (const [x, y] of [[-26, -7], [0, -20], [26, -7], [0, 6], [-26, -7]] as const) ctx.lineTo(x, y);
  ctx.stroke();
  return s;
}

export function paintEffect(key: EffectKey): Surface {
  const [kind, first = '', second = ''] = key.split('/');
  switch (kind) {
    case 'blob': return blob();
    case 'glow': return radial(24, [[0, 'rgba(255,214,130,0.85)'], [0.25, 'rgba(255,176,84,0.42)'], [0.6, 'rgba(255,140,60,0.12)'], [1, 'rgba(255,120,40,0)']]);
    case 'puff': return puff();
    case 'ring': return ring(21, 11, 1);
    case 'footRing': return ring(11.4, 6, 1.12);
    case 'ripple': return ripple();
    case 'goal': return goal();
    case 'diamond': return diamond(Number(first));
    case 'chevron': return chevron();
    case 'site': return site();
    case 'flame': return flame(Number(first));
    default: return banner(first as NationId, Number(second));
  }
}
