/** Plant Laufbefehle des Spielers: Erreichbarkeit, Verteilung der Gruppe und Wege. */
import type { BuildingState, CitizenState, PointTarget, ResourceNode, SimState, TilePos } from '../core/contracts';
import { targetPosition } from '../core/selection';
import { tileIndex, torusDistance } from '../core/torus';
import type { Goal } from './errands';
import { buildingCenter, isDepot } from './errands';
import { tileCenter } from './movement';
import type { Pathfinder } from './pathfinding';
import type { Order } from './walker';

/** Ist das Ziel selbst nicht erreichbar, gilt die nächste erreichbare Kachel in diesem Umkreis. */
export const SNAP_RADIUS = 3;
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

const NO_REGION = -1;
const OWN_NODE_PENALTY = 1000;

interface Member {
  readonly citizen: CitizenState;
  readonly here: number;
  /** Erste begehbare Kachel: `here` oder der nächste Ausgang aus einer zugebauten Kachel. */
  readonly start: number;
}

interface Place { readonly member: Member; readonly tile: number }

export class OrderPlanner {
  /** Zusammenhängende Landfläche je Kachel, je Befehl neu bestimmt. */
  private readonly region: Int32Array;
  private readonly queue: Int32Array;
  private readonly visited: Uint8Array;

  constructor(private readonly state: SimState, private readonly paths: Pathfinder) {
    const count = state.map.width * state.map.height;
    this.region = new Int32Array(count);
    this.queue = new Int32Array(count);
    this.visited = new Uint8Array(count);
  }

  /**
   * Befehle je Bürger-Id. Wer fehlt, kann das Ziel nicht erreichen.
   * `reserved` enthält Kacheln, auf denen andere Bürger nach einem Befehl stehen.
   */
  plan(citizens: readonly CitizenState[], target: PointTarget, reserved: ReadonlySet<number>): Map<number, Order> {
    const orders = new Map<number, Order>();
    const { map, settlement } = this.state;
    const position = targetPosition(this.state, target);
    if (!position) return orders;
    const center = tileIndex(map, position.x, position.y);
    const node = target.kind === 'node' ? map.nodes.get(target.id) ?? null : null;
    const building = target.kind === 'building'
      ? settlement.buildings.find((entry) => entry.id === target.id) ?? null : null;

    this.labelRegions();
    for (const [region, members] of this.membersByRegion(citizens)) {
      const anchor = this.nearestInRegion(center, region, node ? NODE_REACH : SNAP_RADIUS);
      if (anchor === -1) continue;
      const places: Place[] = [];
      for (const tile of this.spread(anchor, center, members.length, node !== null, reserved)) {
        const member = this.takeNearest(members, tile);
        if (member) places.push({ member, tile });
      }
      const paths = this.pathsFor(places, anchor);
      places.forEach((place, i) => {
        const path = paths[i];
        if (path) orders.set(place.member.citizen.id, this.orderFor(place, path, node, building));
      });
    }
    return orders;
  }

  private pathsFor(places: readonly Place[], anchor: number): (number[] | null)[] {
    const { map } = this.state;
    const direct = (from: number, to: number): number[] | null => this.paths.find(tileCenter(this.state, from), to);
    if (places.length < SHARED_SEARCH_MIN) return places.map(({ member, tile }) => direct(member.start, tile));
    const middle = tileCenter(this.state, anchor);
    const isClose = (tile: number): boolean => torusDistance(map, middle, tileCenter(this.state, tile)) <= SPLIT_RADIUS;
    const trunks = this.paths.findShared(places.map(({ member }) => member.start), anchor);
    return places.map(({ member, tile }, i) => {
      const trunk = trunks[i];
      if (!trunk || isClose(member.start)) return direct(member.start, tile);
      const head = trunk.slice(0, trunk.findIndex(isClose) + 1);
      const tail = direct(head[head.length - 1] ?? member.start, tile);
      return tail && [...head, ...tail];
    });
  }

  private orderFor(
    { member, tile }: Place, path: number[], node: ResourceNode | null, building: BuildingState | null,
  ): Order {
    // Auch ohne Kachelwechsel zur Mitte gehen; aus einer zugebauten Kachel zuerst hinaus.
    if (member.start !== member.here || path.length === 0) path.unshift(member.start);
    const goal = node && this.workGoal(tile, node);
    const face = goal?.face ?? node ?? (building && buildingCenter(building));
    return { tile, path, face: face && { x: face.x, y: face.y }, goal, delivers: building !== null && isDepot(building) };
  }

  /** Vier Nachbarn genügen: Diagonalen sind nur begehbar, wenn beide Seiten frei sind. */
  private labelRegions(): void {
    const { region, queue, paths } = this;
    region.fill(NO_REGION);
    let next = 0;
    for (let seed = 0; seed < region.length; seed += 1) {
      if (region[seed] !== NO_REGION || !paths.isWalkable(seed)) continue;
      region[seed] = next;
      queue[0] = seed;
      let size = 1;
      for (let head = 0; head < size; head += 1) {
        for (const tile of this.neighbors(queue[head] ?? 0)) {
          if (region[tile] !== NO_REGION || !paths.isWalkable(tile)) continue;
          region[tile] = next;
          queue[size] = tile;
          size += 1;
        }
      }
      next += 1;
    }
  }

  private neighbors(tile: number): readonly [number, number, number, number] {
    const { width, height } = this.state.map;
    const x = tile % width;
    const count = width * height;
    return [
      x + 1 < width ? tile + 1 : tile + 1 - width,
      (tile + width) % count,
      x > 0 ? tile - 1 : tile - 1 + width,
      (tile - width + count) % count,
    ];
  }

  private membersByRegion(citizens: readonly CitizenState[]): Map<number, Member[]> {
    const groups = new Map<number, Member[]>();
    for (const citizen of citizens) {
      const here = tileIndex(this.state.map, citizen.x, citizen.y);
      const start = this.paths.isWalkable(here) ? here : this.paths.nearestWalkable(citizen);
      if (start === -1) continue;
      const region = this.region[start] ?? NO_REGION;
      const group = groups.get(region);
      if (group) group.push({ citizen, here, start });
      else groups.set(region, [{ citizen, here, start }]);
    }
    return groups;
  }

  private nearestInRegion(center: number, region: number, radius: number): number {
    const { map } = this.state;
    const { x, y } = tileCenter(this.state, center);
    const reach = Math.floor(radius);
    let best = -1;
    let bestDistance = radius;
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const tile = tileIndex(map, x + dx, y + dy);
        const distance = Math.hypot(dx, dy);
        if (this.region[tile] !== region || distance > bestDistance) continue;
        if (distance === bestDistance && best !== -1) continue;
        best = tile;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Bis zu `count` verschiedene freie Kacheln, zu Fuß vom Anker aus gesammelt, die zielnächsten zuerst. */
  private spread(anchor: number, center: number, count: number, atNode: boolean, reserved: ReadonlySet<number>): number[] {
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
      if (!reserved.has(tile)) {
        found.push({ tile, score: torusDistance(map, origin, tileCenter(this.state, tile)) + this.penalty(tile, anchor, center, atNode) });
      }
      for (const next of this.neighbors(tile)) {
        if (visited[next] === 1 || !this.paths.isWalkable(next)) continue;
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

  /** Arbeit am Ziel; wer dort keinen Platz mehr findet, nimmt einen gleichen Rohstoff direkt neben sich. */
  private workGoal(tile: number, wanted: ResourceNode): Goal | null {
    const { map } = this.state;
    const { x, y } = tileCenter(this.state, tile);
    let chosen: ResourceNode | null = null;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const node = map.nodes.get(map.nodeAt[tileIndex(map, x + dx, y + dy)] ?? -1);
        if (node?.good !== wanted.good) continue;
        if (!chosen || node.id === wanted.id) chosen = node;
      }
    }
    return chosen && { tile, face: positionOf(chosen), nodeId: chosen.id, good: chosen.good };
  }
}

function positionOf(node: ResourceNode): TilePos {
  return { x: node.x, y: node.y };
}
