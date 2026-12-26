import { CONFIG } from '../core/Config';
import type {
  CityService, EconomyService, FogSource, GoodId, NationId, SimContext, SimEvent, SimState,
} from '../core/contracts';
import { createRng } from '../core/random';
import { createCity } from '../city/createCity';
import { createStartSettlement } from '../city/StartSettlement';
import { BUILDINGS } from '../data/buildings';
import { createEconomy } from '../economy/createEconomy';
import { createFog } from '../world/FogOfWar';
import { generateMap } from '../world/generateMap';
import { createPathWear } from '../world/PathWearSystem';

const CITIZEN_SIGHT = 4;
const SCOUT_SIGHT = 7;
/** Sicht von Baustellen und von Gebäuden ohne Betreiber. */
const IDLE_SIGHT = 4;
const FOG_INTERVAL_TICKS = 3;
const START_STOCK: Record<GoodId, number> = { wood: 18, stone: 18, food: 15, iron: 0, weapons: 0, special: 0, luxury: 0 };
const START_GOLD = 300;

/** Kopflose Simulation: kein DOM, kein Rendering, deterministisch über den Seed. */
export class Simulation {
  readonly state: SimState;
  readonly city: CityService;
  readonly economy: EconomyService;
  private events: SimEvent[] = [];

  constructor(seed: number, nation: NationId) {
    const rng = createRng(seed ^ 0x5f3759df);
    let id = 1;
    const nextId = (): number => id++;
    const map = generateMap({ ...CONFIG.map, seed });
    const settlement = createStartSettlement(map, nation, rng, nextId);
    this.state = {
      map,
      wear: createPathWear(map),
      fog: createFog(map),
      settlement,
      animals: [],
      citizens: [],
      rubble: [],
      storage: { stock: { ...START_STOCK }, capacityPerGood: 25, specialToFoodPercent: 50 },
      finance: { gold: START_GOLD, taxIncome: 0, tradeIncome: 0, upkeep: 0, researchBudget: 0, cycle: 0 },
      population: { limit: 0, growth: 0, hunger: 'none' },
      options: { autoOperators: true },
      clock: { tick: 0, seconds: 0, speed: 1 },
    };
    const context: SimContext = { state: this.state, rng, nextId, emit: (event) => this.events.push(event) };
    this.city = createCity(context);
    this.economy = createEconomy(context, this.city);
    this.updateFog();
  }

  step(dt: number): void {
    const { clock, wear } = this.state;
    this.city.tick(dt);
    this.economy.tick(dt);
    wear.tick(dt);
    clock.tick += 1;
    clock.seconds += dt;
    if (clock.tick % FOG_INTERVAL_TICKS === 0) this.updateFog();
  }

  /** Seit dem letzten Aufruf gemeldete Ereignisse. */
  takeEvents(): readonly SimEvent[] {
    if (this.events.length === 0) return this.events;
    const { events } = this;
    this.events = [];
    return events;
  }

  setNation(nation: NationId): void {
    const { settlement, citizens } = this.state;
    settlement.nation = nation;
    for (const building of settlement.buildings) building.nation = nation;
    for (const citizen of citizens) citizen.nation = nation;
  }

  private updateFog(): void {
    const { settlement, citizens, fog } = this.state;
    const sources: FogSource[] = settlement.buildings.map((b) => ({
      x: b.x + b.size / 2,
      y: b.y + b.size / 2,
      radius: b.status === 'active' ? BUILDINGS[b.type].sight : IDLE_SIGHT,
    }));
    for (const c of citizens) {
      if (c.inside === null) sources.push({ x: c.x, y: c.y, radius: c.profession === 'scout' ? SCOUT_SIGHT : CITIZEN_SIGHT });
    }
    fog.update(sources);
  }
}
