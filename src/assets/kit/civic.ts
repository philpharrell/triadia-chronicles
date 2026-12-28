/** Bauteile für Stadtgebäude: Glaskolben, Bücher, Papier, Münzen, Tresor und Wache. */
import type { Brush } from './brush';
import { css, jitter, lit, mix } from './color';
import type { Point, Shape } from './iso3d';
import { onSurface, paintSurface, project, readable } from './iso3d';
import { contactShadow } from './props';
import { leftWall, revolve, rightWall, topFace } from './shapes';
import { icon } from './signs';
import type { SignIcon } from './signs';
import { dab, line, poly } from './surface';

/** Glaskolben mit brodelnder Flüssigkeit, (px, py) ist sein Boden in Weltpixeln. */
export function flask(b: Brush, px: number, py: number, r: number, color: string, neck = 1): void {
  const { ctx } = b;
  readable(ctx, px, () => {
    const cy = py - r;
    const w = r * 0.34;
    poly(ctx, [[px - w - 0.7, cy], [px - w - 0.7, cy - r * (1 + neck)], [px + w + 0.7, cy - r * (1 + neck)], [px + w + 0.7, cy]], '#3f4a5c');
    poly(ctx, [[px - w, cy], [px - w, cy - r * (1 + neck)], [px + w, cy - r * (1 + neck)], [px + w, cy]], '#d3ecef');
    dab(ctx, px, cy, r + 0.8, r + 0.8, 0, '#3f4a5c');
    dab(ctx, px, cy, r, r, 0, '#d9f0f1');
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, cy, r * 0.94, 0, Math.PI * 2);
    ctx.clip();
    const fill = ctx.createRadialGradient(px - r * 0.3, cy, 0, px, cy + r * 0.2, r * 1.1);
    const strong = b.lit ? color : mix(color, '#5a6070', 0.45);
    fill.addColorStop(0, css(mix(strong, '#ffffff', b.lit ? 0.5 : 0.15)));
    fill.addColorStop(0.6, css(strong));
    fill.addColorStop(1, css(mix(strong, '#20143c', 0.42)));
    ctx.fillStyle = fill;
    ctx.fillRect(px - r, cy - r * 0.12, r * 2, r * 1.2);
    dab(ctx, px, cy - r * 0.12, r * 0.96, r * 0.2, 0, css(mix(strong, '#ffffff', 0.42)));
    ctx.restore();
    dab(ctx, px - r * 0.42, cy - r * 0.42, r * 0.22, r * 0.36, 0.6, 'rgba(255,255,255,0.85)');
    line(ctx, [[px - w - 1.2, cy - r * (1 + neck)], [px + w + 1.2, cy - r * (1 + neck)]], '#8a5736', 1.8);
  });
  b.emitters.push({ kind: 'bubble', x: px, y: py - r * (2 + neck), size: r, color });
  b.emitters.push({ kind: 'window', x: px, y: py - r, size: r * 2.4 });
}

/** Holztisch mit zwei Beinen, gibt die Mitte der Platte zurück. */
export function bench(b: Brush, x: number, y: number, w: number, d: number, h: number, color = '#b07a49'): Point {
  contactShadow(b, x, y, Math.max(w, d) * 0.5, 0.4);
  const block = { x, y, w, d, z: h - 2, h: 2 };
  for (const [sx, sy] of [[-1, 1], [1, 1], [1, -1]] as const) {
    const foot = project([x + sx * w * 0.42, y + sy * d * 0.4, 0]);
    line(b.ctx, [foot, [foot[0], foot[1] - h + 1]], '#5d3828', 2.2);
  }
  const options = { color, style: 'plank', rows: 1, columns: Math.max(2, Math.round(w * 9)), rng: b.rng, gap: 0.4 } as const;
  paintSurface(b.ctx, rightWall(block), options);
  paintSurface(b.ctx, leftWall(block), options);
  paintSurface(b.ctx, topFace(block), { ...options, shade: () => 1.12 });
  return project([x, y, h]);
}

/** Kleiner runder Tisch mit zwei Krügen. */
export function table(b: Brush, x: number, y: number): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ground, px + 1, py + 1, 9, 4, 0, 'rgba(36,24,48,0.4)');
  line(b.ctx, [[px, py], [px, py - 8]], '#6b4630', 2.8);
  dab(b.ctx, px, py - 7.4, 8, 4, 0, '#7a4c33');
  dab(b.ctx, px, py - 8.4, 8, 4, 0, '#c99258');
  for (const [ox, oy] of [[-3, -9.6], [3, -8.8]] as const) mug(b, px + ox, py + oy + 1.6, 0.5);
}

/** Schäumender Krug, (px, py) ist sein Boden. */
export function mug(b: Brush, px: number, py: number, s: number, color = '#d9852f'): void {
  const { ctx } = b;
  readable(ctx, px, () => {
    ctx.strokeStyle = css(mix(color, '#2b1a20', 0.4));
    ctx.lineWidth = 1.7 * s;
    ctx.beginPath();
    ctx.ellipse(px + 4 * s, py - 4.4 * s, 2.6 * s, 2.7 * s, 0, -1.5, 1.5);
    ctx.stroke();
    const body = ctx.createLinearGradient(px - 4 * s, 0, px + 4 * s, 0);
    body.addColorStop(0, css(lit(color, 0.92)));
    body.addColorStop(0.5, css(lit(color, 0.62)));
    body.addColorStop(1, css(lit(color, 0.3)));
    poly(ctx, [[px - 4 * s, py - 8 * s], [px + 4 * s, py - 8 * s], [px + 3.6 * s, py], [px, py + 1.2 * s], [px - 3.6 * s, py]], body);
    for (const [ox, oy, r] of [[-3, -8, 2.2], [0, -9, 2.7], [3, -8, 2.2], [-1.2, -7.3, 1.8], [1.8, -7.2, 1.7]] as const) dab(ctx, px + ox * s, py + oy * s, r * s, r * 0.8 * s, 0, '#fff6df');
  });
}

export interface Tome { x: number; y: number; w: number; d: number; h: number; color: string }

/** Liegender Riesenfolianten-Stapel ab Höhe z, gibt die Oberkante zurück. */
export function bookStack(b: Brush, z: number, tomes: readonly Tome[]): number {
  let top = z;
  for (const { x, y, w, d, h, color } of tomes) {
    const cover = Math.min(2.4, h * 0.2);
    const plain = { style: 'plain', rows: 1, columns: 1, rng: b.rng } as const;
    const slab = (at: number, thick: number): void => {
      const block = { x, y, w, d, z: at, h: thick };
      paintSurface(b.ctx, rightWall(block), { ...plain, color });
      paintSurface(b.ctx, leftWall(block), { ...plain, color });
      paintSurface(b.ctx, topFace(block), { ...plain, color, shade: () => 1.12 });
    };
    slab(top, cover);
    const pages = { x: x - 0.02, y, w: w - 0.04, d: d - 0.05, z: top + cover, h: h - cover * 2 };
    paintSurface(b.ctx, rightWall(pages), { style: 'plank', rows: Math.max(3, Math.round(h / 1.7)), columns: 1, rng: b.rng, color: '#f4e6c6', jitter: 0.08, gap: 0.3 });
    // Der Buchrücken liegt auf der sonnigen Seite, mit goldenen Bünden.
    const spine = leftWall({ x, y, w, d, z: top, h });
    paintSurface(b.ctx, spine, { ...plain, color });
    for (const u of [0.14, 0.24, 0.76, 0.86]) line(b.ctx, [project(spine(u, 0.02)), project(spine(u, 0.98))], '#f0c04e', 1.2);
    slab(top + h - cover, cover);
    top += h;
  }
  return top;
}

/** Aufgeschlagenes Buch, dem Betrachter zugewandt. */
export function openBook(b: Brush, px: number, py: number, s: number, cover = '#a84a46'): void {
  const { ctx } = b;
  readable(ctx, px, () => {
    const page = (side: number, grow: number, color: string): void => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(px, py + 1.5 * s + grow);
      ctx.quadraticCurveTo(px + side * 5 * s, py - 3 * s + grow, px + side * (12 * s + grow), py - 1.4 * s + grow);
      ctx.lineTo(px + side * (12 * s + grow), py - 12 * s - grow);
      ctx.quadraticCurveTo(px + side * 5 * s, py - 14 * s - grow, px, py - 9 * s - grow);
      ctx.fill();
    };
    for (const side of [-1, 1]) page(side, 1.5 * s, css(lit(cover, side < 0 ? 0.62 : 0.36)));
    for (const side of [-1, 1]) {
      page(side, 0, side < 0 ? '#fffaf0' : '#eadcbc');
      for (const o of [-2.6, -5, -7.4]) line(ctx, [[px + side * 2.4 * s, py + o * s], [px + side * 6 * s, py + (o - 1.9) * s], [px + side * 10 * s, py + (o - 1.4) * s]], '#a58d62', 0.8 * s);
    }
    line(ctx, [[px, py + 2 * s], [px, py - 9 * s]], '#e2b93b', 1.3 * s);
  });
}

/** Zusammengerollte Zeitung zwischen zwei Bildpunkten. */
export function paperRoll(b: Brush, from: Point, to: Point, r: number): void {
  const { ctx } = b;
  const [ax, ay] = from;
  const [bx, by] = to;
  line(ctx, [from, to], '#6b5648', r * 2 + 1.4);
  line(ctx, [from, to], '#e6d9bd', r * 2);
  line(ctx, [[ax, ay - r * 0.3], [bx, by - r * 0.3]], '#fffaf0', r * 1.2);
  for (let i = 0; i < 6; i += 1) {
    const t = 0.18 + i * 0.12;
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    line(ctx, [[x, y - r * 0.55], [x + 0.6, y + r * 0.5]], '#5b5058', i % 3 ? 0.8 : 1.7);
  }
  const mid = 0.62;
  const mx = ax + (bx - ax) * mid;
  const my = ay + (by - ay) * mid;
  line(ctx, [[mx, my - r], [mx, my + r]], css(b.nation.colors.primary), r * 0.5);
  dab(ctx, bx, by, r * 0.72, r * 0.98, 0, '#cdbd9c');
  ctx.strokeStyle = '#6b5648';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let i = 0; i <= 26; i += 1) {
    const a = i * 0.55;
    const k = 1 - i / 28;
    ctx.lineTo(bx + Math.cos(a) * r * 0.6 * k, by + Math.sin(a) * r * 0.84 * k);
  }
  ctx.stroke();
}

/** Gebündelter Zeitungsstapel. */
export function paperStack(b: Brush, x: number, y: number, z: number, count = 5): void {
  for (let i = 0; i < count; i += 1) {
    const block = { x: x + (b.rng() - 0.5) * 0.02, y: y + (b.rng() - 0.5) * 0.02, w: 0.2, d: 0.15, z: z + i * 1.5, h: 1.5 };
    const options = { color: i % 2 ? '#e2d6ba' : '#fff8e8', style: 'plain', rows: 1, columns: 1, rng: b.rng } as const;
    paintSurface(b.ctx, rightWall(block), options);
    paintSurface(b.ctx, leftWall(block), options);
    paintSurface(b.ctx, topFace(block), { ...options, color: '#fffaf0', shade: () => 1.05 });
  }
  const [px, py] = project([x, y, z + count * 1.5]);
  line(b.ctx, [[px - 3.4, py - 0.6], [px + 1.4, py + 1.6]], '#4a3a40', 1.3);
  for (const o of [0.2, 1.4]) line(b.ctx, [[px - 1.4 + o, py - 2 + o * 0.4], [px + 3.4 + o, py + 0.2 + o * 0.4]], '#8d7664', 0.5);
}

/** Große geprägte Münze, dem Betrachter zugewandt. */
export function bigCoin(b: Brush, px: number, py: number, r: number): void {
  const { ctx } = b;
  readable(ctx, px, () => {
    dab(ctx, px + r * 0.16, py + r * 0.05, r, r, 0, '#8a5318');
    const face = ctx.createLinearGradient(px - r, py - r, px + r, py + r);
    face.addColorStop(0, '#fff0a8');
    face.addColorStop(0.45, '#f3bd3c');
    face.addColorStop(1, '#b9761f');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.96, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(138,83,24,0.8)';
    ctx.lineWidth = r * 0.1;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(r * 0.11, r * 0.11);
    icon(ctx, 'star');
    ctx.restore();
  });
  b.emitters.push({ kind: 'glint', x: px - r * 0.4, y: py - r * 0.5, size: r });
}

/** Runde Tresortür mit Handrad. */
export function vaultDoor(b: Brush, wall: Shape, u: number, v: number, r: number): void {
  onSurface(b.ctx, wall, u, v, (light) => {
    const { ctx } = b;
    dab(ctx, 0, 0, r * 1.22, r * 1.22, 0, css(lit('#5d6474', light - 0.2)));
    dab(ctx, 0, 0, r * 1.06, r * 1.06, 0, css(lit('#e2b24a', light + 0.1)));
    dab(ctx, 0, 0, r * 0.9, r * 0.9, 0, css(lit('#8f98ac', light)));
    dab(ctx, -r * 0.18, -r * 0.2, r * 0.6, r * 0.6, 0, css(lit('#b9c2d2', light + 0.1)));
    for (let i = 0; i < 8; i += 1) dab(ctx, Math.cos(i * 0.785) * r * 0.98, Math.sin(i * 0.785) * r * 0.98, r * 0.09, r * 0.09, 0, '#7a4e1c');
    for (let i = 0; i < 3; i += 1) {
      const a = 0.4 + (i * Math.PI) / 3;
      line(ctx, [[Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56], [-Math.cos(a) * r * 0.56, -Math.sin(a) * r * 0.56]], '#4a4252', r * 0.13);
    }
    ctx.strokeStyle = css(lit('#f0c04e', light + 0.1));
    ctx.lineWidth = r * 0.14;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    dab(ctx, 0, 0, r * 0.15, r * 0.15, 0, '#fff0b0');
  });
}

/** Vergittertes Zellenfenster. */
export function bars(b: Brush, wall: Shape, u: number, v: number, w: number, h: number): void {
  onSurface(b.ctx, wall, u, v, (light) => {
    const { ctx } = b;
    ctx.fillStyle = css(lit('#6d6472', light));
    ctx.fillRect(-w / 2 - 1.4, -h - 1.4, w + 2.8, h + 2.8);
    ctx.fillStyle = b.lit ? '#4d2f38' : '#251d30';
    ctx.fillRect(-w / 2, -h, w, h);
    for (let x = -w / 2 + 1.4; x < w / 2; x += 2.3) line(ctx, [[x, -h], [x, 0]], css(lit('#a9b1c2', light + 0.1)), 0.9);
    line(ctx, [[-w / 2, -h * 0.5], [w / 2, -h * 0.5]], css(lit('#7f8798', light)), 0.9);
  });
}

/** Wappenschild mit Stern an einer Wand. */
export function crest(b: Brush, wall: Shape, u: number, v: number, s: number, kind: SignIcon = 'shield'): void {
  onSurface(b.ctx, wall, u, v, () => {
    dab(b.ctx, 0.6 * s, 0.8 * s, 6 * s, 6.6 * s, 0, 'rgba(36,20,40,0.35)');
    b.ctx.save();
    b.ctx.scale(s, s);
    icon(b.ctx, kind);
    b.ctx.restore();
  });
}

/** Runde Platte mit sichtbarer Kante: Stufe, Gesims, Krempe. */
export function disc(b: Brush, x: number, y: number, r: number, z: number, h: number, color: string, columns = Math.round(r * 24)): void {
  paintSurface(b.ctx, revolve(x, y, [[r, z], [r, z + h]], true), { color, style: columns > 0 ? 'brick' : 'plain', rows: 1, columns: Math.max(1, columns), rng: b.rng, gap: 0.5 });
  const [px, py] = project([x, y, z + h]);
  dab(b.ctx, px, py, r * 45.25, r * 22.6, 0, css(lit(color, 0.78)));
}

/** Gestreifte Drehfläche: Markise, Zeltdach, Baldachin. */
export function stripes(b: Brush, shape: Shape, count: number, colors: readonly [string, string], light = 1): void {
  for (let i = 0; i < count; i += 1) {
    const slice: Shape = (u, v) => shape((i + u) / count, v);
    paintSurface(b.ctx, slice, { color: colors[i % 2 ? 1 : 0], style: 'plain', rows: 1, columns: 1, rng: b.rng, shade: () => light });
  }
}

/** Goldene Ringkugel der Sternkundler. */
export function armillary(b: Brush, px: number, py: number, r: number): void {
  const { ctx } = b;
  line(ctx, [[px, py + r * 1.7], [px, py + r]], '#7a531c', 2.4);
  dab(ctx, px, py, r * 0.36, r * 0.36, 0, css(lit(b.nation.colors.primary, 0.8)));
  dab(ctx, px - r * 0.1, py - r * 0.1, r * 0.14, r * 0.14, 0, '#ffffff');
  const ring = (rx: number, ry: number, turn: number): void => {
    for (const [color, w] of [['#6e4715', 2.6], ['#f3c94f', 1.5]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, turn, 0, Math.PI * 2);
      ctx.stroke();
    }
  };
  ring(r, r, 0);
  ring(r, r * 0.34, 0.5);
  ring(r, r * 0.4, -0.6);
  ring(r * 0.36, r, 0.12);
  b.emitters.push({ kind: 'glint', x: px + r * 0.6, y: py - r * 0.6, size: r * 0.8 });
}

/** Blätterkrone oder Moospolster aus vielen Tupfen, Licht von links oben. */
export function foliage(b: Brush, px: number, py: number, rx: number, ry: number, color: string, count = 150, size = 2.6): void {
  dab(b.ctx, px, py, rx * 0.96, ry * 0.96, 0, css(mix(color, '#1a2044', 0.5)));
  for (let i = 0; i < count; i += 1) {
    const a = b.rng() * Math.PI * 2;
    const d = Math.sqrt(b.rng());
    const dx = Math.cos(a) * d * rx;
    const dy = Math.sin(a) * d * ry;
    const light = 0.54 - (dx / rx + (dy / ry) * 1.4) * 0.2;
    dab(b.ctx, px + dx, py + dy, size, size * 0.5, 0.6 + b.rng(), css(lit(jitter(color, 0.13, b.rng), light + 0.1)));
  }
}
