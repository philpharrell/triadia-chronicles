import type { FogOfWar, MapData } from '../../core/contracts';
import { Fog } from '../../core/contracts';
import { tileIndex } from '../../core/torus';

/** Helligkeit je Nebelstufe: verborgen, erkundet, sichtbar. */
const LEVELS: Record<number, number> = { [Fog.Hidden]: 0, [Fog.Explored]: 0.5, [Fog.Visible]: 1 };
const FADE_PER_SECOND = 1.7;

/** Weich nachlaufende Nebelwerte je Kachel für Bodenshader und Figuren. */
export class FogField {
  readonly pixels: Uint8Array;
  private readonly levels: Float32Array;
  private seenRevision = -1;
  private seenEnabled: boolean | null = null;
  private settled = false;

  constructor(private readonly map: MapData, private readonly fog: FogOfWar) {
    const size = map.width * map.height;
    this.pixels = new Uint8Array(size * 4).fill(255);
    this.levels = new Float32Array(size);
    for (let i = 0; i < size; i += 1) this.levels[i] = this.target(i);
    this.writePixels();
  }

  /** 0 verborgen, 0.5 erkundet, 1 sichtbar, dazwischen im Übergang. */
  level(x: number, y: number): number {
    return this.levels[tileIndex(this.map, x, y)] ?? 0;
  }

  /** Tatsächlicher Zustand ohne Überblendung, für Auswahl und Tiere. */
  isVisible(x: number, y: number): boolean {
    return !this.fog.enabled || this.fog.values[tileIndex(this.map, x, y)] === Fog.Visible;
  }

  isHidden(x: number, y: number): boolean {
    return this.fog.enabled && this.fog.values[tileIndex(this.map, x, y)] === Fog.Hidden;
  }

  /** Liefert true, solange sich etwas ändert. */
  update(dt: number): boolean {
    if (this.fog.revision !== this.seenRevision || this.fog.enabled !== this.seenEnabled) {
      this.seenRevision = this.fog.revision;
      this.seenEnabled = this.fog.enabled;
      this.settled = false;
    }
    if (this.settled) return false;
    const step = FADE_PER_SECOND * dt;
    let moving = false;
    for (let i = 0; i < this.levels.length; i += 1) {
      const level = this.levels[i] ?? 0;
      const gap = this.target(i) - level;
      if (gap === 0) continue;
      moving = true;
      this.levels[i] = Math.abs(gap) <= step ? level + gap : level + Math.sign(gap) * step;
    }
    this.settled = !moving;
    if (moving) this.writePixels();
    return moving;
  }

  private target(i: number): number {
    return this.fog.enabled ? LEVELS[this.fog.values[i] ?? 0] ?? 0 : 1;
  }

  private writePixels(): void {
    for (let i = 0; i < this.levels.length; i += 1) this.pixels[i * 4] = Math.round((this.levels[i] ?? 0) * 255);
  }
}
