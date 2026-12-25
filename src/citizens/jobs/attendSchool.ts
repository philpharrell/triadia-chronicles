/** Der Weg zur Schule und das Lernen. Den Fortschritt rechnet src/economy/School.ts. */
import type { CitizenTask } from '../../core/contracts';
import type { Services } from '../services';
import type { Job, JobResult, Training, Worker } from '../worker';

export class AttendSchool implements Job {
  readonly rank = 'work';

  constructor(private readonly services: Services, private readonly worker: Worker, private readonly training: Training) {}

  get task(): CitizenTask { return this.training.order.arrived ? 'learn' : 'toSchool'; }

  tick(dt: number): JobResult {
    const { services: { nav }, worker, training } = this;
    const { school, order } = training;
    // Schule fort oder Ausbildung abgebrochen: School räumt den Eintrag auf.
    if (worker.training !== training) return 'done';
    if (!order.arrived) {
      const walk = nav.walkTo(worker, nav.tileOf(school.door), dt);
      if (walk === 'unreachable') {
        training.stranded += dt;
        return 'busy';
      }
      if (walk === 'walking') return 'busy';
      training.stranded = 0;
      order.arrived = true;
    }
    worker.citizen.inside = school.id;
    worker.working = school.queue.find((entry) => entry.arrived) === order;
    return 'busy';
  }

  end(): void { this.training.order.arrived = false; }
}
