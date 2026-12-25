import type { TilePos } from '../core/contracts';
import { tileToWorld, worldToTile } from '../core/iso';
import type { TorusSize } from '../core/torus';

/**
 * Die Minimap zeigt genau einen Umlauf der Welt als Raute in derselben Blickrichtung wie das Spiel.
 * Bildkoordinaten laufen von 0 bis 1 über das umschließende Rechteck.
 */
export function minimapAspect(size: TorusSize): number {
  const { width, height } = worldBounds(size);
  return width / height;
}

export function worldBounds(size: TorusSize): { left: number; width: number; height: number } {
  const left = tileToWorld(0, size.height).x;
  return { left, width: tileToWorld(size.width, 0).x - left, height: tileToWorld(size.width, size.height).y };
}

/** Bildpunkt (0..1) zu ungewickelten Kachelkoordinaten. */
export function minimapToTile(size: TorusSize, u: number, v: number): TilePos {
  const { left, width, height } = worldBounds(size);
  return worldToTile(left + u * width, v * height);
}

export function isInsideMap(size: TorusSize, tile: TilePos): boolean {
  return tile.x >= 0 && tile.x < size.width && tile.y >= 0 && tile.y < size.height;
}

/** Alle Vielfachen von `size`, um die der Bereich [min,max] verschoben die Karte [0,size] berührt. */
export function wrapShifts(min: number, max: number, size: number): number[] {
  const shifts: number[] = [];
  for (let k = Math.floor(-max / size) + 1; min + k * size < size; k += 1) shifts.push(k * size);
  return shifts;
}
