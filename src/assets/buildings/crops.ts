import type { NationId } from '../../core/contracts';
import type { Brush } from '../kit/brush';
import { css, jitter, lit } from '../kit/color';
import { project } from '../kit/iso3d';
import type { Surface } from '../kit/surface';
import { dab, line } from '../kit/surface';
import { MUSHROOM_CAPS, mushroom } from './azurier';
import { grub } from './khitari';
import { paintLayers } from './paintBuilding';
import { cocoaTree } from './sylvaris';

export const CROP_STAGES = ['sprout', 'young', 'ripe'] as const;
export type CropStage = (typeof CROP_STAGES)[number];
export type CropVariant = 0 | 1 | 2;

/** Kleiner Trieb mit zwei Blättern in einem frischen Erdhügel. */
function seedling(b: Brush, leaf: string, height: number): void {
  for (let i = 0; i < 16; i += 1) {
    const [px, py] = project([(b.rng() - 0.5) * 0.22, (b.rng() - 0.5) * 0.22, 0.6]);
    dab(b.ctx, px, py, 2.6, 1.4, 0, css(lit(jitter('#7a4e38', 0.16, b.rng), 0.5 + b.rng() * 0.26)));
  }
  line(b.ctx, [[0, 0], [0.4, -height]], css(lit(leaf, 0.42)), 1.5);
  for (const side of [-1, 1]) {
    dab(b.ctx, side * 2.6, -height - 0.6, 2.8, 1.5, side * -0.45, css(lit(leaf, side < 0 ? 0.82 : 0.58)));
    dab(b.ctx, side * 2.2 - 0.3, -height - 1.1, 1.4, 0.5, side * -0.45, css(lit(leaf, 0.98)));
  }
}

/** Winzige Pilzknöpfe, die gerade aus der Erde kommen. */
function buttons(b: Brush, cap: string): void {
  for (const [x, y, s] of [[-0.05, 0.03, 0.34], [0.07, -0.05, 0.27], [0.06, 0.08, 0.24]] as const) mushroom(b, x, y, s, cap);
}

/** Helle Eier und eine frisch geschlüpfte Made. */
function brood(b: Brush, flip: number): void {
  for (const [x, y] of [[-6, 0.6], [-2.6, -2], [3.4, -2.4], [6.2, 0.2], [1.2, 1.6]] as const) {
    dab(b.ctx, x * flip + 0.4, y + 0.4, 1.9, 1.5, 0.3, '#8a5a38');
    dab(b.ctx, x * flip, y, 1.7, 1.35, 0.3, '#f6e3b8');
    dab(b.ctx, x * flip - 0.5, y - 0.5, 0.7, 0.45, 0.3, '#fffbe8');
  }
  grub(b, 0, 0, 0.34, flip);
}

const PAINT: Record<NationId, Record<CropStage, (b: Brush, variant: CropVariant) => void>> = {
  azurier: {
    sprout: (b, variant) => buttons(b, MUSHROOM_CAPS[variant]),
    young: (b, variant) => mushroom(b, 0, 0, 0.78, MUSHROOM_CAPS[variant]),
    ripe: (b, variant) => mushroom(b, 0, 0, 1, MUSHROOM_CAPS[variant]),
  },
  sylvaris: {
    sprout: (b) => seedling(b, '#58ad54', 5),
    young: (b) => cocoaTree(b, 0, 0, 0.86, false),
    ripe: (b) => cocoaTree(b, 0, 0, 1),
  },
  khitari: {
    sprout: (b, variant) => brood(b, variant ? 1 : -1),
    young: (b, variant) => grub(b, 0, 0, 0.72, variant ? 1 : -1),
    ripe: (b, variant) => grub(b, 0, 0, 1, variant ? 1 : -1),
  },
};

/** Eine Pflanze der Plantage in Normalgröße, die Engine skaliert sie auf ihren Platz. */
export function paintCrop(nation: NationId, stage: CropStage, variant: CropVariant): Surface {
  const sheet = { width: 40, height: 46, anchorX: 20, anchorY: 37, seed: stage.length * 91 + variant * 37 + nation.length, size: 1 };
  // Fast derselbe Feinschliff wie beim ganzen Gebäude, damit reife Beete genau dazu passen.
  return paintLayers(nation, sheet, {}, { rim: 0.42, outline: 0.5, sun: 0.02 }, (b) => PAINT[nation][stage](b, variant)).surface;
}
