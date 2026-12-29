/** Verteilt eine Gruppe auf eigene Kacheln rund um ihr Ziel und plant die Wege dorthin. */
import type { SimState, TilePos } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { SNAP_RADIUS } from '../data/rules';
import { fourNeighbors } from '../citizens/regions';
import type { March } from './March';
import type { Soldier } from './soldier';
import { isFlying } from './soldier';

/** Ab dieser Gruppengröße teilen sich alle eine Suche und trennen sich erst nahe am Ziel. */
const SHARED_SEARCH_MIN = 3;
const SPLIT_RADIUS = 6;
/** Aufschlag in Kacheln, damit niemand ohne Not im Gebüsch steht. */
const ROUGH_PENALTY = 1.5;

export interface Place { readonly tile: number; readonly path: readonly number[] | null }

export class Formation {
  private readonly queue: Int32Array;
  private readonly visited: Uint8Array;

  constructor(private readonly state: SimState, private readonly march: March) {
    const { width, height } = state.map;
    this.queue = new Int32Array(width * height);
    this.visited = new Uint8Array(width * height);
  }

  /** Plätze je Einheit. Wer fehlt, kann das Ziel nicht erreichen. `isTaken` meldet belegte Kacheln. */
  plan(group: readonly Soldier[], at: TilePos, isTaken: (tile: number) => boolean): Map<Soldier, Place> {
    const places = new Map<Soldier, Place>();
    const center = this.march.tileOf(at);
    const used = new Set<number>();
    const blocked = (tile: number): boolean => used.has(tile) || isTaken(tile);
    for (const [region, members] of this.byRegion(group)) {
      const flying = region === null;
      const anchor = flying ? center : this.march.nav.regions.nearest(center, region, SNAP_RADIUS);
      if (anchor === -1) continue;
      const spots = this.spread(anchor, members.length, flying, blocked);
      const pairs = spots.flatMap((tile) => {
        const soldier = this.takeNearest(members, tile);
        return soldier ? [{ soldier, tile }] : [];
      });
      const paths = flying ? [] : this.pathsFor(pairs, anchor);
      pairs.forEach(({ soldier, tile }, i) => {
        used.add(tile);
        const path = paths[i] ?? null;
        if (flying || path) places.set(soldier, { tile, path });
      });
    }
    return places;
  }

  /** Nächste freie Kachel für eine einzelne Einheit, im Zweifel die eigene. */
  spotNear(soldier: Soldier, tile: number, isTaken: (tile: number) => boolean): number {
    if (!this.march.canStand(soldier, tile)) return tile;
    return this.spread(tile, 1, isFlying(soldier), isTaken)[0] ?? tile;
  }

  /** Flieger bilden eine eigene Gruppe ohne Landfläche (null). */
  private byRegion(group: readonly Soldier[]): Map<number | null, Soldier[]> {
    const { regions } = this.march.nav;
    const groups = new Map<number | null, Soldier[]>();
    for (const soldier of group) {
      const start = isFlying(soldier) ? null : this.march.startOf(soldier);
      if (start === -1) continue;
      const region = start === null ? null : regions.label(start);
      const members = groups.get(region);
      if (members) members.push(soldier);
      else groups.set(region, [soldier]);
    }
    return groups;
  }

  /** Bis zu `count` freie Kacheln, vom Anker aus gesammelt, die nächsten zuerst. */
  private spread(anchor: number, count: number, flying: boolean, isTaken: (tile: number) => boolean): number[] {
    const { queue, visited, state: { map }, march } = this;
    const { paths } = march.nav;
    const middle = march.centerOf(anchor);
    const wanted = count * 2 + 8;
    const found: { tile: number; score: number }[] = [];
    visited.fill(0);
    visited[anchor] = 1;
    queue[0] = anchor;
    let size = 1;
    for (let head = 0; head < size && found.length < wanted; head += 1) {
      const tile = queue[head] ?? 0;
      if (!isTaken(tile)) {
        const rough = !flying && tile !== anchor && paths.isRough(tile) ? ROUGH_PENALTY : 0;
        found.push({ tile, score: torusDistance(map, middle, march.centerOf(tile)) + rough });
      }
      for (const next of fourNeighbors(map, tile)) {
        if (visited[next] === 1 || (!flying && !paths.isWalkable(next))) continue;
        visited[next] = 1;
        queue[size] = next;
        size += 1;
      }
    }
    return found.sort((a, b) => a.score - b.score).slice(0, count).map(({ tile }) => tile);
  }

  private takeNearest(members: Soldier[], tile: number): Soldier | undefined {
    const at = this.march.centerOf(tile);
    let best = 0;
    let bestDistance = Infinity;
    members.forEach(({ unit }, i) => {
      const distance = torusDistance(this.state.map, unit, at);
      if (distance >= bestDistance) return;
      best = i;
      bestDistance = distance;
    });
    return members.splice(best, 1)[0];
  }

  private pathsFor(pairs: readonly { soldier: Soldier; tile: number }[], anchor: number): (readonly number[] | null)[] {
    const { march, state: { map } } = this;
    const { paths } = march.nav;
    const starts = pairs.map(({ soldier }) => this.march.startOf(soldier));
    const direct = (from: number, to: number): readonly number[] | null => paths.find(march.centerOf(from), to);
    const middle = march.centerOf(anchor);
    const isClose = (tile: number): boolean => torusDistance(map, middle, march.centerOf(tile)) <= SPLIT_RADIUS;
    const trunks = pairs.length < SHARED_SEARCH_MIN ? [] : paths.findShared(starts, anchor);
    return pairs.map(({ soldier, tile }, i) => {
      const start = starts[i] ?? -1;
      const trunk = trunks[i];
      let path: readonly number[] | null;
      if (!trunk || isClose(start)) path = direct(start, tile);
      else {
        const head = trunk.slice(0, trunk.findIndex(isClose) + 1);
        const tail = direct(head[head.length - 1] ?? start, tile);
        path = tail && [...head, ...tail];
      }
      if (!path) return null;
      // Aus einer zugebauten Kachel zuerst hinaus, und ohne Kachelwechsel wenigstens zur Mitte.
      return start !== march.tileOf(soldier.unit) || path.length === 0 ? [start, ...path] : path;
    });
  }
}
