/** Plant Laufbefehle des Spielers: Erreichbarkeit, Verteilung der Gruppe und Wege. */
import type { CitizenState, PointTarget, SimState, TilePos } from '../core/contracts';
import { buildingById } from '../core/realm';
import { targetPosition } from '../core/selection';
import { tileIndex, torusDistance } from '../core/torus';
import { SNAP_RADIUS } from '../data/rules';
import { tileCenter } from './movement';
import type { Navigator } from './navigation';
import { fourNeighbors } from './regions';
import { buildingCenter } from './town';

/** Zum Arbeiten muss eine Nachbarkachel des Rohstoffs erreichbar sein. */
export const NODE_REACH = 1.5;
/** Aufschlag in Kacheln, damit Gruppen lieber neben als in Bäumen und Felsen stehen. */
export const NODE_TILE_PENALTY = 1.5;
/** Am Rohstoff zählt die Nähe mehr als der freie Boden. */
export const NODE_TILE_PENALTY_AT_WORK = 0.5;
/** Ab dieser Gruppengröße teilen sich alle eine Suche und trennen sich erst nahe am Ziel. */
export const SHARED_SEARCH_MIN = 3;
/** Abstand zum Ziel in Kacheln, ab dem jeder seinen eigenen Weg geht. */
export const SPLIT_RADIUS = 6;

const OWN_NODE_PENALTY = 1000;

/** Angenommener Befehl: Zielkachel, fertiger Weg und Blickpunkt nach der Ankunft. */
export interface Order {
  readonly tile: number;
  readonly path: readonly number[];
  readonly face: TilePos | null;
}

interface Member {
  readonly citizen: CitizenState;
  readonly here: number;
  /** Erste begehbare Kachel: `here` oder der nächste Ausgang aus einer zugebauten Kachel. */
  readonly start: number;
}

interface Place { readonly member: Member; readonly tile: number }

export class OrderPlanner {
  private readonly queue: Int32Array;
  private readonly visited: Uint8Array;

  constructor(private readonly nav: Navigator) {
    const { width, height } = nav.state.map;
    this.queue = new Int32Array(width * height);
    this.visited = new Uint8Array(width * height);
  }

  /** Befehle je Bürger-Id. Wer fehlt, kann das Ziel nicht erreichen. `isTaken` meldet belegte Kacheln. */
  plan(citizens: readonly CitizenState[], target: PointTarget, isTaken: (tile: number) => boolean): Map<number, Order> {
    const orders = new Map<number, Order>();
    const position = targetPosition(this.state, target);
    if (!position) return orders;
    const center = tileIndex(this.state.map, position.x, position.y);
    const atNode = target.kind === 'node';
    const face = this.facePoint(target, position);
    for (const [region, members] of this.membersByRegion(citizens)) {
      const anchor = this.nav.regions.nearest(center, region, atNode ? NODE_REACH : SNAP_RADIUS);
      if (anchor === -1) continue;
      const places: Place[] = [];
      for (const tile of this.spread(anchor, center, members.length, atNode, isTaken)) {
        const member = this.takeNearest(members, tile);
        if (member) places.push({ member, tile });
      }
      const paths = this.pathsFor(places, anchor);
      places.forEach(({ member, tile }, i) => {
        const path = paths[i];
        if (!path) return;
        // Auch ohne Kachelwechsel zur Mitte gehen; aus einer zugebauten Kachel zuerst hinaus.
        const full = member.start !== member.here || path.length === 0 ? [member.start, ...path] : path;
        orders.set(member.citizen.id, { tile, path: full, face });
      });
    }
    return orders;
  }

  private get state(): SimState { return this.nav.state; }

  private facePoint(target: PointTarget, position: TilePos): TilePos | null {
    if (target.kind === 'building') {
      const building = buildingById(this.state, target.id);
      return building ? buildingCenter(building) : null;
    }
    return target.kind === 'node' || target.kind === 'rubble' ? { x: position.x, y: position.y } : null;
  }

  private pathsFor(places: readonly Place[], anchor: number): (readonly number[] | null)[] {
    const { map } = this.state;
    const { paths } = this.nav;
    const direct = (from: number, to: number): number[] | null => paths.find(tileCenter(this.state, from), to);
    if (places.length < SHARED_SEARCH_MIN) return places.map(({ member, tile }) => direct(member.start, tile));
    const middle = tileCenter(this.state, anchor);
    const isClose = (tile: number): boolean => torusDistance(map, middle, tileCenter(this.state, tile)) <= SPLIT_RADIUS;
    const trunks = paths.findShared(places.map(({ member }) => member.start), anchor);
    return places.map(({ member, tile }, i) => {
      const trunk = trunks[i];
      if (!trunk || isClose(member.start)) return direct(member.start, tile);
      const head = trunk.slice(0, trunk.findIndex(isClose) + 1);
      const tail = direct(head[head.length - 1] ?? member.start, tile);
      return tail && [...head, ...tail];
    });
  }

  private membersByRegion(citizens: readonly CitizenState[]): Map<number, Member[]> {
    const { paths, regions } = this.nav;
    const groups = new Map<number, Member[]>();
    for (const citizen of citizens) {
      const here = this.nav.tileOf(citizen);
      const start = paths.isWalkable(here) ? here : paths.nearestWalkable(citizen);
      if (start === -1) continue;
      const region = regions.label(start);
      const group = groups.get(region);
      if (group) group.push({ citizen, here, start });
      else groups.set(region, [{ citizen, here, start }]);
    }
    return groups;
  }

  /** Bis zu `count` verschiedene freie Kacheln, zu Fuß vom Anker aus gesammelt, die zielnächsten zuerst. */
  private spread(anchor: number, center: number, count: number, atNode: boolean, isTaken: (tile: number) => boolean): number[] {
    const { map } = this.state;
    const { queue, visited } = this;
    const origin = tileCenter(this.state, center);
    const wanted = count * 3 + 12;
    const found: { tile: number; score: number }[] = [];
    visited.fill(0);
    visited[anchor] = 1;
    queue[0] = anchor;
    let size = 1;
    for (let head = 0; head < size && found.length < wanted; head += 1) {
      const tile = queue[head] ?? 0;
      if (!isTaken(tile)) {
        const distance = torusDistance(map, origin, tileCenter(this.state, tile));
        found.push({ tile, score: distance + this.penalty(tile, anchor, center, atNode) });
      }
      for (const next of fourNeighbors(map, tile)) {
        if (visited[next] === 1 || !this.nav.paths.isWalkable(next)) continue;
        visited[next] = 1;
        queue[size] = next;
        size += 1;
      }
    }
    return found.sort((a, b) => a.score - b.score).slice(0, count).map((entry) => entry.tile);
  }

  private penalty(tile: number, anchor: number, center: number, atNode: boolean): number {
    if (atNode && tile === center) return OWN_NODE_PENALTY;
    if (this.state.map.nodeAt[tile] === -1 || (!atNode && tile === anchor)) return 0;
    return atNode ? NODE_TILE_PENALTY_AT_WORK : NODE_TILE_PENALTY;
  }

  private takeNearest(members: Member[], tile: number): Member | undefined {
    const position = tileCenter(this.state, tile);
    let best = 0;
    let bestDistance = Infinity;
    members.forEach(({ citizen }, i) => {
      const distance = torusDistance(this.state.map, citizen, position);
      if (distance >= bestDistance) return;
      best = i;
      bestDistance = distance;
    });
    return members.splice(best, 1)[0];
  }
}
