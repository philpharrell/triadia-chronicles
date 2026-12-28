/** A* auf dem Torus: 8 Nachbarn, kein Eckenschneiden, Trampelpfade sind billiger. */
import type { SimState, TilePos } from '../core/contracts';
import { Terrain } from '../core/contracts';
import { tileIndex } from '../core/torus';

/** Wegkosten einer Kachel mit Baum oder Fels im Vergleich zu freiem Boden. */
export const NODE_TILE_COST = 4;
/** Höchster Wert von PathWear.speedFactor laut Vertrag; hält die Heuristik zulässig. */
export const MAX_SPEED_FACTOR = 1.5;

const SQRT2 = Math.SQRT2;
/** Statt Zielkoordinaten: Suche in alle Richtungen ohne Heuristik. */
const NO_GOAL = -1;
const MIN_TILE_COST = 1 / MAX_SPEED_FACTOR;
/** Erst vier gerade, dann vier diagonale Nachbarn. */
const NEIGHBOR_DX = [1, 0, -1, 0, 1, -1, -1, 1] as const;
const NEIGHBOR_DY = [0, 1, 0, -1, 1, 1, -1, -1] as const;

export class Pathfinder {
  private readonly width: number;
  private readonly height: number;
  /** Kosten vom Start, gültig nur wenn `seen` der laufenden Suche entspricht. */
  private readonly cost: Float64Array;
  private readonly estimate: Float64Array;
  /** Wegkosten der Kachel, beim ersten Berühren je Suche berechnet. */
  private readonly ground: Float64Array;
  private readonly parent: Int32Array;
  private readonly seen: Uint32Array;
  private readonly heap: Int32Array;
  /** Platz in der Halde oder -1, sobald die Kachel abgeschlossen ist. */
  private readonly heapSlot: Int32Array;
  private readonly doorMask: Uint8Array;
  private readonly doorTiles: number[] = [];
  private heapSize = 0;
  private search = 0;

  constructor(private readonly state: SimState) {
    const { width, height } = state.map;
    const count = width * height;
    this.width = width;
    this.height = height;
    this.cost = new Float64Array(count);
    this.estimate = new Float64Array(count);
    this.ground = new Float64Array(count);
    this.parent = new Int32Array(count);
    this.seen = new Uint32Array(count);
    this.heap = new Int32Array(count);
    this.heapSlot = new Int32Array(count);
    this.doorMask = new Uint8Array(count);
    this.refreshDoors();
  }

  /** Türen neu einlesen. Einmal je Simulationsschritt vor den Suchen aufrufen. */
  refreshDoors(): void {
    for (const tile of this.doorTiles) this.doorMask[tile] = 0;
    this.doorTiles.length = 0;
    for (const { buildings } of this.state.cities) {
      for (const { door } of buildings) {
        const tile = tileIndex(this.state.map, door.x, door.y);
        this.doorMask[tile] = 1;
        this.doorTiles.push(tile);
      }
    }
  }

  isWalkable(tile: number): boolean {
    if (this.doorMask[tile] === 1) return true;
    const { terrain, buildingAt } = this.state.map;
    return terrain[tile] !== Terrain.Water && buildingAt[tile] === -1;
  }

  /** Bäume und Felsen bremsen, Beerensträucher nicht. */
  isRough(tile: number): boolean {
    const { nodeAt, nodes } = this.state.map;
    const id = nodeAt[tile] ?? -1;
    if (id === -1) return false;
    const node = nodes.get(id);
    return node !== undefined && node.kind !== 'berries';
  }

  /** Nächste begehbare Kachel in wachsenden Ringen oder -1. */
  nearestWalkable(from: TilePos, maxRadius = 12): number {
    const baseX = Math.floor(from.x);
    const baseY = Math.floor(from.y);
    for (let radius = 0; radius <= maxRadius; radius += 1) {
      let best = -1;
      let bestDistance = Infinity;
      for (let dy = -radius; dy <= radius; dy += 1) {
        const step = Math.abs(dy) === radius ? 1 : radius * 2;
        for (let dx = -radius; dx <= radius; dx += step) {
          const tile = tileIndex(this.state.map, baseX + dx, baseY + dy);
          const distance = dx * dx + dy * dy;
          if (distance < bestDistance && this.isWalkable(tile)) {
            best = tile;
            bestDistance = distance;
          }
        }
      }
      if (best !== -1) return best;
    }
    return -1;
  }

  /**
   * Kachelindizes vom ersten Schritt bis einschließlich Ziel.
   * Leer, wenn Start und Ziel dieselbe Kachel sind; null, wenn das Ziel unerreichbar ist.
   */
  find(from: TilePos, goal: number): number[] | null {
    const start = tileIndex(this.state.map, from.x, from.y);
    if (!this.isWalkable(goal)) return null;
    if (start === goal) return [];

    this.beginSearch();
    const goalX = goal % this.width;
    const goalY = Math.floor(goal / this.width);
    this.ground[start] = this.tileCost(start, start % this.width, Math.floor(start / this.width));
    this.open(start, -1, 0, goalX, goalY);

    while (this.heapSize > 0) {
      const current = this.popBest();
      if (current === goal) return this.trace(start, goal);
      this.expand(current, goalX, goalY);
    }
    return null;
  }

  /**
   * Wege mehrerer Startkacheln zum selben Ziel mit einer einzigen Suche, die beim Ziel beginnt.
   * Schritte kosten in beide Richtungen gleich viel, die Wege sind also ebenfalls die günstigsten.
   */
  findShared(starts: readonly number[], goal: number): (number[] | null)[] {
    if (!this.isWalkable(goal)) return starts.map(() => null);
    const waiting = new Set(starts);
    this.beginSearch();
    this.ground[goal] = this.tileCost(goal, goal % this.width, Math.floor(goal / this.width));
    this.open(goal, -1, 0, NO_GOAL, NO_GOAL);
    while (this.heapSize > 0 && waiting.size > 0) {
      const current = this.popBest();
      waiting.delete(current);
      this.expand(current, NO_GOAL, NO_GOAL);
    }
    return starts.map((start) => {
      if (waiting.has(start)) return null;
      const path: number[] = [];
      for (let tile = this.parent[start] ?? -1; tile !== -1; tile = this.parent[tile] ?? -1) path.push(tile);
      return path;
    });
  }

  private beginSearch(): void {
    this.heapSize = 0;
    this.search += 1;
    if (this.search > 0xffffffff) {
      this.seen.fill(0);
      this.search = 1;
    }
  }

  private expand(current: number, goalX: number, goalY: number): void {
    const { width, height, search, seen, heapSlot, ground } = this;
    const x = current % width;
    const y = Math.floor(current / width);
    const baseCost = this.cost[current] ?? 0;
    const currentGround = ground[current] ?? 1;
    for (let i = 0; i < 8; i += 1) {
      let nx = x + (NEIGHBOR_DX[i] ?? 0);
      let ny = y + (NEIGHBOR_DY[i] ?? 0);
      if (nx < 0) nx += width; else if (nx >= width) nx -= width;
      if (ny < 0) ny += height; else if (ny >= height) ny -= height;
      const next = ny * width + nx;
      const known = seen[next] === search;
      if (known && heapSlot[next] === -1) continue;
      if (!known && !this.isWalkable(next)) continue;
      const diagonal = i >= 4;
      if (diagonal && !(this.isWalkable(y * width + nx) && this.isWalkable(ny * width + x))) continue;
      if (!known) ground[next] = this.tileCost(next, nx, ny);
      const total = baseCost + (diagonal ? SQRT2 : 1) * 0.5 * (currentGround + (ground[next] ?? 1));
      if (!known) this.open(next, current, total, goalX, goalY);
      else if (total < (this.cost[next] ?? Infinity)) this.improve(next, current, total);
    }
  }

  private tileCost(tile: number, x: number, y: number): number {
    const factor = Math.min(MAX_SPEED_FACTOR, Math.max(1, this.state.wear.speedFactor(x, y)));
    return (this.isRough(tile) ? NODE_TILE_COST : 1) / factor;
  }

  /** Oktil-Abstand auf dem Torus mal kleinstmögliche Kachelkosten. */
  private heuristic(tile: number, goalX: number, goalY: number): number {
    if (goalX === NO_GOAL) return 0;
    const rawX = Math.abs((tile % this.width) - goalX);
    const rawY = Math.abs(Math.floor(tile / this.width) - goalY);
    const dx = Math.min(rawX, this.width - rawX);
    const dy = Math.min(rawY, this.height - rawY);
    return (Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy)) * MIN_TILE_COST;
  }

  private open(tile: number, parent: number, cost: number, goalX: number, goalY: number): void {
    this.seen[tile] = this.search;
    this.cost[tile] = cost;
    this.estimate[tile] = cost + this.heuristic(tile, goalX, goalY);
    this.parent[tile] = parent;
    this.siftUp(this.heapSize, tile);
    this.heapSize += 1;
  }

  private improve(tile: number, parent: number, cost: number): void {
    const saved = (this.cost[tile] ?? cost) - cost;
    this.cost[tile] = cost;
    this.estimate[tile] = (this.estimate[tile] ?? 0) - saved;
    this.parent[tile] = parent;
    this.siftUp(this.heapSlot[tile] ?? 0, tile);
  }

  private popBest(): number {
    const best = this.heap[0] ?? -1;
    this.heapSlot[best] = -1;
    this.heapSize -= 1;
    if (this.heapSize > 0) this.siftDown(this.heap[this.heapSize] ?? 0);
    return best;
  }

  private place(slot: number, tile: number): void {
    this.heap[slot] = tile;
    this.heapSlot[tile] = slot;
  }

  private siftUp(startSlot: number, tile: number): void {
    const value = this.estimate[tile] ?? 0;
    let slot = startSlot;
    while (slot > 0) {
      const parentSlot = (slot - 1) >> 1;
      const parentTile = this.heap[parentSlot] ?? 0;
      if ((this.estimate[parentTile] ?? 0) <= value) break;
      this.place(slot, parentTile);
      slot = parentSlot;
    }
    this.place(slot, tile);
  }

  /** Setzt `tile` an die Wurzel und lässt es an seinen Platz sinken. */
  private siftDown(tile: number): void {
    const value = this.estimate[tile] ?? 0;
    let slot = 0;
    for (;;) {
      let child = slot * 2 + 1;
      if (child >= this.heapSize) break;
      const right = child + 1;
      if (right < this.heapSize && this.estimateAt(right) < this.estimateAt(child)) child = right;
      if (this.estimateAt(child) >= value) break;
      this.place(slot, this.heap[child] ?? 0);
      slot = child;
    }
    this.place(slot, tile);
  }

  private estimateAt(slot: number): number {
    return this.estimate[this.heap[slot] ?? 0] ?? Infinity;
  }

  private trace(start: number, goal: number): number[] {
    const path: number[] = [];
    for (let tile = goal; tile !== start && tile !== -1; tile = this.parent[tile] ?? -1) path.push(tile);
    return path.reverse();
  }
}
