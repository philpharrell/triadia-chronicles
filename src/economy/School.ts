/** Ausbildung und Umschulung: Einschreibung, Warteschlangen und Abschluss. */
import type {
  BuildingState, CommandResult, ProfessionId, Refusal, SimContext, SimSystem, Trainee, TrainingOrder,
} from '../core/contracts';
import { torusDistance } from '../core/torus';
import type { Navigator } from '../citizens/navigation';
import type { Town } from '../citizens/town';
import type { Worker } from '../citizens/worker';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';

/** Ist die Schule so lange nicht erreichbar, endet die Ausbildung mit Erstattung. */
export const STRANDED_SECONDS = 20;

/** Zugriff auf die Bürger, ohne ihre Steuerung zu kennen. */
export interface Pupils {
  readonly workers: readonly Worker[];
  workerOf(citizenId: number): Worker | null;
  /** Beendet die laufende Aufgabe und gibt alles frei. */
  interrupt(worker: Worker): void;
}

/** Nur der vorderste anwesende Schüler lernt. */
export const currentPupil = (queue: readonly TrainingOrder[]): TrainingOrder | null => (
  queue.find((order) => order.arrived) ?? null
);

const isTeaching = (building: BuildingState): boolean => (
  building.type === 'school' && building.status !== 'site' && !building.paused
);

const refuse = (reason: Refusal): CommandResult => ({ ok: false, reason });

export class School implements SimSystem {
  constructor(
    private readonly context: SimContext,
    private readonly town: Town,
    private readonly nav: Navigator,
    private readonly pupils: Pupils,
  ) {}

  tick(dt: number): void {
    for (const worker of this.pupils.workers) {
      const { training } = worker;
      if (training && (!this.town.has(training.school) || training.stranded >= STRANDED_SECONDS)) this.dismiss(worker);
    }
    for (const building of this.town.buildings) if (isTeaching(building)) this.teach(building, dt);
  }

  /** Bei mehreren Bürgern genügt es, wenn einer aufgenommen wird. */
  train(who: Trainee, target: ProfessionId): CommandResult {
    if (PROFESSIONS[target].phase > CURRENT_PHASE) return refuse('notAllowed');
    const schools = this.town.buildings.filter(isTeaching);
    if (schools.length === 0) return refuse('noSchool');
    if ('from' in who) {
      if (who.from === target) return refuse('sameProfession');
      const candidate = this.nearestCandidate(who.from, schools);
      return candidate ? this.enrol(candidate, target, schools) : refuse('noCandidate');
    }
    let answer: CommandResult | null = null;
    for (const id of new Set(who.ids)) {
      const worker = this.pupils.workerOf(id);
      const result = worker ? this.enrol(worker, target, schools) : refuse('notFound');
      if (!answer || (!answer.ok && result.ok)) answer = result;
    }
    return answer ?? refuse('noCandidate');
  }

  cancel(citizenId: number): CommandResult {
    const worker = this.pupils.workerOf(citizenId);
    if (!worker?.training) return refuse('notFound');
    this.dismiss(worker);
    return { ok: true };
  }

  private enrol(worker: Worker, target: ProfessionId, schools: readonly BuildingState[]): CommandResult {
    const { finance } = this.context.state;
    if (worker.training) return refuse('alreadyTraining');
    if (worker.citizen.profession === target) return refuse('sameProfession');
    const school = this.bestSchool(worker, schools);
    if (!school) return refuse('unreachable');
    const { cost } = PROFESSIONS[target];
    if (finance.gold < cost) return refuse('gold');
    finance.gold -= cost;
    const order: TrainingOrder = { citizenId: worker.citizen.id, target, arrived: false, progress: 0 };
    school.queue.push(order);
    this.pupils.interrupt(worker);
    worker.training = { school, order, stranded: 0 };
    return { ok: true };
  }

  /** Kürzeste Schlange, dann kürzester Weg. */
  private bestSchool(worker: Worker, schools: readonly BuildingState[]): BuildingState | null {
    const { map } = this.context.state;
    let best: BuildingState | null = null;
    let bestScore = Infinity;
    for (const school of schools) {
      if (!this.isReachable(worker, school)) continue;
      const score = school.queue.length * 1000 + torusDistance(map, worker.citizen, school.door);
      if (score >= bestScore) continue;
      best = school;
      bestScore = score;
    }
    return best;
  }

  /** Freie Bürger zuerst, danach zählt der Weg zur Schule. */
  private nearestCandidate(from: ProfessionId, schools: readonly BuildingState[]): Worker | null {
    const { map } = this.context.state;
    let best: Worker | null = null;
    let bestScore = Infinity;
    for (const worker of this.pupils.workers) {
      if (worker.citizen.profession !== from || worker.training) continue;
      const busy = worker.job !== null && worker.job.rank !== 'idle' ? 1000 : 0;
      for (const school of schools) {
        if (!this.isReachable(worker, school)) continue;
        const score = busy + torusDistance(map, worker.citizen, school.door);
        if (score >= bestScore) continue;
        best = worker;
        bestScore = score;
      }
    }
    return best;
  }

  private isReachable(worker: Worker, school: BuildingState): boolean {
    const { x, y } = worker.citizen;
    const here = this.nav.tileOf({ x, y });
    // Wer gerade aus einer Baustelle hinausläuft, steht auf keiner Landfläche, kommt aber gleich an.
    return !this.nav.paths.isWalkable(here) || this.nav.canReach(worker, this.nav.tileOf(school.door));
  }

  private teach(school: BuildingState, dt: number): void {
    const order = currentPupil(school.queue);
    if (!order) return;
    order.progress = Math.min(1, order.progress + dt / PROFESSIONS[order.target].trainingSeconds);
    if (order.progress < 1) return;
    school.queue.splice(school.queue.indexOf(order), 1);
    const worker = this.pupils.workerOf(order.citizenId);
    if (!worker) return;
    this.pupils.interrupt(worker);
    worker.training = null;
    worker.citizen.profession = order.target;
    this.context.emit({
      kind: 'trainingFinished', profession: order.target, name: worker.citizen.name, at: { ...school.door },
    });
  }

  /** Beendet eine Ausbildung vorzeitig. Das Gold gibt es nur zurück, wenn sie noch nicht begonnen hat. */
  private dismiss(worker: Worker): void {
    const { training } = worker;
    if (!training) return;
    const { queue } = training.school;
    const index = queue.indexOf(training.order);
    if (index !== -1) queue.splice(index, 1);
    if (training.order.progress <= 0) this.context.state.finance.gold += PROFESSIONS[training.order.target].cost;
    this.pupils.interrupt(worker);
    worker.training = null;
  }
}
