import type { Rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import type { Material } from './materials';
import { GLOSS, grain } from './materials';

/** Sich verjüngendes Glied auf dem Bild, Tiefen `da` und `db` an beiden Enden, größer ist näher. */
export interface Limb {
  ax: number; ay: number; bx: number; by: number; ra: number; rb: number; da: number; db: number;
  color: Rgb; bias: number; part: string; mat: Material; soft: number; ink: number;
  /** Höhe zu Breite, `level` für waagerechte Scheiben. */
  flat: number; level: boolean;
  decal?: Decal;
}

/** Andersfarbige Stelle auf einem Teil. Zwischen zwei Stellen läuft eine feine dunkle Linie, außer bei `plain`. */
export interface Patch { color: Rgb; mat: Material; plain?: boolean }
/** Liefert die Stelle zu einem Punkt oder null für die Grundfarbe. */
export type Decal = (f: number, s: number, z: number) => Patch | null;

/** Freie Zeichnung in ihrer Ebene. */
export interface Mark { x: number; y: number; depth: number; slopeX: number; slopeY: number; draw: (x: number, y: number) => void }

/** Wie weit der weiche Schatten eines Teils auf dahinterliegende reicht. */
const SHADE = 1.7;
const INK: Rgb = [46, 26, 34];
const DUSK: Rgb = [46, 32, 68];
const SUN: Rgb = [255, 243, 206];
/** Sonne von links oben, y zeigt nach unten. */
const LIGHT = [-0.5, -0.66, 0.56] as const;
const GLINT = [-0.31, -0.42, 0.85] as const;

/** Rechenfläche für ein Einzelbild. Sie wird für alle Bilder gleicher Größe wiederverwendet. */
class Field {
  readonly color: Float32Array;
  readonly alpha: Float32Array;
  readonly depth: Float32Array;
  /** Aufsummierte Gewichte und Werte des Teils, das gerade entsteht. */
  readonly sum: Float32Array;
  readonly best: Float32Array;
  readonly owner: Int16Array;
  readonly along: Float32Array;
  readonly across: Float32Array;

  constructor(readonly width: number, readonly height: number) {
    const n = width * height;
    this.color = new Float32Array(n * 3);
    this.alpha = new Float32Array(n);
    this.depth = new Float32Array(n);
    this.sum = new Float32Array(n * 8);
    this.best = new Float32Array(n);
    this.owner = new Int16Array(n);
    this.along = new Float32Array(n);
    this.across = new Float32Array(n);
  }

  clear(): void {
    this.color.fill(0);
    this.alpha.fill(0);
    this.depth.fill(-1e9);
  }
}

let field: Field | null = null;

interface View { scale: number; left: number; top: number }

/** Malt alle Teile von hinten nach vorn, jedes Pixel kennt dabei seine Tiefe. */
export function paintRelief(ctx: Ctx, limbs: readonly Limb[], marks: readonly Mark[]): void {
  const { width, height } = ctx.canvas;
  if (!field || field.width !== width || field.height !== height) field = new Field(width, height);
  const work = field;
  work.clear();
  // Was schon auf der Fläche steht, bleibt hinter der Figur erhalten. Bis dahin dient sie als Skizzenblatt.
  const behind = ctx.getImageData(0, 0, width, height);
  const { a: scale, e: left, f: top } = ctx.getTransform();
  const view: View = { scale, left, top };
  const parts = new Map<string, Limb[]>();
  for (const limb of limbs) {
    const part = parts.get(limb.part);
    if (part) part.push(limb);
    else parts.set(limb.part, [limb]);
  }
  const jobs: { depth: number; run: () => void }[] = [...parts.values()].map((part) => ({
    depth: part.reduce((sum, { da, db, bias }) => sum + (da + db) / 2 + bias, 0) / part.length, run: () => paintPart(work, view, part),
  }));
  for (const mark of marks) jobs.push({ depth: mark.depth, run: () => paintMark(work, view, ctx, mark) });
  jobs.sort((p, q) => p.depth - q.depth);
  for (const { run } of jobs) run();
  present(work, view, ctx, behind);
}

/** Verschmilzt die Glieder eines Teils zu einer Form und legt sie beleuchtet auf das Bild. */
function paintPart(work: Field, view: View, part: readonly Limb[]): void {
  const { width, height, sum, best, owner, along, across } = work;
  const box = extent(part, view, width, height);
  const [x0, y0, x1, y1] = box;
  if (x1 <= x0 || y1 <= y0) return;
  for (let y = y0; y < y1; y += 1) {
    sum.fill(0, (y * width + x0) * 8, (y * width + x1) * 8);
    best.fill(0, y * width + x0, y * width + x1);
  }
  part.forEach((limb, index) => {
    const { ax, ay, ra, rb, da, db, color: [r, g, b], soft, flat, level } = limb;
    const dx = limb.bx - ax;
    const dy = (limb.by - ay) / flat;
    const length2 = dx * dx + dy * dy;
    const length = Math.sqrt(length2);
    const [l, t, rr, bb] = extent([limb], view, width, height);
    for (let y = t; y < bb; y += 1) {
      const py = ((y + 0.5 - view.top) / view.scale - ay) / flat;
      for (let x = l; x < rr; x += 1) {
        const px = (x + 0.5 - view.left) / view.scale - ax;
        const k = length2 > 1e-4 ? Math.min(1, Math.max(0, (px * dx + py * dy) / length2)) : 0;
        const qx = px - dx * k;
        const qy = py - dy * k;
        const far = Math.sqrt(qx * qx + qy * qy) || 1e-4;
        const radius = ra + (rb - ra) * k;
        const outside = far - radius;
        if (outside > SHADE + 1.4) continue;
        const weight = Math.exp(-outside / soft);
        const i = y * width + x;
        const o = i * 8;
        sum[o] = (sum[o] ?? 0) + weight;
        sum[o + 1] = (sum[o + 1] ?? 0) + weight * radius;
        sum[o + 2] = (sum[o + 2] ?? 0) + weight * (da + (db - da) * k + limb.bias + (level ? qy * flat * 1.9 : 0));
        sum[o + 3] = (sum[o + 3] ?? 0) + (weight * qx) / far;
        sum[o + 4] = (sum[o + 4] ?? 0) + (weight * qy) / far;
        sum[o + 5] = (sum[o + 5] ?? 0) + weight * r;
        sum[o + 6] = (sum[o + 6] ?? 0) + weight * g;
        sum[o + 7] = (sum[o + 7] ?? 0) + weight * b;
        if (weight > (best[i] ?? 0)) {
          best[i] = weight;
          owner[i] = index;
          along[i] = k * length;
          across[i] = length > 0.01 ? (px * -dy + py * dx) / length / radius : qx / radius;
        }
      }
    }
  });
  shadePart(work, view, part, box);
}

function shadePart(work: Field, view: View, part: readonly Limb[], [x0, y0, x1, y1]: readonly [number, number, number, number]): void {
  const { width, sum, owner, along, across, color, alpha, depth } = work;
  const first = part[0];
  if (!first) return;
  const { soft, ink, flat, level } = first;
  const decal = part.find((limb) => limb.decal)?.decal;
  const pixel = 1 / view.scale;
  // Muster der Zeile darüber, damit Grenzen auch nach oben eine Linie bekommen.
  const above: (Patch | null)[] = [];
  for (let y = y0; y < y1; y += 1) {
    let last: Patch | null | undefined;
    for (let x = x0; x < x1; x += 1) {
      const i = y * width + x;
      const o = i * 8;
      const weight = sum[o] ?? 0;
      if (weight <= 0) continue;
      const outside = -soft * Math.log(weight);
      const radius = (sum[o + 1] ?? 0) / weight;
      const near = (sum[o + 2] ?? 0) / weight;
      const nx = (sum[o + 3] ?? 0) / weight;
      const ny = (sum[o + 4] ?? 0) / weight;
      const edge = Math.min(1, Math.max(0, 0.5 - (outside - ink) / pixel));
      const c = i * 3;
      if (edge <= 0) {
        // Weicher Schatten auf allem, was dahinter liegt, nach rechts unten breiter.
        const reach = SHADE * (0.55 + 0.75 * Math.max(0, nx * 0.5 + ny * 0.85));
        const fade = 1 - (outside - ink) / reach;
        if (fade <= 0 || (alpha[i] ?? 0) <= 0 || (depth[i] ?? 0) > near + 0.2) continue;
        const dark = 1 - 0.4 * fade * fade;
        color[c] = (color[c] ?? 0) * dark;
        color[c + 1] = (color[c + 1] ?? 0) * dark * 0.98;
        color[c + 2] = (color[c + 2] ?? 0) * (dark + (1 - dark) * 0.2);
        continue;
      }
      const inside = Math.min(1, Math.max(0, -outside / radius));
      const rise = 1 - inside;
      const nz = level ? 0.8 : Math.sqrt(Math.max(0, 1 - rise * rise));
      const z = near + radius * nz * (level ? 0.12 : flat);
      const old = alpha[i] ?? 0;
      // Wo sich zwei Teile durchdringen, geht das eine weich ins andere über, mit einer dunklen Fuge.
      const gap = old > 0.5 ? z - (depth[i] ?? 0) : 1;
      if (gap <= -0.14) continue;
      const cover = edge * Math.min(1, (gap + 0.14) / 0.28);
      const crease = gap < 0.5 ? 0.5 * (1 - Math.max(0, gap) / 0.5) : 0;
      const limb = part[owner[i] ?? 0] ?? first;
      // Waagerechte Scheiben schauen zum Himmel.
      const [sx, sy] = level ? [nx * rise * 0.4, ny * rise * 0.4 - 0.3] : [nx * rise, ny * rise];
      const patch = decal ? decal((x + 0.5 - view.left) * pixel, (y + 0.5 - view.top) * pixel, z) : null;
      const upper = above[x];
      const seam = decal && ((last !== undefined && border(last, patch)) || (upper !== undefined && border(upper, patch))) ? 0.62 : 0;
      last = patch;
      above[x] = patch;
      const mat = patch?.mat ?? limb.mat;
      let light = 0.5 + 0.46 * (sx * LIGHT[0] + sy * LIGHT[1] + nz * LIGHT[2]);
      // Gemalte Stufen statt eines glatten Verlaufs, unten rechts etwas Licht vom Boden.
      const step = Math.round(light * 5) / 5;
      light = light * 0.62 + step * 0.38 + Math.max(0, sy * 0.7 + sx * 0.5 - 0.72) * 0.34;
      light += grain(mat, along[i] ?? 0, across[i] ?? 0, (owner[i] ?? 0) * 0.37 + limb.ra);
      const [shine, sharp] = GLOSS[mat];
      const gloss = shine * Math.max(0, sx * GLINT[0] + sy * GLINT[1] + nz * GLINT[2]) ** sharp;
      if (mat === 'metal') light += 0.2 * Math.sin(sy * 5.2 + sx * 1.6);
      const line = Math.min(1, Math.max(0, 0.5 + (outside + ink * 0.35) / Math.max(pixel, 0.16))) * (ink > 0 ? 0.86 : 0);
      const after = old + (1 - old) * cover;
      for (let k = 0; k < 3; k += 1) {
        let value = patch ? patch.color[k] ?? 0 : (sum[o + 5 + k] ?? 0) / weight;
        const [dusk, sun, black] = [DUSK[k] ?? 0, SUN[k] ?? 0, INK[k] ?? 0];
        if (light < 0.6) value += (dusk + value * 0.16 - value) * Math.min(0.68, (0.6 - light) * 1.18);
        else value += (sun - value) * Math.min(0.44, (light - 0.6) * 0.95);
        value += (255 - value) * Math.min(0.9, gloss);
        value += (black * 0.75 + value * 0.2 - value) * Math.max(line, seam, crease);
        color[c + k] = ((color[c + k] ?? 0) * old * (1 - cover) + value * cover) / after;
      }
      alpha[i] = after;
      if (cover > 0.5) depth[i] = z;
    }
  }
}

const border = (a: Patch | null, b: Patch | null): boolean => a !== b && !a?.plain && !b?.plain;

/** Grenzen auf dem Bild samt Kontur und Schatten. */
function extent(limbs: readonly Limb[], { scale, left, top }: View, width: number, height: number): readonly [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { ax, ay, bx, by, ra, rb } of limbs) {
    const pad = Math.max(ra, rb) + SHADE + 1;
    x0 = Math.min(x0, ax - pad, bx - pad);
    x1 = Math.max(x1, ax + pad, bx + pad);
    y0 = Math.min(y0, ay - pad, by - pad);
    y1 = Math.max(y1, ay + pad, by + pad);
  }
  return [
    Math.max(0, Math.floor(x0 * scale + left)), Math.max(0, Math.floor(y0 * scale + top)),
    Math.min(width, Math.ceil(x1 * scale + left)), Math.min(height, Math.ceil(y1 * scale + top)),
  ];
}

/** Zeichnet eine Einzelheit gesondert und übernimmt nur, was nicht verdeckt ist. */
function paintMark(work: Field, view: View, ctx: Ctx, { x: atX, y: atY, depth: at, slopeX, slopeY, draw }: Mark): void {
  const { width, height, color, alpha, depth } = work;
  wipe(ctx);
  draw(atX, atY);
  const { data } = ctx.getImageData(0, 0, width, height);
  const quick = new Uint32Array(data.buffer);
  for (let i = 0; i < quick.length; i += 1) {
    if (quick[i] === 0) continue;
    const solid = (data[i * 4 + 3] ?? 0) / 255;
    const px = ((i % width) + 0.5 - view.left) / view.scale - atX;
    const py = (Math.floor(i / width) + 0.5 - view.top) / view.scale - atY;
    const z = at + px * slopeX + py * slopeY;
    if (z < (depth[i] ?? 0)) continue;
    const before = alpha[i] ?? 0;
    const after = before + (1 - before) * solid;
    for (let k = 0; k < 3; k += 1) {
      const c = i * 3 + k;
      const fresh = data[i * 4 + k] ?? 0;
      color[c] = ((color[c] ?? 0) * before * (1 - solid) + fresh * solid) / after;
    }
    alpha[i] = after;
    if (solid > 0.5) depth[i] = z;
  }
}

function wipe(ctx: Ctx): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

/** Legt die fertige Figur mit warmer Lichtkante oben links über das, was schon da war. */
function present({ width, height, color, alpha }: Field, view: View, ctx: Ctx, image: ImageData): void {
  const { data } = image;
  const edge = Math.max(1, Math.round(view.scale * 0.75));
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      const solid = alpha[i] ?? 0;
      if (solid <= 0) continue;
      const open = x < edge || y < edge ? 1 : 1 - (alpha[i - edge * width - edge] ?? 0);
      const o = i * 4;
      const under = ((data[o + 3] ?? 0) / 255) * (1 - solid);
      const after = solid + under;
      for (let k = 0; k < 3; k += 1) {
        const own = color[i * 3 + k] ?? 0;
        const bright = own + ((SUN[k] ?? 0) - own) * open * 0.16;
        data[o + k] = (bright * solid + (data[o + k] ?? 0) * under) / after;
      }
      data[o + 3] = after * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}
