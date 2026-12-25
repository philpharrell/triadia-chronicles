import type { Brush } from '../kit/brush';
import { createSurface } from '../kit/surface';

/**
 * Drei Pinsel für Boden samt Haus, Pflanzen und Vordergrund. Was nicht zum verlangten Teil gehört, malt ins Leere.
 * So verbraucht jede Fassung dieselben Zufallszahlen und alle Teile passen auf das ganze Bild.
 */
export function plotBrushes(b: Brush): { base: Brush; crop: Brush; front: Brush } {
  if (b.part === 'whole') return { base: b, crop: b, front: b };
  const { ctx } = createSurface(1, 1, 0, 0, 1);
  const blind: Brush = { ...b, ctx, ground: ctx, emitters: [] };
  return b.part === 'base' ? { base: b, crop: blind, front: blind } : { base: blind, crop: blind, front: b };
}
