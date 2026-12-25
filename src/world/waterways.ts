import { wrap } from '../core/torus';
import { quantile } from './periodicNoise';

const NEIGHBOURS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const LAKE_SHARE = 0.115;
const STREAM_SHARE = 0.035;
const MIN_WATER = 0.13;
const SMALL_POND = 5;
/** Größere abgeschnittene Landstücke bekommen eine Furt, kleinere bleiben Inseln. */
const ISLAND_LIMIT = 14;

export interface Waterways {
  /** 1 = Wasser. */
  water: Uint8Array;
  /** 1 = Bachlauf (Teilmenge von water). */
  stream: Uint8Array;
}

class Grid {
  constructor(readonly width: number, readonly height: number) {}
  get size(): number { return this.width * this.height; }
  index(x: number, y: number): number { return wrap(y, this.height) * this.width + wrap(x, this.width); }
  neighbours(i: number): number[] {
    const x = i % this.width;
    const y = Math.floor(i / this.width);
    return NEIGHBOURS.map(([dx, dy]) => this.index(x + dx, y + dy));
  }
}

/** Zusammenhängende Gebiete aller Kacheln, für die `mask[i] === value` gilt, größtes zuerst. */
function regions(grid: Grid, mask: Uint8Array, value: number): number[][] {
  const seen = new Uint8Array(grid.size);
  const result: number[][] = [];
  for (let start = 0; start < grid.size; start += 1) {
    if (seen[start] || mask[start] !== value) continue;
    const region = [start];
    seen[start] = 1;
    for (let head = 0; head < region.length; head += 1) {
      for (const n of grid.neighbours(region[head] ?? 0)) {
        if (seen[n] || mask[n] !== value) continue;
        seen[n] = 1;
        region.push(n);
      }
    }
    result.push(region);
  }
  return result.sort((a, b) => b.length - a.length);
}

/** Folgt dem Gefälle von einer Quelle bis zum nächsten See. */
function traceStream(grid: Grid, elevation: Float32Array, water: Uint8Array, source: number): number[] {
  const path = [source];
  const visited = new Set(path);
  let current = source;
  for (let step = 0; step < grid.width; step += 1) {
    let best = -1;
    let bestHeight = Infinity;
    for (const n of grid.neighbours(current)) {
      if (water[n]) return path;
      const height = elevation[n] ?? 1;
      if (!visited.has(n) && height < bestHeight) { best = n; bestHeight = height; }
    }
    if (best < 0) return [];
    visited.add(best);
    path.push(best);
    current = best;
  }
  return [];
}

function addStreams(grid: Grid, elevation: Float32Array, ways: Waterways, rng: () => number): void {
  const high = quantile(elevation, 0.72);
  const budget = grid.size * STREAM_SHARE;
  let used = 0;
  for (let attempt = 0; attempt < 80 && used < budget; attempt += 1) {
    const source = Math.floor(rng() * grid.size);
    if ((elevation[source] ?? 0) < high) continue;
    const path = traceStream(grid, elevation, ways.water, source);
    if (path.length < 7 || path.length > budget - used + 8) continue;
    for (const i of path) { ways.water[i] = 1; ways.stream[i] = 1; }
    used += path.length;
  }
}

/** Legt Furten an, bis alle größeren Landstücke zusammenhängen. */
function connectLand(grid: Grid, ways: Waterways): void {
  for (let guard = 0; guard < 24; guard += 1) {
    const [main, second] = regions(grid, ways.water, 0);
    if (!main || !second || second.length <= ISLAND_LIMIT) return;
    const goal = new Set(main);
    const previous = new Map<number, number>(second.map((i) => [i, -1]));
    const queue = [...second];
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head] ?? 0;
      if (goal.has(current)) {
        for (let i = current; i >= 0; i = previous.get(i) ?? -1) { ways.water[i] = 0; ways.stream[i] = 0; }
        break;
      }
      for (const n of grid.neighbours(current)) {
        if (previous.has(n)) continue;
        previous.set(n, current);
        queue.push(n);
      }
    }
  }
}

/** Füllt tiefe Ufer auf, falls Furten und entfernte Tümpel zu viel Wasser gekostet haben. */
function growLakes(grid: Grid, elevation: Float32Array, water: Uint8Array): void {
  let count = water.reduce((sum, w) => sum + w, 0);
  const target = Math.ceil(grid.size * MIN_WATER);
  while (count < target) {
    let best = -1;
    let bestHeight = Infinity;
    for (let i = 0; i < grid.size; i += 1) {
      const height = elevation[i] ?? 1;
      if (water[i] || height >= bestHeight) continue;
      // Nur runde Buchten füllen, nie die letzte Landbrücke zwischen zwei Gewässern.
      if (grid.neighbours(i).filter((n) => water[n]).length < 2) continue;
      best = i;
      bestHeight = height;
    }
    if (best < 0) return;
    water[best] = 1;
    count += 1;
  }
}

export function carveWater(width: number, height: number, elevation: Float32Array, rng: () => number): Waterways {
  const grid = new Grid(width, height);
  const level = quantile(elevation, LAKE_SHARE);
  const water = Uint8Array.from(elevation, (h) => (h < level ? 1 : 0));
  for (const pond of regions(grid, water, 1)) {
    if (pond.length < SMALL_POND) for (const i of pond) water[i] = 0;
  }
  const ways: Waterways = { water, stream: new Uint8Array(grid.size) };
  addStreams(grid, elevation, ways, rng);
  growLakes(grid, elevation, water);
  connectLand(grid, ways);
  return ways;
}
