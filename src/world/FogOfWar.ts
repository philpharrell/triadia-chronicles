import type { FogOfWar, FogSource, MapData } from '../core/contracts';
import { Fog } from '../core/contracts';
import { wrap } from '../core/torus';

class TileFog implements FogOfWar {
  readonly values: Uint8Array;
  enabled = true;
  private readonly seen: Uint8Array;
  private changes = 0;

  constructor(private readonly width: number, private readonly height: number) {
    this.values = new Uint8Array(width * height);
    this.seen = new Uint8Array(width * height);
  }

  get revision(): number { return this.changes; }

  update(sources: readonly FogSource[]): void {
    this.seen.fill(0);
    for (const source of sources) this.reveal(source);
    let changed = false;
    for (let i = 0; i < this.values.length; i += 1) {
      const old = this.values[i];
      const next = this.seen[i] ? Fog.Visible : old === Fog.Hidden ? Fog.Hidden : Fog.Explored;
      if (next === old) continue;
      this.values[i] = next;
      changed = true;
    }
    if (changed) this.changes += 1;
  }

  /** Markiert zeilenweise alle Kacheln, deren Mitte im Kreis liegt. */
  private reveal({ x, y, radius }: FogSource): void {
    const { width, height, seen } = this;
    if (radius <= 0) return;
    const reachY = Math.min(radius, height / 2);
    for (let row = Math.ceil(y - reachY - 0.5); row + 0.5 <= y + reachY; row += 1) {
      const dy = row + 0.5 - y;
      const half = Math.min(width / 2, Math.sqrt(Math.max(0, radius * radius - dy * dy)));
      const base = wrap(row, height) * width;
      for (let column = Math.ceil(x - half - 0.5); column + 0.5 <= x + half; column += 1) {
        seen[base + wrap(column, width)] = 1;
      }
    }
  }
}

export function createFog(map: MapData): FogOfWar {
  return new TileFog(map.width, map.height);
}
