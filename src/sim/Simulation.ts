import { CONFIG } from '../core/Config';
import type {
  CityService, EconomyService, FogSource, NationId, SimContext, SimEvent, SimState, TechService,
} from '../core/contracts';
import { createRng } from '../core/random';
import { citiesOf, playerRealm } from '../core/realm';
import { createCity } from '../city/createCity';
import { createStartSettlement } from '../city/StartSettlement';
import { BUILDINGS } from '../data/buildings';
import { START_TECHS } from '../data/rules';
import { createEconomy } from '../economy/createEconomy';
import { createTech } from '../tech/createTech';
import { createFog } from '../world/FogOfWar';
import { generateMap } from '../world/generateMap';
import { createPathWear } from '../world/PathWearSystem';

const CITIZEN_SIGHT = 4;
const SCOUT_SIGHT = 7;
/** Sicht von Baustellen und von Gebäuden ohne Betreiber. */
const IDLE_SIGHT = 4;
const FOG_INTERVAL_TICKS = 3;
const START_GOLD = 300;

/** Kopflose Simulation: kein DOM, kein Rendering, deterministisch über den Seed. */
export class Simulation {
  readonly state: SimState;
  readonly city: CityService;
  readonly tech: TechService;
  readonly economy: EconomyService;
  private events: SimEvent[] = [];

  constructor(seed: number, nation: NationId) {
    const rng = createRng(seed ^ 0x5f3759df);
    let id = 1;
    const nextId = (): number => id++;
    const map = generateMap({ ...CONFIG.map, seed });
    const realmId = nextId();
    const capital = createStartSettlement(map, nation, realmId, rng, nextId);
    this.state = {
      map,
      wear: createPathWear(map),
      fog: createFog(map),
      realms: [{
        id: realmId,
        nation,
        finance: { gold: START_GOLD, taxIncome: 0, tradeIncome: 0, upkeep: 0, researchBudget: 0, researchSpending: 0, cycle: 0 },
        research: { known: [...START_TECHS], queue: [], progress: {}, rate: 0, halt: 'noLaboratory' },
      }],
      cities: [capital],
      animals: [],
      citizens: [],
      criminals: [],
      rubble: [],
      options: { autoOperators: true },
      clock: { tick: 0, seconds: 0, speed: 1 },
    };
    const context: SimContext = { state: this.state, rng, nextId, emit: (event) => this.events.push(event) };
    this.city = createCity(context);
    this.tech = createTech(context);
    this.economy = createEconomy(context, this.city);
    this.updateFog();
  }

  step(dt: number): void {
    const { clock, wear } = this.state;
    this.city.tick(dt);
    this.tech.tick(dt);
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

  /** Wechselt das Volk des Spielers mit allen Städten und Bürgern. */
  setNation(nation: NationId): void {
    const { cities, citizens, criminals } = this.state;
    const realm = playerRealm(this.state);
    realm.nation = nation;
    for (const city of citiesOf(this.state, realm.id)) {
      city.nation = nation;
      for (const building of city.buildings) building.nation = nation;
    }
    for (const person of [...citizens, ...criminals]) {
      if (cities.find(({ id }) => id === person.cityId)?.realmId === realm.id) person.nation = nation;
    }
  }

  private updateFog(): void {
    const { citizens, fog } = this.state;
    const own = citiesOf(this.state, playerRealm(this.state).id);
    const ownIds = new Set(own.map(({ id }) => id));
    const sources: FogSource[] = own.flatMap(({ buildings }) => buildings).map((b) => ({
      x: b.x + b.size / 2,
      y: b.y + b.size / 2,
      radius: b.status === 'active' ? BUILDINGS[b.type].sight : IDLE_SIGHT,
    }));
    for (const c of citizens) {
      if (c.inside === null && ownIds.has(c.cityId)) sources.push({ x: c.x, y: c.y, radius: c.profession === 'scout' ? SCOUT_SIGHT : CITIZEN_SIGHT });
    }
    fog.update(sources);
  }
}
