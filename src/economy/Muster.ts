/** Schickt freie Träger zu Kaserne, Tierfarm und Magierturm. Dort werden sie zu Rekruten und verlassen die Bevölkerung. */
import type { BuildingState, MusterOrder, SimSystem } from '../core/contracts';
import type { CitizenSystem } from '../citizens/CitizenSystem';
import type { Home } from '../citizens/home';
import { RecruitJob } from '../citizens/jobs/recruit';
import { burden, leastBurdened } from '../citizens/Posts';
import { isOpen } from '../citizens/town';
import type { Worker } from '../citizens/worker';

/** So viele Träger bleiben mindestens in der Stadt, sonst käme keine Ware mehr an. */
export const CARRIERS_LEFT = 1;
const CHECK_SECONDS = 1;

export class Muster implements SimSystem {
  private timer = 0;

  constructor(private readonly home: Home, private readonly citizens: CitizenSystem) {}

  tick(dt: number): void {
    this.timer -= dt;
    const isDue = this.timer <= 0;
    if (isDue) this.timer = CHECK_SECONDS;
    for (const building of this.home.services.town.buildings) {
      for (const order of building.muster) {
        if (order.arrived) continue;
        const recruit = this.recruitOf(order);
        if (!recruit) {
          order.recruitId = null;
          if (isDue && isOpen(building)) this.send(building, order);
        } else if (recruit.job.hasArrived) {
          this.citizens.remove(recruit.worker);
          order.arrived = true;
        }
      }
    }
  }

  private recruitOf(order: MusterOrder): { worker: Worker; job: RecruitJob } | null {
    const worker = order.recruitId === null ? null : this.home.workerOf(order.recruitId);
    return worker?.job instanceof RecruitJob && worker.job.order === order ? { worker, job: worker.job } : null;
  }

  private send(building: BuildingState, order: MusterOrder): void {
    const { services, workers } = this.home;
    const staying = workers.filter(({ citizen, training, job }) => citizen.profession === 'carrier' && !training && !(job instanceof RecruitJob));
    if (staying.length <= CARRIERS_LEFT) return;
    const door = services.nav.tileOf(building.door);
    // Beeren pflücken kann warten, Lieferungen nicht.
    const free = staying.filter((worker) => (
      worker.load === 0 && (burden(worker) === 0 || worker.job?.task === 'pick') && services.nav.canReach(worker, door)
    ));
    const worker = leastBurdened(services, free, building);
    if (!worker) return;
    this.citizens.interrupt(worker);
    this.citizens.start(worker, new RecruitJob(services, worker, building, order));
  }
}
