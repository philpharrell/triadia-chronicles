/** Essen, Hunger und Nachwuchs. */
import type { PopulationState, SimContext, SimSystem } from '../core/contracts';
import type { Announcer } from './Announcer';

/** Jeder Bürger isst in dieser Zeit 1 Nahrung. */
export const MEAL_SECONDS = 90;
/** Darunter gilt die Nahrung als knapp. */
export const SCARCE_FOOD = 5;
export const GROWTH_SECONDS = 40;
export const BIRTH_FOOD = 2;

export function hungerOf(food: number): PopulationState['hunger'] {
  if (food < 1) return 'famine';
  return food < SCARCE_FOOD ? 'scarce' : 'none';
}

export class PopulationSystem implements SimSystem {
  /** Angesammelter Appetit, ab 1 wird gegessen. */
  private appetite = 0;

  constructor(
    private readonly context: SimContext,
    private readonly announcer: Announcer,
    private readonly onBirth: () => void,
  ) {}

  tick(dt: number): void {
    this.eat(dt);
    this.updateHunger();
    this.grow(dt);
  }

  /** Ausgefallene Mahlzeiten werden nicht nachgeholt. */
  private eat(dt: number): void {
    const { storage: { stock }, citizens } = this.context.state;
    this.appetite += (citizens.length * dt) / MEAL_SECONDS;
    const meals = Math.floor(this.appetite);
    if (meals < 1) return;
    this.appetite -= meals;
    stock.food = Math.max(0, stock.food - meals);
  }

  private updateHunger(): void {
    const { population, storage, settlement } = this.context.state;
    population.hunger = hungerOf(storage.stock.food);
    const at = { ...settlement.center };
    if (population.hunger === 'scarce') this.announcer.repeat('foodScarce', { kind: 'foodScarce', at });
    if (population.hunger === 'famine') this.announcer.repeat('foodGone', { kind: 'foodGone', at });
  }

  private grow(dt: number): void {
    const { population, storage: { stock }, citizens } = this.context.state;
    if (citizens.length >= population.limit) {
      population.growth = 0;
      return;
    }
    if (population.hunger !== 'none') return;
    population.growth = Math.min(1, population.growth + dt / GROWTH_SECONDS);
    if (population.growth < 1) return;
    population.growth = 0;
    stock.food -= BIRTH_FOOD;
    this.onBirth();
  }
}
