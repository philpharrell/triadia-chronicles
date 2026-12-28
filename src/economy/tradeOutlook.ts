/**
 * Handelsübersicht für das HUD, allein aus dem Spielstand gerechnet und ohne ihn zu ändern.
 *
 * `tradePartners(state, cityId): TradePartner[]`
 *   Alle anderen Städte, eigene zuerst. `blocked` nennt den Grund, wenn mit ihnen gerade kein Handel möglich ist.
 * `tradeOutlook(state, cityId, good): TradeOutlook`
 *   Je Richtung (`buy`, `sell`) null, solange sie ausgeschaltet ist. Sonst das beste Geschäft beim jetzigen Stand
 *   (`amount` Stück für `gold`, mit `partner`) oder in `halt`, warum gerade nichts gehandelt wird.
 * `importedAs(settlement, good, origin): Shelf`
 *   Wohin die Ware eines anderen Volks geht: `key` ist eine Ware oder ein Volk (Genussmittel), `perPiece` die Menge je Stück.
 *   Der Höchstbestand einer Einkaufsregel gilt für genau diesen Vorrat, bei fremder Spezialware also für die Nahrung.
 */
import type { DiplomaticStance, GoodId, NationId, SettlementState, SimState } from '../core/contracts';
import { cityById, realmOf, stanceBetween } from '../core/realm';
import type { DealHurdle, Party } from './market';
import { DEAL_HURDLES, negotiate, shelfFor, stockOf } from './market';

export interface TradePartner {
  readonly cityId: number;
  readonly name: string;
  readonly nation: NationId;
  readonly realmId: number;
  /** Stadt desselben Reichs, dorthin fließt kein Gold. */
  readonly own: boolean;
  readonly stance: DiplomaticStance;
  /** `noTrader`: Weder hier noch dort arbeitet ein Händler. */
  readonly blocked: 'war' | 'noMarket' | 'noTrader' | null;
}

export type TradeHalt =
  /** Die Stadt hat keinen offenen Marktplatz. */
  | 'noMarket'
  /** Hier und bei allen möglichen Partnern fehlt der Händler. */
  | 'noTrader'
  /** Keine andere Stadt mit Marktplatz, mit der Handel erlaubt ist. */
  | 'noPartner'
  /** Niemand will diese Ware kaufen oder verkaufen. */
  | 'notInterested'
  /** Alle bieten zu wenig oder verlangen zu viel. */
  | 'price'
  /** Verkauf: Der eigene Bestand liegt nicht über dem Mindestbestand. */
  | 'belowMinimum'
  /** Einkauf: Der eigene Bestand hat den Höchstbestand erreicht. */
  | 'aboveMaximum'
  /** Einkauf: Das eigene Lager ist voll. */
  | 'storageFull'
  /** Einkauf: Das eigene Gold reicht nicht für ein Stück. */
  | 'noGold'
  /** Der Partner hat selbst zu wenig, ist schon versorgt oder kann nicht bezahlen. */
  | 'partnerShort' | 'partnerSupplied' | 'partnerNoGold';

export interface TradeLine {
  /** Beste Gegenseite, bei `halt` die, mit der es am ehesten klappen würde. */
  readonly partner: TradePartner | null;
  readonly amount: number;
  readonly gold: number;
  /** Null, wenn ein Händler sich mit diesem Geschäft auf den Weg machen würde. */
  readonly halt: TradeHalt | null;
}

export interface TradeOutlook { readonly buy: TradeLine | null; readonly sell: TradeLine | null }

export { shelfFor as importedAs };

const SELL_HALT: Record<DealHurdle, TradeHalt> = {
  notSelling: 'notInterested', notBuying: 'notInterested', price: 'price', sellerStock: 'belowMinimum',
  buyerStock: 'partnerSupplied', buyerFull: 'partnerSupplied', buyerGold: 'partnerNoGold',
};
const BUY_HALT: Record<DealHurdle, TradeHalt> = {
  notSelling: 'notInterested', notBuying: 'notInterested', price: 'price', sellerStock: 'partnerShort',
  buyerStock: 'aboveMaximum', buyerFull: 'storageFull', buyerGold: 'noGold',
};

const hasMarket = ({ buildings }: SettlementState): boolean => (
  buildings.some(({ type, status, paused }) => type === 'market' && status !== 'site' && !paused)
);
const hasTrader = ({ buildings }: SettlementState): boolean => (
  buildings.some(({ type, status }) => type === 'market' && status === 'active')
);

const partyOf = (state: SimState, settlement: SettlementState): Party => ({
  settlement,
  gold: realmOf(state, settlement).finance.gold,
  available: (good) => Math.floor(settlement.storage.stock[good]),
  expected: (key) => stockOf(settlement.storage, key),
});

export function tradePartners(state: SimState, cityId: number): TradePartner[] {
  const home = cityById(state, cityId);
  if (!home) return [];
  return state.cities
    .filter((city) => city !== home)
    .map((city): TradePartner => {
      const stance = stanceBetween(state, home.realmId, city.realmId);
      const blocked = stance === 'war' ? 'war' : !hasMarket(city) ? 'noMarket' : !hasTrader(home) && !hasTrader(city) ? 'noTrader' : null;
      return { cityId: city.id, name: city.name, nation: city.nation, realmId: city.realmId, own: city.realmId === home.realmId, stance, blocked };
    })
    .sort((a, b) => Number(b.own) - Number(a.own));
}

function bestLine(state: SimState, home: SettlementState, good: GoodId, direction: 'buy' | 'sell'): TradeLine {
  const halted = (halt: TradeHalt, partner: TradePartner | null = null): TradeLine => ({ partner, amount: 0, gold: 0, halt });
  if (!hasMarket(home)) return halted('noMarket');
  const partners = tradePartners(state, home.id);
  const open = partners.filter(({ blocked }) => blocked === null);
  if (open.length === 0) return halted(partners.some(({ blocked }) => blocked === 'noTrader') ? 'noTrader' : 'noPartner');
  const own = partyOf(state, home);
  let best: TradeLine | null = null;
  let closest: { hurdle: DealHurdle; partner: TradePartner } | null = null;
  for (const partner of open) {
    const city = cityById(state, partner.cityId);
    if (!city) continue;
    const other = partyOf(state, city);
    const deal = direction === 'sell' ? negotiate(own, other, good) : negotiate(other, own, good);
    if (typeof deal === 'string') {
      if (!closest || DEAL_HURDLES.indexOf(deal) > DEAL_HURDLES.indexOf(closest.hurdle)) closest = { hurdle: deal, partner };
    } else if (!best || deal.amount > best.amount) {
      best = { partner, amount: deal.amount, gold: deal.gold, halt: null };
    }
  }
  if (best) return best;
  if (!closest) return halted('noPartner');
  return halted((direction === 'sell' ? SELL_HALT : BUY_HALT)[closest.hurdle], closest.partner);
}

export function tradeOutlook(state: SimState, cityId: number, good: GoodId): TradeOutlook {
  const home = cityById(state, cityId);
  if (!home) return { buy: null, sell: null };
  const { buy, sell } = home.trade[good];
  return { buy: buy ? bestLine(state, home, good, 'buy') : null, sell: sell ? bestLine(state, home, good, 'sell') : null };
}
