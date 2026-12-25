import type { Brush } from './brush';
import { css, lit, mix } from './color';
import { project } from './iso3d';
import type { Ctx } from './surface';
import { dab, line, poly } from './surface';

export type SignIcon =
  | 'mug' | 'book' | 'coin' | 'shield' | 'scroll' | 'sword' | 'flask' | 'mask' | 'star' | 'paper'
  | 'pick' | 'paw' | 'scales' | 'mushroom' | 'cake' | 'cigar';

/** Zeichnet ein kleines, klar lesbares Symbol um (0,0), rund 12 Weltpixel groß. */
export function icon(ctx: Ctx, kind: SignIcon): void {
  const ink = '#4a2a22';
  const gold = '#f0b93c';
  switch (kind) {
    case 'mug':
      ctx.strokeStyle = gold; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(3.4, 0.6, 2.3, -1.4, 1.4); ctx.stroke();
      poly(ctx, [[-4, -2.6], [3, -2.6], [2.6, 4.4], [-3.6, 4.4]], '#d9852f');
      for (const x of [-3, -0.6, 1.9]) dab(ctx, x, -3, 1.9, 1.7, 0, '#fff6df');
      break;
    case 'book':
      poly(ctx, [[-5.4, -3.6], [0, -2.2], [0, 4.4], [-5.4, 3]], '#fff7e4');
      poly(ctx, [[5.4, -3.6], [0, -2.2], [0, 4.4], [5.4, 3]], '#e6d5b2');
      line(ctx, [[0, -2.4], [0, 4.6]], ink, 0.9);
      for (const y of [-0.9, 0.9]) { line(ctx, [[-4.2, y - 1], [-1.2, y - 0.2]], ink, 0.6); line(ctx, [[4.2, y - 1], [1.2, y - 0.2]], ink, 0.6); }
      break;
    case 'coin':
      dab(ctx, 0.5, 0.6, 4.8, 4.8, 0, '#94591c');
      dab(ctx, 0, 0, 4.8, 4.8, 0, gold);
      dab(ctx, -0.3, -0.3, 3.4, 3.4, 0, '#ffd97a');
      poly(ctx, [[0, -2.4], [2, 0], [0, 2.4], [-2, 0]], '#c27f24');
      break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(-4.6, -4); ctx.quadraticCurveTo(0, -5.6, 4.6, -4);
      ctx.quadraticCurveTo(4.8, 2.6, 0, 5.4); ctx.quadraticCurveTo(-4.8, 2.6, -4.6, -4);
      ctx.fillStyle = '#4f7fb8'; ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = 1.2; ctx.stroke();
      star(ctx, 0, -0.4, 2.7, gold);
      break;
    case 'scroll':
      poly(ctx, [[-3.4, -4], [3.4, -4], [3.4, 4], [-3.4, 4]], '#fff3d4');
      for (const y of [-4, 4]) { line(ctx, [[-4.4, y], [4.4, y]], '#c98b4b', 2.2); }
      for (const y of [-1.8, 0, 1.8]) line(ctx, [[-2.2, y], [2.2, y]], ink, 0.6);
      dab(ctx, 2, 3, 1.4, 1.4, 0, '#c43f34');
      break;
    case 'sword':
      for (const side of [-1, 1]) {
        line(ctx, [[side * 4, 4.4], [-side * 4, -4.8]], '#5c6474', 2.1);
        line(ctx, [[side * 4, 4.4], [-side * 4, -4.8]], '#e9eef5', 1);
        line(ctx, [[side * 4.4, 1.2], [side * 1.4, 3.8]], gold, 1.4);
      }
      break;
    case 'flask':
      poly(ctx, [[-1.3, -5], [1.3, -5], [1.3, -1.4], [4.6, 4.4], [-4.6, 4.4], [-1.3, -1.4]], '#dff3f5');
      poly(ctx, [[-2.6, 0.9], [2.6, 0.9], [4.4, 4.2], [-4.4, 4.2]], '#58c58c');
      dab(ctx, -0.8, 2.4, 0.9, 0.9, 0, '#c9ffd9');
      line(ctx, [[-2, -5], [2, -5]], ink, 1.2);
      break;
    case 'mask':
      ctx.beginPath(); ctx.ellipse(0, 0, 4.8, 5, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff3dc'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, 4.8, 5, 0, -Math.PI / 2, Math.PI / 2); ctx.fillStyle = '#d6503f'; ctx.fill();
      dab(ctx, -2, -1.3, 0.9, 1.2, 0, ink); dab(ctx, 2, -1.3, 0.9, 1.2, 0, ink);
      ctx.strokeStyle = ink; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(0, 0.9, 2.4, 0.3, Math.PI - 0.3); ctx.stroke();
      break;
    case 'star': star(ctx, 0, 0, 5.4, gold); dab(ctx, 0, 0, 1.5, 1.5, 0, '#fff4c4'); break;
    case 'paper':
      poly(ctx, [[-4.4, -4.4], [4.4, -4.4], [4.4, 4.4], [-4.4, 4.4]], '#fffaf0');
      ctx.fillStyle = ink; ctx.fillRect(-3.4, -3.4, 6.8, 1.3); ctx.fillRect(-3.4, -1, 3, 3.6);
      for (const y of [-0.6, 0.8, 2.2]) line(ctx, [[0.6, y], [3.4, y]], '#8d7664', 0.6);
      break;
    case 'pick':
      line(ctx, [[-3.4, 4.6], [2.4, -3]], '#8a5736', 1.8);
      ctx.strokeStyle = '#6f7889'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-3, -4.4); ctx.quadraticCurveTo(3, -4.6, 5, 1.6); ctx.stroke();
      break;
    case 'paw':
      dab(ctx, 0, 1.8, 3.1, 2.6, 0, ink);
      for (const [x, y] of [[-3.6, -0.8], [-1.4, -3], [1.4, -3], [3.6, -0.8]] as const) dab(ctx, x, y, 1.2, 1.5, 0, ink);
      break;
    case 'scales':
      line(ctx, [[0, -4.8], [0, 4.4]], gold, 1.4); line(ctx, [[-4.4, -3], [4.4, -3]], gold, 1.2);
      for (const x of [-4.2, 4.2]) { line(ctx, [[x, -3], [x, 0.4]], ink, 0.5); dab(ctx, x, 0.8, 2.2, 1.1, 0, gold); }
      break;
    case 'mushroom':
      poly(ctx, [[-1.4, 0], [1.4, 0], [1.9, 4.6], [-1.9, 4.6]], '#fff1d6');
      ctx.beginPath(); ctx.moveTo(-5, 0.8); ctx.bezierCurveTo(-4.8, -6.4, 4.8, -6.4, 5, 0.8); ctx.closePath(); ctx.fillStyle = '#d8503f'; ctx.fill();
      dab(ctx, -2, -1.8, 1, 0.9, 0, '#fff'); dab(ctx, 1.6, -2.6, 1.1, 1, 0, '#fff');
      break;
    case 'cake':
      poly(ctx, [[-4.4, -0.6], [4.4, -0.6], [3.4, 4.6], [-3.4, 4.6]], '#e8b36c');
      dab(ctx, 0, -1, 4.8, 2.5, 0, '#5c3222'); dab(ctx, 0, -2.6, 2.8, 1.7, 0, '#7a452f'); dab(ctx, 0, -4.5, 1.3, 1.3, 0, '#d83f3f');
      break;
    case 'cigar':
      line(ctx, [[-4.6, 2.4], [3.6, -1.8]], '#5a3120', 3.2); line(ctx, [[-4.6, 2.1], [3.6, -2.1]], '#a4683a', 1.8);
      line(ctx, [[-1, 0.6], [0.4, -0.2]], gold, 3.2); dab(ctx, 4.2, -2.2, 1.4, 1.4, 0, '#ff8a3a');
      break;
  }
}

function star(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  const points = Array.from({ length: 10 }, (_, i): [number, number] => {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const radius = i % 2 ? r * 0.45 : r;
    return [x + Math.cos(a) * radius, y + Math.sin(a) * radius];
  });
  poly(ctx, points, color);
}

/** Aushängeschild an einem Pfosten vor dem Gebäude. */
export function signPost(b: Brush, x: number, y: number, kind: SignIcon, s = 1): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(ctx, px + 2, py + 0.6, 4, 1.7, 0, 'rgba(36,24,48,0.4)');
  line(ctx, [[px, py], [px, py - 29 * s]], '#54332a', 2.8);
  line(ctx, [[px - 0.6, py], [px - 0.6, py - 29 * s]], '#b98350', 1.2);
  line(ctx, [[px - 1, py - 28 * s], [px + 15 * s, py - 28 * s]], '#54332a', 2.2);
  const cx = px + 9 * s;
  const cy = py - 17 * s;
  for (const ox of [-4, 4]) line(ctx, [[cx + ox * s, py - 27 * s], [cx + ox * s, cy - 6 * s]], '#4a3a40', 0.7);
  const { primary, secondary } = b.nation.colors;
  dab(ctx, cx + 0.6, cy + 0.8, 8.8 * s, 8.8 * s, 0, css(mix(primary, '#20142c', 0.6)));
  dab(ctx, cx, cy, 8.6 * s, 8.6 * s, 0, css(lit(secondary, 0.62)));
  dab(ctx, cx, cy, 7.4 * s, 7.4 * s, 0, css(mix(primary, '#fff4dc', 0.72)));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  icon(ctx, kind);
  ctx.restore();
}
