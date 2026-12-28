/** Der Spieler teilt Betreiber ein: sofort, über die Schule oder gar nicht. */
import type { BuildingState, CommandResult, ProfessionId, Refusal, Trainee } from '../core/contracts';
import type { Home } from '../citizens/home';
import { operatorOf } from '../citizens/jobs/board';
import { leastBurdened } from '../citizens/Posts';
import type { Services } from '../citizens/services';
import { isSite } from '../citizens/town';
import type { Worker } from '../citizens/worker';
import type { School } from './School';

const OK: CommandResult = { ok: true };
const refuse = (reason: Refusal): CommandResult => ({ ok: false, reason });

export class Staffing {
  private readonly services: Services;

  constructor(
    private readonly citizens: Home,
    private readonly school: School,
  ) { this.services = citizens.services; }

  assign(buildingId: number, who: Trainee | null): CommandResult {
    const building = this.services.town.find(buildingId);
    if (!building) return refuse('notFound');
    const profession = operatorOf(building);
    if (profession === null || isSite(building)) return refuse('notAllowed');
    if (who === null) {
      this.citizens.posts.dismiss(building);
      return OK;
    }
    return 'from' in who
      ? this.assignFrom(building, profession, who.from) : this.assignOne(building, profession, who.ids);
  }

  private assignFrom(building: BuildingState, profession: ProfessionId, from: ProfessionId): CommandResult {
    if (from !== profession) return this.school.train({ from }, profession, building.id);
    const { nav } = this.services;
    const candidates = this.citizens.workers.filter((worker) => (
      worker.citizen.profession === profession && !worker.training && worker.postId !== building.id
      && nav.canReach(worker, nav.tileOf(building.door))
    ));
    const best = leastBurdened(this.services, candidates, building);
    if (!best) return refuse('noCandidate');
    this.citizens.posts.appoint(best, building);
    return OK;
  }

  /** Aus mehreren übernimmt genau einer: zuerst jemand mit passendem Beruf, dann Schüler, dann Ungelernte. */
  private assignOne(building: BuildingState, profession: ProfessionId, ids: readonly number[]): CommandResult {
    const workers: Worker[] = [];
    for (const id of new Set(ids)) {
      const worker = this.citizens.workerOf(id);
      if (worker) workers.push(worker);
    }
    if (workers.length === 0) return refuse(ids.length === 0 ? 'noCandidate' : 'notFound');
    if (workers.some(({ postId }) => postId === building.id)) return refuse('alreadyOperator');
    const heir = this.citizens.posts.heir(workers, building);
    const pupil = workers.find(({ training }) => training?.order.target === profession);
    const novices = workers.filter((worker) => worker !== heir && worker !== pupil);
    let answer: CommandResult | null = null;
    for (const worker of [heir, pupil, ...novices]) {
      if (!worker) continue;
      const result = this.assignWorker(building, profession, worker);
      if (result.ok) return result;
      answer ??= result;
    }
    return answer ?? refuse('noCandidate');
  }

  private assignWorker(building: BuildingState, profession: ProfessionId, worker: Worker): CommandResult {
    const { nav } = this.services;
    const { posts } = this.citizens;
    if (worker.training) {
      if (worker.training.order.target !== profession) return refuse('alreadyTraining');
      posts.dropPlans(building.id);
      worker.training.order.postId = building.id;
      return OK;
    }
    if (worker.citizen.profession !== profession) {
      return this.school.train({ ids: [worker.citizen.id] }, profession, building.id);
    }
    if (!nav.isWithinReach(worker, nav.tileOf(building.door))) return refuse('unreachable');
    posts.appoint(worker, building);
    return OK;
  }
}
