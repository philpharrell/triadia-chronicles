import type { Brush } from '../kit/brush';
import { honeyJar, meadJug } from '../kit/honey';
import { paintSurface, project } from '../kit/iso3d';
import { barrel, contactShadow } from '../kit/props';
import { facing, revolve } from '../kit/shapes';
import { dab, line } from '../kit/surface';
import { burrow, combWindow, dome, hive, horn, KH, khitariKit as kit, ribs } from './khitariKit';
import { vat } from './khitariProps';

const COPPER = '#c8692e';

/** Kupferner Braukessel auf Chitinfüßen über offenem Feuer, das Rohr führt in die Kuppel. */
function kettle(b: Brush, x: number, y: number): void {
  const [px, py] = project([x, y, 0]);
  contactShadow(b, x, y, 0.4);
  dab(b.ctx, px, py - 2, 13, 5.4, 0, '#3a2420');
  dab(b.ctx, px, py - 4, 9.4, 4.6, 0, b.lit ? '#ff8a2e' : '#5a4a52');
  dab(b.ctx, px, py - 4, 5.4, 2.6, 0, b.lit ? '#ffe08a' : '#77666c');
  b.emitters.push({ kind: 'window', x: px, y: py - 4, size: 26 });
  for (const side of [-1, 1]) horn(b, px + side * 17, py + 3, px + side * 13, py - 14, side * 6, 3);
  const pot = revolve(x, y, [[0.22, 8], [0.38, 14], [0.42, 24], [0.36, 34], [0.2, 42], [0.12, 47], [0.09, 60]], true);
  paintSurface(b.ctx, pot, { color: COPPER, style: 'plain', rows: 1, columns: 1, rng: b.rng });
  // Nietenband und Schauglas mit goldenem Met.
  const band = Array.from({ length: 13 }, (_, i) => project(pot(0.03 + (i / 12) * 0.94, 0.5)));
  line(b.ctx, band, '#7a3a1a', 3.4);
  line(b.ctx, band, '#f0b060', 1.7);
  for (const point of band) dab(b.ctx, point[0], point[1], 1, 1, 0, '#7a3a1a');
  dab(b.ctx, px - 1, py - 18, 7.6, 7.8, 0, '#6d3418');
  dab(b.ctx, px - 1, py - 18, 6.2, 6.4, 0, b.lit ? KH.amber : '#8a6a48');
  dab(b.ctx, px - 3, py - 20.4, 2.4, 1.7, -0.5, b.lit ? '#fff3b8' : '#b8a488');
  dab(b.ctx, px - 10, py - 27, 2.4, 6, 0.4, 'rgba(255,232,196,0.5)');
  b.emitters.push({ kind: 'window', x: px - 1, y: py - 18, size: 22 }, { kind: 'smoke', x: px + 1, y: py - 62, size: 7 });
}

/** Met-Brauerei: Kuppel mit riesigem Metkrug, Kupferkessel, Honigblase und Fässerstapel. */
export function mead(b: Brush): void {
  kit.ground(b);
  const x = -0.28;
  const y = -0.26;
  contactShadow(b, x, y, 0.62);
  const shell = hive(b, x, y, dome(0.6, 0, 46), '#c9863a', 5.8);
  ribs(b, shell, 7, 3.6);
  for (const side of [-1, 0.16, 0.86]) combWindow(b, shell, 0.5 + (facing(side) - facing(0)) * 0.62, 0.34, 4.6);
  const [tx, ty] = project([x, y, 44]);
  dab(b.ctx, tx, ty + 1, 13, 5.6, 0, KH.chitinDark);
  meadJug(b.ctx, tx, ty + 1, 3.1);
  b.emitters.push({ kind: 'bubble', x: tx, y: ty - 34, size: 8, color: '#fff0c0' });
  kettle(b, 0.52, -0.42);
  // Das Rohr trägt den Dampf vom Kessel zur Kuppel.
  const [kx, ky] = project([0.52, -0.42, 60]);
  const [ex, ey] = project([0.02, -0.4, 34]);
  for (const [w, color] of [[5.4, '#6d3418'], [3.4, COPPER], [1, '#f0b888']] as const) {
    b.ctx.strokeStyle = color;
    b.ctx.lineWidth = w;
    b.ctx.beginPath();
    b.ctx.moveTo(kx, ky + 2);
    b.ctx.bezierCurveTo(kx, ky - 13, ex + 8, ey - 26, ex, ey);
    b.ctx.stroke();
  }
  burrow(b, -0.36, 0.42, 0.19, 17);
  vat(b, 0.5, 0.34, 11, '#ffb52e');
  for (const [bx, by, bz] of [[-0.76, 0.5, 0], [-0.58, 0.7, 0], [-0.66, 0.6, 11]] as const) barrel(b, bx, by, bz, 1.2);
  const [jx, jy] = project([0.16, 0.78, 0]);
  dab(b.ground, jx + 2, jy + 1, 13, 4.4, 0, 'rgba(36,20,30,0.36)');
  honeyJar(b.ctx, jx - 6, jy, 1.15);
  honeyJar(b.ctx, jx + 6, jy + 1.6, 0.95);
}
