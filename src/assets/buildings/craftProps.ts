/** Bauteile für Markt, Mine und Schmiede: Waage, Fels, Stollen, Lore, Esse und Amboss. */
import type { Brush } from '../kit/brush';
import { emit } from '../kit/brush';
import { css, jitter, lit, mix } from '../kit/color';
import type { Shape, Vec3 } from '../kit/iso3d';
import { isTurned, lightOf, onSurface, paintSurface, project, readable } from '../kit/iso3d';
import { contactShadow } from '../kit/props';
import { leftWall, revolve } from '../kit/shapes';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';

const PLAIN = { style: 'plain', rows: 1, columns: 1 } as const;

/** Große Waage als Zeichen des Handels, (px, py) ist ihr Fuß. `load` sind die Farben in beiden Schalen. */
export function greatScales(b: Brush, px: number, py: number, s: number, load: readonly [string, string], metal = '#f0b93c'): void {
  const { ctx } = b;
  readable(ctx, px, () => {
    const dark = css(mix(metal, '#3a1c18', 0.62));
    const bright = css(mix(metal, '#fff6cf', 0.55));
    for (const [w, color] of [[5, dark], [3.2, metal], [1, bright]] as const) line(ctx, [[px - (w < 2 ? 0.7 * s : 0), py], [px - (w < 2 ? 0.7 * s : 0), py - 31 * s]], color, w * s);
    dab(ctx, px, py, 7 * s, 2.8 * s, 0, dark);
    dab(ctx, px, py - 0.8 * s, 6 * s, 2.2 * s, 0, metal);
    const ends = [[px - 19 * s, py - 26 * s], [px + 19 * s, py - 29 * s]] as const;
    for (const [w, color, up] of [[4.4, dark, 0], [2.8, metal, 0], [0.9, bright, 0.8]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w * s;
      ctx.beginPath();
      ctx.moveTo(ends[0][0], ends[0][1] - up * s);
      ctx.quadraticCurveTo(px, py - (36 + up) * s, ends[1][0], ends[1][1] - up * s);
      ctx.stroke();
    }
    dab(ctx, px, py - 34 * s, 3.4 * s, 3.4 * s, 0, dark);
    dab(ctx, px - 0.4 * s, py - 34.4 * s, 2.5 * s, 2.5 * s, 0, bright);
    ends.forEach(([ex, ey], i) => {
      const pan = ey + 16 * s;
      for (const o of [-8, 0, 8]) line(ctx, [[ex, ey], [ex + o * s, pan]], dark, 0.7 * s);
      for (let k = 0; k < 9; k += 1) {
        const x = ex + ((k % 5) - 2) * 2.5 * s;
        const y = pan - (k > 4 ? 3.2 : 0.8) * s;
        dab(ctx, x, y, 2.3 * s, 2 * s, 0, css(mix(load[i] ?? metal, '#2b1730', 0.45)));
        dab(ctx, x - 0.3 * s, y - 0.4 * s, 1.8 * s, 1.5 * s, 0, css(jitter(load[i] ?? metal, 0.1, b.rng)));
        dab(ctx, x - 0.8 * s, y - 0.9 * s, 0.6 * s, 0.4 * s, 0, 'rgba(255,255,240,0.75)');
      }
      ctx.beginPath();
      ctx.moveTo(ex - 9.4 * s, pan);
      ctx.quadraticCurveTo(ex, pan + 11 * s, ex + 9.4 * s, pan);
      ctx.closePath();
      const bowl = ctx.createLinearGradient(ex - 9 * s, 0, ex + 9 * s, 0);
      bowl.addColorStop(0, bright);
      bowl.addColorStop(0.5, metal);
      bowl.addColorStop(1, dark);
      ctx.fillStyle = bowl;
      ctx.fill();
      line(ctx, [[ex - 9.6 * s, pan], [ex + 9.6 * s, pan]], bright, 1.2 * s);
    });
  });
  b.emitters.push({ kind: 'glint', x: px, y: py - 34 * s, size: 9 * s });
}

/** Zerklüfteter Fels aus unregelmäßigen Dreiecksflächen, jede mit eigener Helligkeit. */
export function crag(b: Brush, x: number, y: number, r: number, h: number, color: string): void {
  contactShadow(b, x, y, r);
  const { ctx } = b;
  const rows = Math.max(4, Math.round(h / 11));
  const columns = Math.max(7, Math.round(r * 15));
  const profile = (v: number): number => r * Math.min(1, (1 - v ** 2.3) * 0.94 + 0.08);
  const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i): Vec3 => {
    const inner = j > 0 && j < rows;
    const v = Math.min(1, (j + (inner ? (b.rng() - 0.5) * 0.7 : 0)) / rows);
    const a = Math.PI * (0.8 - ((i + (j % 2) * 0.5 + (b.rng() - 0.5) * 0.5) / columns) * 1.14);
    const k = j < rows ? profile(v) * (0.9 + b.rng() * 0.2) : r * 0.05;
    return [x + Math.cos(a) * k, y + Math.sin(a) * k, h * v * (inner ? 0.95 + b.rng() * 0.08 : 1)];
  }));
  const facet = (p: Vec3, q: Vec3, s: Vec3): void => {
    const [ax, ay, az] = [q[0] - p[0], q[1] - p[1], (q[2] - p[2]) / 45];
    const [bx, by, bz] = [s[0] - p[0], s[1] - p[1], (s[2] - p[2]) / 45];
    const n: Vec3 = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    const size = Math.hypot(...n) || 1;
    const out = n[0] * (p[0] - x) + n[1] * (p[1] - y) + n[2] * 0.2 < 0 ? -1 : 1;
    const light = lightOf([(n[0] * out) / size, (n[1] * out) / size, (n[2] * out) / size]);
    const tone = css(lit(jitter(color, 0.07, b.rng), light - 0.04 + b.rng() * 0.08));
    const points = [project(p), project(q), project(s)];
    poly(ctx, points, tone);
    ctx.strokeStyle = tone;
    ctx.lineWidth = 0.9;
    ctx.stroke();
  };
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      const [p, q, s, t] = [grid[j]?.[i], grid[j]?.[i + 1], grid[j + 1]?.[i], grid[j + 1]?.[i + 1]];
      if (!p || !q || !s || !t) continue;
      if (j % 2) { facet(p, q, t); facet(p, t, s); } else { facet(p, q, s); facet(q, t, s); }
      // Einzelne Spalten und sonnige Bruchkanten statt eines gleichmäßigen Netzes.
      if (b.rng() < 0.2) line(ctx, [project(p), project(j % 2 ? t : s)], css(mix(color, '#241a34', 0.62)), 1.1);
      if (b.rng() < 0.3) line(ctx, [project(s), project(t)], 'rgba(255,248,230,0.42)', 0.9);
    }
  }
}

/** Tonnengewölbe entlang y mit Öffnung nach vorn links. */
export function vault(x: number, y0: number, y1: number, w: number, h: number): Shape {
  return (u, v) => [x + Math.cos(v * Math.PI) * w * 0.5, y1 + (y0 - y1) * u, Math.sin(v * Math.PI) ** 0.62 * h];
}

export interface PortalStyle { dark: string; light: string; shape: 'round' | 'gothic' }

/** Stollenmund in der Wandebene: Rahmen, Schwärze und ein warmer Schein aus der Tiefe. */
export function portal(b: Brush, x: number, y: number, w: number, h: number, { dark, light, shape }: PortalStyle): void {
  const wall = leftWall({ x, y, w: 1, d: 0, z: 0, h: 40 });
  onSurface(b.ctx, wall, 0.5, 0, (shine) => {
    const { ctx } = b;
    const mouth = (g: number): void => {
      const half = w / 2 + g;
      const top = h + g;
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.lineTo(-half, -top * 0.5);
      if (shape === 'round') ctx.bezierCurveTo(-half, -top * 1.16, half, -top * 1.16, half, -top * 0.5);
      else { ctx.quadraticCurveTo(-half * 0.86, -top * 0.86, 0, -top); ctx.quadraticCurveTo(half * 0.86, -top * 0.86, half, -top * 0.5); }
      ctx.lineTo(half, 0);
      ctx.closePath();
    };
    mouth(4.6);
    ctx.fillStyle = css(lit(dark, shine - 0.1));
    ctx.fill();
    mouth(3.5);
    ctx.fillStyle = css(lit(light, shine));
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Fugen zwischen den Rahmenteilen.
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * (i / 10);
      line(ctx, [[0, -h * 0.42], [Math.cos(a) * w * 1.4, -h * 0.42 - Math.sin(a) * h * 1.4]], css(mix(dark, '#24161f', 0.3), 0.8), 0.8);
    }
    ctx.restore();
    mouth(0.8);
    ctx.fillStyle = '#24161f';
    ctx.fill();
    mouth(0);
    const deep = ctx.createRadialGradient(w * 0.1, -h * 0.34, 0, 0, -h * 0.3, h * 0.95);
    deep.addColorStop(0, b.lit ? '#d9822e' : '#3a2c3c');
    deep.addColorStop(0.34, b.lit ? '#74381f' : '#2c2030');
    deep.addColorStop(1, '#1b1019');
    ctx.fillStyle = deep;
    ctx.fill();
  });
  emit(b, 'window', [x, y, h * 0.4], w * 1.2);
}

/** Schienen auf Schwellen, die aus dem Stollen nach vorn links laufen. */
export function rails(b: Brush, x: number, y0: number, y1: number): void {
  const ties = Math.max(3, Math.round((y1 - y0) * 9));
  for (let i = 0; i <= ties; i += 1) {
    const y = y0 + ((y1 - y0) * i) / ties;
    const path = [project([x - 0.18, y, 0]), project([x + 0.18, y, 0])];
    line(b.ctx, path, '#4c2f26', 3);
    line(b.ctx, path.map(([px, py]) => [px, py - 0.6] as const), css(jitter('#a8754a', 0.12, b.rng)), 1.7);
  }
  for (const o of [-0.1, 0.1]) {
    const path = [project([x + o, y0, 1.4]), project([x + o, y1, 1.4])];
    line(b.ctx, path, '#4a4c5c', 2);
    line(b.ctx, path.map(([px, py]) => [px - 0.3, py - 0.4] as const), '#cbd3e0', 0.8);
  }
}

/** Erzbrocken, Mitte (px, py). */
export function ore(b: Brush, px: number, py: number, spread: number, count: number, color = '#8791a8'): void {
  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    const x = px + (b.rng() * 2 - 1) * spread * (1 - t * 0.6);
    const y = py + (b.rng() * 2 - 1) * spread * 0.32 - t * spread * 0.62;
    const r = 2.2 + b.rng() * 1.4;
    poly(b.ctx, [[x - r, y + r * 0.4], [x - r * 0.7, y - r * 0.6], [x + r * 0.3, y - r * 0.9], [x + r, y], [x + r * 0.4, y + r * 0.8]], css(mix(color, '#201a34', 0.5)));
    poly(b.ctx, [[x - r * 0.8, y + r * 0.2], [x - r * 0.6, y - r * 0.6], [x + r * 0.2, y - r * 0.8], [x + r * 0.2, y + r * 0.1]], css(jitter(color, 0.14, b.rng)));
    poly(b.ctx, [[x - r * 0.5, y - r * 0.4], [x + r * 0.1, y - r * 0.8], [x, y - r * 0.2]], i % 3 ? '#d8e0ee' : '#e0a878');
  }
}

/** Lore auf Rädern, längs zu den Schienen. */
export function oreCart(b: Brush, x: number, y: number, color: string, band: string, load = '#8791a8'): void {
  contactShadow(b, x, y, 0.2, 0.5);
  const w = 0.26;
  const d = 0.36;
  const wide = (v: number): number => 0.82 + v * 0.26;
  const wheel = (wy: number): void => {
    const [px, py] = project([x + w * 0.44, y + wy, 4]);
    dab(b.ctx, px, py, 3.2, 4, 0.2, '#2f2632');
    dab(b.ctx, px + 0.3, py, 2.2, 3, 0.2, '#8a93a6');
    dab(b.ctx, px + 0.4, py, 0.8, 1.1, 0.2, '#2f2632');
  };
  const right: Shape = (u, v) => [x + (w / 2) * wide(v), y + (d / 2 - d * u) * wide(v), 4 + 12 * v];
  const left: Shape = (u, v) => [x + (w * u - w / 2) * wide(v), y + (d / 2) * wide(v), 4 + 12 * v];
  paintSurface(b.ctx, right, { color, style: 'plank', rows: 1, columns: 5, rng: b.rng, gap: 0.5 });
  paintSurface(b.ctx, left, { color, style: 'plank', rows: 1, columns: 4, rng: b.rng, gap: 0.5 });
  const rim = [left(0, 1), left(1, 1), right(1, 1)].map(project);
  const [hx, hy] = project([x, y, 16]);
  dab(b.ctx, hx, hy, 9, 5, 0, '#33283a');
  ore(b, hx, hy, 8, 15, load);
  for (const v of [0.12, 1]) {
    const path = v === 1 ? rim : [left(0, v), left(1, v), right(1, v)].map(project);
    line(b.ctx, path, css(mix(band, '#22182c', 0.55)), 2.6);
    line(b.ctx, path, band, 1.4);
  }
  wheel(0.1);
  wheel(-0.1);
}

/** Amboss auf einem Holzklotz, (px, py) ist der Boden. `blade` legt ein glühendes Werkstück auf. */
export function anvil(b: Brush, px: number, py: number, s: number, blade = false): void {
  const { ctx } = b;
  dab(b.ground, px + 2 * s, py + 0.8 * s, 9 * s, 3.8 * s, 0, 'rgba(36,24,48,0.45)');
  readable(ctx, px, () => {
    poly(ctx, [[px - 5.6 * s, py - 6.6 * s], [px + 5.6 * s, py - 6.6 * s], [px + 6 * s, py], [px, py + 2.2 * s], [px - 6 * s, py]], '#5a3626');
    poly(ctx, [[px - 5 * s, py - 6.6 * s], [px + 0.6 * s, py - 6.6 * s], [px, py + 1.4 * s], [px - 5.4 * s, py - 0.4 * s]], '#a06f45');
    const body: [number, number][] = [[-12, -15.6], [-7, -16.4], [8, -16.4], [8, -12], [4.4, -11], [3.2, -8.6], [5.4, -6], [-5.4, -6], [-3.2, -8.6], [-4.6, -11.4], [-8.6, -12.6]];
    const at = (k: number, oy = 0): [number, number][] => body.map(([x, y]) => [px + x * s * k, py + (y - oy) * s]);
    poly(ctx, at(1.08), '#2d2a3c');
    const steel = ctx.createLinearGradient(px, py - 17 * s, px, py - 6 * s);
    steel.addColorStop(0, '#aab4c8');
    steel.addColorStop(0.4, '#68708a');
    steel.addColorStop(1, '#434860');
    poly(ctx, at(0.98, 0), steel);
    line(ctx, [[px - 11 * s, py - 15.8 * s], [px + 7.4 * s, py - 16.2 * s]], '#eef3fa', 1.3 * s);
    if (!blade) return;
    line(ctx, [[px - 10 * s, py - 19.4 * s], [px + 9 * s, py - 17.4 * s]], b.lit ? '#a83a14' : '#59607a', 3.4 * s);
    line(ctx, [[px - 9.4 * s, py - 19.6 * s], [px + 8 * s, py - 17.7 * s]], b.lit ? '#ffb23a' : '#9aa5ba', 2 * s);
    if (b.lit) line(ctx, [[px - 8 * s, py - 19.7 * s], [px + 2 * s, py - 18.6 * s]], '#fff6c4', 0.9 * s);
    line(ctx, [[px + 9 * s, py - 17.4 * s], [px + 13 * s, py - 17 * s]], '#6b4630', 2.2 * s);
  });
  if (!blade) return;
  const hot = isTurned() ? px + 4 * s : px - 4 * s;
  b.emitters.push({ kind: 'glint', x: hot, y: py - 19 * s, size: 9 * s, color: '#ffd27a' }, { kind: 'window', x: px, y: py - 18 * s, size: 13 * s });
}

/** Glutbett in der Ebene des Bodens, (px, py) ist die Mitte. Außer Betrieb liegt nur Asche darin. */
export function embers(b: Brush, px: number, py: number, rx: number, ry: number, flame: number): void {
  const { ctx } = b;
  dab(ctx, px, py, rx + 1, ry + 0.8, 0, '#2c1a22');
  const fire = ctx.createRadialGradient(px, py, 0, px, py, rx);
  fire.addColorStop(0, b.lit ? '#fff3b0' : '#7d7480');
  fire.addColorStop(0.42, b.lit ? '#ff9d2e' : '#544b5a');
  fire.addColorStop(1, b.lit ? '#a8341a' : '#322a38');
  ctx.fillStyle = fire;
  ctx.beginPath();
  ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < rx * 1.4; i += 1) {
    const a = b.rng() * Math.PI * 2;
    const d = Math.sqrt(b.rng()) * 0.86;
    const [x, y] = [px + Math.cos(a) * d * rx, py + Math.sin(a) * d * ry];
    dab(ctx, x, y, 1.7, 1.2, a, b.lit ? (i % 3 ? '#4a1f1c' : '#ffd766') : (i % 3 ? '#2a2230' : '#8a828c'));
  }
  if (flame > 0) b.emitters.push({ kind: 'torch', x: px, y: py, size: flame });
  b.emitters.push({ kind: 'window', x: px, y: py - 2, size: rx * 2.6 });
}

/** Runde Esse aus Ziegeln oder Waben mit offener Glut. */
export function hearth(b: Brush, x: number, y: number, r: number, h: number, color: string, style: 'brick' | 'hex' = 'brick', flame = 8): void {
  contactShadow(b, x, y, r, 0.5);
  paintSurface(b.ctx, revolve(x, y, [[r * 0.96, 0], [r * 0.86, h * 0.6], [r * 1.02, h]]), { color, style, rows: Math.max(2, Math.round(h / 4)), columns: Math.round(r * 40), rng: b.rng, gap: 0.6 });
  paintSurface(b.ctx, revolve(x, y, [[r * 1.06, h - 2], [r * 1.06, h + 1]]), { ...PLAIN, color: css2hex(mix(color, '#2f2030', 0.35)), rng: b.rng });
  const [px, py] = project([x, y, h + 1]);
  dab(b.ctx, px, py, r * 47, r * 23.6, 0, css(lit(color, 0.8)));
  embers(b, px, py, r * 36, r * 18, flame);
}

/** Farbe als #rrggbb, wie sie der Flächenmaler erwartet. */
export const css2hex = (color: readonly [number, number, number]): string => `#${color.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Käselaib, Brot, Krug und andere Marktware um (px, py). */
export type Ware = 'apple' | 'cheese' | 'jar' | 'cloth' | 'bread' | 'fish' | 'mushroom' | 'amber';
export function ware(ctx: Ctx, px: number, py: number, kind: Ware, tone = '#d8503f'): void {
  const ball = (x: number, y: number, rx: number, ry: number, color: string): void => {
    dab(ctx, x, y, rx + 0.5, ry + 0.5, 0, css(mix(color, '#2b1730', 0.5)));
    dab(ctx, x, y, rx, ry, 0, color);
    dab(ctx, x - rx * 0.35, y - ry * 0.4, rx * 0.32, ry * 0.24, 0, 'rgba(255,255,236,0.75)');
  };
  switch (kind) {
    case 'apple': for (const [x, y] of [[-2.4, 0], [2.4, 0.4], [0, -2.6]] as const) ball(px + x, py + y, 2.1, 2, tone); break;
    case 'cheese':
      ball(px, py, 4.2, 2.8, '#f0bf4a');
      poly(ctx, [[px, py - 0.4], [px + 4.4, py - 1], [px + 3, py + 2.4]], '#fff0b0');
      break;
    case 'jar':
      ball(px, py - 0.6, 2.8, 3.2, tone);
      line(ctx, [[px - 1.8, py - 4], [px + 1.8, py - 4]], '#5a3626', 1.8);
      break;
    case 'cloth':
      for (const [x, c] of [[-2.8, tone], [0.2, '#fff1d8'], [3, '#5c86c0']] as const) { line(ctx, [[px + x, py + 1.6], [px + x + 1.4, py - 4.6]], css(mix(c, '#2b1730', 0.4)), 3.6); line(ctx, [[px + x, py + 1.4], [px + x + 1.3, py - 4.4]], c, 2.5); }
      break;
    case 'bread': ball(px - 1, py, 3.8, 2.1, '#d99a52'); for (const o of [-2.6, -0.6, 1.4]) line(ctx, [[px + o - 0.6, py - 1], [px + o + 0.4, py + 0.6]], '#fff0cc', 0.7); break;
    case 'fish':
      ball(px - 0.6, py, 3.8, 1.8, '#8fb6cc');
      poly(ctx, [[px + 2.6, py], [px + 5.4, py - 2], [px + 5, py + 2]], '#6d94ac');
      break;
    case 'mushroom':
      line(ctx, [[px, py + 2], [px, py - 1]], '#f6e8cc', 2.2);
      ball(px, py - 2, 3.4, 2.2, tone);
      break;
    case 'amber':
      poly(ctx, [[px - 3, py + 1.6], [px - 2.4, py - 3], [px + 0.4, py - 5], [px + 3, py - 1.6], [px + 2, py + 1.8]], '#8a4416');
      poly(ctx, [[px - 2.2, py + 1], [px - 1.8, py - 2.6], [px + 0.2, py - 4], [px + 0.4, py + 1]], '#ffdf80');
      poly(ctx, [[px + 0.4, py + 1], [px + 0.2, py - 4], [px + 2.2, py - 1.4], [px + 1.6, py + 1.2]], '#ef9a24');
      break;
  }
}
