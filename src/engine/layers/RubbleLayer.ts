import type { RubbleState } from '../../core/contracts';
import type { RubbleLevel } from '../../assets/buildings/debris';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { SpritePool } from '../SpritePool';
import { forEachImage } from '../view';
import type { Frame, Layers } from './scene';
import { fogAlpha, fogTint } from './scene';

/** Der Haufen schrumpft in drei Stufen mit dem übrigen Stein. */
export const rubbleKey = ({ nation, stone, maxStone }: RubbleState): SpriteKey =>
  `rubble/${nation}/${Math.min(3, Math.max(1, Math.ceil((stone / Math.max(1, maxStone)) * 3))) as RubbleLevel}`;

/** Bauschutt abgerissener Gebäude. */
export class RubbleLayer {
  private readonly pool: SpritePool;
  private readonly shadows: SpritePool;

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.objects);
    this.shadows = new SpritePool(layers.shadows);
  }

  update({ state: { rubble, map }, store, fog, view, hover }: Frame): void {
    this.pool.begin();
    this.shadows.begin();
    for (const heap of rubble) {
      const level = fog.level(heap.x, heap.y);
      const alpha = fogAlpha(level);
      if (alpha < 0.01) continue;
      const key = rubbleKey(heap);
      const art = store.get(key);
      if (!art) continue;
      const shadow = store.shadow(key);
      forEachImage(map, heap.x + 0.5, heap.y + 0.5, view, 60, (x, y) => {
        if (shadow) this.shadows.effect(shadow, x, y).alpha = alpha * 0.44;
        // Schutt ist begehbar, deshalb liegt er hinter jedem, der auf der Kachel steht.
        const sprite = this.pool.frame(art, 0, x, y, 1, y - 6);
        if (!sprite) return;
        // Jede zweite Kachel gespiegelt, damit ein großer Abriss nicht gestempelt aussieht.
        if ((heap.x + heap.y) % 2 === 1) sprite.scale.x = -sprite.scale.x;
        sprite.alpha = alpha;
        sprite.tint = fogTint(level);
        if (hover?.kind === 'rubble' && hover.id === heap.id) this.pool.highlight(sprite);
      });
    }
    this.pool.end();
    this.shadows.end();
  }
}
