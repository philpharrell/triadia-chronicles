/** Baumeister: arbeitet am Rand der Baustelle, solange Material da ist. */
import type { BuildingState } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import { BUILDINGS } from '../../data/buildings';
import { ClaimKind } from '../claims';
import { lookAt } from '../movement';
import type { Services } from '../services';
import { workRate } from '../services';
import { buildingCenter, isSite } from '../town';
import type { Job, JobResult, Worker } from '../worker';

/** So lange wartet ein Baumeister auf Material, bevor er nach anderen Baustellen schaut. */
export const MATERIAL_PATIENCE_SECONDS = 2;

/** Liegt Material bereit, das noch nicht verbaut ist? */
export function hasMaterial(site: BuildingState): boolean {
  const { wood, stone } = BUILDINGS[site.type].cost;
  const needed = wood + stone;
  if (needed <= 0) return true;
  return site.construction < (site.delivered.wood + site.delivered.stone) / needed - 1e-6;
}

class BuildJob implements Job {
  readonly rank = 'work';
  readonly task = 'build';
  private waited = 0;

  constructor(
    private readonly services: Services,
    private readonly worker: Worker,
    private readonly site: BuildingState,
    readonly goal: number,
  ) {}

  tick(dt: number): JobResult {
    const { services, worker, site } = this;
    if (!services.town.has(site) || !isSite(site)) return 'done';
    const walk = services.nav.walkTo(worker, this.goal, dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    lookAt(services.state, worker.citizen, buildingCenter(site));
    worker.working = services.city.construct(site, dt * workRate(services.state));
    if (worker.working) {
      this.waited = 0;
      return 'busy';
    }
    this.waited += dt;
    if (this.waited < MATERIAL_PATIENCE_SECONDS) return 'busy';
    this.waited = 0;
    const other = nearestSite(services, worker, (entry) => entry !== site && hasMaterial(entry));
    return other ? 'done' : 'busy';
  }
}

function nearestSite(
  { town, nav, state }: Services, worker: Worker, accepts: (site: BuildingState) => boolean,
): BuildingState | null {
  let best: BuildingState | null = null;
  let bestDistance = Infinity;
  for (const site of town.buildings) {
    if (!isSite(site) || !accepts(site) || !nav.canReach(worker, nav.tileOf(site.door))) continue;
    const distance = torusDistance(state.map, worker.citizen, site.door);
    if (distance >= bestDistance) continue;
    best = site;
    bestDistance = distance;
  }
  return best;
}

export function buildAt(services: Services, worker: Worker, site: BuildingState): Job | null {
  const tile = services.places.atBuilding(worker, site, worker.citizen, true);
  if (tile === -1) return null;
  services.claims.add(worker.citizen.id, ClaimKind.Tile, tile);
  return new BuildJob(services, worker, site, tile);
}

/** Zuerst Baustellen mit Material, sonst wartet der Baumeister sichtbar an der nächsten. */
export function findSite(services: Services, worker: Worker): Job | null {
  const site = nearestSite(services, worker, hasMaterial) ?? nearestSite(services, worker, () => true);
  return site && buildAt(services, worker, site);
}
