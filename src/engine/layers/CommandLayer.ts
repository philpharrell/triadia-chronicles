import type { TilePos } from '../../core/contracts';
import { SpritePool } from '../SpritePool';
import { forEachImage } from '../view';
import type { Frame, Layers } from './scene';

const LIFE = 0.8;
/** Zwei Wellen kurz nacheinander. */
const DELAYS = [0, 0.17] as const;
const WARM = 0xffd488;
const REFUSED = 0xff5240;

interface Ripple extends TilePos { accepted: boolean; age: number }

/** Kurze Wellen am Ziel eines Laufbefehls, warm bei Zusage und rot, wenn kein Weg hinführt. */
export class CommandLayer {
  private readonly pool: SpritePool;
  private ripples: Ripple[] = [];

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.effects);
  }

  show({ x, y }: TilePos, accepted: boolean): void {
    this.ripples.push({ x, y, accepted, age: 0 });
  }

  reset(): void { this.ripples = []; }

  update({ store, state, view, dt }: Frame): void {
    this.pool.begin();
    const art = store.effect('ripple');
    // Weit herausgezoomt bleibt die Marke groß genug, um aufzufallen.
    const size = Math.max(1, 0.85 / view.zoom);
    for (const ripple of this.ripples) {
      ripple.age += dt;
      for (const delay of DELAYS) {
        const t = (ripple.age - delay) / (LIFE - delay);
        if (t <= 0 || t >= 1) continue;
        const scale = size * (0.2 + 0.8 * (1 - (1 - t) ** 3));
        forEachImage(state.map, ripple.x, ripple.y, view, 60, (x, y) => {
          const wave = this.pool.effect(art, x, y, scale);
          wave.alpha = (1 - t) ** 1.3;
          wave.tint = ripple.accepted ? WARM : REFUSED;
        });
      }
    }
    this.pool.end();
    if (this.ripples.some(({ age }) => age >= LIFE)) this.ripples = this.ripples.filter(({ age }) => age < LIFE);
  }
}
