import type { Rgb } from './color';
import { css, jitter, lit, mix } from './color';
import type { Ctx } from './surface';

/** Punkt im Raum: x, y in Kacheln um die Mitte der Grundfläche, z in Weltpixeln nach oben. */
export type Vec3 = readonly [number, number, number];
/** Fläche im Raum. u läuft waagerecht 0..1, v von unten (0) nach oben (1). */
export type Shape = (u: number, v: number) => Vec3;
export type Point = readonly [number, number];

const TILE_METRIC = 45.25;
const HEIGHT_METRIC = 1 / 0.866;
/** Sonne von oben links: Flächen nach +y (links vorn) hell, nach +x (rechts vorn) schattig. */
const LIGHT: Vec3 = [-0.42, 0.55, 0.72];
const VIEW: Vec3 = [0.612, 0.612, 0.5];

export function project([x, y, z]: Vec3): Point {
  return [(x - y) * 32, (x + y) * 16 - z];
}

/** Gerade entsteht ein nach rechts gedrehtes Bild: Die Zeichenfläche ist gespiegelt, die Sonne aber nicht. */
let turned = false;
export const isTurned = (): boolean => turned;

/** Malt das Gebäude mit dem Eingang vorne rechts. Der Maler merkt davon nichts, Licht und Zeichen bleiben richtig herum. */
export function paintTurned(ctxs: readonly Ctx[], draw: () => void): void {
  for (const ctx of ctxs) ctx.scale(-1, 1);
  turned = true;
  try {
    draw();
  } finally {
    turned = false;
  }
}

/** Zeichnet etwas, das nicht spiegelverkehrt sein darf, rund um die senkrechte Achse bei `x`. */
export function readable(ctx: Ctx, x: number, draw: () => void): void {
  if (!turned) {
    draw();
    return;
  }
  ctx.save();
  ctx.transform(-1, 0, 0, 1, 2 * x, 0);
  draw();
  ctx.restore();
}

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function normalAt(shape: Shape, u: number, v: number): Vec3 {
  const e = 0.004;
  const a = shape(Math.max(0, u - e), v);
  const b = shape(Math.min(1, u + e), v);
  const c = shape(u, Math.max(0, v - e));
  const d = shape(u, Math.min(1, v + e));
  const p: Vec3 = [(b[0] - a[0]) * TILE_METRIC, (b[1] - a[1]) * TILE_METRIC, (b[2] - a[2]) * HEIGHT_METRIC];
  const q: Vec3 = [(d[0] - c[0]) * TILE_METRIC, (d[1] - c[1]) * TILE_METRIC, (d[2] - c[2]) * HEIGHT_METRIC];
  // u läuft von links nach rechts, v nach oben: q × p zeigt nach außen.
  const n: Vec3 = [q[1] * p[2] - q[2] * p[1], q[2] * p[0] - q[0] * p[2], q[0] * p[1] - q[1] * p[0]];
  const length = Math.hypot(...n) || 1;
  return [n[0] / length, n[1] / length, n[2] / length];
}

/** Helligkeit 0..1 einer Flächenrichtung. */
export function lightOf([x, y, z]: Vec3): number {
  const normal: Vec3 = turned ? [y, x, z] : [x, y, z];
  return 0.3 + 0.6 * Math.max(0, dot(normal, LIGHT)) + 0.05 * Math.max(0, normal[2]);
}

export type TileStyle = 'plain' | 'scallop' | 'shingle' | 'brick' | 'plank' | 'log' | 'hex' | 'thatch';

/** Einzelne Kachel einer gemalten Fläche, wie sie der Verfall braucht. `shown` ist die beleuchtete Farbe in der Mitte. */
export interface Tile { center: Point; points: readonly Point[]; color: Rgb; shown: Rgb; roof: boolean }
const ROOFS = new Set<TileStyle>(['scallop', 'shingle', 'thatch', 'hex']);
let journal: Tile[] | null = null;

/** Merkt sich alle Kacheln, die `draw` malt. */
export function recordTiles<T>(draw: () => T): { result: T; tiles: readonly Tile[] } {
  const tiles: Tile[] = [];
  journal = tiles;
  try {
    return { result: draw(), tiles };
  } finally {
    journal = null;
  }
}

export interface SurfaceOptions {
  color: string | Rgb;
  style: TileStyle;
  rows: number;
  columns: number;
  rng: () => number;
  jitter?: number;
  /** Fugen- oder Kantenstärke in Weltpixeln. */
  gap?: number;
  /** Zusätzlicher Helligkeitsfaktor, etwa Schatten unter dem Dachüberstand. */
  shade?: (u: number, v: number) => number;
  /** Zweite Farbe, die in einzelnen Kacheln auftaucht. */
  accent?: { color: string | Rgb; chance: number };
}

function tilePath(ctx: Ctx, shape: Shape, u0: number, v0: number, u1: number, v1: number, style: TileStyle): readonly Point[] {
  const at = (u: number, v: number): Point => project(shape(Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))));
  const du = u1 - u0;
  const dv = v1 - v0;
  let points: Point[];
  if (style === 'hex') {
    points = [
      at(u0 + du * 0.5, v0 - dv * 0.3), at(u1, v0 + dv * 0.05), at(u1, v0 + dv * 0.72),
      at(u0 + du * 0.5, v1 + dv * 0.06), at(u0, v0 + dv * 0.72), at(u0, v0 + dv * 0.05),
    ];
  } else if (style === 'scallop') {
    points = [at(u0, v1), at(u0, v0 + dv * 0.25), at(u0 + du * 0.14, v0 - dv * 0.06), at(u0 + du * 0.5, v0 - dv * 0.3),
      at(u1 - du * 0.14, v0 - dv * 0.06), at(u1, v0 + dv * 0.25), at(u1, v1)];
  } else {
    points = [at(u0, v1), at(u0, v0), at(u0 + du * 0.5, v0), at(u1, v0), at(u1, v1), at(u0 + du * 0.5, v1)];
  }
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  return points;
}

/** Malt eine beliebige gebogene Fläche aus einzeln beleuchteten Ziegeln, Brettern, Steinen oder Waben. */
export function paintSurface(ctx: Ctx, shape: Shape, options: SurfaceOptions): void {
  const { color, style, rows, columns, rng, gap = 0.5, accent } = options;
  const wobble = options.jitter ?? 0.09;
  const shade = options.shade ?? (() => 1);
  const staggered = style === 'scallop' || style === 'shingle' || style === 'brick' || style === 'hex';
  // Grundanstrich mit weichem Verlauf, damit durch Fugen nie der Hintergrund scheint.
  const steps = style === 'plain' ? 26 : 14;
  for (let i = 0; i < steps; i += 1) {
    const u0 = i / steps;
    const u1 = (i + 1) / steps;
    const n = normalAt(shape, u0 + 0.5 / steps, 0.5);
    if (dot(n, VIEW) < -0.02) continue;
    const [x0, y0] = project(shape(u0 + 0.5 / steps, 0));
    const [x1, y1] = project(shape(u0 + 0.5 / steps, 1));
    const fill = Math.hypot(x1 - x0, y1 - y0) > 0.5 ? ctx.createLinearGradient(x0, y0, x1, y1) : null;
    const tone = (v: number): string =>
      css(lit(mix(color, '#3a2436', style === 'plain' ? 0 : 0.28), lightOf(normalAt(shape, u0 + 0.5 / steps, v)) * shade(u0, v)));
    for (const v of [0.02, 0.3, 0.6, 0.98]) fill?.addColorStop(v, tone(v));
    ctx.fillStyle = fill ?? tone(0.5);
    ctx.beginPath();
    const slices = 8;
    for (let k = 0; k <= slices; k += 1) ctx.lineTo(...project(shape(Math.max(0, u0 - 0.004), k / slices)));
    for (let k = slices; k >= 0; k -= 1) ctx.lineTo(...project(shape(Math.min(1, u1 + 0.004), k / slices)));
    ctx.closePath();
    ctx.fill();
  }
  if (style === 'plain') return;
  for (let row = 0; row < rows; row += 1) {
    const v0 = row / rows;
    const v1 = (row + 1) / rows;
    const shift = staggered && row % 2 ? 0.5 : 0;
    for (let column = -1; column < columns; column += 1) {
      const u0 = Math.max(0, (column + shift) / columns);
      const u1 = Math.min(1, (column + 1 + shift) / columns);
      if (u1 - u0 < 0.0005) continue;
      const mu = (u0 + u1) / 2;
      const normal = normalAt(shape, mu, (v0 + v1) / 2);
      if (dot(normal, VIEW) < 0.02) continue;
      const light = lightOf(normal) * shade(mu, (v0 + v1) / 2);
      const base = jitter(accent && rng() < accent.chance ? accent.color : color, wobble, rng);
      const [, yLow] = project(shape(mu, v0));
      const [, yHigh] = project(shape(mu, v1));
      const points = tilePath(ctx, shape, u0, v0, u1, v1, style);
      journal?.push({ center: project(shape(mu, (v0 + v1) / 2)), points, color: base, shown: lit(base, light), roof: ROOFS.has(style) });
      if (Math.abs(yHigh - yLow) > 0.6) {
        const fill = ctx.createLinearGradient(0, yHigh, 0, yLow);
        const lift = style === 'hex' || style === 'log' ? 0.16 : 0.08;
        fill.addColorStop(0, css(lit(base, light - lift)));
        fill.addColorStop(style === 'log' ? 0.45 : 0.75, css(lit(base, light + lift)));
        fill.addColorStop(1, css(lit(base, light - lift * 0.4)));
        ctx.fillStyle = fill;
      } else ctx.fillStyle = css(lit(base, light));
      ctx.fill();
      if (gap > 0) {
        ctx.strokeStyle = css(lit(mix(base, '#2c1b30', 0.62), light * 0.9), 0.6);
        ctx.lineWidth = gap;
        ctx.stroke();
      }
    }
  }
}

/** Zeichnet in der Ebene der Fläche: Ursprung am Punkt (u, v), x nach rechts, y nach unten, Einheit Weltpixel. */
export function onSurface(ctx: Ctx, shape: Shape, u: number, v: number, draw: (light: number) => void): void {
  const e = 0.01;
  const a = shape(u - e, v);
  const b = shape(u + e, v);
  const c = shape(u, v - e);
  const d = shape(u, v + e);
  const metric = (p: Vec3, q: Vec3): number =>
    Math.hypot((q[0] - p[0]) * TILE_METRIC, (q[1] - p[1]) * TILE_METRIC, (q[2] - p[2]) * HEIGHT_METRIC) || 1;
  const [ax, ay] = project(a);
  const [bx, by] = project(b);
  const [cx, cy] = project(c);
  const [dx, dy] = project(d);
  const du = metric(a, b);
  const dv = metric(c, d);
  const [x, y] = project(shape(u, v));
  const flip = bx < ax !== turned ? -1 : 1;
  ctx.save();
  ctx.transform(((bx - ax) / du) * flip, ((by - ay) / du) * flip, (cx - dx) / dv, (cy - dy) / dv, x, y);
  draw(lightOf(normalAt(shape, u, v)));
  ctx.restore();
}
