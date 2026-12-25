/** Baustellen beliefern: Material im Lager holen und zur Tür der Baustelle bringen. */
import type { BuildGood, BuildingState } from '../../core/contracts';
import { goodIndex } from '../../economy/Storage';
import type { Claim } from '../claims';
import { ClaimKind } from '../claims';
import type { Services } from '../services';
import { CARRY_LIMIT } from '../services';
import { isDepot, isSite } from '../town';
import type { Job, JobResult, Worker } from '../worker';
import { clearLoad } from '../worker';
import { nearestDepot } from './haul';

const BUILD_GOODS: readonly BuildGood[] = ['wood', 'stone'];

const siteClaim = (good: BuildGood): typeof ClaimKind.SiteWood | typeof ClaimKind.SiteStone => (
  good === 'wood' ? ClaimKind.SiteWood : ClaimKind.SiteStone
);

class DeliverJob implements Job {
  readonly rank = 'work';
  readonly task = 'deliver';
  private fetched = false;

  constructor(
    private readonly services: Services,
    private readonly worker: Worker,
    private readonly site: BuildingState,
    private readonly good: BuildGood,
    private readonly amount: number,
    private depot: BuildingState,
    private readonly stockClaim: Claim,
  ) {}

  tick(dt: number): JobResult {
    const { town, nav } = this.services;
    // Verschwindet die Baustelle, bringt der Bürger die Ware als Nächstes ins Lager zurück.
    if (!town.has(this.site) || !isSite(this.site)) return 'done';
    if (!this.fetched) return this.fetch(dt);
    const walk = nav.walkTo(this.worker, nav.tileOf(this.site.door), dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    this.worker.load -= this.services.city.deliver(this.site, this.good, this.worker.load);
    if (this.worker.load <= 0) clearLoad(this.worker);
    return 'done';
  }

  private fetch(dt: number): JobResult {
    const { town, nav, storage, claims } = this.services;
    if (!town.has(this.depot) || !isDepot(this.depot)) {
      const other = nearestDepot(this.services, this.worker, this.site);
      if (!other) return 'failed';
      this.depot = other;
    }
    const walk = nav.walkTo(this.worker, nav.tileOf(this.depot.door), dt);
    if (walk !== 'arrived') return walk === 'walking' ? 'busy' : 'failed';
    claims.release(this.stockClaim);
    const taken = storage.withdraw(this.good, this.amount);
    if (taken < 1) return 'failed';
    this.worker.load = taken;
    this.worker.citizen.carrying = this.good;
    this.fetched = true;
    return 'busy';
  }
}

/** Was der Baustelle noch fehlt, ohne Ware, die schon unterwegs ist. */
function openDemand({ city, claims }: Services, site: BuildingState, good: BuildGood): number {
  return Math.ceil(city.missing(site, good)) - claims.total(siteClaim(good), site.id);
}

/** Älteste Baustelle zuerst, dort zuerst das Gut, von dem am meisten fehlt. */
export function findDelivery(services: Services, worker: Worker): Job | null {
  const { town, nav, storage, claims } = services;
  const stock = { wood: storage.available('wood'), stone: storage.available('stone') };
  if (stock.wood < 1 && stock.stone < 1) return null;
  for (const site of town.buildings) {
    if (!isSite(site) || !nav.canReach(worker, nav.tileOf(site.door))) continue;
    let good: BuildGood | null = null;
    let demand = 0;
    for (const candidate of BUILD_GOODS) {
      const open = stock[candidate] >= 1 ? openDemand(services, site, candidate) : 0;
      if (open <= demand) continue;
      good = candidate;
      demand = open;
    }
    const depot = good && nearestDepot(services, worker, site);
    if (!good || !depot) continue;
    const amount = Math.min(CARRY_LIMIT, demand, stock[good]);
    const owner = worker.citizen.id;
    claims.add(owner, siteClaim(good), site.id, amount);
    const stockClaim = claims.add(owner, ClaimKind.StockOut, goodIndex(good), amount);
    return new DeliverJob(services, worker, site, good, amount, depot, stockClaim);
  }
  return null;
}
