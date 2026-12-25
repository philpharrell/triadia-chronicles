import { Rectangle, Texture } from 'pixi.js';
import type { BuildingState } from '../../core/contracts';
import { BANNER_FRAMES, FLAME_FRAMES } from '../../assets/effects';
import type { Emitter } from '../../assets/kit/surface';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { SpritePool } from '../SpritePool';
import type { Sprite2D } from '../TextureStore';
import { forEachImage } from '../view';
import type { Frame, Layers } from './scene';
import { fogAlpha, fogTint } from './scene';

const MARGIN = 300;
const PUFFS = 5;
const BUILD_STEPS = 12;

export const buildingKey = ({ nation, type }: BuildingState): SpriteKey => `building/${nation}/${type}`;

/** Gebäude samt Schatten, Rauch, Fackeln, Fensterlicht und Bannern. */
export class BuildingLayer {
  private readonly pool: SpritePool;
  private readonly shadows: SpritePool;
  private readonly smoke: SpritePool;
  private readonly lights: SpritePool;
  /** Zuletzt gezeigte Grafik je Gebäude, bleibt beim Volkswechsel stehen, bis die neue fertig ist. */
  private readonly shown = new Map<number, SpriteKey>();
  private readonly partial = new Map<string, Texture>();

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.objects);
    this.shadows = new SpritePool(layers.shadows);
    this.lights = new SpritePool(layers.effects);
    this.smoke = new SpritePool(layers.effects);
  }

  /** Bei einer neuen Welt sind alle Gebäude-Ids neu vergeben. */
  reset(): void { this.shown.clear(); }

  update(frame: Frame): void {
    const { state: { settlement, map }, view, store, fog } = frame;
    for (const pool of [this.pool, this.shadows, this.smoke, this.lights]) pool.begin();
    for (const building of settlement.buildings) {
      const wanted = buildingKey(building);
      const ready = store.get(wanted);
      if (ready) this.shown.set(building.id, wanted);
      const key = this.shown.get(building.id);
      const art = ready ?? (key ? store.get(key) : null);
      if (!art || !key) continue;
      const centerX = building.x + building.size / 2;
      const centerY = building.y + building.size / 2;
      const level = Math.max(fog.level(centerX, centerY), fog.level(building.door.x, building.door.y));
      const alpha = fogAlpha(level);
      if (alpha < 0.01) continue;
      forEachImage(map, centerX, centerY, view, MARGIN, (x, y) => {
        this.draw(frame, building, key, art, x, y, level, alpha);
      });
    }
    for (const pool of [this.pool, this.shadows, this.smoke, this.lights]) pool.end();
  }

  private draw(frame: Frame, building: BuildingState, key: SpriteKey, art: Sprite2D, x: number, y: number, level: number, alpha: number): void {
    const { store } = frame;
    const tint = fogTint(level);
    const finished = building.construction >= 1;
    const shadow = store.shadow(key);
    if (shadow && finished) this.shadows.effect(shadow, x, y).alpha = alpha * 0.5;
    if (!finished) {
      const site = this.pool.effect(store.effect('site'), x, y, building.size, y - 0.02);
      site.alpha = alpha;
      site.tint = tint;
    }
    const step = Math.floor(building.construction * BUILD_STEPS);
    if (!finished && step === 0) return;
    const texture = finished ? art.frames[0] : this.partialTexture(key, art, step / BUILD_STEPS);
    if (!texture) return;
    // Bei Teilbildern wandert der Anker mit, weil oben Pixel fehlen.
    const cut = finished ? 0 : 1 - texture.frame.height / (art.frames[0]?.frame.height ?? 1);
    const sprite = this.pool.take(texture, art.anchorX, (art.anchorY - cut) / (1 - cut), art.unit, x, y, y);
    sprite.alpha = alpha;
    sprite.tint = tint;
    if (frame.hover?.kind === 'building' && frame.hover.id === building.id) this.pool.highlight(sprite);
    if (!finished) return;
    for (const emitter of art.emitters) this.emit(frame, emitter, x, y, building.id, tint, alpha);
  }

  private emit({ store, time }: Frame, { kind, x: ox, y: oy, size }: Emitter, x: number, y: number, seed: number, tint: number, alpha: number): void {
    const px = x + ox;
    const py = y + oy;
    const offset = seed * 1.37 + ox * 0.31 + oy * 0.17;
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
        const flame = this.pool.effect(store.effect(`flame/${Math.abs(index)}`), px, py + 2, size / 5, y + 0.01);
        flame.alpha = alpha;
        this.light(store.effect('glow'), px, py - 2, size / 5, alpha * (0.6 + flicker(time * 1.7, offset) * 0.3));
        break;
      }
      case 'window':
        this.light(store.effect('glow'), px, py - size * 0.1, size / 22, alpha * (0.3 + flicker(time * 0.5, offset) * 0.18));
        break;
      case 'glow':
        this.light(store.effect('glow'), px, py, size / 18, alpha * 0.11);
        break;
      case 'banner': {
        const index = Math.floor(time * 9 + offset) % BANNER_FRAMES;
        const nation = this.nationOf(seed) ?? 'azurier';
        const banner = this.pool.effect(store.effect(`banner/${nation}/${Math.abs(index)}`), px, py, size / 14, y + 0.02);
        banner.alpha = alpha;
        banner.tint = tint;
        break;
      }
    }
  }

  private nationOf(id: number): BuildingState['nation'] | undefined {
    const nation = this.shown.get(id)?.split('/')[1];
    return nation as BuildingState['nation'] | undefined;
  }

  private light(source: Parameters<SpritePool['effect']>[0], x: number, y: number, scale: number, alpha: number): void {
    const glow = this.lights.effect(source, x, y, scale);
    glow.blendMode = 'add';
    glow.alpha = alpha;
  }

  /** Das untere Stück der fertigen Grafik: Das Gebäude wächst beim Bau in die Höhe. */
  private partialTexture(key: SpriteKey, art: Sprite2D, share: number): Texture | undefined {
    const full = art.frames[0];
    if (!full) return undefined;
    const id = `${key}:${share}`;
    const known = this.partial.get(id);
    if (known) return known;
    const { x, y, width, height } = full.frame;
    const visible = Math.max(1, Math.round(height * (1 - art.anchorY + art.anchorY * share)));
    const texture = new Texture({ source: full.source, frame: new Rectangle(x, y + height - visible, width, visible) });
    this.partial.set(id, texture);
    return texture;
  }
}

/** Unruhiges, aber stetiges Flackern 0..1. */
function flicker(time: number, offset: number): number {
  return 0.5 + 0.28 * Math.sin(time * 7.3 + offset) + 0.22 * Math.sin(time * 12.1 + offset * 2.3);
}
