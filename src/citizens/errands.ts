/** Ausflugsziele der Vorschau-Bürger: wer geht wohin und bringt was zurück. */
import type {
  BuildingId, BuildingState, GoodId, NodeKind, ProfessionId, ResourceNode, SimContext, TilePos,
} from '../core/contracts';
import { tileIndex, torusDistance } from '../core/torus';
import type { Pathfinder } from './pathfinding';

/** Weiteste Entfernung eines Rohstoffs vom Aufbruchsort in Kacheln. */
export const ERRAND_RADIUS = 18;
/** Kürzere Wege lohnen keinen Ausflug: der Bürger stünde sonst nur vor der Tür. */
export const MIN_NODE_DISTANCE = 3;
export const MIN_DOOR_DISTANCE = 1.5;
/** Aus so vielen nächstgelegenen Rohstoffen wird gewählt; wächst mit jedem Fehlschlag. */
export const CANDIDATE_COUNT = 6;
export const CANDIDATES_PER_FAILURE = 10;

export type ErrandKind = 'tree' | 'rock' | 'berries' | 'building';

export interface Goal {
  /** Kachel, auf der der Bürger stehen bleibt. */
  tile: number;
  /** Punkt, den er beim Arbeiten ansieht. */
  face: TilePos;
  /** Rohstoffknoten des Ziels oder null bei Gebäuden. */
  nodeId: number | null;
  good: GoodId | null;
}

const ERRANDS: Partial<Record<ProfessionId, readonly ErrandKind[]>> = {
  carrier: ['building', 'berries', 'tree'],
  woodcutter: ['tree'],
  stonemason: ['rock'],
  hunter: ['berries'],
  planter: ['building', 'berries'],
  scout: ['tree', 'building'],
};
const DEFAULT_ERRANDS: readonly ErrandKind[] = ['building'];

const KIND_OF_NODE: Record<NodeKind, ErrandKind> = {
  broadleaf: 'tree', conifer: 'tree', birch: 'tree', rock: 'rock', berries: 'berries',
};

const GOOD_OF_BUILDING: Partial<Record<BuildingId, GoodId>> = {
  plantation: 'special', luxuryFactory: 'luxury', mine: 'iron', weaponsmith: 'weapons', market: 'food',
};

export function buildingCenter(building: BuildingState): TilePos {
  return { x: building.x + building.size / 2, y: building.y + building.size / 2 };
}

/** Hier geben Bürger ihre Ware ab. */
export function isDepot(building: BuildingState): boolean {
  return building.type === 'warehouse' || building.type === 'townHall';
}

export class ErrandPlanner {
  constructor(private readonly context: SimContext, private readonly paths: Pathfinder) {}

  /** `failures` zählt die letzten Fehlschläge und lockert die Auswahl. */
  choose(profession: ProfessionId, from: TilePos, homeId: number, failures: number): Goal | null {
    const kinds = ERRANDS[profession] ?? DEFAULT_ERRANDS;
    const kind = this.pick(kinds) ?? 'building';
    if (kind !== 'building' && failures < 3) {
      const goal = this.nodeGoal(kind, from, CANDIDATE_COUNT + failures * CANDIDATES_PER_FAILURE);
      if (goal) return goal;
    }
    return this.buildingGoal(from, homeId);
  }

  /** Prüft auch, ob das Ziel von `from` aus noch einen sichtbaren Weg bedeutet. */
  isValid(goal: Goal, from: TilePos): boolean {
    const { map } = this.context.state;
    if (!this.paths.isWalkable(goal.tile)) return false;
    if (goal.nodeId !== null && !map.nodes.has(goal.nodeId)) return false;
    const position = { x: (goal.tile % map.width) + 0.5, y: Math.floor(goal.tile / map.width) + 0.5 };
    return torusDistance(map, from, position) >= (goal.nodeId === null ? MIN_DOOR_DISTANCE : MIN_NODE_DISTANCE);
  }

  private nodeGoal(kind: ErrandKind, from: TilePos, count: number): Goal | null {
    const { map } = this.context.state;
    const found: { node: ResourceNode; distance: number }[] = [];
    for (const node of map.nodes.values()) {
      if (KIND_OF_NODE[node.kind] !== kind) continue;
      const distance = torusDistance(map, from, node);
      if (distance > MIN_NODE_DISTANCE + 1.5 && distance <= ERRAND_RADIUS) found.push({ node, distance });
    }
    found.sort((a, b) => a.distance - b.distance || a.node.id - b.node.id);
    const choice = this.pick(found.slice(0, count));
    if (!choice) return null;
    const { node } = choice;
    const tile = this.standTile(node, from);
    return tile === -1 ? null : { tile, face: { x: node.x, y: node.y }, nodeId: node.id, good: node.good };
  }

  /** Freie Nachbarkachel, die dem Aufbruchsort am nächsten liegt, sonst die Kachel des Knotens. */
  private standTile(node: ResourceNode, from: TilePos): number {
    const { map } = this.context.state;
    const own = tileIndex(map, node.x, node.y);
    let best = this.paths.isWalkable(own) ? own : -1;
    let bestDistance = Infinity;
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const tile = tileIndex(map, node.x + dx, node.y + dy);
        if (tile === own || !this.paths.isWalkable(tile) || map.nodeAt[tile] !== -1) continue;
        const distance = torusDistance(map, from, { x: node.x + dx, y: node.y + dy });
        if (distance < bestDistance) {
          best = tile;
          bestDistance = distance;
        }
      }
    }
    return best;
  }

  private buildingGoal(from: TilePos, homeId: number): Goal | null {
    const { map, settlement } = this.context.state;
    const target = this.pick(settlement.buildings.filter((b) => (
      b.id !== homeId && torusDistance(map, from, { x: Math.floor(b.door.x) + 0.5, y: Math.floor(b.door.y) + 0.5 }) > MIN_DOOR_DISTANCE + 0.5
    )));
    if (!target) return null;
    return {
      tile: tileIndex(map, target.door.x, target.door.y),
      face: buildingCenter(target),
      nodeId: null,
      good: GOOD_OF_BUILDING[target.type] ?? null,
    };
  }

  private pick<T>(items: readonly T[]): T | undefined {
    return items[Math.floor(this.context.rng() * items.length)];
  }
}
