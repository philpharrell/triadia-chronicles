/** Abbauen und heimtragen: Bäume, Felsen, Beeren und Bauschutt. */
import type { CitizenTask, GoodId, ResourceNode, RubbleState, TilePos } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import { ClaimKind } from '../claims';
import { lookAt } from '../movement';
import { searchRings } from '../places';
import type { Services } from '../services';
import { CARRY_LIMIT, workRate } from '../services';
import type { Job, JobResult, Worker } from '../worker';
import { Haul } from './haul';

/** Weiteste Suche nach Rohstoffen in Kacheln. */
export const GATHER_RADIUS = 30;
/** Arbeitszeit je Einheit. */
export const SECONDS_PER_UNIT = { chop: 3, mine: 4, pick: 2, clearRubble: 2 } as const;

type GatherTask = keyof typeof SECONDS_PER_UNIT;

const TASK_OF: Partial<Record<GoodId, GatherTask>> = { wood: 'chop', stone: 'mine', food: 'pick' };

/** Quelle, aus der Einheit für Einheit entnommen wird. */
interface Source {
  readonly task: GatherTask;
  readonly good: GoodId;
  readonly position: TilePos;
  /** 0, sobald die Quelle verschwunden ist. */
  available(): number;
  take(): number;
}

function nodeSource({ nodes }: Services, node: ResourceNode): Source {
  return {
    task: TASK_OF[node.good] ?? 'pick',
    good: node.good,
    position: node,
    available: () => (nodes.has(node) ? Math.floor(node.amount) : 0),
    take: () => nodes.take(node, 1),
  };
}

function rubbleSource({ state, city }: Services, rubble: RubbleState): Source {
  return {
    task: 'clearRubble',
    good: 'stone',
    position: { x: rubble.x + 0.5, y: rubble.y + 0.5 },
    available: () => (state.rubble.includes(rubble) ? rubble.stone : 0),
    take: () => city.takeRubble(rubble.id, 1),
  };
}

class GatherJob implements Job {
  readonly rank = 'work';
  private phase: 'gather' | 'haul' = 'gather';
  private progress = 0;
  private readonly haul: Haul;

  constructor(
    private readonly services: Services,
    private readonly worker: Worker,
    private readonly source: Source,
    readonly goal: number,
    private readonly units: number,
    /** Ohne Platz im Lager bleibt liegen, was beim Roden anfällt. */
    private readonly keeps = true,
  ) {
    this.haul = new Haul(services, worker);
  }

  get task(): CitizenTask { return this.phase === 'gather' ? this.source.task : 'haul'; }

  tick(dt: number): JobResult {
    if (this.phase === 'haul') return this.haul.tick(dt);
    const { services, worker, source } = this;
    if (source.available() <= 0) return this.leave();
    const walk = services.nav.walkTo(worker, this.goal, dt);
    if (walk === 'unreachable') return this.leave();
    if (walk === 'walking') return 'busy';
    lookAt(services.state, worker.citizen, source.position);
    worker.working = true;
    this.progress += dt * workRate(services);
    if (this.progress < SECONDS_PER_UNIT[source.task]) return 'busy';
    this.progress = 0;
    const taken = source.take();
    if (!this.keeps) return source.available() > 0 ? 'busy' : 'done';
    if (taken > 0) {
      worker.load += taken;
      worker.citizen.carrying = source.good;
    }
    if (taken <= 0 || worker.load >= this.units) return this.leave();
    return 'busy';
  }

  /** Mit Ware ins Lager, mit leeren Händen neu suchen. */
  private leave(): JobResult {
    if (this.worker.load <= 0) return 'failed';
    this.phase = 'haul';
    return 'busy';
  }
}

/** Platz im Lager für eine Tour; meldet ein volles Lager. */
function roomFor(services: Services, good: GoodId): number {
  const room = Math.min(CARRY_LIMIT, services.storage.free(good));
  if (room < 1) services.storage.reportFull(good, services.town.hall?.door ?? null);
  return room;
}

/** Reserviert Rohstoff, Standplatz und Lagerplatz. Null, wenn dort nichts zu holen ist. Vorgemerktes verschwindet auch bei vollem Lager. */
export function gatherNode(services: Services, worker: Worker, node: ResourceNode, tile: number): Job | null {
  const { claims } = services;
  const owner = worker.citizen.id;
  const left = Math.floor(node.amount) - claims.total(ClaimKind.Node, node.id);
  const room = roomFor(services, node.good);
  const keeps = room >= 1 || !services.settlement.clearing.includes(node.id);
  const units = keeps ? Math.min(left, room) : left;
  if (units < 1) return null;
  claims.add(owner, ClaimKind.Node, node.id, units);
  claims.add(owner, ClaimKind.Tile, tile);
  if (keeps) claims.add(owner, ClaimKind.StockIn, services.storage.claimId(node.good), units);
  return new GatherJob(services, worker, nodeSource(services, node), tile, units, keeps);
}

/**
 * Bis zu diesem Anteil des Lagers pflücken Träger Beeren, danach bleiben sie als Reserve am Strauch.
 * Ganz voll wird es nur mit Jagd und Plantage.
 */
export const FORAGE_SHARE = 0.6;

/** Nächster Strauch mit Beeren. Es sind wenige, deshalb ohne Suche über die Karte. */
function findBerries(services: Services, worker: Worker, from: TilePos): Job | null {
  const { state: { map }, claims, berries, places, storage } = services;
  if (storage.expected('food') >= storage.capacity * FORAGE_SHARE) return null;
  let best: ResourceNode | null = null;
  let bestDistance = Infinity;
  for (const bush of berries.bushes) {
    if (bush.amount < 1 || claims.total(ClaimKind.Node, bush.id) > 0) continue;
    const distance = torusDistance(map, from, bush);
    if (distance >= bestDistance || places.atNode(worker, bush) === -1) continue;
    best = bush;
    bestDistance = distance;
  }
  return best && gatherNode(services, worker, best, places.atNode(worker, best));
}

/** Vom Spieler vorgemerkte Bäume oder Felsen, der nächste zuerst. Auch mehrere arbeiten an einem. */
export function findMarked(services: Services, worker: Worker, good: GoodId): Job | null {
  const { state: { map }, settlement: { clearing }, claims, places } = services;
  let best: ResourceNode | null = null;
  let bestDistance = Infinity;
  for (const id of clearing) {
    const node = map.nodes.get(id);
    if (node?.good !== good || Math.floor(node.amount) <= claims.total(ClaimKind.Node, id)) continue;
    const distance = torusDistance(map, worker.citizen, node);
    if (distance >= bestDistance || places.atNode(worker, node) === -1) continue;
    best = node;
    bestDistance = distance;
  }
  return best && gatherNode(services, worker, best, places.atNode(worker, best));
}

/** Nächster freier Rohstoff dieser Art rund um `from`. Junge Bäume dürfen wachsen. */
export function findNode(services: Services, worker: Worker, good: GoodId, from: TilePos): Job | null {
  if (roomFor(services, good) < 1) return null;
  if (good === 'food') return findBerries(services, worker, from);
  const { state: { map }, claims, nodes, places } = services;
  const nodeOn = (tile: number): ResourceNode | undefined => map.nodes.get(map.nodeAt[tile] ?? -1);
  const found = searchRings(map, from, GATHER_RADIUS, (tile, distance) => {
    const node = nodeOn(tile);
    if (!node || node.good !== good || node.amount < 1 || nodes.isYoung(node)) return Infinity;
    if (claims.total(ClaimKind.Node, node.id) > 0 || places.atNode(worker, node) === -1) return Infinity;
    return distance;
  });
  const node = found === -1 ? undefined : nodeOn(found);
  return node ? gatherNode(services, worker, node, places.atNode(worker, node)) : null;
}

export function clearRubble(services: Services, worker: Worker, rubble: RubbleState, tile: number): Job | null {
  const { claims } = services;
  const owner = worker.citizen.id;
  if (claims.total(ClaimKind.Rubble, rubble.id) > 0) return null;
  const units = Math.min(Math.ceil(rubble.stone), roomFor(services, 'stone'));
  if (units < 1) return null;
  claims.add(owner, ClaimKind.Rubble, rubble.id);
  claims.add(owner, ClaimKind.Tile, tile);
  claims.add(owner, ClaimKind.StockIn, services.storage.claimId('stone'), units);
  return new GatherJob(services, worker, rubbleSource(services, rubble), tile, units);
}

/** Nächster Bauschutt, um den sich noch niemand kümmert. */
export function findRubble(services: Services, worker: Worker): Job | null {
  const { state: { map, rubble }, claims, nav } = services;
  let best: RubbleState | null = null;
  let bestDistance = Infinity;
  for (const entry of rubble) {
    if (entry.stone <= 0 || claims.total(ClaimKind.Rubble, entry.id) > 0) continue;
    if (!nav.canReach(worker, nav.tileOf(entry))) continue;
    const distance = torusDistance(map, worker.citizen, entry);
    if (distance >= bestDistance) continue;
    best = entry;
    bestDistance = distance;
  }
  return best && clearRubble(services, worker, best, nav.tileOf(best));
}
