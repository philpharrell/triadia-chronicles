/** Verwundete gehen ins nächste Wohnhaus und erholen sich dort. */
import type { BuildingState } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import type { Services } from '../services';
import { isOpen } from '../town';
import type { Job, JobResult, Worker } from '../worker';
import { isWounded } from '../worker';

/** So lange fällt ein Verwundeter aus, der Heimweg zählt mit. */
export const RECOVER_SECONDS = 60;

export class RecoverJob implements Job {
  readonly rank = 'work';
  readonly task = 'recover';
  private shelter: BuildingState | null = null;

  constructor(private readonly services: Services, private readonly worker: Worker) {}

  tick(dt: number): JobResult {
    const { services: { state, town, nav }, worker } = this;
    const { citizen } = worker;
    if (!isWounded(worker, state)) return 'done';
    if (!this.shelter || !town.has(this.shelter)) {
      citizen.inside = null;
      this.shelter = this.nearestShelter();
    }
    // Ohne Dach über dem Kopf ruht er sich aus, wo er steht.
    if (!this.shelter || citizen.inside === this.shelter.id) return 'busy';
    const walk = nav.walkTo(worker, nav.tileOf(this.shelter.door), dt);
    if (walk === 'arrived') citizen.inside = this.shelter.id;
    else if (walk === 'unreachable') this.shelter = null;
    return 'busy';
  }

  private nearestShelter(): BuildingState | null {
    const { services: { state: { map }, town, nav }, worker } = this;
    let best: BuildingState | null = null;
    let bestDistance = Infinity;
    for (const building of town.buildings) {
      if (building.type !== 'smallHouse' && building.type !== 'largeHouse' && building.type !== 'townHall') continue;
      const distance = torusDistance(map, worker.citizen, building.door);
      if (distance >= bestDistance || !isOpen(building) || !nav.canReach(worker, nav.tileOf(building.door))) continue;
      best = building;
      bestDistance = distance;
    }
    return best;
  }
}
