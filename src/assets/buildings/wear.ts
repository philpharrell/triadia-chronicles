/** Sichtbarer Verfall: durchsichtige Auflage mit Rissen, Dachlöchern, Moos und Staub, passend zu jedem Gebäude und eigenem PNG. */
import type { BuildingId, NationId } from '../../core/contracts';
import { createRng } from '../../core/random';
import { css, jitter, lit, rgb } from '../kit/color';
import type { Tile } from '../kit/iso3d';
import { recordTiles } from '../kit/iso3d';
import type { Ctx, Surface } from '../kit/surface';
import { createSurface, dab, line, poly } from '../kit/surface';
import { paintBuilding } from './paintBuilding';

export const WEAR_LEVELS = [1, 2, 3] as const;
export type WearLevel = (typeof WEAR_LEVELS)[number];
/** Halbe Auflösung des Gebäudes genügt für Risse und Moos. */
const WEAR_SCALE = 2.5;

type Point = readonly [number, number];
interface Spot { at: Point; tile: Tile | null }
interface Amount { holes: number; cracks: number; moss: number; planks: number; dust: number }
/** Anteil fehlender Dachziegel, sonst Anzahl je 100 Weltpixel Breite. */
const AMOUNTS: Record<WearLevel, Amount> = {
  1: { holes: 0.035, cracks: 4, moss: 3, planks: 0, dust: 0.1 },
  2: { holes: 0.1, cracks: 8, moss: 8, planks: 1, dust: 0.2 },
  3: { holes: 0.2, cracks: 13, moss: 14, planks: 3, dust: 0.32 },
};

/** Gezackter Riss mit heller Unterkante. Er endet an der gewählten Stelle, damit er nie über den Boden läuft. */
function crack(ctx: Ctx, [x, y]: Point, length: number, rng: () => number): void {
  const path: [number, number][] = [[x, y]];
  let px = x;
  let py = y;
  const lean = (rng() - 0.5) * 1.1;
  const steps = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < steps; i += 1) {
    px += (lean + (rng() - 0.5) * 2.4) * (length / steps) * 0.6;
    py += (length / steps) * (0.7 + rng() * 0.5);
    path.push([px, py]);
  }
  line(ctx, path.map(([a, b]) => [a + 0.7, b + 0.4] as const), 'rgba(255,240,214,0.55)', 0.8);
  line(ctx, path, 'rgba(38,22,34,0.88)', 1.15);
  const fork = path[2];
  if (fork) line(ctx, [fork, [fork[0] + (lean > 0 ? -3 : 3) * (0.6 + rng()), fork[1] + 3 + rng() * 2]], 'rgba(38,22,34,0.8)', 0.8);
}

function moss(ctx: Ctx, [x, y]: Point, size: number, rng: () => number): void {
  for (let i = 0; i < size * 6; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * size;
    dab(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.55, 1.5, 1, a, css(lit(jitter('#6f8f3c', 0.16, rng), 0.3 + rng() * 0.5), 0.92));
  }
  // Einzelne Ranken hängen herunter.
  if (size > 4) for (let i = 0; i < 2; i += 1) {
    const vx = x + (rng() * 2 - 1) * size * 0.7;
    const drop = 5 + rng() * 6;
    line(ctx, [[vx, y], [vx + 0.8, y + drop * 0.5], [vx, y + drop]], '#4c6a30', 0.8);
    for (let k = 1; k < 4; k += 1) dab(ctx, vx + (k % 2 ? 1.2 : -1.2), y + (drop * k) / 4, 1.2, 0.8, 0.4, '#86a848');
  }
}

/** Fehlender Ziegel: dunkles Loch mit Latte, der abgerutschte Ziegel liegt schief darunter. */
function hole(ctx: Ctx, { points, color }: Tile, rng: () => number): void {
  poly(ctx, points, '#2c1a28');
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  line(ctx, [[left + 0.6, (top + bottom) / 2 + 0.6], [right - 0.6, (top + bottom) / 2 - 0.4]], '#8a5f3e', 1);
  if (rng() > 0.45) return;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  const angle = 0.5 + rng() * 0.5;
  poly(ctx, points.map(([x, y]) => {
    const dx = (x - cx) * 0.9;
    const dy = (y - cy) * 0.9;
    return [cx + dx * Math.cos(angle) - dy * Math.sin(angle) + 1, cy + dx * Math.sin(angle) + dy * Math.cos(angle) + (bottom - top) * 0.8] as const;
  }), css(lit(color, 0.5)));
}

/** Über ein Loch genagelte Bretter. */
function planks(ctx: Ctx, [x, y]: Point, rng: () => number): void {
  for (const turn of [-0.35, 0.3]) {
    const angle = turn + (rng() - 0.5) * 0.3;
    const dx = Math.cos(angle) * 7;
    const dy = Math.sin(angle) * 7;
    line(ctx, [[x - dx, y - dy], [x + dx, y + dy]], '#3d2622', 4);
    line(ctx, [[x - dx, y - dy], [x + dx, y + dy]], '#b58a5c', 2.8);
    for (const k of [-0.75, 0.75]) dab(ctx, x + dx * k, y + dy * k, 0.6, 0.6, 0, '#3a3444');
  }
}

interface Source { image: CanvasImageSource; width: number; height: number; anchorX: number; anchorY: number }

/** Liest die Pixel der fertigen Grafik in Weltpixelauflösung: Deckkraft und Farbe entscheiden, was noch zu sehen ist. */
function probe({ image, width, height, anchorX, anchorY }: Source): (x: number, y: number) => readonly [number, number, number, number] {
  const small = createSurface(width, height, anchorX, anchorY, 1);
  small.ctx.drawImage(image, -anchorX, -anchorY, width, height);
  const { data, width: w } = small.ctx.getImageData(0, 0, small.canvas.width, small.canvas.height);
  return (x, y) => {
    const i = (Math.floor(y + anchorY) * w + Math.floor(x + anchorX)) * 4;
    return [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0, data[i + 3] ?? 0];
  };
}

function overlay(source: Source, tiles: readonly Tile[], level: WearLevel, seed: number, rocky = false): Surface {
  const { width, height, anchorX, anchorY, image } = source;
  const surface = createSurface(width, height, anchorX, anchorY, WEAR_SCALE);
  const { ctx } = surface;
  const rng = createRng(seed);
  const look = probe(source);
  const amount = AMOUNTS[level];
  // Nur Kacheln, deren Farbe noch im fertigen Bild steht. Verdeckte zeigen dort etwas anderes.
  const seen = tiles.filter(({ center: [x, y], shown }) => {
    const [r, g, b, a] = look(x, y);
    const [tr, tg, tb] = rgb(shown);
    return a > 240 && Math.abs(r - tr) + Math.abs(g - tg) + Math.abs(b - tb) < 105;
  });
  const roofs = seen.filter(({ roof }) => roof);
  const walls: Spot[] = seen.filter(({ roof }) => !roof).map((tile) => ({ at: tile.center, tile }));
  const surfaces: Spot[] = seen.map((tile) => ({ at: tile.center, tile }));
  // Eigene Bilder verraten nicht, was Wand oder Dach ist, und der Fels einer Mine hat keine Kacheln: gleichmäßig über die deckende Fläche.
  for (let i = 0; (rocky || seen.length === 0) && i < 900; i += 1) {
    const at: Point = [(rng() - 0.5) * width * 0.8, -rng() * anchorY];
    if (look(...at)[3] <= 240 || look(at[0], at[1] - 5)[3] <= 240) continue;
    surfaces.push({ at, tile: null });
    walls.push({ at, tile: null });
  }
  const any = (from: readonly Spot[]): Spot | undefined => from[Math.floor(rng() * from.length)];
  const count = (per100: number): number => Math.round((per100 * width) / 100);
  for (const tile of roofs) if (rng() < amount.holes) hole(ctx, tile, rng);
  const onRoof: Spot[] = roofs.map((tile) => ({ at: tile.center, tile }));
  /** Setzt so viele Schäden, wie die Stufe verlangt, an zufällige Stellen. */
  const scatter = (per100: number, from: readonly Spot[], draw: (at: Point) => void): void => {
    for (let i = 0; i < count(per100); i += 1) {
      const spot = any(from);
      if (spot) draw(spot.at);
    }
  };
  scatter(amount.planks, onRoof.length ? onRoof : walls, (at) => planks(ctx, at, rng));
  scatter(amount.cracks, walls.length ? walls : surfaces, ([x, y]) => {
    const length = 5 + rng() * (4 + level * 3);
    crack(ctx, [x, y - length], length, rng);
  });
  scatter(amount.moss, surfaces, (at) => moss(ctx, at, 2 + rng() * (1.4 + level), rng));
  // Staubschleier von unten und alles Überstehende abschneiden.
  ctx.globalCompositeOperation = 'destination-over';
  const veil = ctx.createLinearGradient(0, -anchorY * 0.75, 0, 12);
  veil.addColorStop(0, `rgba(120,108,92,${amount.dust * 0.55})`);
  veil.addColorStop(1, `rgba(96,78,62,${amount.dust * 1.3})`);
  ctx.fillStyle = veil;
  ctx.fillRect(-anchorX, -anchorY, width, height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(image, -anchorX, -anchorY, width, height);
  return surface;
}

const mirror = ([x, y]: Point): Point => [-x, y];

export function paintWear(nation: NationId, type: BuildingId, level: WearLevel, turned = false): Surface {
  const { result: { surface }, tiles } = recordTiles(() => paintBuilding(nation, type, { turned, part: type === 'plantation' ? 'base' : 'whole' }));
  const { canvas, width, height, anchorX, anchorY } = surface;
  // Ein gedrehtes Haus merkt sich seine Kacheln so, wie sie vor dem Spiegeln lagen.
  const placed = turned ? tiles.map((tile) => ({ ...tile, center: mirror(tile.center), points: tile.points.map(mirror) })) : tiles;
  return overlay({ image: canvas, width, height, anchorX, anchorY }, placed, level, type.length * 57 + nation.length, type === 'mine');
}

/** Auflage für ein eigenes PNG, allein aus dessen Umriss. */
export function wearFor(image: HTMLCanvasElement | HTMLImageElement, scale: number, anchor: readonly [number, number], level: WearLevel): Surface {
  const [pixelsX, pixelsY] = image instanceof HTMLCanvasElement ? [image.width, image.height] : [image.naturalWidth, image.naturalHeight];
  const width = pixelsX / scale;
  const height = pixelsY / scale;
  return overlay({ image, width, height, anchorX: width * anchor[0], anchorY: height * anchor[1] }, [], level, Math.round(width));
}
