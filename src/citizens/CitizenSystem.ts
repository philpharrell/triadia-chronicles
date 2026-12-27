/** Steuert alle Bürger: Aufgabe wählen, einen Schritt ausführen, Unterbrechungen sauber aufräumen. */
import type { CitizenState, PointTarget, ProfessionId, SimSystem } from '../core/contracts';
import { ClaimKind } from './claims';
import { JobBoard } from './jobs/board';
import { tileCenter, travel } from './movement';
import { citizenName } from './names';
import { OrderPlanner } from './orders';
import { Posts } from './Posts';
import type { Services } from './services';
import type { Job, JobResult, Worker } from './worker';

/** So oft suchen Wartende nach Arbeit. */
export const SEEK_SECONDS = 1;
/** Pause nach einer gescheiterten Aufgabe. */
export const RETRY_SECONDS = 0.8;
/** Wer so lange vom Rathaus abgeschnitten ist, wird an die Rathaustür geholt. */
export const RESCUE_SECONDS = 25;
/** Seitlicher Versatz zur Kachelmitte, damit Bürger nicht übereinander laufen. */
export const LANE_OFFSET = 0.2;

const EXIT_RADIUS = 12;

export class CitizenSystem implements SimSystem {
  readonly workers: Worker[] = [];
  private readonly byId = new Map<number, Worker>();
  private readonly board: JobBoard;
  private readonly planner: OrderPlanner;
  readonly posts: Posts;
  private cursor = 0;

  constructor(private readonly services: Services) {
    this.board = new JobBoard(services);
    this.planner = new OrderPlanner(services.nav);
    this.posts = new Posts(services, this);
  }

  tick(dt: number): void {
    const { nav } = this.services;
    this.posts.tick(dt);
    const count = this.workers.length;
    let starvedAt = -1;
    for (let i = 0; i < count; i += 1) {
      const index = (this.cursor + i) % count;
      const worker = this.workers[index];
      if (!worker) continue;
      this.step(worker, dt);
      if (starvedAt === -1 && nav.starved) starvedAt = index;
    }
    // Wer auf eine Wegsuche warten musste, ist im nächsten Schritt zuerst dran.
    if (count > 0) this.cursor = starvedAt === -1 ? (this.cursor + 1) % count : starvedAt;
  }

  workerOf(citizenId: number): Worker | null { return this.byId.get(citizenId) ?? null; }

  /** Neuer Bürger auf der Kachel. */
  spawn(profession: ProfessionId, tile: number): CitizenState {
    const { context: { rng, nextId }, state } = this.services;
    const { nation } = state.settlement;
    const index = this.workers.length;
    const laneX = (rng() * 2 - 1) * LANE_OFFSET;
    const laneY = (rng() * 2 - 1) * LANE_OFFSET;
    const angle = rng() * Math.PI * 2;
    const center = tileCenter(state, tile);
    const x = center.x + laneX;
    const y = center.y + laneY;
    const citizen: CitizenState = {
      id: nextId(), name: citizenName(nation, index), nation, profession,
      x, y, prevX: x, prevY: y, dirX: Math.cos(angle), dirY: Math.sin(angle),
      moving: false, carrying: null, order: null, activity: 'idle', task: 'free', inside: null,
    };
    const worker: Worker = {
      citizen, index, laneX, laneY, destination: -1, path: [], step: 0, stampedTile: tile, job: null, load: 0,
      seekAt: 0, working: false, orderTile: -1, exit: -1, cutOffSince: null, training: null, postId: null, avoid: null,
      unloadWait: 0, restUntil: 0,
    };
    state.citizens.push(citizen);
    this.workers.push(worker);
    this.byId.set(citizen.id, worker);
    return citizen;
  }

  command(ids: readonly number[], target: PointTarget): number {
    const { nav, town, claims } = this.services;
    const wanted = new Set(ids);
    // Wer schon in der Schule sitzt, lernt weiter.
    const chosen = this.workers.filter(({ citizen, training }) => wanted.has(citizen.id) && !training?.order.arrived);
    if (chosen.length === 0) return 0;
    town.refresh();
    nav.refresh();
    nav.regions.rebuild();
    const isTaken = (tile: number): boolean => {
      const holder = claims.holder(ClaimKind.Tile, tile);
      return holder !== null && !wanted.has(holder);
    };
    const orders = this.planner.plan(chosen.map((worker) => worker.citizen), target, isTaken);
    const accepted = chosen.filter((worker) => orders.has(worker.citizen.id));
    const building = target.kind === 'building' ? town.find(target.id) : null;
    const heir = building && this.posts.heir(accepted, building);
    // Erst alle Reservierungen der Gruppe lösen, dann neu vergeben.
    for (const worker of accepted) this.interrupt(worker);
    if (building && heir && heir.postId !== building.id) this.posts.appoint(heir, building);
    for (const worker of accepted) {
      const order = orders.get(worker.citizen.id);
      if (!order) continue;
      const job = this.board.ordered(worker, target, order);
      this.start(worker, job);
      nav.follow(worker, order.path, order.tile);
      worker.orderTile = job.goal ?? order.tile;
      worker.citizen.order = tileCenter(this.services.state, worker.orderTile);
    }
    return accepted.length;
  }

  start(worker: Worker, job: Job): void {
    worker.job = job;
    worker.citizen.task = job.task;
  }

  /** Beendet die laufende Aufgabe. Getragene Ware behält der Bürger und bringt sie als Nächstes weg. */
  interrupt(worker: Worker): void {
    const { citizen, job } = worker;
    worker.job = null;
    job?.end?.();
    this.services.claims.releaseAll(citizen.id);
    this.services.nav.halt(worker);
    worker.seekAt = 0;
    worker.orderTile = -1;
    worker.exit = -1;
    citizen.order = null;
    citizen.inside = null;
    citizen.task = 'free';
  }

  private step(worker: Worker, dt: number): void {
    const { citizen } = worker;
    citizen.prevX = citizen.x;
    citizen.prevY = citizen.y;
    citizen.moving = false;
    worker.working = false;
    this.syncNation(worker);
    if (!this.leaveBlockedTile(worker, dt)) {
      this.think(worker);
      const { job } = worker;
      const result = job?.tick(dt) ?? 'busy';
      if (job) citizen.task = job.task;
      if (result !== 'busy') this.conclude(worker, result);
      else this.settleOrder(worker);
    }
    citizen.activity = citizen.moving ? 'walk' : worker.working ? 'work' : 'idle';
  }

  /** Das HUD kann das Volk wechseln, dann passen sich die Namen an. */
  private syncNation({ citizen, index }: Worker): void {
    const { nation } = this.services.state.settlement;
    const name = citizenName(nation, index);
    citizen.nation = nation;
    if (citizen.name !== name) citizen.name = name;
  }

  /** Wurde auf dem Bürger gebaut, geht er zuerst hinaus. Seine Aufgabe läuft danach weiter. */
  private leaveBlockedTile(worker: Worker, dt: number): boolean {
    const { nav, state } = this.services;
    const { citizen } = worker;
    if (citizen.inside !== null) return false;
    if (nav.paths.isWalkable(nav.tileOf(citizen))) {
      worker.exit = -1;
      return false;
    }
    if (worker.exit === -1 || !nav.paths.isWalkable(worker.exit)) {
      const near = nav.regions.nearest(nav.tileOf(citizen), this.hallRegion(), EXIT_RADIUS);
      worker.exit = near === -1 ? nav.paths.nearestWalkable(citizen) : near;
      nav.halt(worker);
      if (worker.exit === -1) return true;
      nav.follow(worker, [worker.exit], -1);
    }
    travel(state, nav.paths, worker, dt);
    return true;
  }

  private think(worker: Worker): void {
    if (worker.job && worker.job.rank !== 'idle') return;
    const now = this.services.state.clock.seconds;
    if (now < worker.seekAt) return;
    worker.seekAt = now + SEEK_SECONDS;
    if (this.rescue(worker, now)) return;
    if (!worker.job) {
      this.start(worker, this.board.next(worker));
      return;
    }
    // Der Warteplatz bleibt reserviert, bis feststeht, dass es Arbeit gibt.
    const { claims } = this.services;
    const old = claims.setAside(worker.citizen.id);
    const work = this.board.work(worker);
    if (!work) {
      claims.restore(old);
      return;
    }
    claims.drop(old);
    worker.job.end?.();
    this.start(worker, work);
  }

  private conclude(worker: Worker, result: JobResult): void {
    this.interrupt(worker);
    if (result === 'failed') worker.seekAt = this.services.state.clock.seconds + RETRY_SECONDS;
    // Ohne Lücke zur nächsten Aufgabe, damit Anzeige und Bewegung nicht flackern.
    else this.think(worker);
  }

  /** Die Zielmarke bleibt, bis der Bürger dort steht oder arbeitet. Der Umweg über das Lager zählt nicht. */
  private settleOrder(worker: Worker): void {
    const { citizen, destination, orderTile, path, step } = worker;
    if (orderTile === -1 || citizen.moving) return;
    const hasArrived = destination === orderTile && step >= path.length;
    if (!worker.working && !hasArrived) return;
    worker.orderTile = -1;
    citizen.order = null;
  }

  private hallRegion(): number {
    const { nav, town } = this.services;
    return town.hall ? nav.regions.label(nav.tileOf(town.hall.door)) : -1;
  }

  /** Letzter Ausweg, wenn ein Bauwerk den einzigen Weg zurück versperrt hat. */
  private rescue(worker: Worker, now: number): boolean {
    const { nav, town, state } = this.services;
    const { citizen } = worker;
    if (!town.hall || nav.canReach(worker, nav.tileOf(town.hall.door))) {
      worker.cutOffSince = null;
      return false;
    }
    worker.cutOffSince ??= now;
    if (now - worker.cutOffSince < RESCUE_SECONDS) return false;
    const center = tileCenter(state, nav.tileOf(town.hall.door));
    this.interrupt(worker);
    citizen.x = center.x + worker.laneX;
    citizen.y = center.y + worker.laneY;
    citizen.prevX = citizen.x;
    citizen.prevY = citizen.y;
    worker.cutOffSince = null;
    return true;
  }
}
