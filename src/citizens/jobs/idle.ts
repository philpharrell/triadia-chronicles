/** Warten und Spielerbefehle ohne passende Arbeit. */
import type { BuildingState, TilePos } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import { ClaimKind } from '../claims';
import { lookAt } from '../movement';
import type { Services } from '../services';
import { buildingCenter, isDepot } from '../town';
import type { Job, JobResult, Worker } from '../worker';
import { clearLoad } from '../worker';
import { plantationToGuard } from './hunt';

/** So lange wartet ein Bürger nach einem Laufbefehl am Ziel. */
export const HOLD_SECONDS = 20;
/** Abstand der Wartenden zur Mitte von Rathaus oder Plantage. */
export const WAIT_RING = { min: 2.8, max: 8 } as const;

/** Steht sichtbar in der Nähe des Rathauses, freie Jäger bei einer Plantage. */
export class Wait implements Job {
  readonly rank = 'idle';
  readonly task = 'free';
  private tile = -1;

  constructor(private readonly services: Services, private readonly worker: Worker) {}

  tick(dt: number): JobResult {
    const { services: { nav, claims }, worker } = this;
    if (this.tile === -1) {
      this.tile = this.chooseSpot();
      claims.add(worker.citizen.id, ClaimKind.Tile, this.tile);
    }
    return nav.walkTo(worker, this.tile, dt) === 'unreachable' ? 'failed' : 'busy';
  }

  private chooseSpot(): number {
    const { services: { nav, town, places, state, claims }, worker } = this;
    const here = nav.tileOf(worker.citizen);
    const place = (worker.citizen.profession === 'hunter' ? plantationToGuard(this.services, worker) : null) ?? town.hall;
    if (!place) return here;
    const center = buildingCenter(place);
    const doors = new Set(town.buildings.map((building) => nav.tileOf(building.door)));
    const distance = torusDistance(state.map, center, worker.citizen);
    const isFine = distance >= WAIT_RING.min && distance <= WAIT_RING.max && !doors.has(here)
      && state.map.nodeAt[here] === -1 && claims.isFree(ClaimKind.Tile, here, worker.citizen.id);
    if (isFine) return here;
    const spot = places.waiting(worker, center, WAIT_RING.min, WAIT_RING.max, doors);
    return spot === -1 ? here : spot;
  }
}

/** Laufbefehl des Spielers: hingehen und dort eine Weile bleiben. */
export class MoveOrder implements Job {
  readonly rank = 'work';
  readonly task = 'order';
  private held = 0;

  constructor(
    private readonly services: Services,
    private readonly worker: Worker,
    readonly goal: number,
    private readonly face: TilePos | null,
    private readonly building: BuildingState | null,
  ) {
    services.claims.add(worker.citizen.id, ClaimKind.Tile, goal);
  }

  tick(dt: number): JobResult {
    const { services, worker, building } = this;
    const walk = services.nav.walkTo(worker, this.goal, dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    if (this.held === 0) {
      if (this.face) lookAt(services.state, worker.citizen, this.face);
      if (building && services.town.has(building) && isDepot(building)) this.unload(building);
    }
    this.held += dt;
    return this.held >= HOLD_SECONDS ? 'done' : 'busy';
  }

  private unload(depot: BuildingState): void {
    const { worker, services } = this;
    if (!worker.citizen.carrying) return;
    worker.load -= services.storage.deposit(worker.citizen.carrying, worker.load, depot.door);
    if (worker.load <= 0) clearLoad(worker);
  }
}
