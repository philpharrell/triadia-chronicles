/** Handelsregeln: was zwei Städte miteinander tauschen würden, ohne eigenen Zustand. Gilt für Händler und HUD. */
import type { CommandResult, GoodId, NationId, SettlementState, StorageState, TradeRule } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { FOOD_PER_SPECIAL, TRADE_LOAD } from '../data/rules';
import { PRICE_RANGE } from '../data/trade';

/** Eintrag im Lager: eine Ware oder das Genussmittel eines fremden Volks. */
export type StockKey = GoodId | NationId;

export interface Shelf {
  readonly key: StockKey;
  /** So viel wird dort aus einem Stück. */
  readonly perPiece: number;
}

/** Was eine Stadt zu bieten hat. Das HUD rechnet mit dem Bestand, Händler zusätzlich mit Reservierungen. */
export interface Party {
  readonly settlement: SettlementState;
  readonly gold: number;
  /** Abholbereiter Bestand. */
  available(good: GoodId): number;
  /** Bestand samt Ware, die schon unterwegs ist. */
  expected(key: StockKey): number;
}

/** Ein Geschäft über `amount` Stück für zusammen `gold`. */
export interface Deal { readonly good: GoodId; readonly amount: number; readonly gold: number }

/** Woran ein Geschäft scheitert, in der Reihenfolge der Prüfung. */
export const DEAL_HURDLES = ['notSelling', 'notBuying', 'price', 'sellerStock', 'buyerStock', 'buyerFull', 'buyerGold'] as const;
export type DealHurdle = (typeof DEAL_HURDLES)[number];

const isNation = (key: StockKey): key is NationId => key in NATIONS;

/** Fremdes Genussmittel bleibt nach Volk getrennt, fremde Spezialware wird zu Nahrung. */
export function shelfFor({ nation }: SettlementState, good: GoodId, origin: NationId): Shelf {
  if (origin !== nation && good === 'luxury') return { key: origin, perPiece: 1 };
  if (origin !== nation && good === 'special') return { key: 'food', perPiece: FOOD_PER_SPECIAL };
  return { key: good, perPiece: 1 };
}

export const stockOf = ({ stock, delicacies }: StorageState, key: StockKey): number => (
  isNation(key) ? delicacies[key] : stock[key]
);

export function addStock({ stock, delicacies }: StorageState, key: StockKey, amount: number): void {
  if (isNation(key)) delicacies[key] += amount;
  else stock[key] += amount;
}

/** Wer dieselbe Ware auch einkauft, verkauft nur, was über dem Höchstbestand liegt. Sonst liefe sie im Kreis. */
export const sellFloor = ({ buy, minStock, maxStock }: TradeRule): number => (buy ? Math.max(minStock, maxStock) : minStock);

/** Gold je Stück: die Mitte beider Preise, 0 zwischen eigenen Städten, null ohne Einigung. */
export function piecePrice(seller: SettlementState, buyer: SettlementState, good: GoodId): number | null {
  if (seller.realmId === buyer.realmId) return 0;
  const asked = seller.trade[good].price;
  const offered = buyer.trade[good].price;
  return offered >= asked ? (offered + asked) / 2 : null;
}

export function negotiate(seller: Party, buyer: Party, good: GoodId, limit = TRADE_LOAD): Deal | DealHurdle {
  const sale = seller.settlement.trade[good];
  const purchase = buyer.settlement.trade[good];
  if (!sale.sell) return 'notSelling';
  if (!purchase.buy) return 'notBuying';
  const price = piecePrice(seller.settlement, buyer.settlement, good);
  if (price === null) return 'price';
  const surplus = Math.floor(seller.available(good) - sellFloor(sale));
  if (surplus < 1) return 'sellerStock';
  const { key, perPiece } = shelfFor(buyer.settlement, good, seller.settlement.nation);
  const expected = buyer.expected(key);
  const wanted = Math.floor((purchase.maxStock - expected) / perPiece);
  if (wanted < 1) return 'buyerStock';
  const room = Math.floor((buyer.settlement.storage.capacityPerGood - expected) / perPiece);
  if (room < 1) return 'buyerFull';
  const affordable = price > 0 ? Math.floor(buyer.gold / price) : limit;
  if (affordable < 1) return 'buyerGold';
  const amount = Math.min(limit, surplus, wanted, room, affordable);
  // Abgerundet liegt der Betrag immer noch zwischen beiden Preisen und nie über dem Gold des Käufers.
  return { good, amount, gold: Math.floor(amount * price) };
}

/** Zu große und zu kleine Werte landen an der Grenze, wie bei einem Regler. */
export function changeRule({ trade, storage }: SettlementState, good: GoodId, change: Partial<TradeRule>): CommandResult {
  const rule = trade[good];
  const { minStock = rule.minStock, maxStock = rule.maxStock, price = rule.price } = change;
  if (![minStock, maxStock, price].every(Number.isFinite)) return { ok: false, reason: 'notAllowed' };
  const within = (value: number, min: number, max: number): number => Math.round(Math.min(max, Math.max(min, value)));
  rule.buy = change.buy ?? rule.buy;
  rule.sell = change.sell ?? rule.sell;
  if (change.minStock !== undefined) rule.minStock = within(minStock, 0, storage.capacityPerGood);
  if (change.maxStock !== undefined) rule.maxStock = within(maxStock, 0, storage.capacityPerGood);
  if (change.price !== undefined) rule.price = within(price, PRICE_RANGE.min, PRICE_RANGE.max);
  return { ok: true };
}
