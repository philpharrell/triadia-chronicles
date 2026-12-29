/** Zeichenflächen mit Weltpixel-Koordinaten und gemeinsamem Feinschliff. */

export type Ctx = CanvasRenderingContext2D;

/** Ein Lichtpunkt, Rauch oder Stoffbanner, das die Engine über der fertigen Grafik animiert. */
export interface Emitter {
  kind: 'smoke' | 'torch' | 'window' | 'banner' | 'glow' | 'bubble' | 'gear' | 'glint' | 'motes' | 'notes' | 'papers';
  /** Weltpixel relativ zum Ankerpunkt, y nach unten. */
  x: number;
  y: number;
  size: number;
  /** Nur Blasen und Lichtpunkte: Farbe als #rrggbb. */
  color?: string;
}

export interface Surface {
  canvas: HTMLCanvasElement;
  ctx: Ctx;
  /** Texturpixel je Weltpixel. */
  scale: number;
  /** Ankerpunkt in Weltpixeln ab linker oberer Ecke. */
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
}

/** `readable`: Die Pixel werden oft ausgelesen, der Browser hält sie dann im Hauptspeicher. */
export function createCanvas(width: number, height: number, readable = false): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  const ctx = canvas.getContext('2d', readable ? { willReadFrequently: true } : undefined);
  if (!ctx) throw new Error('Canvas 2D ist nicht verfügbar');
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

/** Fläche, deren Ursprung (0,0) der Fußpunkt der Grafik ist. */
export function createSurface(width: number, height: number, anchorX: number, anchorY: number, scale: number, readable = false): Surface {
  const { canvas, ctx } = createCanvas(width * scale, height * scale, readable);
  ctx.setTransform(scale, 0, 0, scale, anchorX * scale, anchorY * scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx, scale, anchorX, anchorY, width, height };
}

/** Einfarbiger Umriss einer Grafik. */
export function silhouette(source: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(source.width, source.height);
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export interface FinishOptions {
  rim?: number;
  outline?: number;
  /** Dunklerer Fuß. */
  ground?: number;
  /** Großer Lichtverlauf von links (Sonne) nach rechts (Schatten). */
  sun?: number;
}

/** Sonnenkante oben links, kühle Kante unten rechts und weiche dunkle Kontur. */
export function finish(surface: Surface, { rim = 0.5, outline = 0.5, ground = 0, sun = 0 }: FinishOptions = {}): void {
  const { canvas, ctx, scale } = surface;
  const edge = (dx: number, dy: number, color: string, alpha: number): void => {
    const mask = createCanvas(canvas.width, canvas.height);
    mask.ctx.drawImage(silhouette(canvas, color), 0, 0);
    mask.ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 3; i += 1) {
      mask.ctx.globalAlpha = 0.6;
      mask.ctx.drawImage(canvas, dx * scale * (0.5 + i * 0.35), dy * scale * (0.5 + i * 0.35));
    }
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.drawImage(mask.canvas, 0, 0);
  };
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (rim > 0) {
    edge(-1, -1, '#1d1838', rim * 0.55);
    edge(1.1, 1.1, '#fff3cf', rim);
  }
  if (ground > 0) {
    const foot = surface.anchorY * scale;
    const shade = ctx.createLinearGradient(0, foot - 26 * scale, 0, foot + 10 * scale);
    shade.addColorStop(0, 'rgba(38,28,58,0)');
    shade.addColorStop(1, `rgba(38,28,58,${ground})`);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (sun > 0) {
    const across = ctx.createLinearGradient(canvas.width * 0.14, 0, canvas.width * 0.86, canvas.height * 0.3);
    across.addColorStop(0, `rgba(255,232,170,${sun})`);
    across.addColorStop(0.42, 'rgba(255,232,170,0)');
    across.addColorStop(0.58, 'rgba(34,20,72,0)');
    across.addColorStop(1, `rgba(34,20,72,${sun * 1.25})`);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = across;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (sun > 0) {
    // Weiches Licht auf sich selbst: kräftigere Farben und mehr Tiefe.
    const copy = createCanvas(canvas.width, canvas.height);
    copy.ctx.drawImage(canvas, 0, 0);
    ctx.globalAlpha = 0.5;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.drawImage(copy.canvas, 0, 0);
    ctx.globalAlpha = 0.16;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(copy.canvas, 0, 0);
  }
  if (outline > 0) {
    const dark = silhouette(canvas, '#2a1c2e');
    ctx.globalCompositeOperation = 'destination-over';
    ctx.globalAlpha = 0.34;
    const d = outline * scale * 0.8;
    for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, -d]] as const) ctx.drawImage(dark, dx, dy);
  }
  ctx.restore();
}

/** Weichzeichner ohne ctx.filter, das Safari nicht überall kennt. Arbeitet auf dem Alphakanal. */
export function blurAlpha(canvas: HTMLCanvasElement, ctx: Ctx, radius: number, passes = 2): void {
  const { width, height } = canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  let from = new Float32Array(width * height);
  let to = new Float32Array(width * height);
  for (let i = 0; i < from.length; i += 1) from[i] = data[i * 4 + 3] ?? 0;
  const sweep = (count: number, length: number, step: number, stride: number): void => {
    const window = radius * 2 + 1;
    for (let line = 0; line < count; line += 1) {
      const start = line * stride;
      let sum = 0;
      for (let k = 0; k <= radius && k < length; k += 1) sum += from[start + k * step] ?? 0;
      for (let k = 0; k < length; k += 1) {
        to[start + k * step] = sum / window;
        if (k + radius + 1 < length) sum += from[start + (k + radius + 1) * step] ?? 0;
        if (k - radius >= 0) sum -= from[start + (k - radius) * step] ?? 0;
      }
    }
    [from, to] = [to, from];
  };
  for (let pass = 0; pass < passes; pass += 1) {
    sweep(height, width, 1, width);
    sweep(width, height, width, 1);
  }
  for (let i = 0; i < from.length; i += 1) data[i * 4 + 3] = from[i] ?? 0;
  ctx.putImageData(image, 0, 0);
}

export function dab(ctx: Ctx, x: number, y: number, rx: number, ry: number, angle: number, color: string | CanvasGradient): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

export function poly(ctx: Ctx, points: readonly (readonly [number, number])[], fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

export function line(ctx: Ctx, points: readonly (readonly [number, number])[], color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}
