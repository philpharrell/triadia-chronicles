import type { TilePos } from './contracts';

export function wrap(value: number, size: number): number {
  // "+ 0" macht aus -0 eine normale 0.
  const r = (value % size) + 0;
  const positive = r < 0 ? r + size : r;
  return positive >= size ? 0 : positive;
}

/** Kürzester vorzeichenbehafteter Weg von a nach b. */
export function wrapDelta(a: number, b: number, size: number): number {
  const d = wrap(b - a, size);
  return d > size / 2 ? d - size : d;
}

export interface TorusSize { readonly width: number; readonly height: number }

export function torusDistance(size: TorusSize, a: TilePos, b: TilePos): number {
  return Math.hypot(wrapDelta(a.x, b.x, size.width), wrapDelta(a.y, b.y, size.height));
}

/** Index der Kachel, die den Punkt enthält. */
export function tileIndex(size: TorusSize, x: number, y: number): number {
  return Math.floor(wrap(y, size.height)) * size.width + Math.floor(wrap(x, size.width));
}
