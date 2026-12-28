/** Ausbildung und Umschulung in einer Stadt: Einschreibung, Warteschlangen und Abschluss. */
import type {
  BuildingState, CommandResult, ProfessionId, RealmState, Refusal, SimContext, SimSystem, TechId, Trainee, TrainingOrder,
} from '../core/contracts';
import { knows } from '../core/realm';
import { torusDistance } from '../core/torus';
import type { Home } from '../citizens/home';
import type { Navigator } from '../citizens/navigation';
import type { Posts } from '../citizens/Posts';
import { burden } from '../citizens/Posts';
import type { Town } from '../citizens/town';
import type { Worker } from '../citizens/worker';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { TECHNOLOGIES } from '../data/technologies';

/** Ist die Schule so lange nicht erreichbar, endet die Ausbildung mit Erstattung. */
export const STRANDED_SECONDS = 20;

/** Technologie, die den Beruf freischaltet, oder null. */
export const techFor = (profession: ProfessionId): TechId | null => (
  Object.values(TECHNOLOGIES).find(({ unlocks }) => unlocks.professions.includes(profession))?.id ?? null
);

/** Nur der vorderste anwesende Schüler lernt. */
export const currentPupil = (queue: readonly TrainingOrder[]): TrainingOrder | null => (
  queue.find((order) => order.arrived) ?? null
);

const isTeaching = (building: BuildingState): boolean => (
  building.type === 'school' && building.status !== 'site' && !building.paused
);

const refuse = (reason: Refusal): CommandResult => ({ ok: false, reason });

export class School implements SimSystem {
  private readonly town: Town;
  private readonly nav: Navigator;
  private readonly realm: RealmState;
  private readonly posts: Posts;

  constructor(
    private readonly context: SimContext,
    private readonly pupils: Home,
  ) {
    ({ town: this.town, nav: this.nav, realm: this.realm } = pupils.services);
    this.posts = pupils.posts;
  }

  tick(dt: number): void {
    for (const worker of this.pupils.workers) {
      const { training } = worker;
      if (!training) continue;
      const { order, school, stranded } = training;
      if (order.postId !== null && !this.town.find(order.postId)) order.postId = null;
      if (!this.town.has(school) || stranded >= STRANDED_SECONDS) this.dismiss(worker);
    }
    for (const building of this.town.buildings) if (isTeaching(building)) this.teach(building, dt);
  }

  /**
   * Bei mehreren Bürgern genügt es, wenn einer aufgenommen wird.
   * Mit `postId` übernimmt der Schüler nach dem Abschluss dieses Gebäude.
   */
  train(who: Trainee, target: ProfessionId, postId: number | null = null): CommandResult {
    if (PROFESSIONS[target].phase > CURRENT_PHASE) return refuse('notAllowed');
    if (!knows(this.realm, techFor(target))) return refuse('unknownTech');
    const schools = this.town.buildings.filter(isTeaching);
    if (schools.length === 0) return refuse('noSchool');
    if ('from' in who) {
      if (who.from === target) return refuse('sameProfession');
      const candidate = this.nearestCandidate(who.from, schools);
      return candidate ? this.enrol(candidate, target, schools, postId) : refuse('noCandidate');
    }
    let answer: CommandResult | null = null;
    for (const id of new Set(who.ids)) {
      const worker = this.pupils.workerOf(id);
      const result = worker ? this.enrol(worker, target, schools, postId) : refuse('notFound');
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

  private enrol(
    worker: Worker, target: ProfessionId, schools: readonly BuildingState[], postId: number | null,
  ): CommandResult {
    const { finance } = this.realm;
    if (worker.training) return refuse('alreadyTraining');
    if (worker.citizen.profession === target) return refuse('sameProfession');
    const school = this.bestSchool(worker, schools);
    if (!school) return refuse('unreachable');
    const { cost } = PROFESSIONS[target];
    if (finance.gold < cost) return refuse('gold');
    finance.gold -= cost;
    if (postId !== null) this.posts.dropPlans(postId);
    const order: TrainingOrder = { citizenId: worker.citizen.id, target, arrived: false, progress: 0, postId };
    school.queue.push(order);
    this.posts.vacate(worker);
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

  /** Freie Bürger zuerst, Betreiber zuletzt, danach zählt der Weg zur Schule. */
  private nearestCandidate(from: ProfessionId, schools: readonly BuildingState[]): Worker | null {
    const { map } = this.context.state;
    let best: Worker | null = null;
    let bestScore = Infinity;
    for (const worker of this.pupils.workers) {
      if (worker.citizen.profession !== from || worker.training) continue;
      for (const school of schools) {
        if (!this.isReachable(worker, school)) continue;
        const score = burden(worker) * 1000 + torusDistance(map, worker.citizen, school.door);
        if (score >= bestScore) continue;
        best = worker;
        bestScore = score;
      }
    }
    return best;
  }

  private isReachable(worker: Worker, school: BuildingState): boolean {
    return this.nav.isWithinReach(worker, this.nav.tileOf(school.door));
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
    const post = order.postId === null ? null : this.town.find(order.postId);
    if (post) this.posts.appoint(worker, post);
    this.pupils.services.announcer.tell({
      kind: 'trainingFinished', profession: order.target, name: worker.citizen.name, at: { ...school.door },
    });
  }

  /** Beendet eine Ausbildung vorzeitig, auch vor einem Umzug. Das Gold gibt es nur zurück, wenn sie noch nicht begonnen hat. */
  dismiss(worker: Worker): void {
    const { training } = worker;
    if (!training) return;
    const { queue } = training.school;
    const index = queue.indexOf(training.order);
    if (index !== -1) queue.splice(index, 1);
    if (training.order.progress <= 0) this.realm.finance.gold += PROFESSIONS[training.order.target].cost;
    this.pupils.interrupt(worker);
    worker.training = null;
  }
}
