/** Sucht für die Händler einer Stadt das nächste Geschäft. Reservierungen aller Händler zählen mit. */
import type { BuildingState, GoodId } from '../core/contracts';
import { atWar } from '../core/realm';
import { torusDistance } from '../core/torus';
import type { Services } from '../citizens/services';
import { isOpen } from '../citizens/town';
import type { Worker } from '../citizens/worker';
import type { Deal, Party } from './market';
import { negotiate } from './market';

export type Direction = 'sell' | 'buy';

export interface TradePlan {
  readonly partner: Services;
  readonly sale: Deal | null;
  /** Aussicht auf eine Rückladung. Entschieden wird erst am fremden Markt. */
  readonly purchase: Deal | null;
}

/** So viele Kacheln Umweg wiegen gleich schwer wie ein Partner direkt nebenan. */
const NEARNESS = 20;
/** Diese Wartezeit hat jede Ware von Anfang an, damit die Menge auch beim ersten Mal zählt. */
const BASE_WAIT_SECONDS = 60;

const partyOf = ({ settlement, realm, storage }: Services): Party => ({
  settlement,
  gold: realm.finance.gold,
  available: (good) => storage.available(good),
  expected: (key) => storage.expected(key),
});

export class TradeDesk {
  /** Wann jede Ware je Richtung zuletzt dran war. So kommt jede Regel an die Reihe. */
  private readonly lastAt = new Map<string, number>();

  constructor(private readonly own: Services) {}

  /** Offener Marktplatz der anderen Stadt oder null, wenn mit ihr kein Handel möglich ist. */
  marketOf(partner: Services): BuildingState | null {
    const { state, realm } = this.own;
    if (partner === this.own || !state.cities.includes(partner.settlement) || atWar(state, realm.id, partner.realm.id)) return null;
    return partner.town.buildings.find((building) => building.type === 'market' && isOpen(building)) ?? null;
  }

  /** Die dringendste Reise: viel Ware, lange nicht gehandelt, kurzer Weg. */
  plan(trader: Worker): TradePlan | null {
    const { homes, nav, state: { map } } = this.own;
    let best: TradePlan | null = null;
    let bestScore = 0;
    for (const { services: partner } of homes) {
      const market = this.marketOf(partner);
      if (!market || !nav.canReach(trader, nav.tileOf(market.door))) continue;
      const sale = this.best(partner, 'sell');
      const purchase = this.best(partner, 'buy');
      const score = (this.urgency(sale, 'sell') + this.urgency(purchase, 'buy'))
        / (NEARNESS + torusDistance(map, trader.citizen, market.door));
      if (score <= bestScore) continue;
      best = { partner, sale, purchase };
      bestScore = score;
    }
    return best;
  }

  /** Dringendstes Geschäft mit dieser Stadt in einer Richtung. */
  best(partner: Services, direction: Direction): Deal | null {
    const own = partyOf(this.own);
    const other = partyOf(partner);
    let best: Deal | null = null;
    for (const good of Object.keys(this.own.settlement.trade) as GoodId[]) {
      const deal = direction === 'sell' ? negotiate(own, other, good) : negotiate(other, own, good);
      if (typeof deal !== 'string' && this.urgency(deal, direction) > this.urgency(best, direction)) best = deal;
    }
    return best;
  }

  /** Verkauf der schon mitgebrachten Ware. Der Bestand zu Hause spielt dafür keine Rolle mehr. */
  sellHere(partner: Services, good: GoodId, amount: number): Deal | null {
    const deal = negotiate({ ...partyOf(this.own), available: () => Infinity }, partyOf(partner), good, amount);
    return typeof deal === 'string' ? null : deal;
  }

  note(direction: Direction, good: GoodId): void {
    this.lastAt.set(`${direction}-${good}`, this.own.state.clock.seconds);
  }

  private urgency(deal: Deal | null, direction: Direction): number {
    if (!deal) return 0;
    const waited = this.own.state.clock.seconds - (this.lastAt.get(`${direction}-${deal.good}`) ?? 0);
    return deal.amount * (BASE_WAIT_SECONDS + waited);
  }
}
