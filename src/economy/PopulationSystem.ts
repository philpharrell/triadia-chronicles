/** Essen, Genuss, Hunger und Nachwuchs einer Stadt. */
import type { PopulationState, SettlementState, SimSystem } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { GROWTH_MOTIVATION, MEAL_SECONDS } from '../data/rules';
import type { Announcer } from './Announcer';
import type { StockKey } from './market';
import { addStock, stockOf } from './market';

/** Darunter gilt die Nahrung als knapp. */
export const SCARCE_FOOD = 5;
export const GROWTH_SECONDS = 40;
export const BIRTH_FOOD = 2;
/** Jeder Bürger verbraucht in dieser Zeit 1 Luxusgut, wenn es welche gibt. */
export const LUXURY_SECONDS = 600;
/** Dasselbe für die Genussmittel jedes fremden Volks. Gekauftes soll länger reichen. */
export const DELICACY_SECONDS = 900;

const TREATS: readonly StockKey[] = ['luxury', ...NATION_IDS];

export function hungerOf(food: number): PopulationState['hunger'] {
  if (food < 1) return 'famine';
  return food < SCARCE_FOOD ? 'scarce' : 'none';
}

export class PopulationSystem implements SimSystem {
  /** Angesammelter Appetit, ab 1 wird gegessen. */
  private appetite = 0;
  /** Dasselbe je Luxusgut und Genussmittel. */
  private readonly craving = new Map<StockKey, number>();

  constructor(
    private readonly settlement: SettlementState,
    private readonly headcount: () => number,
    private readonly announcer: Announcer,
    private readonly onBirth: () => void,
  ) {}

  tick(dt: number): void {
    this.eat(dt);
    for (const treat of TREATS) this.indulge(treat, dt);
    this.updateHunger();
    this.grow(dt);
  }

  /** Ausgefallene Mahlzeiten werden nicht nachgeholt. */
  private eat(dt: number): void {
    const { storage: { stock } } = this.settlement;
    this.appetite += (this.headcount() * dt) / MEAL_SECONDS;
    const meals = Math.floor(this.appetite);
    if (meals < 1) return;
    this.appetite -= meals;
    stock.food = Math.max(0, stock.food - meals);
  }

  private indulge(treat: StockKey, dt: number): void {
    const { storage } = this.settlement;
    const stock = stockOf(storage, treat);
    if (stock < 1) {
      this.craving.delete(treat);
      return;
    }
    const seconds = treat === 'luxury' ? LUXURY_SECONDS : DELICACY_SECONDS;
    const craving = (this.craving.get(treat) ?? 0) + (this.headcount() * dt) / seconds;
    const eaten = Math.min(Math.floor(craving), Math.floor(stock));
    this.craving.set(treat, craving - Math.floor(craving));
    if (eaten > 0) addStock(storage, treat, -eaten);
  }

  private updateHunger(): void {
    const { population, storage, center } = this.settlement;
    population.hunger = hungerOf(storage.stock.food);
    const at = { ...center };
    if (population.hunger === 'scarce') this.announcer.repeat('foodScarce', { kind: 'foodScarce', at });
    if (population.hunger === 'famine') this.announcer.repeat('foodGone', { kind: 'foodGone', at });
  }

  private grow(dt: number): void {
    const { population, storage: { stock }, morale } = this.settlement;
    if (this.headcount() >= population.limit) {
      population.growth = 0;
      return;
    }
    if (population.hunger !== 'none' || morale.motivation < GROWTH_MOTIVATION) return;
    population.growth = Math.min(1, population.growth + dt / GROWTH_SECONDS);
    if (population.growth < 1) return;
    population.growth = 0;
    stock.food -= BIRTH_FOOD;
    this.onBirth();
  }
}
