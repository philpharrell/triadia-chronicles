/** Steuert die Bürger aller Städte: Aufgabe wählen, einen Schritt ausführen, Unterbrechungen sauber aufräumen. */
import type { CitizenState, PointTarget, ProfessionId, SimSystem } from '../core/contracts';
import { ClaimKind } from './claims';
import type { Census, Home } from './home';
import { MoveInJob } from './jobs/travel';
import { tileCenter, travel } from './movement';
import { citizenName } from './names';
import { OrderPlanner } from './orders';
import type { SharedServices } from './services';
import type { Job, JobResult, Worker } from './worker';
import { isWounded } from './worker';
import { RECOVER_SECONDS } from './jobs/recover';
import { cityOfBuilding, playerRealm } from '../core/realm';

/** So oft suchen Wartende nach Arbeit. */
export const SEEK_SECONDS = 1;
/** Pause nach einer gescheiterten Aufgabe. */
export const RETRY_SECONDS = 0.8;
/** Wer so lange vom Rathaus abgeschnitten ist, wird an die Rathaustür geholt. */
export const RESCUE_SECONDS = 25;
/** Seitlicher Versatz zur Kachelmitte, damit Bürger nicht übereinander laufen. */
export const LANE_OFFSET = 0.2;

const EXIT_RADIUS = 12;

export class CitizenSystem implements SimSystem, Census {
  readonly workers: Worker[] = [];
  private readonly byId = new Map<number, Worker>();
  private readonly planner: OrderPlanner;
  /** Bisherige Bürger je Volk. Namen gehen nie an jemand anderen über. */
  private readonly headcounts = new Map<number, number>();
  private cursor = 0;

  constructor(private readonly services: SharedServices, private readonly homes: readonly Home[]) {
    this.planner = new OrderPlanner(services.nav);
  }

  tick(dt: number): void {
    const { nav } = this.services;
    for (const { posts } of this.homes) posts.tick(dt);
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

  /** Neuer Bürger der Stadt auf der Kachel. */
  spawn(home: Home, profession: ProfessionId, tile: number): CitizenState {
    const { context: { rng, nextId }, state } = this.services;
    const { id: cityId, nation, realmId } = home.services.settlement;
    const index = this.headcounts.get(realmId) ?? 0;
    this.headcounts.set(realmId, index + 1);
    const laneX = (rng() * 2 - 1) * LANE_OFFSET;
    const laneY = (rng() * 2 - 1) * LANE_OFFSET;
    const angle = rng() * Math.PI * 2;
    const center = tileCenter(state, tile);
    const x = center.x + laneX;
    const y = center.y + laneY;
    const citizen: CitizenState = {
      id: nextId(), cityId, name: citizenName(nation, index), nation, profession,
      x, y, prevX: x, prevY: y, dirX: Math.cos(angle), dirY: Math.sin(angle),
      moving: false, carrying: null, order: null, activity: 'idle', task: 'free', inside: null,
    };
    const worker: Worker = {
      citizen, figure: citizen, home, pace: 1, index,
      laneX, laneY, destination: -1, path: [], step: 0, stampedTile: tile, job: null, load: 0,
      seekAt: 0, working: false, orderTile: -1, exit: -1, cutOffSince: null, training: null, postId: null, avoid: null,
      unloadWait: 0, restUntil: 0, woundedUntil: 0,
    };
    state.citizens.push(citizen);
    this.workers.push(worker);
    home.workers.push(worker);
    this.byId.set(citizen.id, worker);
    return citizen;
  }

  /** Verlässt die Bevölkerung, als Rekrut oder mit seiner gefallenen Stadt. Nicht aus der eigenen Aufgabe heraus aufrufen. */
  remove(worker: Worker): void {
    const { workers, posts, school } = worker.home;
    school.dismiss(worker);
    posts.vacate(worker);
    this.interrupt(worker);
    this.byId.delete(worker.citizen.id);
    for (const list of [workers, this.workers]) list.splice(list.indexOf(worker), 1);
    const { citizens } = this.services.state;
    citizens.splice(citizens.indexOf(worker.citizen), 1);
  }

  /** Lässt alles fallen und geht heim. Bis zur Genesung nimmt der Bürger keine Befehle an. */
  wound(worker: Worker): void {
    const { state } = this.services;
    if (isWounded(worker, state)) return;
    this.interrupt(worker);
    worker.woundedUntil = state.clock.seconds + RECOVER_SECONDS;
    this.start(worker, worker.home.board.next(worker));
  }

  /** Nur Bürger des Spielers hören auf ihn. */
  command(ids: readonly number[], target: PointTarget): number {
    const { nav, claims, state } = this.services;
    const wanted = new Set(ids);
    const player = playerRealm(state);
    // Wer schon in der Schule sitzt, lernt weiter.
    const chosen = this.workers.filter((worker) => (
      wanted.has(worker.citizen.id) && worker.home.services.realm === player && !worker.training?.order.arrived && !isWounded(worker, state)
    ));
    if (chosen.length === 0) return 0;
    nav.regions.rebuild();
    const isTaken = (tile: number): boolean => {
      const holder = claims.holder(ClaimKind.Tile, tile);
      return holder !== null && !wanted.has(holder);
    };
    const orders = this.planner.plan(chosen.map((worker) => worker.citizen), target, isTaken);
    const accepted = chosen.filter((worker) => orders.has(worker.citizen.id));
    const host = target.kind === 'building' ? this.hostOf(target.id) : null;
    const building = host && target.kind === 'building' ? host.services.town.find(target.id) : null;
    const heir = host && building && host.posts.heir(accepted.filter(({ home }) => home === host), building);
    // Erst alle Reservierungen der Gruppe lösen, dann neu vergeben.
    for (const worker of accepted) this.interrupt(worker);
    if (host && building && heir && heir.postId !== building.id) host.posts.appoint(heir, building);
    for (const worker of accepted) {
      const order = orders.get(worker.citizen.id);
      if (!order) continue;
      const newHome = host && building?.type === 'townHall' && this.canMoveTo(worker, host) ? host : null;
      if (newHome) {
        worker.home.school.dismiss(worker);
        worker.home.posts.vacate(worker);
      }
      const job = newHome
        ? new MoveInJob(worker, newHome, order.tile, (mover, home) => this.resettle(mover, home))
        : worker.home.board.ordered(worker, target, order);
      this.start(worker, job);
      nav.follow(worker, order.path, order.tile);
      worker.orderTile = job.goal ?? order.tile;
      worker.citizen.order = tileCenter(state, worker.orderTile);
    }
    return accepted.length;
  }

  /** Beginnt eine Reise mit bekanntem Ziel und zeigt die Zielmarke. */
  dispatch(worker: Worker, job: Job): void {
    this.start(worker, job);
    worker.orderTile = job.goal ?? -1;
    worker.citizen.order = worker.orderTile === -1 ? null : tileCenter(this.services.state, worker.orderTile);
  }

  /** Umzug: Ab jetzt isst, lernt und arbeitet der Bürger in der anderen Stadt. */
  resettle(worker: Worker, home: Home): void {
    const { workers, posts, school } = worker.home;
    school.dismiss(worker);
    posts.vacate(worker);
    workers.splice(workers.indexOf(worker), 1);
    home.workers.push(worker);
    worker.home = home;
    worker.citizen.cityId = home.services.settlement.id;
    worker.cutOffSince = null;
  }

  private hostOf(buildingId: number): Home | null {
    const settlement = cityOfBuilding(this.services.state, buildingId);
    return this.homes.find((home) => home.services.settlement === settlement) ?? null;
  }

  private canMoveTo({ home }: Worker, host: Home): boolean {
    return home !== host && home.services.settlement.realmId === host.services.settlement.realmId;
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
    this.syncName(worker);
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
  private syncName({ citizen, index }: Worker): void {
    const name = citizenName(citizen.nation, index);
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
      const near = nav.regions.nearest(nav.tileOf(citizen), this.hallRegion(worker), EXIT_RADIUS);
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
      this.start(worker, worker.home.board.next(worker));
      return;
    }
    // Der Warteplatz bleibt reserviert, bis feststeht, dass es Arbeit gibt.
    const { claims } = this.services;
    const old = claims.setAside(worker.citizen.id);
    const work = worker.home.board.work(worker);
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

  private hallRegion({ home }: Worker): number {
    const { nav, town } = home.services;
    return town.hall ? nav.regions.label(nav.tileOf(town.hall.door)) : -1;
  }

  /** Letzter Ausweg, wenn ein Bauwerk den einzigen Weg zurück versperrt hat. */
  private rescue(worker: Worker, now: number): boolean {
    const { nav, town, state } = worker.home.services;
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
