/** Symbole und kleine Marken, die über der Welt liegen: Zustand von Gebäuden, Bauvorschau und Partikel. */
import { icon } from './kit/signs';
import type { Ctx, Surface } from './kit/surface';
import { createSurface, dab, line, poly } from './kit/surface';

export { HUD_SYMBOLS } from './hudSymbols';
export type { HudSymbol } from './hudSymbols';

export const STATUS_KINDS = ['operator', 'paused', 'materials', 'builder', 'storageFull', 'raided', 'gold', 'decay', 'theft', 'fell', 'quarry'] as const;
export type StatusKind = (typeof STATUS_KINDS)[number];
export type MarkerKind = 'tile' | 'door';
export type ParticleKind = 'crumbs' | 'spark';

/** Rot gerahmt: Hier geht gerade etwas verloren. */
const ALARMING = new Set<StatusKind>(['raided', 'decay', 'theft']);

const INK = '#4a2a22';
const ALERT = '#c9402f';

/** Kleines rundes Ausrufezeichen an der Ecke eines Symbols. */
function alert(ctx: Ctx, x: number, y: number): void {
  dab(ctx, x, y, 4, 4, 0, '#fff8e6');
  dab(ctx, x, y, 3.3, 3.3, 0, ALERT);
  line(ctx, [[x, y - 1.8], [x, y + 0.3]], '#fff8e6', 1.2);
  dab(ctx, x, y + 1.8, 0.7, 0.7, 0, '#fff8e6');
}

const STATUS: Record<StatusKind, (ctx: Ctx) => void> = {
  operator: (ctx) => {
    ctx.fillStyle = '#7a5238';
    ctx.beginPath();
    ctx.moveTo(-6.8, 6.4);
    ctx.bezierCurveTo(-6.8, 0.2, 4.8, 0.2, 4.8, 6.4);
    ctx.closePath();
    ctx.fill();
    dab(ctx, -1, -3, 3.9, 4.1, 0, '#7a5238');
    dab(ctx, 5, -1.4, 4.4, 4.4, 0, '#fff8e6');
    dab(ctx, 5, -1.4, 3.7, 3.7, 0, ALERT);
    ctx.strokeStyle = '#fff8e6';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(5, -2.5, 1.25, Math.PI * 1.05, Math.PI * 2.35);
    ctx.quadraticCurveTo(5, -1.4, 5, -0.8);
    ctx.stroke();
    dab(ctx, 5, 0.7, 0.65, 0.65, 0, '#fff8e6');
  },
  paused: (ctx) => {
    for (const x of [-3.2, 3.2]) {
      ctx.fillStyle = '#56627c';
      ctx.beginPath();
      ctx.roundRect(x - 1.9, -5.6, 3.8, 11.2, 1.3);
      ctx.fill();
    }
  },
  materials: (ctx) => {
    for (const [y, tone] of [[3.6, '#8a5736'], [-0.2, '#a36a42']] as const) {
      line(ctx, [[-5.2, y], [3, y]], INK, 4.6);
      line(ctx, [[-5.2, y - 0.2], [3, y - 0.2]], tone, 3.2);
      dab(ctx, 3.4, y, 1.5, 1.9, 0, '#eac48e');
    }
    poly(ctx, [[-4.6, -3], [-3, -7], [2.4, -7.2], [4, -3.2]], '#6a6474');
    poly(ctx, [[-3.7, -3.6], [-2.5, -6.4], [2, -6.6], [3.2, -3.8]], '#b9b3c0');
    alert(ctx, 6, -3.6);
  },
  builder: (ctx) => {
    line(ctx, [[-4.4, 6.4], [2.2, -1.6]], INK, 3.2);
    line(ctx, [[-4.4, 6.4], [2.2, -1.6]], '#b57d4e', 1.8);
    ctx.save();
    ctx.translate(2.4, -2.4);
    ctx.rotate(-0.86);
    poly(ctx, [[-2.8, -5.4], [2.8, -5.4], [2.8, 4.6], [-2.8, 4.6]], INK);
    poly(ctx, [[-1.9, -4.5], [1.9, -4.5], [1.9, 3.7], [-1.9, 3.7]], '#8b93a6');
    poly(ctx, [[-1.9, -4.5], [-0.3, -4.5], [-0.3, 3.7], [-1.9, 3.7]], '#cdd5e2');
    ctx.restore();
    alert(ctx, 5.8, 4.4);
  },
  storageFull: (ctx) => {
    for (const [x, y, tone] of [[-3, -3.4, '#d8503f'], [0.4, -5, '#e8a13c'], [3.4, -3.2, '#8fae4c']] as const) {
      dab(ctx, x, y, 2.6, 2.5, 0, INK);
      dab(ctx, x - 0.2, y - 0.2, 1.9, 1.8, 0, tone);
    }
    poly(ctx, [[-6.4, -2.6], [6.4, -2.6], [5.6, 6.4], [-5.6, 6.4]], INK);
    poly(ctx, [[-5.4, -1.7], [5.4, -1.7], [4.8, 5.5], [-4.8, 5.5]], '#c08a55');
    for (const y of [0.7, 3.1]) line(ctx, [[-5, y], [5, y]], '#7d5236', 0.8);
    alert(ctx, 5.6, -4.6);
  },
  raided: (ctx) => {
    dab(ctx, 0, 2.4, 4.4, 3.7, 0, ALERT);
    for (const [x, y] of [[-5.2, -1.1], [-2.1, -4.3], [2.1, -4.3], [5.2, -1.1]] as const) dab(ctx, x, y, 1.75, 2.2, x * 0.05, ALERT);
  },
  decay: (ctx) => {
    // Haus mit durchgehendem Riss.
    poly(ctx, [[-7, -0.4], [0, -7], [7, -0.4], [5.4, -0.4], [5.4, 6.4], [-5.4, 6.4], [-5.4, -0.4]], INK);
    poly(ctx, [[-4.5, -0.6], [4.5, -0.6], [4.5, 5.5], [-4.5, 5.5]], '#e8cfa2');
    poly(ctx, [[-5.4, -0.9], [0, -5.8], [5.4, -0.9]], '#c9573f');
    line(ctx, [[0.6, -5], [-1, -2.2], [1.4, 0.2], [-0.8, 2.6], [0.8, 5.4]], INK, 1.7);
    alert(ctx, 5.8, 4.4);
  },
  theft: (ctx) => {
    // Augenbinde über einem Geldsack.
    dab(ctx, 0, 2.4, 5.6, 4.6, 0, INK);
    dab(ctx, 0, 2.3, 4.7, 3.7, 0, '#c9944a');
    dab(ctx, 0, 2.6, 2, 2, 0, '#ffd75e');
    dab(ctx, 0, -3.6, 6.6, 2.9, 0, '#2c2430');
    for (const x of [-2.6, 2.6]) dab(ctx, x, -3.5, 1.4, 1.1, 0, '#fff8e6');
  },
  fell: (ctx) => {
    // Axt, die Schneide nach rechts oben.
    line(ctx, [[-5, 6.4], [2.6, -4.4]], INK, 3.4);
    line(ctx, [[-5, 6.4], [2.6, -4.4]], '#b57d4e', 1.9);
    poly(ctx, [[-1.2, -5.6], [2.2, -7.6], [7.4, -7.2], [8, -1], [5.4, 1], [2.6, -1.2]], INK);
    poly(ctx, [[0.2, -5.4], [2.6, -6.6], [6.4, -6.2], [6.9, -1.4], [5.4, -0.3], [3, -2.4]], '#9aa4b6');
    line(ctx, [[6.4, -6.1], [6.9, -1.4], [5.5, -0.4]], '#eef3f9', 1.3);
  },
  quarry: (ctx) => {
    // Spitzhacke über einem Stein.
    line(ctx, [[-5.6, 4.6], [2.4, -5]], INK, 3.2);
    line(ctx, [[-5.6, 4.6], [2.4, -5]], '#b57d4e', 1.8);
    line(ctx, [[-4.4, -6.4], [2, -5.4], [6.6, -0.4]], INK, 3.8);
    line(ctx, [[-4, -6.2], [2, -5.2], [6.3, -0.8]], '#aeb8c8', 2);
    poly(ctx, [[-0.6, 6.8], [1, 2.6], [5, 1.8], [7.8, 6.8]], INK);
    poly(ctx, [[0.8, 6], [1.8, 3.4], [4.6, 2.8], [6.4, 6]], '#b9b3c0');
  },
  gold: (ctx) => {
    ctx.save();
    ctx.scale(1.2, 1.2);
    icon(ctx, 'coin');
    ctx.restore();
    alert(ctx, 5.6, 3.8);
  },
};

/** Pergamentschild mit Spitze nach unten, der Ankerpunkt ist die Spitze. */
export function paintStatus(kind: StatusKind): Surface {
  const s = createSurface(36, 42, 18, 39, 5);
  const { ctx } = s;
  const shape = (grow: number): void => {
    const w = 12.6 + grow;
    ctx.beginPath();
    ctx.moveTo(0, -1 + grow * 1.5);
    ctx.lineTo(-4.4 - grow * 0.4, -8.6 + grow);
    ctx.lineTo(-w + 5, -8.6 + grow);
    ctx.quadraticCurveTo(-w, -8.6 + grow, -w, -13.6);
    ctx.lineTo(-w, -28.8);
    ctx.quadraticCurveTo(-w, -33.8 - grow, -w + 5, -33.8 - grow);
    ctx.lineTo(w - 5, -33.8 - grow);
    ctx.quadraticCurveTo(w, -33.8 - grow, w, -28.8);
    ctx.lineTo(w, -13.6);
    ctx.quadraticCurveTo(w, -8.6 + grow, w - 5, -8.6 + grow);
    ctx.lineTo(4.4 + grow * 0.4, -8.6 + grow);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(0.6, 1.2);
  shape(2);
  ctx.fillStyle = 'rgba(30,18,34,0.3)';
  ctx.fill();
  ctx.restore();
  shape(1.7);
  ctx.fillStyle = ALARMING.has(kind) ? '#8e2c22' : '#5d3b2a';
  ctx.fill();
  shape(0.5);
  ctx.fillStyle = ALARMING.has(kind) ? '#e5836c' : kind === 'paused' ? '#aeb6c6' : '#e2b45a';
  ctx.fill();
  const paper = ctx.createLinearGradient(0, -34, 0, -6);
  paper.addColorStop(0, '#fffaf0');
  paper.addColorStop(1, '#f0e1c0');
  shape(-0.8);
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.save();
  ctx.translate(0, -21.2);
  STATUS[kind](ctx);
  ctx.restore();
  return s;
}

/** Weiß gemalt, die Engine färbt nach Zustand ein. */
export function paintMarker(kind: MarkerKind): Surface {
  if (kind === 'door') {
    const s = createSurface(44, 34, 22, 20, 5);
    const { ctx } = s;
    ctx.save();
    ctx.scale(1, 0.56);
    for (const [r, color] of [[14, 'rgba(48,28,24,0.5)'], [12.6, '#ffffff']] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = r > 13 ? 5 : 2.4;
      ctx.setLineDash(r > 13 ? [] : [7, 4.2]);
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    // Kleiner Türbogen in der Mitte.
    const arch = (g: number): void => {
      ctx.beginPath();
      ctx.moveTo(-4 - g, 3 + g);
      ctx.lineTo(-4 - g, -6);
      ctx.bezierCurveTo(-4 - g, -13 - g, 4 + g, -13 - g, 4 + g, -6);
      ctx.lineTo(4 + g, 3 + g);
      ctx.closePath();
    };
    ctx.setLineDash([]);
    arch(1.3);
    ctx.fillStyle = 'rgba(48,28,24,0.75)';
    ctx.fill();
    arch(0);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    dab(ctx, 2, -2.6, 0.9, 0.9, 0, 'rgba(48,28,24,0.75)');
    return s;
  }
  const s = createSurface(70, 38, 35, 19, 4);
  const { ctx } = s;
  const w = 30.4;
  const h = 15.2;
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.arcTo(0, -h, w / 2, -h / 2, 4);
  ctx.arcTo(w, 0, w / 2, h / 2, 2.4);
  ctx.arcTo(0, h, -w / 2, h / 2, 4);
  ctx.arcTo(-w, 0, -w / 2, -h / 2, 2.4);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  return s;
}

export function paintParticle(kind: ParticleKind): Surface {
  const s = createSurface(14, 14, 7, 7, 5);
  const { ctx } = s;
  if (kind === 'crumbs') {
    for (const [x, y, r, color] of [[-2.8, 0.6, 1.3, '#7a4e34'], [0.4, -1.8, 1.5, '#d8a25a'], [2.9, 1, 1.1, '#8fae4c']] as const) {
      dab(ctx, x + 0.2, y + 0.3, r * 1.2, r, 0.4, '#3a2430');
      dab(ctx, x, y, r, r * 0.8, 0.4, color);
    }
    return s;
  }
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 6.5);
  glow.addColorStop(0, 'rgba(255,240,180,0.9)');
  glow.addColorStop(0.4, 'rgba(255,200,100,0.35)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-7, -7, 14, 14);
  const point = (a: number, r: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];
  poly(ctx, Array.from({ length: 8 }, (_, i) => point((i / 8) * Math.PI * 2, i % 2 ? 1.1 : 4.2)), '#fff6cf');
  return s;
}
