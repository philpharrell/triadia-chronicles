/** Zusammenhängende Landflächen. Beantwortet „komme ich dorthin?“ ohne Wegsuche. */
import type { MapData, SimState } from '../core/contracts';
import { tileIndex } from '../core/torus';
import type { Pathfinder } from './pathfinding';

export const NO_REGION = -1;

export function fourNeighbors(map: MapData, tile: number): readonly [number, number, number, number] {
  const { width, height } = map;
  const x = tile % width;
  const count = width * height;
  return [
    x + 1 < width ? tile + 1 : tile + 1 - width,
    (tile + width) % count,
    x > 0 ? tile - 1 : tile - 1 + width,
    (tile - width + count) % count,
  ];
}

export class Regions {
  private readonly labels: Int32Array;
  private readonly queue: Int32Array;
  private signature = Number.NaN;

  constructor(private readonly state: SimState, private readonly paths: Pathfinder) {
    const count = state.map.width * state.map.height;
    this.labels = new Int32Array(count);
    this.queue = new Int32Array(count);
  }

  /** Beschriftet nur neu, wenn Gebäude hinzukamen oder verschwanden. */
  refresh(): void {
    let signature = 17;
    for (const { buildings } of this.state.cities) {
      for (const { id } of buildings) signature = (Math.imul(signature, 31) + id) | 0;
    }
    if (signature === this.signature) return;
    this.signature = signature;
    this.rebuild();
  }

  label(tile: number): number { return this.labels[tile] ?? NO_REGION; }

  connected(a: number, b: number): boolean {
    const label = this.label(a);
    return label !== NO_REGION && label === this.label(b);
  }

  /** Nächste Kachel der Region im Umkreis oder -1. */
  nearest(center: number, region: number, radius: number): number {
    const { map } = this.state;
    if (region === NO_REGION) return -1;
    const x = center % map.width;
    const y = Math.floor(center / map.width);
    const reach = Math.floor(radius);
    let best = -1;
    let bestDistance = Infinity;
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const distance = Math.hypot(dx, dy);
        if (distance > radius || distance >= bestDistance) continue;
        const tile = tileIndex(map, x + dx, y + dy);
        if (this.labels[tile] !== region) continue;
        best = tile;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Vier Nachbarn genügen: Diagonalen sind nur begehbar, wenn beide Seiten frei sind. */
  rebuild(): void {
    const { labels, queue, paths } = this;
    const { map } = this.state;
    labels.fill(NO_REGION);
    let next = 0;
    for (let seed = 0; seed < labels.length; seed += 1) {
      if (labels[seed] !== NO_REGION || !paths.isWalkable(seed)) continue;
      labels[seed] = next;
      queue[0] = seed;
      let size = 1;
      for (let head = 0; head < size; head += 1) {
        for (const tile of fourNeighbors(map, queue[head] ?? 0)) {
          if (labels[tile] !== NO_REGION || !paths.isWalkable(tile)) continue;
          labels[tile] = next;
          queue[size] = tile;
          size += 1;
        }
      }
      next += 1;
    }
  }
}
