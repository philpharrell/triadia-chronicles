/**
 * Vorschau-Alltag der Bürger in Phase 1 und Laufbefehle des Spielers.
 * Verändert weder Rohstoffmengen noch Lagerbestände.
 */
import type {
  BuildingState, CitizenState, PointTarget, ProfessionId, SimContext, WalkerSystem,
} from '../core/contracts';
import { tileIndex, torusDistance } from '../core/torus';
import { buildingCenter, ErrandPlanner, isDepot } from './errands';
import { lookAt, tileCenter, travel } from './movement';
import { citizenName } from './names';
import { OrderPlanner } from './orders';
import { Pathfinder } from './pathfinding';
import type { Order, Phase, Walker } from './walker';

/** Höchstzahl an Wegsuchen je Simulationsschritt im Tagesablauf. Laufbefehle zählen nicht mit. */
export const MAX_SEARCHES_PER_TICK = 2;
/** So viele Touren bleibt ein Bürger bei demselben Ziel, dadurch entstehen feste Routen. */
export const TRIPS_PER_GOAL = { min: 4, max: 8 } as const;
export const WORK_SECONDS = { min: 2.5, max: 5 } as const;
export const REST_SECONDS = { min: 0.8, max: 2.5 } as const;
export const RETRY_SECONDS = { min: 0.6, max: 1.5 } as const;
/** So lange wartet ein Bürger nach einem Laufbefehl am Ziel. */
export const HOLD_SECONDS = 20;
/** Nach so vielen Fehlschlägen in Folge kehrt der Bürger direkt zur Haustür zurück. */
export const FAILURES_BEFORE_RESET = 6;
/** Seitlicher Versatz zur Kachelmitte, damit Bürger nicht übereinander laufen. */
export const LANE_OFFSET = 0.2;

export const PREVIEW_PROFESSIONS: readonly ProfessionId[] = [
  'woodcutter', 'carrier', 'stonemason', 'hunter', 'carrier', 'planter', 'builder',
  'woodcutter', 'carrier', 'scholar', 'stonemason', 'woodcutter', 'scout', 'carrier',
];

interface Range { readonly min: number; readonly max: number }

class CitizenWalkers implements WalkerSystem {
  private readonly paths: Pathfinder;
  private readonly planner: ErrandPlanner;
  private readonly orders: OrderPlanner;
  private readonly walkers: Walker[] = [];
  private cursor = 0;

  constructor(private readonly context: SimContext) {
    this.paths = new Pathfinder(context.state);
    this.planner = new ErrandPlanner(context, this.paths);
    this.orders = new OrderPlanner(context.state, this.paths);
    PREVIEW_PROFESSIONS.forEach((profession, index) => this.spawn(profession, index));
  }

  tick(dt: number): void {
    this.paths.refreshDoors();
    let searches = MAX_SEARCHES_PER_TICK;
    const count = this.walkers.length;
    for (let i = 0; i < count; i += 1) {
      const walker = this.walkers[(this.cursor + i) % count];
      if (!walker) continue;
      const { citizen } = walker;
      citizen.prevX = citizen.x;
      citizen.prevY = citizen.y;
      this.syncNation(walker);
      if (walker.phase === 'planOut' || walker.phase === 'planBack') {
        if (searches === 0) continue;
        searches -= 1;
        this.plan(walker);
      } else if (walker.phase === 'rest' || walker.phase === 'work' || walker.phase === 'hold') {
        walker.timer -= dt;
        if (walker.timer <= 0) this.finishWaiting(walker);
      } else {
        this.advance(walker, dt);
      }
    }
    if (count > 0) this.cursor = (this.cursor + 1) % count;
  }

  command(ids: readonly number[], target: PointTarget): number {
    const wanted = new Set(ids);
    const chosen: Walker[] = [];
    const reserved = new Set<number>();
    for (const walker of this.walkers) {
      if (wanted.has(walker.citizen.id)) chosen.push(walker);
      else if (walker.order) reserved.add(walker.order.tile);
    }
    if (chosen.length === 0) return 0;
    this.paths.refreshDoors();
    const orders = this.orders.plan(chosen.map((walker) => walker.citizen), target, reserved);
    for (const walker of chosen) {
      const order = orders.get(walker.citizen.id);
      if (order) this.obey(walker, order);
    }
    return orders.size;
  }

  /** Bricht die laufende Tätigkeit ab. Die Position bleibt, der neue Weg beginnt genau dort. */
  private obey(walker: Walker, order: Order): void {
    walker.order = order;
    walker.failures = 0;
    walker.citizen.order = tileCenter(this.context.state, order.tile);
    this.startTravel(walker, order.path, 'order');
  }

  private spawn(profession: ProfessionId, index: number): void {
    const { state, rng, nextId } = this.context;
    const { buildings, nation } = state.settlement;
    const home = buildings[index % Math.max(1, buildings.length)];
    const door = this.doorTile(home);
    if (door === -1) return;
    const laneX = (rng() * 2 - 1) * LANE_OFFSET;
    const laneY = (rng() * 2 - 1) * LANE_OFFSET;
    const angle = rng() * Math.PI * 2;
    const center = tileCenter(state, door);
    const x = center.x + laneX;
    const y = center.y + laneY;
    const citizen: CitizenState = {
      id: nextId(), name: citizenName(nation, index), nation, profession,
      x, y, prevX: x, prevY: y, dirX: Math.cos(angle), dirY: Math.sin(angle),
      moving: false, carrying: null, order: null, activity: 'idle',
    };
    state.citizens.push(citizen);
    this.walkers.push({
      citizen, index, homeId: home?.id ?? -1, laneX, laneY,
      phase: 'rest', timer: rng() * 5, path: [], step: 0,
      goal: null, tripsLeft: 0, failures: 0, stampedTile: door, order: null,
    });
  }

  /** Das HUD kann das Volk wechseln, dann passen sich die Namen an. */
  private syncNation(walker: Walker): void {
    const { citizen, index } = walker;
    const { nation } = this.context.state.settlement;
    const name = citizenName(nation, index);
    citizen.nation = nation;
    if (citizen.name !== name) citizen.name = name;
  }

  private plan(walker: Walker): void {
    const { citizen } = walker;
    const here = tileIndex(this.context.state.map, citizen.x, citizen.y);
    if (!this.paths.isWalkable(here)) {
      const exit = this.paths.nearestWalkable(citizen);
      if (exit === -1) this.fail(walker);
      else this.startTravel(walker, [exit], 'escape');
      return;
    }
    const outbound = walker.phase === 'planOut';
    const target = outbound ? this.outboundTile(walker) : this.returnTile(walker);
    const path = target === -1 ? null : this.paths.find(citizen, target);
    if (!path) this.fail(walker);
    else this.startTravel(walker, path, outbound ? 'out' : 'back');
  }

  private outboundTile(walker: Walker): number {
    const { citizen } = walker;
    if (!walker.goal || walker.tripsLeft <= 0 || !this.planner.isValid(walker.goal, citizen)) {
      walker.goal = this.planner.choose(citizen.profession, citizen, walker.homeId, walker.failures);
      walker.tripsLeft = Math.round(this.between(TRIPS_PER_GOAL));
    }
    return walker.goal?.tile ?? -1;
  }

  /** Mit Ware zum nächsten Lagerhaus oder Rathaus, sonst nach Hause. */
  private returnTile(walker: Walker): number {
    const { citizen } = walker;
    const { map, settlement } = this.context.state;
    const home = settlement.buildings.find((b) => b.id === walker.homeId);
    if (!citizen.carrying) return this.doorTile(home);
    let depot: BuildingState | undefined;
    let bestDistance = Infinity;
    for (const building of settlement.buildings) {
      if (!isDepot(building)) continue;
      const distance = torusDistance(map, citizen, building.door);
      if (distance < bestDistance) {
        depot = building;
        bestDistance = distance;
      }
    }
    return this.doorTile(depot ?? home);
  }

  private startTravel(walker: Walker, path: number[], phase: 'out' | 'back' | 'escape' | 'order'): void {
    walker.path = path;
    walker.step = 0;
    walker.phase = phase;
    walker.citizen.activity = 'walk';
  }

  private advance(walker: Walker, dt: number): void {
    const result = travel(this.context.state, this.paths, walker, dt);
    if (result === 'arrived') this.arrive(walker);
    else if (result === 'blocked') this.reroute(walker);
  }

  /** Der Weg wurde unterwegs verbaut. */
  private reroute(walker: Walker): void {
    const { citizen, order } = walker;
    if (walker.phase !== 'order' || !order) {
      this.stop(walker, walker.phase === 'back' ? 'planBack' : 'planOut');
      return;
    }
    const path = this.paths.find(citizen, order.tile);
    if (path) {
      this.startTravel(walker, path.length > 0 ? path : [order.tile], 'order');
      return;
    }
    citizen.order = null;
    walker.order = null;
    this.stop(walker, 'planBack');
  }

  private arrive(walker: Walker): void {
    const { citizen } = walker;
    if (walker.phase === 'escape') {
      this.stop(walker, citizen.carrying ? 'planBack' : 'planOut');
      return;
    }
    walker.failures = 0;
    if (walker.phase === 'order' && walker.order) {
      this.completeOrder(walker, walker.order);
    } else if (walker.phase === 'out') {
      this.startWork(walker);
    } else {
      citizen.carrying = null;
      this.stop(walker, 'rest');
      walker.timer = this.between(REST_SECONDS);
    }
  }

  private completeOrder(walker: Walker, order: Order): void {
    const { citizen } = walker;
    citizen.order = null;
    if (order.delivers) citizen.carrying = null;
    if (order.goal) {
      walker.goal = order.goal;
      walker.tripsLeft = 1;
      this.startWork(walker);
      return;
    }
    this.stop(walker, 'hold');
    walker.timer = HOLD_SECONDS;
    if (order.face) lookAt(this.context.state, citizen, order.face);
  }

  private startWork(walker: Walker): void {
    const { citizen, goal } = walker;
    this.stop(walker, 'work');
    walker.timer = this.between(WORK_SECONDS);
    if (goal) lookAt(this.context.state, citizen, goal.face);
    if (goal?.good) citizen.activity = 'work';
  }

  private finishWaiting(walker: Walker): void {
    const { citizen, goal } = walker;
    citizen.activity = 'idle';
    walker.order = null;
    if (walker.phase === 'rest') {
      walker.phase = 'planOut';
      return;
    }
    if (walker.phase === 'work') {
      citizen.carrying = goal?.good ?? null;
      walker.tripsLeft -= 1;
    }
    walker.phase = 'planBack';
  }

  /** Ziel verwerfen, kurz warten, neu wählen. Nach vielen Fehlschlägen zurück zur Haustür. */
  private fail(walker: Walker): void {
    const { citizen } = walker;
    walker.goal = null;
    walker.failures += 1;
    citizen.carrying = null;
    this.stop(walker, 'rest');
    walker.timer = this.between(RETRY_SECONDS);
    if (walker.failures % FAILURES_BEFORE_RESET !== 0) return;
    const { buildings } = this.context.state.settlement;
    const door = this.doorTile(buildings[Math.floor(this.context.rng() * buildings.length)]);
    if (door === -1) return;
    const center = tileCenter(this.context.state, door);
    citizen.x = center.x + walker.laneX;
    citizen.y = center.y + walker.laneY;
    citizen.prevX = citizen.x;
    citizen.prevY = citizen.y;
  }

  private stop(walker: Walker, phase: Phase): void {
    walker.phase = phase;
    walker.path = [];
    walker.step = 0;
    walker.citizen.moving = false;
    walker.citizen.activity = 'idle';
  }

  /** Türkachel des Gebäudes, ohne Gebäude die nächste freie Kachel am Siedlungszentrum. */
  private doorTile(building: BuildingState | undefined): number {
    const { map, settlement } = this.context.state;
    if (building) return tileIndex(map, building.door.x, building.door.y);
    const fallback = settlement.buildings[0];
    return this.paths.nearestWalkable(fallback ? buildingCenter(fallback) : settlement.center);
  }

  private between(range: Range): number {
    return range.min + this.context.rng() * (range.max - range.min);
  }
}

export function createWalkers(context: SimContext): WalkerSystem {
  return new CitizenWalkers(context);
}
