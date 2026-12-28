/** Der Weg eines Trägers zur Ausbildung als Soldat. Einstellen und Verabschieden regelt src/economy/Muster.ts. */
import type { BuildingState, MusterOrder } from '../../core/contracts';
import type { Services } from '../services';
import { isOpen } from '../town';
import type { Job, JobResult, Worker } from '../worker';

export class RecruitJob implements Job {
  readonly rank = 'work';
  readonly task = 'recruit';
  /** Steht vor der Tür. Im nächsten Schritt verlässt er die Bevölkerung. */
  hasArrived = false;

  constructor(
    private readonly services: Services,
    private readonly worker: Worker,
    private readonly building: BuildingState,
    readonly order: MusterOrder,
  ) { order.recruitId = worker.citizen.id; }

  tick(dt: number): JobResult {
    const { services: { nav, town }, worker, building, order } = this;
    if (!town.has(building) || !isOpen(building) || !building.muster.includes(order)) return 'done';
    if (this.hasArrived) return 'busy';
    const walk = nav.walkTo(worker, nav.tileOf(building.door), dt);
    if (walk === 'unreachable') return 'failed';
    this.hasArrived = walk === 'arrived';
    return 'busy';
  }

  /** Umgekehrt, abberufen oder angekommen: Der Eintrag ist wieder ohne Träger. */
  end(): void { if (this.order.recruitId === this.worker.citizen.id) this.order.recruitId = null; }
}
