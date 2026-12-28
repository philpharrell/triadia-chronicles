/** Was Kriminelle anrichten: klein und ärgerlich, nie ruinös. */
import type { BuildingState, GoodId, SettlementState } from '../../core/contracts';

export type Mischief =
  | { readonly kind: 'goods'; readonly good: GoodId }
  | { readonly kind: 'gold' }
  | { readonly kind: 'vandalize'; readonly building: BuildingState };

const TEMPTING: readonly GoodId[] = ['luxury', 'special', 'weapons', 'iron', 'food', 'wood', 'stone'];
/** Bleibt von einer Ware weniger übrig, lohnt sich der Diebstahl nicht. So löst er nie Hunger aus. */
export const SPARED_GOODS = 10;
export const MAX_GOODS = 3;
export const SPARED_GOLD = 60;
/** Anteil der Kasse, höchstens MAX_GOLD. */
export const GOLD_SHARE = 0.05;
export const MAX_GOLD = 15;
/** Schaden als Anteil des vollen Zustands. */
export const VANDALISM_DAMAGE = 0.06;
/** Schwächer beschädigte Gebäude lassen Vandalen stehen, sie bringen also nie eines zum Einsturz. */
export const VANDALISM_MIN_HP = 0.5;

const WEIGHTS = { goods: 5, gold: 3, vandalize: 2 } as const;

export const goldLoot = (gold: number): number => (
  gold < SPARED_GOLD ? 0 : Math.min(MAX_GOLD, Math.floor(gold * GOLD_SHARE))
);
export const goodsLoot = (stock: number): number => Math.max(0, Math.min(MAX_GOODS, Math.floor(stock) - SPARED_GOODS));

const canVandalize = ({ type, status, hp, maxHp }: BuildingState): boolean => (
  type !== 'townHall' && status !== 'site' && hp > maxHp * VANDALISM_MIN_HP
);

/** Null, wenn es nichts zu holen und nichts zu beschädigen gibt. */
export function chooseMischief({ storage, buildings }: SettlementState, gold: number, rng: () => number): Mischief | null {
  const goods = TEMPTING.filter((good) => goodsLoot(storage.stock[good]) > 0);
  const targets = buildings.filter(canVandalize);
  const weights = [
    goods.length > 0 ? WEIGHTS.goods : 0,
    goldLoot(gold) > 0 ? WEIGHTS.gold : 0,
    targets.length > 0 ? WEIGHTS.vandalize : 0,
  ] as const;
  const roll = rng() * (weights[0] + weights[1] + weights[2]);
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(rng() * list.length)];
  if (roll < weights[0]) {
    const good = pick(goods);
    return good ? { kind: 'goods', good } : null;
  }
  if (roll < weights[0] + weights[1]) return { kind: 'gold' };
  const building = pick(targets);
  return building ? { kind: 'vandalize', building } : null;
}
