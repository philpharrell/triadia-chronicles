import type { NationId } from '../../core/contracts';
import { BANNER_FRAMES, FLAME_FRAMES } from '../../assets/effects';
import type { Emitter } from '../../assets/kit/surface';
import { SpritePool } from '../SpritePool';
import type { EffectSprite } from '../TextureStore';
import { drawLife, isLife } from './Life';
import type { Frame, Layers } from './scene';

const PUFFS = 5;
const SPARKS = 4;

/** Stelle, an der Rauch, Licht oder Stoff eines Gebäudes erscheint. */
export interface Spot { x: number; y: number; seed: number; tint: number; alpha: number; nation: NationId; busy: boolean }

/** Rauch, Feuer, Fensterlicht und Fahnen der Gebäude. */
export class Atmosphere {
  private readonly smoke: SpritePool;
  private readonly lights: SpritePool;

  /** `objects` nimmt Flammen und Fahnen auf, die zum Gebäude selbst gehören. */
  constructor(layers: Layers, private readonly objects: SpritePool) {
    this.lights = new SpritePool(layers.effects);
    this.smoke = new SpritePool(layers.effects);
  }

  begin(): void {
    this.lights.begin();
    this.smoke.begin();
  }

  end(): void {
    this.lights.end();
    this.smoke.end();
  }

  emit({ store, time }: Frame, { kind, x: ox, y: oy, size, color }: Emitter, spot: Spot): void {
    const { x, y, seed, tint, alpha, busy } = spot;
    const px = x + ox;
    const py = y + oy;
    const offset = seed * 1.37 + ox * 0.31 + oy * 0.17;
    if (isLife(kind)) {
      // Zahnräder gehören zum Gebäude, alles andere schwebt darüber.
      drawLife(kind === 'gear' ? this.objects : this.lights, store, time, kind, size, color, { x: px, y: py, depth: y + 0.01, offset: Math.abs(offset), tint, alpha });
      return;
    }
    switch (kind) {
      case 'smoke':
        for (let i = 0; i < PUFFS; i += 1) {
          const age = (time * 0.16 + offset + i / PUFFS) % 1;
          const drift = age * age * 17 + Math.sin(time * 0.8 + i * 2 + offset) * 2.4 * age;
          const puff = this.smoke.effect(store.effect('puff'), px + drift, py - age * 38, (size / 18) * (0.45 + age * 1.65));
          puff.alpha = alpha * Math.min(1, age * 7) * (1 - age) ** 1.4 * 0.85;
          puff.tint = tint;
        }
        break;
      case 'torch': {
        const index = Math.floor(time * 11 + offset) % FLAME_FRAMES;
        const flame = this.objects.effect(store.effect(`flame/${Math.abs(index)}`), px, py + 2, size / 5, y + 0.01);
        flame.alpha = alpha;
        this.light(store.effect('glow'), px, py - 2, size / 5, alpha * (0.6 + flicker(time * 1.7, offset) * 0.3));
        break;
      }
      case 'window': {
        // Im Unterricht wird das Licht in den Fenstern lebhafter.
        const level = busy ? 0.46 + 0.26 * Math.sin(time * 2.6 + offset) : 0.3 + flicker(time * 0.5, offset) * 0.18;
        this.light(store.effect('glow'), px, py - size * 0.1, (size / 22) * (busy ? 1.2 : 1), alpha * level);
        break;
      }
      case 'glow':
        this.light(store.effect('glow'), px, py, size / 18, alpha * 0.11);
        break;
      case 'banner': {
        const index = Math.floor(time * 9 + offset) % BANNER_FRAMES;
        const banner = this.objects.effect(store.effect(`banner/${spot.nation}/${Math.abs(index)}`), px, py, size / 14, y + 0.02);
        banner.alpha = alpha;
        banner.tint = tint;
        break;
      }
    }
  }

  /** Aufsteigende Funken über einer Schule, in der gerade jemand lernt. */
  sparks({ store, time }: Frame, { x, y, seed, alpha }: Spot, height: number, reach: number): void {
    const art = store.get('particle/spark');
    if (!art) return;
    for (let i = 0; i < SPARKS; i += 1) {
      const age = (time * 0.24 + seed * 0.13 + i / SPARKS) % 1;
      const side = Math.sin(i * 2.4 + seed) * reach + Math.sin(time * 1.3 + i * 1.7) * 4;
      const spark = this.lights.frame(art, 0, x + side, y - height * (0.72 + age * 0.44), 0.75 + 0.5 * Math.sin(age * Math.PI), 0);
      if (!spark) return;
      spark.alpha = alpha * Math.sin(age * Math.PI) ** 0.8;
      spark.blendMode = 'add';
    }
  }

  private light(source: EffectSprite, x: number, y: number, scale: number, alpha: number): void {
    const glow = this.lights.effect(source, x, y, scale);
    glow.blendMode = 'add';
    glow.alpha = alpha;
  }
}

/** Unruhiges, aber stetiges Flackern 0..1. */
function flicker(time: number, offset: number): number {
  return 0.5 + 0.28 * Math.sin(time * 7.3 + offset) + 0.22 * Math.sin(time * 12.1 + offset * 2.3);
}
