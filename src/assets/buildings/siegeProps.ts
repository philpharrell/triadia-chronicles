/** Kriegsgerät der Belagerungswerkstatt: Räder, Katapult und Kanone aus Balken im Raum. */
import type { Brush } from '../kit/brush';
import { css, lit, mix } from '../kit/color';
import type { Point } from '../kit/iso3d';
import { project } from '../kit/iso3d';
import { dab, line, poly } from '../kit/surface';

const WOOD = '#b07a49';
const DARK = '#4a2d26';

function strut(b: Brush, from: readonly [number, number, number], to: readonly [number, number, number], width: number, color = WOOD): void {
  const path = [project(from), project(to)] as const;
  line(b.ctx, path, DARK, width + 1.4);
  line(b.ctx, path.map(([x, y]) => [x - 0.4, y - 0.4] as const), css(lit(color, 0.7)), width);
}

/** Speichenrad in der Wandebene links (y fest) oder rechts (x fest), (x, y, z) ist die Nabe. */
export function spokeWheel(b: Brush, x: number, y: number, z: number, r: number, side: 'left' | 'right' = 'right', color = WOOD): void {
  const at = (a: number, k: number): Point => {
    const along = (Math.cos(a) * k) / 42;
    return project(side === 'left' ? [x + along, y, z + Math.sin(a) * k] : [x, y + along, z + Math.sin(a) * k]);
  };
  const ring = (k: number): Point[] => Array.from({ length: 26 }, (_, i) => at((i / 26) * Math.PI * 2, k));
  const light = side === 'left' ? 0.78 : 0.56;
  const [cx, cy] = project([x, y, z]);
  const deep = side === 'left' ? [1.8, -0.9] as const : [-1.8, -0.9] as const;
  poly(b.ctx, ring(r + 0.9).map(([px, py]) => [px + deep[0], py + deep[1]] as const), DARK);
  poly(b.ctx, ring(r + 0.9), DARK);
  poly(b.ctx, ring(r), css(lit(color, light)));
  poly(b.ctx, ring(r * 0.72), css(mix(color, '#1c1430', 0.74)));
  for (let i = 0; i < 4; i += 1) line(b.ctx, [at((i / 4) * Math.PI + 0.2, r * 0.8), at((i / 4) * Math.PI + 0.2 + Math.PI, r * 0.8)], css(lit(color, light + 0.1)), r * 0.17);
  dab(b.ctx, cx, cy, r * 0.27, r * 0.3, 0, '#7a531c');
  dab(b.ctx, cx - 0.2, cy - 0.3, r * 0.17, r * 0.2, 0, '#f3cf6a');
}

/** Halbfertiges Katapult: Rahmen, Bock und Wurfarm stehen, das vordere Rad fehlt noch und lehnt daneben. */
export function halfCatapult(b: Brush, x: number, y: number, s: number): void {
  const [gx, gy] = project([x, y, 0]);
  dab(b.ground, gx + 3, gy + 2, 36 * s, 16 * s, 0, 'rgba(36,24,48,0.42)');
  const w = 0.3 * s;
  const d = 0.62 * s;
  const z = 11 * s;
  spokeWheel(b, x - w - 0.06, y - d * 0.66, 9 * s, 9 * s);
  spokeWheel(b, x - w - 0.06, y + d * 0.66, 9 * s, 9 * s);
  strut(b, [x - w, y - d, z], [x - w, y + d, z], 4.6 * s);
  for (const k of [-0.9, 0.15, 0.9]) strut(b, [x - w, y + d * k, z], [x + w, y + d * k, z], 4 * s, '#9a6a3e');
  // Seilwinde am hinteren Ende.
  strut(b, [x - w, y + d * 0.62, z + 3 * s], [x + w, y + d * 0.62, z + 3 * s], 6 * s, '#d9c08c');
  // Bock, hinterer Pfosten zuerst.
  const post = (px: number): void => {
    strut(b, [px, y - d * 0.62, z], [px, y - d * 0.1, z + 30 * s], 3.6 * s);
    strut(b, [px, y + d * 0.36, z], [px, y - d * 0.1, z + 30 * s], 3.6 * s);
  };
  post(x - w);
  // Wurfarm mit Löffel, nach oben gespannt.
  const foot = [x, y + d * 0.1, z + 3 * s] as const;
  const tip = [x, y + d * 0.92, z + 47 * s] as const;
  strut(b, foot, tip, 5 * s, '#c89058');
  const [tx, ty] = project(tip);
  dab(b.ctx, tx, ty, 9 * s, 6.4 * s, -0.5, DARK);
  dab(b.ctx, tx - 0.4, ty - 0.6, 7.8 * s, 5.2 * s, -0.5, css(lit('#c89058', 0.76)));
  dab(b.ctx, tx, ty - 0.4, 5.6 * s, 3.3 * s, -0.5, '#6d4430');
  dab(b.ctx, tx, ty - 3.4 * s, 5 * s, 4.8 * s, 0, '#4a4350');
  dab(b.ctx, tx - 0.4 * s, ty - 3.8 * s, 4.2 * s, 4 * s, 0, '#a79f8c');
  dab(b.ctx, tx - 1.6 * s, ty - 5.2 * s, 1.6 * s, 1.1 * s, 0, '#ece6d6');
  strut(b, [x - w * 1.15, y - d * 0.1, z + 30 * s], [x + w * 1.15, y - d * 0.1, z + 30 * s], 5 * s, '#e2b93b');
  post(x + w);
  strut(b, [x + w, y - d, z], [x + w, y + d, z], 4.6 * s);
  spokeWheel(b, x + w + 0.06, y - d * 0.66, 9 * s, 9 * s);
  // Hier fehlt das Rad, ein Holzklotz stützt den Rahmen.
  const [kx, ky] = project([x + w, y + d * 0.7, 0]);
  poly(b.ctx, [[kx - 5 * s, ky - 9 * s], [kx + 4 * s, ky - 9 * s], [kx + 5 * s, ky + 1], [kx - 6 * s, ky + 1]], DARK);
  poly(b.ctx, [[kx - 4 * s, ky - 8 * s], [kx + 3 * s, ky - 8 * s], [kx + 4 * s, ky], [kx - 5 * s, ky]], css(lit('#a8906a', 0.7)));
}

/** Bronzekanone auf Lafette, die Mündung zeigt nach vorn links. */
export function cannon(b: Brush, x: number, y: number, s: number, bronze = '#c99034'): void {
  const [gx, gy] = project([x, y, 0]);
  const { ctx } = b;
  dab(b.ground, gx, gy + 1, 20 * s, 8 * s, 0, 'rgba(36,24,48,0.42)');
  spokeWheel(b, x - 0.17 * s, y, 8 * s, 8 * s);
  strut(b, [x, y - 0.5 * s, 2], [x, y + 0.14 * s, 10 * s], 5 * s);
  const back = project([x, y - 0.24 * s, 13 * s]);
  const mouth = project([x, y + 0.5 * s, 19 * s]);
  const [dx, dy] = [mouth[0] - back[0], mouth[1] - back[1]];
  const size = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / size, dx / size];
  const tube = (from: number, to: number, r0: number, r1: number, tone: string | CanvasGradient): void => {
    const p = (k: number, r: number): Point => [back[0] + dx * k + nx * r, back[1] + dy * k + ny * r];
    poly(ctx, [p(from, r0), p(to, r1), p(to, -r1), p(from, -r0)], tone);
  };
  const metal = ctx.createLinearGradient(back[0] - nx * 7 * s, back[1] - ny * 7 * s, back[0] + nx * 7 * s, back[1] + ny * 7 * s);
  const [near, far] = ny > 0 ? ['#fff0b4', css(lit(bronze, 0.24))] : [css(lit(bronze, 0.24)), '#fff0b4'];
  metal.addColorStop(0, near);
  metal.addColorStop(0.45, bronze);
  metal.addColorStop(1, far);
  dab(ctx, back[0], back[1], 7.4 * s, 7.4 * s, 0, '#4a2c14');
  tube(0, 1.03, 7.4 * s, 5.9 * s, '#4a2c14');
  dab(ctx, back[0], back[1], 6.4 * s, 6.4 * s, 0, metal);
  tube(0, 1, 6.4 * s, 4.9 * s, metal);
  for (const k of [0.12, 0.5, 0.9]) tube(k, k + 0.1, 7 * s - k * 1.2 * s, 7 * s - k * 1.2 * s, css(lit('#f0c04e', 0.8)));
  dab(ctx, mouth[0], mouth[1], 5.4 * s, 5.9 * s, 0.2, '#6d4420');
  dab(ctx, mouth[0] - 0.4, mouth[1], 4.4 * s, 4.9 * s, 0.2, '#e8bb5a');
  dab(ctx, mouth[0] - 0.6, mouth[1] + 0.2, 3 * s, 3.4 * s, 0.2, '#1f1420');
  spokeWheel(b, x + 0.17 * s, y, 8 * s, 8 * s);
}

/** Pyramide aus Kugeln. */
export function shotPile(b: Brush, x: number, y: number, s: number, color = '#5d6474'): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ground, px + 1, py + 1, 11 * s, 4 * s, 0, 'rgba(36,24,48,0.4)');
  for (const [ox, oy] of [[-6, -2], [0, -1], [6, -2], [-3, -6.4], [3, -6.4], [0, -10.6]] as const) {
    dab(b.ctx, px + ox * s, py + oy * s, 3.7 * s, 3.7 * s, 0, '#241c2e');
    dab(b.ctx, px + ox * s, py + oy * s, 3 * s, 3 * s, 0, color);
    dab(b.ctx, px + (ox - 1) * s, py + (oy - 1.2) * s, 1 * s, 0.8 * s, 0, 'rgba(255,255,255,0.7)');
  }
}
