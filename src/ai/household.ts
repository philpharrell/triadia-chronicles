/** Haushalt eines Nachbardorfs: Es soll weder verhungern noch verarmen und nach Schäden wieder heil werden. */
import type { CityService, GoodId, RealmState, SettlementState, SimContext } from '../core/contracts';
import { citiesOf, stanceBetween } from '../core/realm';
import { WANTED } from './merchant';

const RESTORE_SECONDS = 15;
/** Diese Rücklage gibt das Dorf nicht für Reparaturen aus. */
const RESTORE_RESERVE = 120;

/** Fällt etwas unter `floor`, kommt alle `seconds` Sekunden ein Stück dazu. */
interface Supply { readonly floor: number; readonly seconds: number }
const SUPPLIES: Partial<Record<GoodId, Supply>> = {
  food: { floor: 12, seconds: 4 },
  wood: { floor: 10, seconds: 12 },
  stone: { floor: 8, seconds: 15 },
  weapons: { floor: 6, seconds: 30 },
  iron: { floor: 14, seconds: 25 },
  special: { floor: 14, seconds: 25 },
  luxury: { floor: 14, seconds: 30 },
};
/** Gesuchte Waren verarbeitet das Dorf bis auf diesen Anteil des Höchstbestands, sonst würde es nie wieder einkaufen. */
const USED_DOWN_TO = 0.6;
/** Schneller als die eigenen Holzfäller und Träger nachliefern. */
const USE_SECONDS = 3.5;
/** Gold wächst schneller nach, damit ein Dorf nach einem Krieg wieder handeln und ausbilden kann. */
const GOLD: Supply = { floor: 150, seconds: 2 };
/** Was darüber liegt, gibt das Dorf für sich selbst aus. Es reicht immer für mehrere volle Einkäufe beim Spieler. */
export const GOLD_LIMIT = 420;
/** In etwa so vielen Sekunden ist der Überschuss ausgegeben. */
const SPENDING_SECONDS = 20;

export class Household {
  private readonly waiting = new Map<string, number>();
  private restoreIn = RESTORE_SECONDS;

  constructor(private readonly context: SimContext, private readonly city: CityService, private readonly realm: RealmState) {}

  tick(dt: number): void {
    const { finance } = this.realm;
    if (this.isDue('gold', finance.gold < GOLD.floor, GOLD.seconds, dt)) finance.gold += 1;
    finance.gold -= Math.max(0, finance.gold - GOLD_LIMIT) * Math.min(1, dt / SPENDING_SECONDS);
    for (const settlement of citiesOf(this.context.state, this.realm.id)) this.supply(settlement, dt);
    this.restoreIn -= dt;
    if (this.restoreIn > 0) return;
    this.restoreIn = RESTORE_SECONDS;
    this.repair();
  }

  private supply({ id, nation, storage: { stock, capacityPerGood } }: SettlementState, dt: number): void {
    for (const [good, supply] of Object.entries(SUPPLIES) as [GoodId, Supply][]) {
      const isShort = stock[good] < Math.min(supply.floor, capacityPerGood);
      if (this.isDue(`${good}:${id}`, isShort, supply.seconds, dt)) stock[good] += 1;
    }
    for (const [good, most] of Object.entries(WANTED[nation]) as [GoodId, number][]) {
      if (this.isDue(`use-${good}:${id}`, stock[good] > most * USED_DOWN_TO, USE_SECONDS, dt)) stock[good] -= 1;
    }
  }

  private isDue(key: string, isShort: boolean, seconds: number, dt: number): boolean {
    const waited = isShort ? (this.waiting.get(key) ?? 0) + dt : 0;
    this.waiting.set(key, waited >= seconds ? 0 : waited);
    return waited >= seconds;
  }

  /** Im Krieg bleibt der Schaden stehen, sonst wäre ein Angriff schnell vergessen. */
  private repair(): void {
    const { state } = this.context;
    if (state.realms.some(({ id }) => stanceBetween(state, this.realm.id, id) === 'war')) return;
    if (this.realm.finance.gold < RESTORE_RESERVE) return;
    const damaged = citiesOf(state, this.realm.id).flatMap(({ buildings }) => buildings)
      .filter(({ construction, hp, maxHp }) => construction >= 1 && hp < maxHp)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    if (damaged[0]) this.city.restore(damaged[0].id);
  }
}
