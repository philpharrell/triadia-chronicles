/** Betreiberposten: Wer eingeteilt ist, behält seinen Posten, bis er abgelöst, abgezogen oder umgeschult wird. */
import type { BuildingState } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { isLastOutside } from './fieldWork';
import { operatorOf } from './jobs/board';
import { PostJob } from './jobs/operate';
import type { Services } from './services';
import { isOpen } from './town';
import type { Worker } from './worker';

export const POST_CHECK_SECONDS = 1;

export interface PostCrew {
  readonly workers: readonly Worker[];
  workerOf(citizenId: number): Worker | null;
  interrupt(worker: Worker): void;
}

/** Wie ungern jemand von seiner Tätigkeit abgezogen wird: 0 wartet, 3 betreibt schon ein Gebäude. */
export function burden({ postId, job }: Worker): number {
  if (postId !== null) return 3;
  if (!job || job.rank === 'idle') return 0;
  return job.rank === 'light' ? 1 : 2;
}

/** Freie zuerst, dann der kürzeste Weg. Null bei leerer Liste. */
export function leastBurdened(services: Services, workers: readonly Worker[], building: BuildingState): Worker | null {
  let best: Worker | null = null;
  let bestScore = Infinity;
  for (const worker of workers) {
    const score = burden(worker) * 1000 + torusDistance(services.state.map, worker.citizen, building.door);
    if (score >= bestScore) continue;
    best = worker;
    bestScore = score;
  }
  return best;
}

export class Posts {
  private timer = 0;
  /** Bürger, die der Spieler abgezogen hat, je Gebäude. Nur die Automatik hält sich daran. */
  private readonly dismissed = new Map<number, Set<number>>();

  constructor(private readonly services: Services, private readonly crew: PostCrew) {}

  tick(dt: number): void {
    // Mit dem Gebäude verschwindet auch der Posten.
    for (const worker of this.crew.workers) {
      if (worker.postId !== null && this.services.town.find(worker.postId)?.operatorId !== worker.citizen.id) worker.postId = null;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = POST_CHECK_SECONDS;
    const { state, realm } = this.services;
    // Die Einstellung gehört dem Spieler, Nachbarn teilen immer von selbst ein.
    const isAutomatic = state.options.autoOperators || realm.controller === 'neighbor';
    for (const building of this.services.town.buildings) {
      if (operatorOf(building) === null) continue;
      this.checkHolder(building);
      if (building.operatorId === null && isAutomatic && isOpen(building)) this.fill(building);
    }
    for (const id of this.dismissed.keys()) if (!this.services.town.find(id)) this.dismissed.delete(id);
  }

  /** Der Spieler teilt ein, auch über einen Umweg durch die Schule. Löst den bisherigen Betreiber ab. */
  appoint(worker: Worker, building: BuildingState): void {
    this.dropPlans(building.id);
    this.dismissed.delete(building.id);
    for (const citizens of this.dismissed.values()) citizens.delete(worker.citizen.id);
    this.handOver(worker, building);
  }

  /** Der Spieler leert den Posten. Die Automatik setzt denselben Bürger dort nicht wieder ein. */
  dismiss(building: BuildingState): void {
    this.dropPlans(building.id);
    const holder = this.holderOf(building);
    if (!holder) return;
    const citizens = this.dismissed.get(building.id) ?? new Set<number>();
    this.dismissed.set(building.id, citizens.add(holder.citizen.id));
    this.vacate(holder);
  }

  /** Gibt den Posten des Bürgers frei, zum Beispiel vor der Schule. */
  vacate(worker: Worker): void {
    const building = worker.postId === null ? null : this.services.town.find(worker.postId);
    worker.postId = null;
    if (building && building.operatorId === worker.citizen.id) {
      building.operatorId = null;
      building.operatorPresent = false;
    }
    if (worker.job instanceof PostJob) this.crew.interrupt(worker);
  }

  /** Wer aus einer Gruppe das Gebäude übernimmt. Gehört der Betreiber dazu, bleibt er es. */
  heir(group: readonly Worker[], building: BuildingState): Worker | null {
    const profession = operatorOf(building);
    if (profession === null || building.construction < 1) return null;
    const holder = this.holderOf(building);
    if (holder && group.includes(holder)) return holder;
    const matching = group.filter(({ citizen, training }) => citizen.profession === profession && !training);
    return leastBurdened(this.services, matching, building);
  }

  holderOf(building: BuildingState): Worker | null {
    const holder = building.operatorId === null ? null : this.crew.workerOf(building.operatorId);
    return holder?.postId === building.id ? holder : null;
  }

  /** Niemand in Ausbildung ist mehr für das Gebäude vorgemerkt. */
  dropPlans(buildingId: number): void {
    for (const { queue } of this.services.town.buildings) {
      for (const order of queue) if (order.postId === buildingId) order.postId = null;
    }
  }

  /** Beim Einschalten darf die Automatik wieder jeden einsetzen. */
  forgetDismissals(): void { this.dismissed.clear(); }

  private handOver(worker: Worker, building: BuildingState): void {
    const previous = this.holderOf(building);
    if (previous && previous !== worker) this.vacate(previous);
    if (worker.postId !== building.id) this.vacate(worker);
    this.crew.interrupt(worker);
    building.operatorId = worker.citizen.id;
    building.operatorPresent = false;
    worker.postId = building.id;
  }

  /** Räumt verwaiste Einträge auf und ruft Betreiber zurück, die nur die Wartezeit überbrücken. */
  private checkHolder(building: BuildingState): void {
    const holder = this.holderOf(building);
    if (!holder) {
      building.operatorId = null;
      building.operatorPresent = false;
    } else if (isOpen(building) && holder.job?.rank === 'light') {
      this.crew.interrupt(holder);
    }
  }

  /** Die Automatik nimmt nur Wartende und Erkundende und verdrängt niemanden. */
  private fill(building: BuildingState): void {
    const { nav, realm, settlement, state } = this.services;
    if (isLastOutside(realm, settlement, state.citizens, operatorOf(building))) return;
    const door = nav.tileOf(building.door);
    const free = this.crew.workers.filter((worker) => (
      worker.citizen.profession === operatorOf(building) && worker.training === null && worker.load === 0
      && burden(worker) < 2 && !this.dismissed.get(building.id)?.has(worker.citizen.id) && nav.canReach(worker, door)
    ));
    const next = leastBurdened(this.services, free, building);
    if (next) this.handOver(next, building);
  }
}
