/** Standplätze und Umkreissuche: Wo stellt sich ein Bürger hin, und was liegt am nächsten? */
import type { BuildingState, MapData, ResourceNode, TilePos } from '../core/contracts';
import { tileIndex, torusDistance } from '../core/torus';
import type { Claims } from './claims';
import { ClaimKind } from './claims';
import { tileCenter } from './movement';
import type { Navigator } from './navigation';
import type { Worker } from './worker';

/** Aufschlag, damit Bürger lieber neben als in Bäumen und Felsen stehen. */
const ROUGH_PENALTY = 0.7;

/**
 * Kachel mit dem kleinsten Wert von `rate`, von innen nach außen gesucht.
 * `rate` muss mindestens die übergebene Entfernung liefern oder Infinity, wenn die Kachel nicht taugt.
 */
export function searchRings(
  map: MapData, from: TilePos, radius: number, rate: (tile: number, distance: number, best: number) => number,
): number {
  const baseX = Math.floor(from.x);
  const baseY = Math.floor(from.y);
  const reach = Math.min(radius, Math.floor((Math.min(map.width, map.height) - 1) / 2));
  let best = -1;
  let bestScore = Infinity;
  for (let ring = 0; ring <= reach && ring < bestScore; ring += 1) {
    for (let dy = -ring; dy <= ring; dy += 1) {
      const stride = Math.abs(dy) === ring ? 1 : ring * 2;
      for (let dx = -ring; dx <= ring; dx += stride) {
        const distance = Math.hypot(dx, dy);
        if (distance >= bestScore) continue;
        const tile = tileIndex(map, baseX + dx, baseY + dy);
        const score = rate(tile, distance, bestScore);
        if (score >= bestScore) continue;
        best = tile;
        bestScore = score;
      }
    }
  }
  return best;
}

export class Places {
  constructor(private readonly nav: Navigator, private readonly claims: Claims) {}

  /** Freie Nachbarkachel eines Rohstoffs, notfalls seine eigene Kachel, sonst -1. */
  atNode(worker: Worker, node: ResourceNode): number {
    const own = this.nav.tileOf(node);
    const beside = this.best(worker, this.around(own % this.map.width, Math.floor(own / this.map.width), 1), worker.citizen);
    if (beside !== -1) return beside;
    return this.isUsable(worker, own, true) ? own : -1;
  }

  /** Freier Platz am Rand eines Gebäudes, möglichst nah an `toward`. Ohne Platz die Tür, sonst -1. */
  atBuilding(worker: Worker, building: BuildingState, toward: TilePos, exclusive: boolean): number {
    const door = this.nav.tileOf(building.door);
    const ring = this.around(building.x, building.y, building.size).filter((tile) => tile !== door);
    const spot = this.best(worker, ring, toward, exclusive);
    if (spot !== -1) return spot;
    return this.isUsable(worker, door, false) ? door : -1;
  }

  /** Freier, unbewachsener Warteplatz mit `min` bis `max` Kacheln Abstand oder -1. */
  waiting(worker: Worker, center: TilePos, min: number, max: number, avoid: ReadonlySet<number>): number {
    const origin = this.nav.tileOf(center);
    const here = tileCenter(this.nav.state, origin);
    return searchRings(this.map, center, Math.ceil(max), (tile, distance) => {
      if (avoid.has(tile) || this.map.nodeAt[tile] !== -1 || !this.isUsable(worker, tile, true)) return Infinity;
      const real = torusDistance(this.map, here, tileCenter(this.nav.state, tile));
      if (real < min || real > max) return Infinity;
      // Fester, aber unregelmäßiger Versatz je Kachel, damit niemand in Reih und Glied steht.
      return distance + ((tile * 7919) % 101) / 40;
    });
  }

  isUsable(worker: Worker, tile: number, exclusive: boolean): boolean {
    if (!this.nav.canReach(worker, tile)) return false;
    return !exclusive || this.claims.isFree(ClaimKind.Tile, tile, worker.citizen.id);
  }

  private get map(): MapData { return this.nav.state.map; }

  /** Kacheln, die eine quadratische Fläche umgeben. */
  private around(x: number, y: number, size: number): number[] {
    const tiles: number[] = [];
    for (let dy = -1; dy <= size; dy += 1) {
      for (let dx = -1; dx <= size; dx += 1) {
        if (dx >= 0 && dx < size && dy >= 0 && dy < size) continue;
        tiles.push(tileIndex(this.map, x + dx, y + dy));
      }
    }
    return tiles;
  }

  private best(worker: Worker, tiles: readonly number[], toward: TilePos, exclusive = true): number {
    let best = -1;
    let bestScore = Infinity;
    for (const tile of tiles) {
      if (!this.isUsable(worker, tile, exclusive)) continue;
      const score = torusDistance(this.map, toward, tileCenter(this.nav.state, tile))
        + (this.nav.paths.isRough(tile) ? ROUGH_PENALTY : 0);
      if (score >= bestScore) continue;
      best = tile;
      bestScore = score;
    }
    return best;
  }
}
