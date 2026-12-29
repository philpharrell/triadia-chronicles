/** Polizisten: Streife durch die Stadt, Verfolgung und Festnahme. */
import type { CitizenTask, CriminalState } from '../../core/contracts';
import { torusDistance, wrap } from '../../core/torus';
import { ClaimKind } from '../claims';
import type { Services } from '../services';
import { buildingCenter } from '../town';
import type { Job, JobResult, Worker } from '../worker';
import { DefendJob, findFoe } from './defend';
import { PostJob } from './operate';

/** So weit sieht ein Polizist einen Kriminellen. */
export const ALERT_RADIUS = 13;
export const ARREST_RANGE = 0.9;
/** In dieser Nähe bemerkt der Kriminelle die Verfolgung und flieht. */
export const SCARE_RADIUS = 4;
export const CHASE_PACE = 1.35;
export const CHASE_TIMEOUT_SECONDS = 60;
/** So lange schaut er sich an jedem Gebäude um. */
export const LOOK_SECONDS = 3;
/** So weit um ein Gebäude herum hält er an. */
const STOP_SPREAD = 2.5;
const STOP_ATTEMPTS = 8;
const SEARCH_SECONDS = 0.5;
const REPATH_SECONDS = 0.6;

/** Nächster erreichbarer Krimineller der eigenen Stadt, den noch niemand verfolgt. */
function nearestCriminal(services: Services, worker: Worker): CriminalState | null {
  const { state: { map, criminals }, settlement, claims, nav } = services;
  let best: CriminalState | null = null;
  let bestDistance = ALERT_RADIUS;
  for (const criminal of criminals) {
    const distance = torusDistance(map, worker.citizen, criminal);
    if (criminal.cityId !== settlement.id || distance >= bestDistance) continue;
    if (claims.total(ClaimKind.Criminal, criminal.id) > 0 || !nav.canReach(worker, nav.tileOf(criminal))) continue;
    best = criminal;
    bestDistance = distance;
  }
  return best;
}

/** Läuft einem Kriminellen nach, bis er gefasst oder entkommen ist. */
export class ChaseJob implements Job {
  readonly rank = 'work';
  readonly task = 'chase';
  private spot = -1;
  private repath = 0;
  private age = 0;

  constructor(private readonly services: Services, private readonly worker: Worker, private readonly criminal: CriminalState) {
    services.claims.add(worker.citizen.id, ClaimKind.Criminal, criminal.id);
    worker.pace = CHASE_PACE;
  }

  tick(dt: number): JobResult {
    const { services: { state, nav, crime }, worker, criminal } = this;
    if (!crime.has(criminal)) return 'done';
    this.age += dt;
    if (this.age > CHASE_TIMEOUT_SECONDS) return 'failed';
    const distance = torusDistance(state.map, worker.citizen, criminal);
    if (distance <= ARREST_RANGE) {
      crime.arrest(criminal);
      return 'done';
    }
    if (distance <= SCARE_RADIUS) crime.scare(criminal);
    this.repath -= dt;
    if (this.spot === -1 || this.repath <= 0) {
      this.spot = nav.tileOf(criminal);
      this.repath = REPATH_SECONDS;
    }
    const walk = nav.walkTo(worker, this.spot, dt);
    if (walk === 'arrived') this.spot = -1;
    return walk === 'unreachable' ? 'failed' : 'busy';
  }

  end(): void { this.worker.pace = 1; }
}

/** Von Gebäude zu Gebäude durch die Stadt, bei Verdacht sofort hinterher. Feinde gehen vor. */
class Beat {
  private pursuit: ChaseJob | DefendJob | null = null;
  /** Kachel des nächsten Halts oder -1. */
  private stop = -1;
  private looked = 0;
  private search = 0;

  constructor(private readonly services: Services, private readonly worker: Worker) {}

  get task(): CitizenTask { return this.pursuit?.task ?? 'patrol'; }

  walk(dt: number): void {
    const { services, worker } = this;
    if (this.pursuit) {
      if (this.pursuit.tick(dt) !== 'busy') this.endPursuit();
      return;
    }
    this.search -= dt;
    if (this.search <= 0) {
      this.search = SEARCH_SECONDS;
      const foe = findFoe(services, worker);
      const criminal = foe ? null : nearestCriminal(services, worker);
      if (foe) this.pursuit = new DefendJob(services, worker, foe);
      else if (criminal) this.pursuit = new ChaseJob(services, worker, criminal);
      if (this.pursuit) return;
    }
    this.stroll(dt);
  }

  end(): void { if (this.pursuit) this.endPursuit(); }

  private endPursuit(): void {
    this.pursuit?.end();
    this.pursuit = null;
    this.stop = -1;
    this.services.claims.releaseAll(this.worker.citizen.id);
    this.services.nav.halt(this.worker);
  }

  private stroll(dt: number): void {
    const { nav } = this.services;
    if (this.stop === -1) {
      this.stop = this.chooseStop();
      this.looked = 0;
      if (this.stop === -1) return;
    }
    const walk = nav.walkTo(this.worker, this.stop, dt);
    if (walk === 'walking') return;
    this.looked += dt;
    if (walk === 'unreachable' || this.looked >= LOOK_SECONDS) this.stop = -1;
  }

  /** Eine freie Stelle rund um ein zufälliges Gebäude, damit er auch in einer Stadt mit nur einem Haus in Bewegung bleibt. */
  private chooseStop(): number {
    const { services: { nav, town, state: { map }, context: { rng } }, worker } = this;
    const building = town.buildings[Math.floor(rng() * town.buildings.length)];
    if (!building) return -1;
    const { x, y } = buildingCenter(building);
    const here = nav.tileOf(worker.citizen);
    for (let i = 0; i < STOP_ATTEMPTS; i += 1) {
      const angle = rng() * Math.PI * 2;
      const distance = building.size / 2 + 0.8 + rng() * STOP_SPREAD;
      const tile = nav.tileOf({ x: wrap(x + Math.cos(angle) * distance, map.width), y: wrap(y + Math.sin(angle) * distance, map.height) });
      if (tile !== here && nav.paths.isWalkable(tile) && nav.canReach(worker, tile)) return tile;
    }
    return nav.tileOf(building.door);
  }
}

/** Polizist ohne Wache. */
class PatrolJob implements Job {
  /** Weicht einer freien Wache. */
  readonly rank = 'light';
  private readonly beat: Beat;

  constructor(services: Services, worker: Worker) { this.beat = new Beat(services, worker); }

  get task(): CitizenTask { return this.beat.task; }

  tick(dt: number): JobResult {
    this.beat.walk(dt);
    return 'busy';
  }

  end(): void { this.beat.end(); }
}

/** Dienst in der Wache: Nach dem Antritt geht der Polizist von dort aus Streife. */
export class PolicePost extends PostJob {
  private beat: Beat | null = null;

  get task(): CitizenTask { return this.beat?.task ?? 'operate'; }

  protected operate(dt: number): JobResult {
    this.beat ??= new Beat(this.services, this.worker);
    this.beat.walk(dt);
    return 'busy';
  }

  override end(): void {
    this.beat?.end();
    super.end();
  }
}

export const patrol = (services: Services, worker: Worker): Job => new PatrolJob(services, worker);
