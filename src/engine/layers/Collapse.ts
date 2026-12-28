import type { BuildingState } from '../../core/contracts';
import { SpritePool } from '../SpritePool';
import { forEachImage } from '../view';
import type { Frame, Layers } from './scene';

const SECONDS = 2.6;
const CLOUDS = 13;

interface Known { x: number; y: number; size: number; seen: number }
interface Fall { x: number; y: number; size: number; age: number; seed: number }

/** Staubwolken, wo eben noch ein fertiges Haus stand. Die Simulation meldet nichts, das Verschwinden genügt. */
export class Collapse {
  private readonly pool: SpritePool;
  private readonly known = new Map<number, Known>();
  private readonly falls: Fall[] = [];
  private tick = 0;

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.effects);
  }

  reset(): void {
    this.known.clear();
    this.falls.length = 0;
  }

  /** Einmal je Bild für jedes fertige Gebäude. */
  stands({ id, x, y, size }: BuildingState): void {
    const known = this.known.get(id);
    if (known) known.seen = this.tick;
    else this.known.set(id, { x: x + size / 2, y: y + size / 2, size, seen: this.tick });
  }

  update({ state, fog, view, store, dt }: Frame): void {
    for (const [id, { seen, ...place }] of this.known) {
      if (seen === this.tick) continue;
      this.known.delete(id);
      if (fog.isVisible(place.x, place.y)) this.falls.push({ ...place, age: 0, seed: id });
    }
    this.tick += 1;
    this.pool.begin();
    for (let i = this.falls.length - 1; i >= 0; i -= 1) {
      const fall = this.falls[i];
      if (!fall) continue;
      fall.age += dt / SECONDS;
      if (fall.age >= 1) {
        this.falls.splice(i, 1);
        continue;
      }
      const { age, size, seed } = fall;
      const spread = 1 - (1 - age) ** 3;
      forEachImage(state.map, fall.x, fall.y, view, 200, (x, y) => {
        for (let k = 0; k < CLOUDS; k += 1) {
          const angle = (k / CLOUDS) * Math.PI * 2 + seed;
          const reach = size * (10 + (k % 3) * 9) * (0.5 + spread * 0.9);
          const rise = (k % 4) * 9 * size * 0.5 * (1 - age) + spread * 15;
          const cloud = this.pool.effect(store.effect('dust'), x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.5 - rise, size * (0.34 + spread * 0.42), 0);
          cloud.rotation = seed + k + age * (k % 2 ? 0.7 : -0.7);
          cloud.alpha = Math.min(1, age * 14) * (1 - age) ** 1.3 * 0.9;
        }
      });
    }
    this.pool.end();
  }
}
