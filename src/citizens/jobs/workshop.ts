/** Werkstätten: Luxus-Fabrik, Mine und Waffenschmiede machen aus gelagerter Rohware eine neue Ware. */
import type { BuildingState } from '../../core/contracts';
import type { Recipe } from '../../economy/production';
import type { Services } from '../services';
import { workRate } from '../services';
import type { JobResult, Worker } from '../worker';
import { IndoorPost } from './operate';

export class WorkshopPost extends IndoorPost {
  private progress = 0;

  constructor(services: Services, worker: Worker, building: BuildingState, private readonly recipe: Recipe) {
    super(services, worker, building);
  }

  protected override operate(dt = 0): JobResult {
    const { services, worker, building, recipe: { from, to, seconds, reserve } } = this;
    const { storage } = services;
    worker.citizen.inside = building.id;
    if (storage.free(to) < 1) {
      storage.reportFull(to, building.door);
      return 'busy';
    }
    if (storage.available(from) - reserve < 1) return 'busy';
    worker.working = true;
    this.progress += dt * workRate(services);
    if (this.progress < seconds) return 'busy';
    this.progress = 0;
    storage.deposit(to, storage.withdraw(from, 1), building.door);
    return 'busy';
  }
}
