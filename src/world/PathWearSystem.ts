import type { MapData, PathWear } from '../core/contracts';
import { tileIndex } from '../core/torus';

/** Sichtbare Stufen zwischen unberührt und festgetreten. */
const LEVELS = 12;
/** Verlust pro Sekunde: ein verlassener, voller Pfad wächst in rund zehn Minuten zu. */
const REGROW_PER_SECOND = 1 / 600;
const REGROW_INTERVAL = 1;
const MAX_SPEED_BONUS = 0.5;

const smoothstep = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

class PathWearSystem implements PathWear {
  readonly values: Float32Array;
  private readonly shown: Uint8Array;
  private readonly dirty = new Set<number>();
  private sinceRegrow = 0;

  constructor(private readonly map: MapData) {
    this.values = new Float32Array(map.width * map.height);
    this.shown = new Uint8Array(map.width * map.height);
  }

  stamp(x: number, y: number, amount: number): void {
    const i = tileIndex(this.map, x, y);
    // Auf Wasser entsteht kein Pfad.
    if (this.map.terrain[i] === 0) return;
    const value = this.values[i] ?? 0;
    // Je fester der Boden, desto weniger verändert ihn ein weiterer Schritt.
    this.values[i] = Math.min(1, value + amount * (1 - value * 0.7));
    this.mark(i);
  }

  speedFactor(x: number, y: number): number {
    return 1 + MAX_SPEED_BONUS * smoothstep(0.12, 0.85, this.values[tileIndex(this.map, x, y)] ?? 0);
  }

  tick(dt: number): void {
    this.sinceRegrow += dt;
    if (this.sinceRegrow < REGROW_INTERVAL) return;
    const loss = this.sinceRegrow * REGROW_PER_SECOND;
    this.sinceRegrow = 0;
    for (let i = 0; i < this.values.length; i += 1) {
      const value = this.values[i] ?? 0;
      if (value <= 0) continue;
      this.values[i] = Math.max(0, value - loss);
      this.mark(i);
    }
  }

  takeDirty(): number[] {
    const result = [...this.dirty];
    this.dirty.clear();
    return result;
  }

  private mark(i: number): void {
    const value = this.values[i] ?? 0;
    const level = Math.round(value * LEVELS);
    if (level === this.shown[i]) return;
    // Hysterese: ein Wert an der Stufengrenze soll nicht ständig hin und her springen.
    if (Math.abs(value * LEVELS - (this.shown[i] ?? 0)) < 0.7) return;
    this.shown[i] = level;
    this.dirty.add(i);
  }
}

export function createPathWear(map: MapData): PathWear {
  return new PathWearSystem(map);
}
