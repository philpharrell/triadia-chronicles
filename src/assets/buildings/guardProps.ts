/** Bauteile für Wehrbauten und Botschaft: Zinnen, Brüstung, Schwerter, Schilde, Zielscheibe und Fahnen der Völker. */
import type { NationId } from '../../core/contracts';
import { NATIONS } from '../../data/nations';
import type { Brush } from '../kit/brush';
import { css, lit, mix } from '../kit/color';
import type { Shape } from '../kit/iso3d';
import { isTurned, paintSurface, project } from '../kit/iso3d';
import { box } from '../kit/props';
import type { Block } from '../kit/shapes';
import { revolve } from '../kit/shapes';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';

export interface SwordLook { blade?: string; hilt?: string; grip?: string; hot?: boolean }

/** Schwert mit dem Knauf bei (x, y), Winkel 0 zeigt nach oben. */
export function sword(ctx: Ctx, x: number, y: number, angle: number, length: number, s: number, { blade = '#c3cddd', hilt = '#f0b93c', grip = '#6b3a2a', hot = false }: SwordLook = {}): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const w = 2.6 * s;
  const from = -8 * s;
  const tip = -length;
  const dark = hot ? '#8a2c12' : css(mix(blade, '#1c1a34', 0.68));
  poly(ctx, [[-w - 0.8, from], [-w * 0.86 - 0.8, tip + 6 * s], [0, tip - 1.4], [w * 0.86 + 0.8, tip + 6 * s], [w + 0.8, from]], dark);
  const shine = hot ? '#fff0b0' : css(mix(blade, '#ffffff', 0.6));
  const sunny = isTurned() ? -1 : 1;
  poly(ctx, [[-w * sunny, from], [-w * 0.86 * sunny, tip + 6 * s], [0, tip], [0, from]], shine);
  poly(ctx, [[0, from], [0, tip], [w * 0.86 * sunny, tip + 6 * s], [w * sunny, from]], hot ? '#ff9a2e' : css(mix(blade, '#3a4260', 0.22)));
  line(ctx, [[0, from], [0, tip + 9 * s]], hot ? '#ffd766' : css(mix(blade, '#3a4260', 0.45)), 0.7 * s);
  line(ctx, [[0, -1 * s], [0, from]], css(mix(grip, '#1c1020', 0.45)), 3.8 * s);
  line(ctx, [[-0.4 * s, -1 * s], [-0.4 * s, from]], grip, 2.2 * s);
  for (const [k, color] of [[4.2, css(mix(hilt, '#3a1c18', 0.6))], [2.6, hilt]] as const) line(ctx, [[-6.6 * s, from + 1.6 * s], [0, from], [6.6 * s, from + 1.6 * s]], color, k * s);
  dab(ctx, 0, 0, 3 * s, 3 * s, 0, css(mix(hilt, '#3a1c18', 0.6)));
  dab(ctx, -0.3 * s, -0.3 * s, 2.2 * s, 2.2 * s, 0, css(mix(hilt, '#fff6cf', 0.3)));
  ctx.restore();
}

/** Wappenschild, Mitte (x, y), halbe Breite rund 8 s. */
export function heater(ctx: Ctx, x: number, y: number, s: number, field: string, trim = '#f0b93c', emblem: 'star' | 'leaf' | 'hex' = 'star'): void {
  const shape = (k: number): void => {
    ctx.beginPath();
    ctx.moveTo(x - 8 * s * k, y - 8 * s * k);
    ctx.quadraticCurveTo(x, y - 10.6 * s * k, x + 8 * s * k, y - 8 * s * k);
    ctx.quadraticCurveTo(x + 8.6 * s * k, y + 5 * s * k, x, y + 11 * s * k);
    ctx.quadraticCurveTo(x - 8.6 * s * k, y + 5 * s * k, x - 8 * s * k, y - 8 * s * k);
    ctx.closePath();
  };
  shape(1.12);
  ctx.fillStyle = css(mix(trim, '#2b1620', 0.68));
  ctx.fill();
  shape(1);
  ctx.fillStyle = trim;
  ctx.fill();
  shape(0.78);
  const sunny = isTurned() ? -1 : 1;
  const face = ctx.createLinearGradient(x - 7 * s * sunny, y - 8 * s, x + 7 * s * sunny, y + 6 * s);
  face.addColorStop(0, css(lit(field, 0.94)));
  face.addColorStop(0.5, css(lit(field, 0.62)));
  face.addColorStop(1, css(lit(field, 0.34)));
  ctx.fillStyle = face;
  ctx.fill();
  if (emblem === 'star') poly(ctx, Array.from({ length: 10 }, (_, i): [number, number] => {
    const r = (i % 2 ? 1.9 : 4.4) * s;
    return [x + Math.sin((i / 5) * Math.PI) * r, y - 0.6 * s - Math.cos((i / 5) * Math.PI) * r];
  }), trim);
  else if (emblem === 'hex') poly(ctx, Array.from({ length: 6 }, (_, i): [number, number] => [x + Math.sin((i / 3) * Math.PI) * 3.8 * s, y - 0.4 * s + Math.cos((i / 3) * Math.PI) * 3.8 * s]), trim);
  else {
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(x, y - 6 * s);
    ctx.bezierCurveTo(x + 5.4 * s, y - 2 * s, x + 3.4 * s, y + 3 * s, x, y + 5.4 * s);
    ctx.bezierCurveTo(x - 3.4 * s, y + 3 * s, x - 5.4 * s, y - 2 * s, x, y - 6 * s);
    ctx.fill();
    line(ctx, [[x, y - 4 * s], [x, y + 6 * s]], css(lit(field, 0.5)), 0.8 * s);
  }
}

/** Zwei gekreuzte Schwerter hinter einem Schild. */
export function crossedArms(ctx: Ctx, x: number, y: number, s: number, field: string, emblem: 'star' | 'leaf' | 'hex' = 'star', look: SwordLook = {}): void {
  for (const side of [-1, 1]) sword(ctx, x - side * 11 * s, y + 13 * s, side * 0.72, 36 * s, 0.9 * s, look);
  heater(ctx, x, y, s, field, look.hilt, emblem);
}

/** Strohscheibe auf einem Dreibein mit steckenden Pfeilen. */
export function archeryTarget(b: Brush, x: number, y: number, s = 1): void {
  const [px, py] = project([x, y, 0]);
  const { ctx } = b;
  dab(ctx, px + 2, py + 0.6, 8 * s, 3 * s, 0, 'rgba(36,24,48,0.4)');
  for (const [from, to] of [[-6, -2], [6, 2], [2, 0]] as const) line(ctx, [[px + from * s, py + (from === 2 ? -2 : 1)], [px + to * s, py - 23 * s]], '#6b4630', 1.8);
  const cy = py - 14 * s;
  dab(ctx, px + 1.2 * s, cy + 0.4, 8.4 * s, 9.4 * s, 0.1, '#7a5426');
  for (const [r, color] of [[8, '#dcb25c'], [6.6, '#fff1d8'], [5, '#cf4a3a'], [3.3, '#fff1d8'], [1.7, '#cf4a3a']] as const) dab(ctx, px, cy, r * s, r * 1.12 * s, 0.1, color);
  for (const [ox, oy] of [[-0.6, 0.6], [3, -4]] as const) {
    line(ctx, [[px + ox * s, cy + oy * s], [px + (ox - 8) * s, cy + (oy + 1.4) * s]], '#5a3626', 1);
    poly(ctx, [[px + (ox - 6.6) * s, cy + (oy + 1.2) * s], [px + (ox - 9.6) * s, cy + (oy - 0.4) * s], [px + (ox - 9) * s, cy + (oy + 3) * s]], b.nation.colors.primary);
  }
}

/** Langes Banner an einem Ausleger in den Farben eines beliebigen Volks, (px, py) ist die Mitte der Stange. */
export function gonfalon(b: Brush, px: number, py: number, w: number, h: number, nation: NationId, light = 0.72): void {
  const { ctx } = b;
  const { primary, secondary } = NATIONS[nation].colors;
  const cloth = (k: number): [number, number][] => [[-w / 2, 0], [w / 2, 0], [w / 2 + 0.6, h * 0.5], [w / 2, h * 0.84], [0, h], [-w / 2, h * 0.84], [-w / 2 + 0.6, h * 0.5]].map(([x = 0, y = 0]) => [px + x * k, py + y * (k < 1 ? 0.95 : 1)]);
  poly(ctx, cloth(1.14), 'rgba(42,24,38,0.7)');
  poly(ctx, cloth(1), css(lit(secondary, light)));
  const fill = ctx.createLinearGradient(px - w / 2, 0, px + w / 2, 0);
  fill.addColorStop(0, css(lit(primary, light + 0.14)));
  fill.addColorStop(0.45, css(lit(primary, light - 0.1)));
  fill.addColorStop(0.7, css(lit(primary, light + 0.06)));
  fill.addColorStop(1, css(lit(primary, light - 0.16)));
  poly(ctx, cloth(0.74), fill);
  const r = w * 0.25;
  dab(ctx, px, py + h * 0.4, r, r, 0, css(lit(secondary, light + 0.12)));
  dab(ctx, px, py + h * 0.4, r * 0.5, r * 0.5, 0, css(lit(primary, light)));
  line(ctx, [[px - w / 2 - 1.8, py], [px + w / 2 + 1.8, py]], '#4a3040', 2.4);
  line(ctx, [[px - w / 2 - 1.4, py - 0.4], [px + w / 2 + 1.4, py - 0.4]], '#e0b060', 1);
}

/** Die drei Völker in fester Reihenfolge: Eine Botschaft zeigt alle Farben. */
export const ALL_NATIONS: readonly NationId[] = ['azurier', 'sylvaris', 'khitari'];

/** Zinnenkranz auf einem Rundbau, getrennt in hintere und vordere Hälfte. */
export function roundCrown(b: Brush, x: number, y: number, r: number, z: number, h: number, count: number, color: string, back: boolean): void {
  const teeth = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + 0.13;
    return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, depth: Math.cos(a) + Math.sin(a) };
  }).filter(({ depth }) => depth < 0 === back).sort((p, q) => p.depth - q.depth);
  for (const tooth of teeth) box(b, { x: tooth.x, y: tooth.y, w: 0.12, d: 0.12, z, h }, color, 'brick', 2, 1);
}

/** Zinnen entlang der Kanten eines Vierecks, hintere oder vordere Seiten. */
export function squareCrown(b: Brush, at: Block, count: number, h: number, color: string, back: boolean): void {
  const z = at.z + at.h;
  const teeth: [number, number][] = [];
  for (let i = 0; i < count; i += 1) {
    const t = -0.5 + i / (count - 1);
    const s = back ? -0.5 : 0.5;
    teeth.push([at.x + t * at.w, at.y + s * at.d], [at.x + s * at.w, at.y + t * at.d]);
  }
  teeth.sort((p, q) => p[0] + p[1] - q[0] - q[1]).forEach(([x, y]) => box(b, { x, y, w: 0.12, d: 0.12, z, h }, color, 'brick', 2, 1));
}

/** Sichtbare Innenseite einer runden Brüstung hinter der Plattform. */
export function innerWall(x: number, y: number, r: number, z0: number, z1: number): Shape {
  const full = revolve(x, y, [[r, z0], [r, z1]], true);
  return (u, v) => full(0.25 - 0.5 * u, v);
}

/** Runder Plattformboden aus Dielen. */
export function roundDeck(b: Brush, x: number, y: number, r: number, z: number, color: string): void {
  const [px, py] = project([x, y, z]);
  const { ctx } = b;
  dab(ctx, px, py, r * 45.25, r * 22.6, 0, css(mix(color, '#2f1c26', 0.55)));
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(px, py, r * 44, r * 21.8, 0, 0, Math.PI * 2);
  ctx.clip();
  const boards = Math.round(r * 18);
  for (let i = -boards; i <= boards; i += 1) {
    const a = project([x + (i / boards) * r * 1.4, y - r * 1.4, z]);
    const c = project([x + (i / boards) * r * 1.4, y + r * 1.4, z]);
    const n = project([x + ((i + 0.9) / boards) * r * 1.4, y - r * 1.4, z]);
    const m = project([x + ((i + 0.9) / boards) * r * 1.4, y + r * 1.4, z]);
    poly(ctx, [a, c, m, n], css(lit(color, 0.66 + b.rng() * 0.2)));
  }
  ctx.restore();
}

/** Wandfläche eines Quaders, für Kacheln mit eigener Farbe. */
export const paintPlain = (b: Brush, shape: Shape, color: string, light = 1): void => paintSurface(b.ctx, shape, { color, style: 'plain', rows: 1, columns: 1, rng: b.rng, shade: () => light });
