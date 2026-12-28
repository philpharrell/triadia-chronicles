/** Händler: läuft mit Ware zum Marktplatz einer anderen Stadt, handelt dort und bringt etwas mit zurück. */
import type { BuildingState, CitizenTask, GoodId, NationId } from '../../core/contracts';
import { TRADE_LOAD } from '../../data/rules';
import type { Deal } from '../../economy/market';
import { shelfFor } from '../../economy/market';
import type { TradeDesk, TradePlan } from '../../economy/TradeDesk';
import type { Claim, ClaimKindCode } from '../claims';
import { ClaimKind } from '../claims';
import { lookAt } from '../movement';
import type { Services } from '../services';
import { buildingCenter } from '../town';
import type { JobResult, Worker } from '../worker';
import { clearLoad } from '../worker';
import { PostJob } from './operate';

/** Lohnt sich noch keine volle Ladung, wartet er so lange auf mehr. */
export const LOADING_SECONDS = 20;
/** So lange verhandelt er am fremden Marktplatz. */
export const HAGGLE_SECONDS = 3;
const SEEK_SECONDS = 1;

interface Cargo {
  readonly good: GoodId;
  readonly amount: number;
  /** Aus der Ware anderer Völker wird zu Hause Nahrung oder Genussmittel. */
  readonly origin: NationId;
}

/**
 * Eine Reise hin und zurück. Ware ist immer an genau einer Stelle: im Lager, beim Händler oder beim Käufer.
 * Gold und Ware wechseln im selben Schritt. `close` bucht den Rest nach Hause, egal wie die Reise endet.
 */
class Tour {
  private isReturning = false;
  private haggled = 0;
  private cargo: Cargo | null = null;
  private readonly deals: Deal[] = [];
  private reserved: Claim[] = [];
  private readonly partner: Services;

  constructor(
    private readonly services: Services,
    private readonly worker: Worker,
    private readonly desk: TradeDesk,
    private readonly homeDoor: number,
    { partner, sale, purchase }: TradePlan,
  ) {
    this.partner = partner;
    worker.citizen.inside = null;
    if (sale) {
      desk.note('sell', sale.good);
      this.load(sale.good, services.storage.withdraw(sale.good, sale.amount), services);
      // Der Platz zu Hause bleibt frei, falls er die Ware wieder mitbringt.
      this.expectAt(services, sale.good, sale.amount, services.settlement.nation);
      this.expectAt(partner, sale.good, sale.amount, services.settlement.nation);
    }
    if (purchase) {
      this.reserve(ClaimKind.StockOut, partner.storage.claimId(purchase.good), purchase.amount);
      this.expectAt(services, purchase.good, purchase.amount, partner.settlement.nation);
    }
  }

  tick(dt: number): JobResult {
    const { services: { nav }, worker } = this;
    if (this.isReturning) {
      const walk = nav.walkTo(worker, this.homeDoor, dt);
      return walk === 'walking' ? 'busy' : walk === 'arrived' ? 'done' : 'failed';
    }
    // Krieg, abgerissener oder pausierter Marktplatz, gefallene Stadt: Er kehrt um.
    const market = this.desk.marketOf(this.partner);
    const walk = market ? nav.walkTo(worker, nav.tileOf(market.door), dt) : 'unreachable';
    if (!market || walk === 'unreachable') this.turnBack();
    else if (walk === 'arrived') this.haggle(market, dt);
    return 'busy';
  }

  /** Bringt Ware und Meldungen genau einmal nach Hause. */
  close(): void {
    const { services: { settlement, storage, announcer }, worker, cargo } = this;
    this.unreserve();
    if (cargo) {
      const { key, perPiece } = shelfFor(settlement, cargo.good, cargo.origin);
      storage.store(key, cargo.amount * perPiece);
      this.cargo = null;
      clearLoad(worker);
    }
    const at = { x: worker.citizen.x, y: worker.citizen.y };
    for (const { good, amount, gold } of this.deals) announcer.tell({ kind: 'tradeDone', good, amount, gold, at });
    this.deals.length = 0;
  }

  private haggle(market: BuildingState, dt: number): void {
    const { services: { state }, worker } = this;
    lookAt(state, worker.citizen, buildingCenter(market));
    worker.working = true;
    this.haggled += dt;
    if (this.haggled < HAGGLE_SECONDS) return;
    this.unreserve();
    this.sell(market);
    if (!this.cargo) this.buy(market);
    this.turnBack();
  }

  /** Es gelten die Regeln bei der Ankunft. Was die andere Seite nicht mehr nimmt, kommt wieder mit. */
  private sell(market: BuildingState): void {
    const { services, partner, worker, desk, cargo } = this;
    const deal = cargo && desk.sellHere(partner, cargo.good, cargo.amount);
    if (!cargo || !deal) return;
    const { key, perPiece } = shelfFor(partner.settlement, deal.good, cargo.origin);
    partner.storage.store(key, deal.amount * perPiece);
    this.pay(partner, services, deal, market);
    this.deals.push(deal);
    clearLoad(worker);
    this.cargo = null;
    this.load(deal.good, cargo.amount - deal.amount, services);
  }

  private buy(market: BuildingState): void {
    const { services, partner, desk } = this;
    const deal = desk.best(partner, 'buy');
    if (!deal) return;
    desk.note('buy', deal.good);
    this.load(deal.good, partner.storage.withdraw(deal.good, deal.amount), partner);
    this.pay(services, partner, deal, market);
    this.deals.push({ ...deal, gold: -deal.gold });
  }

  private pay(buyer: Services, seller: Services, { good, amount, gold }: Deal, market: BuildingState): void {
    const { partner } = this;
    if (buyer.realm === seller.realm) return;
    for (const [{ realm: { finance } }, sum] of [[buyer, -gold], [seller, gold]] as const) {
      finance.gold += sum;
      finance.tradeRunning += sum;
    }
    partner.announcer.tell({ kind: 'tradeDone', good, amount, gold: partner === seller ? gold : -gold, at: { ...market.door } });
  }

  private load(good: GoodId, amount: number, from: Services): void {
    if (amount < 1) return;
    this.cargo = { good, amount, origin: from.settlement.nation };
    this.worker.load = amount;
    this.worker.citizen.carrying = good;
  }

  private turnBack(): void {
    this.isReturning = true;
    this.unreserve();
    if (this.cargo) this.expectAt(this.services, this.cargo.good, this.cargo.amount, this.cargo.origin);
  }

  /** Hält Platz für Ware frei, die von diesem Volk stammt. */
  private expectAt(buyer: Services, good: GoodId, amount: number, origin: NationId): void {
    const { key, perPiece } = shelfFor(buyer.settlement, good, origin);
    this.reserve(ClaimKind.StockIn, buyer.storage.claimId(key), amount * perPiece);
  }

  private reserve(kind: ClaimKindCode, id: number, amount: number): void {
    this.reserved.push(this.services.claims.add(this.worker.citizen.id, kind, id, amount));
  }

  private unreserve(): void {
    for (const claim of this.reserved) this.services.claims.release(claim);
    this.reserved = [];
  }
}

/** Dienst am Marktplatz. Auch unterwegs gilt der Händler als anwesend. */
export class TraderPost extends PostJob {
  private tour: Tour | null = null;
  private seek = 0;
  private waited = 0;

  get task(): CitizenTask { return this.tour ? 'trade' : 'operate'; }

  protected operate(dt: number): JobResult {
    if (this.tour) return this.travel(this.tour, dt);
    const { services, worker, building } = this;
    worker.citizen.inside = building.id;
    worker.working = true;
    this.seek -= dt;
    if (this.seek > 0) return 'busy';
    this.seek = SEEK_SECONDS;
    const { desk } = worker.home;
    const plan = desk.plan(worker);
    this.waited = plan ? this.waited + SEEK_SECONDS : 0;
    if (!plan) return 'busy';
    const load = Math.max(plan.sale?.amount ?? 0, plan.purchase?.amount ?? 0);
    if (load >= TRADE_LOAD || this.waited > LOADING_SECONDS) this.tour = new Tour(services, worker, desk, this.goal, plan);
    return 'busy';
  }

  override end(): void {
    this.tour?.close();
    this.tour = null;
    super.end();
  }

  private travel(tour: Tour, dt: number): JobResult {
    const result = tour.tick(dt);
    if (result === 'busy') return 'busy';
    tour.close();
    this.tour = null;
    this.waited = 0;
    return result === 'failed' ? 'failed' : 'busy';
  }
}
