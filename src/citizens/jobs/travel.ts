/** Reisen in eine andere Stadt: Gründung mit Gefolge und Umzug. */
import type { GoodId } from '../../core/contracts';
import { FOUNDING_SUPPLIES } from '../../data/rules';
import { ClaimKind } from '../claims';
import type { Home } from '../home';
import type { Job, JobResult, Worker } from '../worker';

const SUPPLY_GOODS = ['wood', 'stone', 'food'] as const satisfies readonly GoodId[];

/** Trägt einen Bürger in eine andere Stadt um. Danach sucht er dort Arbeit. */
export type Resettle = (worker: Worker, home: Home) => void;

/** Eine Reise zu einem Bauplatz. Der Einsatz ist schon bezahlt. */
export interface Expedition {
  /** Kachel vor dem geplanten Rathaus. */
  readonly door: number;
  readonly from: Home;
  readonly companions: readonly Worker[];
  /** Gründet vor Ort und liefert die neue Stadt oder null. */
  readonly found: (founderId: number) => Home | null;
  readonly resettle: Resettle;
  isOver: boolean;
}

/** Zieht den Einsatz ab. Vorher muss feststehen, dass er reicht. */
export function payExpedition({ services: { storage, realm } }: Home): void {
  for (const good of SUPPLY_GOODS) storage.withdraw(good, FOUNDING_SUPPLIES[good]);
  realm.finance.gold -= FOUNDING_SUPPLIES.gold;
}

export class FoundJob implements Job {
  readonly rank = 'work';
  readonly task = 'found';
  readonly goal: number;

  constructor(private readonly worker: Worker, private readonly trip: Expedition) {
    this.goal = trip.door;
    const { claims, storage } = trip.from.services;
    // Der Platz im Lager bleibt frei, falls die Reise scheitert.
    for (const good of SUPPLY_GOODS) {
      claims.add(worker.citizen.id, ClaimKind.StockIn, storage.claimId(good), FOUNDING_SUPPLIES[good]);
    }
  }

  tick(dt: number): JobResult {
    const { worker, trip } = this;
    const walk = trip.from.services.nav.walkTo(worker, this.goal, dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    const home = trip.found(worker.citizen.id);
    if (!home) return 'failed';
    trip.isOver = true;
    worker.citizen.profession = 'builder';
    trip.resettle(worker, home);
    for (const companion of trip.companions) {
      if (companion.job instanceof FollowJob && companion.job.trip === trip) trip.resettle(companion, home);
    }
    return 'done';
  }

  /** Auch bei Umkehr durch einen Befehl oder eine Umschulung kommt alles zurück. */
  end(): void {
    const { trip } = this;
    if (trip.isOver) return;
    trip.isOver = true;
    const { storage, realm } = trip.from.services;
    for (const good of SUPPLY_GOODS) storage.putBack(good, FOUNDING_SUPPLIES[good]);
    realm.finance.gold += FOUNDING_SUPPLIES.gold;
  }
}

export class FollowJob implements Job {
  readonly rank = 'work';
  readonly task = 'move';
  readonly goal: number;

  constructor(private readonly worker: Worker, readonly trip: Expedition) { this.goal = trip.door; }

  tick(dt: number): JobResult {
    if (this.trip.isOver) return 'done';
    return this.trip.from.services.nav.walkTo(this.worker, this.goal, dt) === 'unreachable' ? 'failed' : 'busy';
  }
}

/** Umzug: Erst an der Rathaustür der anderen Stadt wechselt der Bürger. */
export class MoveInJob implements Job {
  readonly rank = 'work';
  readonly task = 'move';

  constructor(
    private readonly worker: Worker,
    private readonly to: Home,
    readonly goal: number,
    private readonly resettle: Resettle,
  ) {}

  tick(dt: number): JobResult {
    const { nav, town, state, settlement } = this.to.services;
    if (!town.hall || !state.cities.includes(settlement)) return 'failed';
    const walk = nav.walkTo(this.worker, this.goal, dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    this.resettle(this.worker, this.to);
    return 'done';
  }
}
