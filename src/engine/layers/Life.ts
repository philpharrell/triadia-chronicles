import type { Emitter } from '../../assets/kit/surface';
import type { SpritePool } from '../SpritePool';
import type { TextureStore } from '../TextureStore';

export type LifeKind = Extract<Emitter['kind'], 'bubble' | 'gear' | 'glint' | 'motes' | 'notes' | 'papers'>;
export interface LifeSpot { x: number; y: number; depth: number; offset: number; tint: number; alpha: number }

const LIFE = new Set<string>(['bubble', 'gear', 'glint', 'motes', 'notes', 'papers']);
export const isLife = (kind: Emitter['kind']): kind is LifeKind => LIFE.has(kind);

const tintOf = (color: string | undefined, fallback: number): number => {
  const value = color ? Number.parseInt(color.slice(1), 16) : Number.NaN;
  return Number.isNaN(value) ? fallback : value;
};
/** Fester Zufallswert 0..1 je Teilchen und Umlauf. */
const dice = (seed: number): number => { const v = Math.sin(seed * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/** Blasen, Zahnräder, Glanz, Schwebeteilchen, Noten und fliegende Blätter an arbeitenden Gebäuden. */
export function drawLife(pool: SpritePool, store: TextureStore, time: number, kind: LifeKind, size: number, color: string | undefined, spot: LifeSpot): void {
  const { x, y, depth, offset, tint, alpha } = spot;
  switch (kind) {
    case 'bubble':
      for (let i = 0; i < 4; i += 1) {
        const clock = time * 0.42 + offset + i * 0.27;
        const age = clock - Math.floor(clock);
        const side = dice(Math.floor(clock) + i * 3.1) * 2 - 1;
        const bubble = pool.effect(store.effect('bubble'), x + side * size * 0.5 + Math.sin(time * 3 + i) * 1.4, y - age * (12 + size), (0.16 + size * 0.026) * (0.5 + age * 0.7), depth);
        bubble.tint = tintOf(color, 0xffffff);
        bubble.alpha = alpha * Math.min(1, age * 6) * Math.min(1, (1 - age) * 5);
      }
      break;
    case 'gear': {
      const wheel = pool.effect(store.effect('gear'), x, y, size / 12, depth);
      wheel.rotation = time * 0.7 + offset;
      wheel.tint = tint;
      wheel.alpha = alpha;
      break;
    }
    case 'glint': {
      const beat = (time * 0.36 + offset) % 1;
      if (beat < 0 || beat > 0.3) break;
      const flash = pool.effect(store.effect('twinkle'), x, y, (size / 11) * Math.sin((beat / 0.3) * Math.PI), depth);
      flash.rotation = beat * 1.6;
      flash.blendMode = 'add';
      flash.tint = tintOf(color, 0xfff4c8);
      flash.alpha = alpha * 0.9;
      break;
    }
    case 'motes':
      for (let i = 0; i < 6; i += 1) {
        const clock = time * 0.13 + offset + i / 6;
        const age = clock - Math.floor(clock);
        const angle = i * 2.4 + time * 0.3;
        const mote = pool.effect(store.effect('twinkle'), x + Math.cos(angle) * size * 0.8, y + size * 0.4 - age * size * 1.1 + Math.sin(angle) * size * 0.2, 0.22 + 0.12 * Math.sin(time * 4 + i), depth);
        mote.blendMode = 'add';
        mote.tint = tintOf(color, 0xfff0a0);
        mote.alpha = alpha * Math.sin(age * Math.PI);
      }
      break;
    case 'notes':
      for (let i = 0; i < 3; i += 1) {
        const clock = time * 0.19 + offset + i / 3;
        const age = clock - Math.floor(clock);
        const note = pool.effect(store.effect(i % 2 ? 'note/1' : 'note/0'), x + Math.sin(time * 1.5 + i * 2.1) * 6 + (i - 1) * 7, y - age * 34, (size / 13) * (0.7 + age * 0.3), depth);
        note.rotation = Math.sin(time * 2 + i * 1.3) * 0.22;
        note.alpha = alpha * Math.min(1, age * 5) * Math.min(1, (1 - age) * 3);
      }
      break;
    case 'papers':
      for (let i = 0; i < 2; i += 1) {
        const clock = time * 0.15 + offset + i * 0.5;
        const age = clock - Math.floor(clock);
        const sheet = pool.effect(store.effect('sheet'), x + age * 24 + Math.sin(time * 1.9 + i * 3) * 4, y - Math.sin(age * Math.PI) * 15 + age * 8, size / 17, depth);
        sheet.rotation = Math.sin(time * 2.3 + i * 2) * 0.7;
        sheet.scale.x *= 0.45 + 0.55 * Math.abs(Math.cos(time * 1.7 + i));
        sheet.tint = tint;
        sheet.alpha = alpha * Math.min(1, age * 5) * Math.min(1, (1 - age) * 4);
      }
      break;
  }
}
