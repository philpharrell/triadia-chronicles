/** Späher: deckt nacheinander nahe unerforschte Gebiete auf und kehrt dann kurz heim. */
import type { CitizenTask } from '../../core/contracts';
import { Fog } from '../../core/contracts';
import { ClaimKind } from '../claims';
import { searchRings } from '../places';
import type { Services } from '../services';
import type { Job, JobResult, Worker } from '../worker';

/** Ziele je Ausflug. */
export const LEGS_PER_TRIP = 4;
export const REPORT_SECONDS = 4;
/** Kantenlänge eines Gebiets, das nur ein Späher zugleich erkundet. */
const CELL = 9;
/** Reicht über die ganze Karte. */
const SEARCH_RADIUS = 72;

function cellOf({ state: { map } }: Services, tile: number): number {
  const x = Math.floor((tile % map.width) / CELL);
  const y = Math.floor(Math.floor(tile / map.width) / CELL);
  return y * map.width + x;
}

/** Nächste unerforschte, erreichbare Kachel in einem Gebiet, das noch niemand erkundet, oder -1. */
export function nextUnknown(services: Services, worker: Worker): number {
  const { state: { map, fog }, claims, nav } = services;
  return searchRings(map, worker.citizen, SEARCH_RADIUS, (tile, distance) => {
    if (fog.values[tile] !== Fog.Hidden || !nav.canReach(worker, tile)) return Infinity;
    return claims.isFree(ClaimKind.ScoutCell, cellOf(services, tile), worker.citizen.id) ? distance : Infinity;
  });
}

class ScoutJob implements Job {
  readonly rank = 'light';
  readonly task: CitizenTask = 'scout';
  private legs = 0;
  private rested = 0;

  constructor(private readonly services: Services, private readonly worker: Worker, private target: number) {
    this.claimTarget();
  }

  tick(dt: number): JobResult {
    if (this.target === -1) return this.returnHome(dt);
    const { nav, state } = this.services;
    const discovered = state.fog.values[this.target] !== Fog.Hidden;
    const walk = discovered ? 'arrived' : nav.walkTo(this.worker, this.target, dt);
    if (walk === 'walking') return 'busy';
    this.legs += 1;
    this.target = walk === 'arrived' && this.legs < LEGS_PER_TRIP ? nextUnknown(this.services, this.worker) : -1;
    this.claimTarget();
    return 'busy';
  }

  private returnHome(dt: number): JobResult {
    const { nav, town } = this.services;
    if (!town.hall) return 'done';
    const walk = nav.walkTo(this.worker, nav.tileOf(town.hall.door), dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    this.rested += dt;
    return this.rested >= REPORT_SECONDS ? 'done' : 'busy';
  }

  private claimTarget(): void {
    const { claims } = this.services;
    const owner = this.worker.citizen.id;
    claims.releaseAll(owner);
    if (this.target !== -1) claims.add(owner, ClaimKind.ScoutCell, cellOf(this.services, this.target));
  }
}

export function findUnknown(services: Services, worker: Worker): Job | null {
  const target = nextUnknown(services, worker);
  return target === -1 ? null : new ScoutJob(services, worker, target);
}
