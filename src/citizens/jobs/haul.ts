/** Ware ins nächste Lager bringen, allein oder als letzter Abschnitt einer anderen Aufgabe. */
import type { BuildingState } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import type { Services } from '../services';
import { buildingCenter, isDepot } from '../town';
import type { Job, JobResult, Worker } from '../worker';
import { clearLoad } from '../worker';
import { lookAt } from '../movement';

/** Bleibt das Lager so lange voll, lässt der Bürger die Ware fallen. */
export const DROP_AFTER_SECONDS = 40;

/** Nächstes erreichbares Lager, Umweg über `via` eingerechnet. */
export function nearestDepot(services: Services, worker: Worker, via?: BuildingState): BuildingState | null {
  const { nav, town, state } = services;
  let best: BuildingState | null = null;
  let bestDistance = Infinity;
  for (const building of town.buildings) {
    if (!isDepot(building) || !nav.canReach(worker, nav.tileOf(building.door))) continue;
    const distance = torusDistance(state.map, worker.citizen, building.door)
      + (via ? torusDistance(state.map, building.door, via.door) : 0);
    if (distance >= bestDistance) continue;
    best = building;
    bestDistance = distance;
  }
  return best;
}

export class Haul implements Job {
  readonly rank = 'work';
  readonly task = 'haul';
  private depot: BuildingState | null = null;
  private waited = 0;

  constructor(private readonly services: Services, private readonly worker: Worker) {}

  tick(dt: number): JobResult {
    const { services, worker } = this;
    const { citizen } = worker;
    if (!citizen.carrying || worker.load <= 0) {
      clearLoad(worker);
      return 'done';
    }
    if (!this.depot || !services.town.has(this.depot) || !isDepot(this.depot)) {
      this.depot = nearestDepot(services, worker);
      if (!this.depot) return 'failed';
    }
    const walk = services.nav.walkTo(worker, services.nav.tileOf(this.depot.door), dt);
    if (walk === 'unreachable') {
      this.depot = null;
      return 'failed';
    }
    if (walk === 'walking') return 'busy';
    worker.load -= services.storage.deposit(citizen.carrying, worker.load, this.depot.door);
    this.waited += dt;
    if (worker.load <= 0 || this.waited >= DROP_AFTER_SECONDS) {
      clearLoad(worker);
      return 'done';
    }
    lookAt(services.state, citizen, buildingCenter(this.depot));
    return 'busy';
  }
}

/** Bringt zuerst die getragene Ware weg und beginnt dann die eigentliche Aufgabe. */
export class UnloadFirst implements Job {
  readonly rank = 'work';
  private readonly haul: Haul;
  private unloading = true;

  constructor(services: Services, worker: Worker, private readonly next: Job) {
    this.haul = new Haul(services, worker);
  }

  get goal(): number | undefined { return this.next.goal; }

  get task(): Job['task'] { return this.unloading ? this.haul.task : this.next.task; }

  tick(dt: number): JobResult {
    if (!this.unloading) return this.next.tick(dt);
    const result = this.haul.tick(dt);
    if (result !== 'done') return result;
    this.unloading = false;
    return 'busy';
  }

  end(): void { this.next.end?.(); }
}
