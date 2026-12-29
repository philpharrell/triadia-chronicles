import type { TorusSize } from '../core/torus';
import { tileToWorld } from '../core/iso';

/** Sichtbarer Ausschnitt in Weltpixeln, ungewickelt rund um die Kameramitte. */
export interface View {
  left: number;
  top: number;
  right: number;
  bottom: number;
  zoom: number;
  /** Bildschirmpixel je CSS-Pixel, auf Retina-Bildschirmen 2. */
  density: number;
}

export type ImageVisitor = (x: number, y: number) => void;

/**
 * Ruft `visit` mit den Weltpixeln jeder Torus-Kopie des Punkts auf, die im Ausschnitt liegt.
 * Bei kleinem Zoom kann derselbe Punkt mehrfach auf dem Bildschirm stehen.
 */
export function forEachImage(size: TorusSize, tileX: number, tileY: number, view: View, margin: number, visit: ImageVisitor): void {
  const base = tileToWorld(tileX, tileY);
  const stepX = tileToWorld(size.width, 0);
  const stepY = tileToWorld(0, size.height);
  const left = view.left - margin;
  const right = view.right + margin;
  const top = view.top - margin;
  const bottom = view.bottom + margin;
  // Ecken des Ausschnitts in ganzen Perioden: i läuft entlang x, j entlang y.
  const determinant = stepX.x * stepY.y - stepY.x * stepX.y;
  let minI = Infinity;
  let maxI = -Infinity;
  for (const cx of [left, right]) {
    for (const cy of [top, bottom]) {
      const i = ((cx - base.x) * stepY.y - (cy - base.y) * stepY.x) / determinant;
      minI = Math.min(minI, i);
      maxI = Math.max(maxI, i);
    }
  }
  for (let i = Math.floor(minI); i <= Math.ceil(maxI); i += 1) {
    const ox = base.x + stepX.x * i;
    const oy = base.y + stepX.y * i;
    const from = Math.ceil((top - oy) / stepY.y);
    const to = Math.floor((bottom - oy) / stepY.y);
    for (let j = from; j <= to; j += 1) {
      const x = ox + stepY.x * j;
      if (x >= left && x <= right) visit(x, oy + stepY.y * j);
    }
  }
}
