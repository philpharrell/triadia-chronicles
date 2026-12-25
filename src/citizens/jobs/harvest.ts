/** Reife Beete ernten und den Spezialrohstoff ins Lager bringen. */
import type { BuildingState, CitizenTask, TilePos } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import { goodIndex } from '../../economy/Storage';
import { ClaimKind } from '../claims';
import { lookAt } from '../movement';
import type { Services } from '../services';
import { CARRY_LIMIT, workRate } from '../services';
import { isOpen } from '../town';
import type { Job, JobResult, Worker } from '../worker';
import { Haul } from './haul';

export const HARVEST_SECONDS = 1.5;
/** Beete je Zeile der quadratischen Plantage. */
const BEDS_PER_ROW = 3;
/** Platz für Beetnummern in einer Reservierungs-Id. */
const BED_STRIDE = 16;

export const isRipe = (growth: number | undefined): boolean => growth !== undefined && growth >= 1;
const bedClaimId = (plantation: BuildingState, bed: number): number => plantation.id * BED_STRIDE + bed;

export function bedCenter(plantation: BuildingState, bed: number): TilePos {
  const cell = plantation.size / BEDS_PER_ROW;
  return {
    x: plantation.x + ((bed % BEDS_PER_ROW) + 0.5) * cell,
    y: plantation.y + (Math.floor(bed / BEDS_PER_ROW) + 0.5) * cell,
  };
}

class HarvestJob implements Job {
  readonly rank = 'work';
  private next = 0;
  private tile = -1;
  private progress = 0;
  private hauling = false;
  private readonly haul: Haul;

  constructor(
    private readonly services: Services,
    private readonly worker: Worker,
    private readonly plantation: BuildingState,
    private readonly beds: readonly number[],
  ) {
    this.haul = new Haul(services, worker);
  }

  get task(): CitizenTask { return this.hauling ? 'haul' : 'harvest'; }

  tick(dt: number): JobResult {
    if (this.hauling) return this.haul.tick(dt);
    const { services, worker, plantation } = this;
    const bed = this.beds[this.next];
    if (bed === undefined || !services.town.has(plantation) || !isOpen(plantation)) return this.leave();
    // Inzwischen von Tieren gefressen.
    if (!isRipe(plantation.beds[bed])) return this.advance();
    const center = bedCenter(plantation, bed);
    if (this.tile === -1) this.tile = services.places.atBuilding(worker, plantation, center, false);
    const walk = this.tile === -1 ? 'unreachable' : services.nav.walkTo(worker, this.tile, dt);
    if (walk === 'unreachable') return this.leave();
    if (walk === 'walking') return 'busy';
    lookAt(services.state, worker.citizen, center);
    worker.working = true;
    this.progress += dt * workRate(services.state);
    if (this.progress < HARVEST_SECONDS) return 'busy';
    plantation.beds[bed] = 0;
    worker.load += 1;
    worker.citizen.carrying = 'special';
    return this.advance();
  }

  private advance(): JobResult {
    this.next += 1;
    this.progress = 0;
    this.tile = -1;
    return this.next < this.beds.length ? 'busy' : this.leave();
  }

  private leave(): JobResult {
    if (this.worker.load <= 0) return 'failed';
    this.hauling = true;
    return 'busy';
  }
}

export function findHarvest(services: Services, worker: Worker): Job | null {
  const { town, nav, storage, claims, state } = services;
  let best: { plantation: BuildingState; beds: number[] } | null = null;
  let bestDistance = Infinity;
  for (const plantation of town.buildings) {
    if (plantation.beds.length === 0 || !isOpen(plantation) || !nav.canReach(worker, nav.tileOf(plantation.door))) continue;
    const beds: number[] = [];
    plantation.beds.forEach((growth, bed) => {
      if (isRipe(growth) && claims.total(ClaimKind.Bed, bedClaimId(plantation, bed)) === 0) beds.push(bed);
    });
    const distance = torusDistance(state.map, worker.citizen, plantation.door);
    if (beds.length === 0 || distance >= bestDistance) continue;
    best = { plantation, beds };
    bestDistance = distance;
  }
  if (!best) return null;
  const room = Math.min(CARRY_LIMIT, storage.free('special'));
  if (room < 1) {
    storage.reportFull('special', best.plantation.door);
    return null;
  }
  const { plantation } = best;
  const beds = best.beds.slice(0, room);
  const owner = worker.citizen.id;
  for (const bed of beds) claims.add(owner, ClaimKind.Bed, bedClaimId(plantation, bed));
  claims.add(owner, ClaimKind.StockIn, goodIndex('special'), beds.length);
  return new HarvestJob(services, worker, plantation, beds);
}
