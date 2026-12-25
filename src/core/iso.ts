import { CONFIG } from './Config';

const { halfWidth, halfHeight } = CONFIG.tile;

/** Kachelkoordinaten zu Weltpixeln (Zoom 1). Ganzzahlen treffen die obere Rautenecke, +0.5 die Mitte. */
export function tileToWorld(x: number, y: number): { x: number; y: number } {
  return { x: (x - y) * halfWidth, y: (x + y) * halfHeight };
}

export function worldToTile(x: number, y: number): { x: number; y: number } {
  const a = x / halfWidth;
  const b = y / halfHeight;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}
