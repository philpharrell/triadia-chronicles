/** Handelsregeln der Nachbarn: was sie anbieten, was sie suchen und zu welchem Preis. */
import type { DiplomaticStance, GoodId, NationId, RealmState, SimContext, TradeRules } from '../core/contracts';
import { citiesOf, playerRealm, stanceBetween } from '../core/realm';
import { BASE_PRICE, createTradeRules } from '../data/trade';

/** Diese Waren verkauft jedes Volk, sobald mehr als der Mindestbestand im Lager liegt. */
const FOR_SALE: Partial<Record<GoodId, number>> = { luxury: 5, special: 4, iron: 4 };
/** Alles andere verkaufen sie nur, wenn wirklich viel davon da ist. */
const SURPLUS_FROM = 35;
/** Was jedes Volk sucht, bis zu diesem Bestand. */
export const WANTED: Record<NationId, Partial<Record<GoodId, number>>> = {
  azurier: { wood: 40, food: 40 },
  sylvaris: { stone: 40, weapons: 16 },
  khitari: { wood: 40, stone: 40 },
};
/** Faktoren auf den üblichen Preis. Im Frieden bekommt der Spieler mehr und zahlt weniger. */
const PRICES: Record<DiplomaticStance, { buy: number; sell: number }> = {
  war: { buy: 1, sell: 1 },
  truce: { buy: 1, sell: 1 },
  peace: { buy: 1.4, sell: 0.7 },
};

/** Vollständige Regeln eines Dorfs beim jetzigen Verhältnis zum Spieler. */
export function neighborRules(nation: NationId, stance: DiplomaticStance): TradeRules {
  const rules = createTradeRules();
  const factors = PRICES[stance];
  for (const good of Object.keys(rules) as GoodId[]) {
    const maxStock = WANTED[nation][good] ?? 0;
    const buy = maxStock > 0;
    // Aufgerundet beim Einkauf und abgerundet beim Verkauf: Auch bei kleinen Preisen lohnt sich der Frieden.
    const price = buy ? Math.ceil(BASE_PRICE[good] * factors.buy) : Math.max(1, Math.floor(BASE_PRICE[good] * factors.sell));
    rules[good] = { buy, sell: !buy, price, minStock: FOR_SALE[good] ?? SURPLUS_FROM, maxStock };
  }
  return rules;
}

export class Merchant {
  private stance: DiplomaticStance | null = null;

  constructor(private readonly context: SimContext, private readonly realm: RealmState) {}

  tick(): void {
    const { state } = this.context;
    const stance = stanceBetween(state, this.realm.id, playerRealm(state).id);
    if (stance === this.stance) return;
    this.stance = stance;
    for (const { nation, trade } of citiesOf(state, this.realm.id)) Object.assign(trade, neighborRules(nation, stance));
  }
}
