/** Betreiber: Späher im Turm, Plantagenbauer bei den Beeten. */
import type { BuildingState, CitizenTask } from '../../core/contracts';
import { GROW_SECONDS } from '../../economy/plantations';
import { lookAt } from '../movement';
import type { Services } from '../services';
import { workRate } from '../services';
import { isOpen } from '../town';
import type { Job, JobResult, Worker } from '../worker';
import { bedCenter, isRipe } from './harvest';

export const PLANT_SECONDS = 2.5;
export const TEND_SECONDS = 4;
/** Wachstum, das eine Pflege zusätzlich bringt. */
export const TEND_GROWTH = 6 / GROW_SECONDS;
/** Ein frisch bepflanztes Beet. */
export const SPROUT_GROWTH = 0.02;

/** Zuerst leere Beete, dann das am wenigsten gewachsene. -1, wenn alles reif ist. */
export function nextBed(beds: readonly number[]): number {
  let best = -1;
  beds.forEach((growth, bed) => {
    if (!isRipe(growth) && (best === -1 || growth < (beds[best] ?? 1))) best = bed;
  });
  return best;
}

/** Gemeinsamer Rahmen: Posten halten, solange das Gebäude offen ist. */
abstract class PostJob implements Job {
  readonly rank = 'work';
  protected onDuty = false;

  constructor(
    protected readonly services: Services,
    protected readonly worker: Worker,
    protected readonly building: BuildingState,
  ) {}

  get goal(): number { return this.services.nav.tileOf(this.building.door); }

  abstract get task(): CitizenTask;
  protected abstract operate(dt: number): JobResult;

  tick(dt: number): JobResult {
    const { services, worker, building } = this;
    if (!services.town.has(building) || !isOpen(building)) return 'done';
    if (this.onDuty) return this.operate(dt);
    const walk = services.nav.walkTo(worker, this.goal, dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    this.onDuty = true;
    building.operatorPresent = true;
    return this.arrive();
  }

  /** Der Schritt der Ankunft endet an der Tür, damit die Zielmarke eines Befehls dort erlischt. */
  protected arrive(): JobResult { return 'busy'; }

  /** Gibt den Posten frei, damit ein anderer übernehmen kann. */
  end(): void {
    const { worker, building } = this;
    worker.postId = null;
    if (building.operatorId !== worker.citizen.id) return;
    building.operatorId = null;
    building.operatorPresent = false;
  }
}

class IndoorPost extends PostJob {
  get task(): CitizenTask { return 'operate'; }

  protected override arrive(): JobResult { return this.operate(); }

  protected operate(): JobResult {
    this.worker.citizen.inside = this.building.id;
    this.worker.working = true;
    return 'busy';
  }
}

class PlantationPost extends PostJob {
  private bed = -1;
  private tile = -1;
  private progress = 0;

  get task(): CitizenTask { return this.onDuty && this.bed !== -1 ? 'plant' : 'operate'; }

  protected operate(dt: number): JobResult {
    const { services, worker, building } = this;
    const { beds } = building;
    if (this.bed === -1 || isRipe(beds[this.bed])) {
      this.bed = nextBed(beds);
      this.progress = 0;
      this.tile = this.bed === -1 ? -1
        : services.places.atBuilding(worker, building, bedCenter(building, this.bed), false);
    }
    if (this.bed === -1 || this.tile === -1) return this.waitAtDoor(dt);
    const walk = services.nav.walkTo(worker, this.tile, dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    lookAt(services.state, worker.citizen, bedCenter(building, this.bed));
    worker.working = true;
    this.progress += dt * workRate(services.state);
    const growth = beds[this.bed] ?? 0;
    if (this.progress < (growth <= 0 ? PLANT_SECONDS : TEND_SECONDS)) return 'busy';
    beds[this.bed] = growth <= 0 ? SPROUT_GROWTH : Math.min(1, growth + TEND_GROWTH);
    this.bed = -1;
    return 'busy';
  }

  private waitAtDoor(dt: number): JobResult {
    const walk = this.services.nav.walkTo(this.worker, this.goal, dt);
    return walk === 'unreachable' ? 'failed' : 'busy';
  }
}

/** Setzt den Bürger als Betreiber ein. Null, wenn der Posten schon vergeben ist. */
export function takePost(services: Services, worker: Worker, building: BuildingState): Job | null {
  if (building.operatorId !== null || !isOpen(building)) return null;
  building.operatorId = worker.citizen.id;
  building.operatorPresent = false;
  worker.postId = building.id;
  return building.type === 'plantation'
    ? new PlantationPost(services, worker, building) : new IndoorPost(services, worker, building);
}
