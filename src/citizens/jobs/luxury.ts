/** Luxus-Fabrik: Der Wirt macht aus gelagertem Spezialrohstoff Luxusgüter. */
import type { JobResult } from '../worker';
import { workRate } from '../services';
import { IndoorPost } from './operate';

/** Arbeitszeit je Luxusgut. */
export const LUXURY_CRAFT_SECONDS = 25;

export class FactoryPost extends IndoorPost {
  private progress = 0;

  protected override operate(dt = 0): JobResult {
    const { services, worker, building } = this;
    const { storage } = services;
    worker.citizen.inside = building.id;
    if (storage.free('luxury') < 1) {
      storage.reportFull('luxury', building.door);
      return 'busy';
    }
    if (storage.available('special') < 1) return 'busy';
    worker.working = true;
    this.progress += dt * workRate(services);
    if (this.progress < LUXURY_CRAFT_SECONDS) return 'busy';
    this.progress = 0;
    storage.deposit('luxury', storage.withdraw('special', 1), building.door);
    return 'busy';
  }
}
