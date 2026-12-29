/** Preise und Grundregeln des Marktplatzes. */
import type { GoodId, TradeRules } from '../core/contracts';

/** Üblicher Preis je Stück in Gold. Damit beginnen alle Handelsregeln. */
export const BASE_PRICE: Record<GoodId, number> = { wood: 3, stone: 4, food: 2, iron: 7, weapons: 14, special: 4, luxury: 9 };
/** Grenzen des Preises, den ein Spieler einstellen kann. */
export const PRICE_RANGE = { min: 1, max: 40 } as const;

/** Anfangs ist jeder Handel ausgeschaltet, damit ohne Zutun nichts aus dem Lager verschwindet. */
export function createTradeRules(): TradeRules {
  const rule = (good: GoodId): TradeRules[GoodId] => ({ buy: false, sell: false, minStock: 10, maxStock: 20, price: BASE_PRICE[good] });
  return {
    wood: rule('wood'), stone: rule('stone'), food: rule('food'), iron: rule('iron'),
    weapons: rule('weapons'), special: rule('special'), luxury: rule('luxury'),
  };
}
