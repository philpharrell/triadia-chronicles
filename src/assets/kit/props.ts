import type { Brush } from './brush';
import { emit, glowAt } from './brush';
import { css, jitter, lit, mix } from './color';
import type { Shape } from './iso3d';
import { isTurned, onSurface, paintSurface, project } from './iso3d';
import type { Block } from './shapes';
import { cylinder, leftWall, revolve, rightWall, topFace } from './shapes';
import { dab, line, poly } from './surface';

/** Weicher Untergrund innerhalb der Grundfläche: Erde mit einzelnen Steinplatten. */
export function groundPatch(b: Brush, earth: string, slab: string, density: number): void {
  const { ground: ctx, rng, size } = b;
  const reach = size / 2;
  for (let i = 0; i < 130 * size; i += 1) {
    const x = (rng() * 2 - 1) * reach * 0.86;
    const y = (rng() * 2 - 1) * reach * 0.86;
    const edge = Math.max(Math.abs(x), Math.abs(y)) / reach;
    const [px, py] = project([x, y, 0]);
    dab(ctx, px, py, 5 + rng() * 6, 2.4 + rng() * 2.6, 0, css(jitter(earth, 0.12, rng), 0.42 * (1.02 - edge * 0.8)));
  }
  const count = Math.round(density * size * size * 14);
  for (let i = 0; i < count; i += 1) {
    const x = (rng() * 2 - 1) * reach * 0.88;
    const y = (rng() * 2 - 1) * reach * 0.88;
    const [px, py] = project([x, y, 0]);
    const rx = 2.6 + rng() * 2.8;
    dab(ctx, px + 0.5, py + 0.8, rx, rx * 0.5, 0, 'rgba(52,36,44,0.35)');
    dab(ctx, px, py, rx, rx * 0.48, 0, css(jitter(slab, 0.1, rng)));
    dab(ctx, px - rx * 0.2, py - rx * 0.12, rx * 0.6, rx * 0.22, 0, 'rgba(255,246,220,0.28)');
  }
}

/** Weicher Kontaktschatten unter einem Baukörper. */
export function contactShadow(b: Brush, x: number, y: number, r: number, strength = 0.5): void {
  // Er fällt auf dem Bildschirm immer nach rechts.
  const aside = isTurned() ? -1 : 1;
  const [px, py] = project(isTurned() ? [x, y + 0.08, 0] : [x + 0.08, y, 0]);
  const { ground: ctx } = b;
  ctx.save();
  ctx.translate(px + 3 * aside, py + 1);
  ctx.scale(1, 0.5);
  const radius = r * 45.25 * 1.28;
  const fill = ctx.createRadialGradient(0, 0, radius * 0.6, 0, 0, radius);
  fill.addColorStop(0, `rgba(36,24,48,${strength})`);
  fill.addColorStop(1, 'rgba(36,24,48,0)');
  ctx.fillStyle = fill;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

export interface OpeningStyle { frame: string; fill?: string; shape: 'arch' | 'round' | 'square' | 'hex' | 'gothic' }

function openingPath(b: Brush, w: number, h: number, shape: OpeningStyle['shape']): void {
  const { ctx } = b;
  ctx.beginPath();
  if (shape === 'round') ctx.ellipse(0, -h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (shape === 'hex') {
    for (let i = 0; i < 6; i += 1) ctx.lineTo(Math.cos((i / 3) * Math.PI) * (w / 2), -h / 2 + Math.sin((i / 3) * Math.PI) * (h / 2));
  } else if (shape === 'square') ctx.rect(-w / 2, -h, w, h);
  else {
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(-w / 2, -h * 0.6);
    if (shape === 'arch') ctx.bezierCurveTo(-w / 2, -h * 1.14, w / 2, -h * 1.14, w / 2, -h * 0.6);
    else { ctx.quadraticCurveTo(-w * 0.42, -h * 0.9, 0, -h); ctx.quadraticCurveTo(w * 0.42, -h * 0.9, w / 2, -h * 0.6); }
    ctx.lineTo(w / 2, 0);
  }
  ctx.closePath();
}

/** Warm erleuchtetes Fenster. (u, v) ist die Mitte der Unterkante. */
export function windowOn(b: Brush, wall: Shape, u: number, v: number, w: number, h: number, style: OpeningStyle): void {
  glowAt(b, wall, u, v, w * 1.15, () => {
    const { ctx } = b;
    const pane = ctx.createLinearGradient(0, -h, 0, 0);
    pane.addColorStop(0, b.lit ? '#c96f2c' : '#2f3350');
    pane.addColorStop(0.45, b.lit ? '#ffc65c' : '#4d5a78');
    pane.addColorStop(1, b.lit ? '#fff0b0' : '#8593a8');
    openingPath(b, w, h, style.shape);
    ctx.fillStyle = pane;
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(92,48,30,0.8)';
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(0, 0);
    ctx.moveTo(-w / 2, -h * 0.48);
    ctx.lineTo(w / 2, -h * 0.48);
    ctx.stroke();
    openingPath(b, w, h, style.shape);
    ctx.lineWidth = 1.9;
    ctx.strokeStyle = css(mix(style.frame, '#23182c', 0.35));
    ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = css(lit(style.frame, 0.74));
    ctx.stroke();
    if (style.shape !== 'round' && style.shape !== 'hex') {
      ctx.fillStyle = css(lit(style.frame, 0.86));
      ctx.fillRect(-w / 2 - 1.4, -0.4, w + 2.8, 1.5);
    }
  });
}

export function doorOn(b: Brush, wall: Shape, u: number, w: number, h: number, style: OpeningStyle & { fill: string }): void {
  onSurface(b.ctx, wall, u, 0.02, (light) => {
    const { ctx } = b;
    openingPath(b, w + 3.4, h + 2, style.shape);
    ctx.fillStyle = css(lit(style.frame, light));
    ctx.fill();
    openingPath(b, w, h, style.shape);
    const fill = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    fill.addColorStop(0, css(lit(style.fill, light - 0.24)));
    fill.addColorStop(0.35, css(lit(style.fill, light + 0.06)));
    fill.addColorStop(1, css(lit(style.fill, light - 0.06)));
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(30,18,34,0.42)';
    ctx.lineWidth = 0.5;
    for (let x = -w / 2 + w / 5; x < w / 2; x += w / 5) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, -h * 1.1); ctx.stroke(); }
    ctx.fillStyle = 'rgba(28,20,34,0.55)';
    ctx.fillRect(-w / 2, -h * 0.72, w * 0.7, 1);
    ctx.fillRect(-w / 2, -h * 0.26, w * 0.7, 1);
    ctx.restore();
    dab(ctx, w * 0.3, -h * 0.42, 0.95, 0.95, 0, '#ffd77a');
    ctx.fillStyle = 'rgba(214,200,180,0.95)';
    ctx.fillRect(-w / 2 - 3, -0.6, w + 6, 2.1);
  });
}

export function box(b: Brush, block: Block, color: string, style: 'plank' | 'brick' | 'plain' | 'shingle' = 'plank', rows = 3, columns = 3): void {
  const options = { color, style, rows, columns, rng: b.rng, gap: 0.45 } as const;
  paintSurface(b.ctx, rightWall(block), options);
  paintSurface(b.ctx, leftWall(block), options);
  paintSurface(b.ctx, topFace(block), { ...options, rows: 1, shade: () => 1.1 });
}

export function chimney(b: Brush, x: number, y: number, z0: number, z1: number, color: string, r = 0.075): void {
  paintSurface(b.ctx, cylinder(x, y, r, z0, z1), { color, style: 'brick', rows: Math.max(3, Math.round((z1 - z0) / 3.4)), columns: 5, rng: b.rng, gap: 0.4 });
  paintSurface(b.ctx, revolve(x, y, [[r * 1.35, z1 - 1.5], [r * 1.45, z1], [r * 1.35, z1 + 1.6]]), { color, style: 'plain', rows: 1, columns: 1, rng: b.rng });
  const [px, py] = project([x, y, z1 + 1.6]);
  dab(b.ctx, px, py, r * 45, r * 22, 0, '#2b1f2b');
  emit(b, 'smoke', [x, y, z1 + 3], 5);
}

/** Fahnenmast, das wehende Tuch kommt aus der Engine. */
export function flagPole(b: Brush, x: number, y: number, z0: number, z1: number, size = 11): void {
  const [px, py] = project([x, y, z0]);
  const top = py - (z1 - z0);
  line(b.ctx, [[px, py], [px, top]], '#4a3040', 1.9);
  line(b.ctx, [[px - 0.35, py], [px - 0.35, top]], '#c79a63', 0.8);
  dab(b.ctx, px, top - 1, 1.5, 1.5, 0, '#ffd770');
  emit(b, 'banner', [x, y, z1 - 1], size);
}

/** Herabhängendes Tuch mit Volksfarben an einer Wand. */
export function hanging(b: Brush, wall: Shape, u: number, v: number, w: number, h: number): void {
  const { primary, secondary } = b.nation.colors;
  onSurface(b.ctx, wall, u, v, (light) => {
    const { ctx } = b;
    const cloth: [number, number][] = [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.82], [0, h], [-w / 2, h * 0.82]];
    poly(ctx, cloth, css(lit(secondary, light + 0.1)));
    const inner = cloth.map(([x, y]): [number, number] => [x * 0.72, y * 0.9]);
    const fill = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    fill.addColorStop(0, css(lit(primary, light + 0.16)));
    fill.addColorStop(0.55, css(lit(primary, light - 0.02)));
    fill.addColorStop(1, css(lit(primary, light + 0.08)));
    poly(ctx, inner, fill);
    dab(ctx, 0, h * 0.42, w * 0.2, w * 0.2, 0, css(lit(secondary, light + 0.2)));
    line(ctx, [[-w / 2 - 1, 0], [w / 2 + 1, 0]], '#6b4630', 1.4);
  });
}

export function torch(b: Brush, x: number, y: number, h: number): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ctx, px + 1.5, py + 0.4, 3.4, 1.5, 0, 'rgba(36,24,48,0.35)');
  line(b.ctx, [[px, py], [px, py - h]], '#4c3029', 2);
  line(b.ctx, [[px - 0.4, py], [px - 0.4, py - h]], '#a06f45', 0.8);
  poly(b.ctx, [[px - 2.2, py - h - 2], [px + 2.2, py - h - 2], [px + 1.2, py - h + 1.4], [px - 1.2, py - h + 1.4]], '#5b4350');
  emit(b, 'torch', [x, y, h + 2], 4.5);
}

export function barrel(b: Brush, x: number, y: number, z = 0, s = 1): void {
  const r = 0.085 * s;
  const h = 9 * s;
  if (z === 0) contactShadow(b, x, y, r * 1.2, 0.4);
  paintSurface(b.ctx, revolve(x, y, [[r * 0.86, z], [r * 1.1, z + h * 0.5], [r * 0.86, z + h]]), { color: '#a36a3a', style: 'plank', rows: 1, columns: 9, rng: b.rng, gap: 0.4 });
  for (const t of [0.22, 0.78]) {
    const [px, py] = project([x, y, z + h * t]);
    b.ctx.strokeStyle = '#59464f';
    b.ctx.lineWidth = 0.9;
    b.ctx.beginPath();
    b.ctx.ellipse(px, py, r * 45, r * 22.6, 0, 0.1, Math.PI - 0.1);
    b.ctx.stroke();
  }
  const [px, py] = project([x, y, z + h]);
  dab(b.ctx, px, py, r * 38, r * 19, 0, '#c78d53');
  dab(b.ctx, px, py + 0.3, r * 27, r * 13, 0, '#8b5a34');
}

export function crate(b: Brush, x: number, y: number, z = 0, s = 0.2): void {
  if (z === 0) contactShadow(b, x, y, s * 0.6, 0.4);
  box(b, { x, y, w: s, d: s, z, h: s * 40 }, '#b98350', 'plank', 1, 3);
}

export function sack(b: Brush, x: number, y: number, color = '#d9bd8c', z = 0): void {
  if (z === 0) contactShadow(b, x, y, 0.09, 0.4);
  paintSurface(b.ctx, revolve(x, y, [[0.08, z], [0.105, z + 3], [0.075, z + 6.5], [0.03, z + 8], [0.045, z + 9.4]]), { color, style: 'plain', rows: 1, columns: 1, rng: b.rng });
}

export function logPile(b: Brush, x: number, y: number, count = 3): void {
  contactShadow(b, x, y, 0.2, 0.45);
  for (let level = count; level > 0; level -= 1) {
    for (let i = 0; i < level; i += 1) {
      const offset = (i - (level - 1) / 2) * 0.11;
      const z = (count - level) * 4.3 + 2.4;
      const [x0, y0] = project([x - 0.2, y + offset, z]);
      const [x1, y1] = project([x + 0.2, y + offset, z]);
      line(b.ctx, [[x0, y0], [x1, y1]], '#5a3a2c', 5.4);
      line(b.ctx, [[x0, y0 - 0.5], [x1, y1 - 0.5]], css(jitter('#9a6a42', 0.12, b.rng)), 4);
      line(b.ctx, [[x0, y0 - 1.6], [x1, y1 - 1.6]], 'rgba(255,226,170,0.35)', 0.9);
      dab(b.ctx, x1, y1, 2, 2.5, 0.3, '#e0b67e');
      dab(b.ctx, x1, y1, 1, 1.3, 0.3, '#b98350');
    }
  }
}

export function stonePile(b: Brush, x: number, y: number, color = '#a9a3ad'): void {
  contactShadow(b, x, y, 0.16, 0.45);
  for (const [dx, dy, r] of [[-4, 0, 3.6], [3, 1, 4], [0, -3, 3.6], [6, 3, 2.6], [-1, 3, 3]] as const) {
    const [px, py] = project([x, y, 0]);
    dab(b.ctx, px + dx, py + dy - 1, r, r * 0.72, 0.2, css(mix(color, '#2f2540', 0.42)));
    dab(b.ctx, px + dx - 0.4, py + dy - 1.8, r * 0.82, r * 0.52, 0.2, css(jitter(color, 0.08, b.rng)));
    dab(b.ctx, px + dx - 1, py + dy - 2.6, r * 0.4, r * 0.2, 0.2, 'rgba(255,248,226,0.6)');
  }
}

/** Runder Busch oder Blumenkübel als kleine Zierde. */
export function shrub(b: Brush, x: number, y: number, size: number, leaf: string, blossom?: string): void {
  const [px, py] = project([x, y, 0]);
  dab(b.ctx, px + 2, py + 0.6, size * 1.15, size * 0.5, 0, 'rgba(36,24,48,0.35)');
  dab(b.ctx, px, py - size * 0.55, size, size * 0.82, 0, css(mix(leaf, '#1d2440', 0.5)));
  for (let i = 0; i < 46; i += 1) {
    const a = b.rng() * Math.PI * 2;
    const d = Math.sqrt(b.rng()) * size * 0.95;
    const dx = Math.cos(a) * d;
    const dy = Math.sin(a) * d * 0.8;
    const light = 0.5 - (dx + dy * 1.6) / (size * 4.4);
    dab(b.ctx, px + dx, py - size * 0.6 + dy, 1.5, 0.95, b.rng() * 3, css(lit(jitter(leaf, 0.12, b.rng), light + 0.12)));
  }
  if (!blossom) return;
  for (let i = 0; i < 9; i += 1) {
    const dx = (b.rng() * 2 - 1) * size * 0.75;
    const dy = (b.rng() * 2 - 1) * size * 0.5;
    dab(b.ctx, px + dx, py - size * 0.7 + dy, 1.15, 1.05, 0, css(jitter(blossom, 0.08, b.rng)));
    dab(b.ctx, px + dx - 0.2, py - size * 0.7 + dy - 0.2, 0.4, 0.4, 0, '#fff6cf');
  }
}
