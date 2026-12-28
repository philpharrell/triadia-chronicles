/** Essen, Genuss, Hunger und Nachwuchs einer Stadt. */
import type { PopulationState, SettlementState, SimSystem } from '../core/contracts';
import { GROWTH_MOTIVATION, MEAL_SECONDS } from '../data/rules';
import type { Announcer } from './Announcer';

/** Darunter gilt die Nahrung als knapp. */
export const SCARCE_FOOD = 5;
export const GROWTH_SECONDS = 40;
export const BIRTH_FOOD = 2;
/** Jeder Bürger verbraucht in dieser Zeit 1 Luxusgut, wenn es welche gibt. */
export const LUXURY_SECONDS = 600;

export function hungerOf(food: number): PopulationState['hunger'] {
  if (food < 1) return 'famine';
  return food < SCARCE_FOOD ? 'scarce' : 'none';
}

export class PopulationSystem implements SimSystem {
  /** Angesammelter Appetit, ab 1 wird gegessen. */
  private appetite = 0;
  /** Dasselbe für Luxusgüter. */
  private craving = 0;

  constructor(
    private readonly settlement: SettlementState,
    private readonly headcount: () => number,
    private readonly announcer: Announcer,
    private readonly onBirth: () => void,
  ) {}

  tick(dt: number): void {
    this.eat(dt);
    this.indulge(dt);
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

  private indulge(dt: number): void {
    const { storage: { stock } } = this.settlement;
    if (stock.luxury < 1) {
      this.craving = 0;
      return;
    }
    this.craving += (this.headcount() * dt) / LUXURY_SECONDS;
    const treats = Math.floor(this.craving);
    this.craving -= treats;
    stock.luxury = Math.max(0, stock.luxury - treats);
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
