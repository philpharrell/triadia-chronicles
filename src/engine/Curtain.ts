import { Rectangle, Texture } from 'pixi.js';
import type { Sprite2D } from './TextureStore';

/** Streifenbreite in Weltpixeln. Breitere Streifen lägen neben schmalen Figuren zu weit von deren Tiefe entfernt. */
export const STRIP = 8;

export interface Strip {
  texture: Texture;
  /** Linker Rand und Mitte ab dem Fußpunkt der Grafik in Weltpixeln. */
  left: number;
  center: number;
}

/**
 * Tiefe der beiden hinteren oder vorderen Kanten einer Grundfläche, relativ zur Mitte.
 * `edge` ist ihre halbe Bildhöhe, `across` der waagerechte Abstand von der Mitte.
 */
export const backEdge = (edge: number) => (across: number): number => Math.min(0, Math.abs(across) / 2 - edge) + 1;
export const frontEdge = (edge: number) => (across: number): number => Math.max(0, edge - Math.abs(across) / 2) - 1;

/**
 * Zäune und Leinen laufen schräg durch die Welt und haben keine einzelne Tiefe.
 * In senkrechte Streifen geschnitten steht jedes Stück richtig vor oder hinter Bürgern und Material.
 */
export class Curtain {
  private readonly cut = new WeakMap<Sprite2D, readonly Strip[]>();

  /** Die Streifen teilen sich die Textur der Grafik und entstehen nur einmal. */
  strips(art: Sprite2D): readonly Strip[] {
    const known = this.cut.get(art);
    if (known) return known;
    const whole = art.frames[0];
    const strips: Strip[] = [];
    if (whole) {
      const { frame: { x, y, width, height }, source } = whole;
      const step = Math.max(1, Math.round(STRIP / art.unit));
      for (let from = 0; from < width; from += step) {
        const wide = Math.min(step, width - from);
        const left = (from - art.anchorX * width) * art.unit;
        strips.push({ texture: new Texture({ source, frame: new Rectangle(x + from, y, wide, height) }), left, center: left + (wide * art.unit) / 2 });
      }
    }
    this.cut.set(art, strips);
    return strips;
  }
}
