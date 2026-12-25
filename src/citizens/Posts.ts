/** Besetzt Gebäude, denen ein Betreiber fehlt, mit dem nächsten freien Bürger des passenden Berufs. */
import type { BuildingState } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { operatorOf } from './jobs/board';
import { takePost } from './jobs/operate';
import type { Services } from './services';
import { isOpen } from './town';
import type { Job, Worker } from './worker';

export const POST_CHECK_SECONDS = 1;

export interface PostCrew {
  readonly workers: readonly Worker[];
  workerOf(citizenId: number): Worker | null;
  interrupt(worker: Worker): void;
  start(worker: Worker, job: Job): void;
}

/** Wartende und erkundende Bürger übernehmen Posten, alle anderen sind beschäftigt. */
export const isAvailable = (worker: Worker): boolean => (
  worker.training === null && worker.load === 0 && worker.postId === null
  && (worker.job === null || worker.job.rank !== 'work')
);

export class Posts {
  private timer = 0;

  constructor(private readonly services: Services, private readonly crew: PostCrew) {}

  tick(dt: number): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = POST_CHECK_SECONDS;
    for (const building of this.services.town.buildings) {
      if (operatorOf(building) === null) continue;
      this.dropStaleOperator(building);
      if (building.operatorId === null && isOpen(building)) this.fill(building);
    }
  }

  private dropStaleOperator(building: BuildingState): void {
    if (building.operatorId === null || this.crew.workerOf(building.operatorId)?.postId === building.id) return;
    building.operatorId = null;
    building.operatorPresent = false;
  }

  private fill(building: BuildingState): void {
    const { nav, state } = this.services;
    const door = nav.tileOf(building.door);
    let best: Worker | null = null;
    let bestDistance = Infinity;
    for (const worker of this.crew.workers) {
      if (worker.citizen.profession !== operatorOf(building) || !isAvailable(worker) || !nav.canReach(worker, door)) continue;
      const distance = torusDistance(state.map, worker.citizen, building.door);
      if (distance >= bestDistance) continue;
      best = worker;
      bestDistance = distance;
    }
    if (!best) return;
    this.crew.interrupt(best);
    const job = takePost(this.services, best, building);
    if (job) this.crew.start(best, job);
  }
}
