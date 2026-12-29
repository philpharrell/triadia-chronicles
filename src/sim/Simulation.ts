import { CONFIG } from '../core/Config';
import type {
  CityService, DiplomacyService, EconomyService, FogSource, MilitaryService, NationId, RealmState, SettlementState,
  SimContext, SimEvent, SimState, SimSystem, TechService,
} from '../core/contracts';
import { createRng } from '../core/random';
import { citiesOf, playerRealm } from '../core/realm';
import { createNeighbors } from '../ai/createNeighbors';
import { createCity } from '../city/createCity';
import { createNeighborSettlement } from '../city/NeighborSettlement';
import { createStartSettlement } from '../city/StartSettlement';
import { BUILDINGS } from '../data/buildings';
import { START_TECHS } from '../data/rules';
import { unitDef } from '../data/units';
import { createDiplomacy } from '../diplomacy/createDiplomacy';
import { createEconomy } from '../economy/createEconomy';
import { createMilitary } from '../military/createMilitary';
import { createTech } from '../tech/createTech';
import { createFog } from '../world/FogOfWar';
import { generateMap } from '../world/generateMap';
import { createPathWear } from '../world/PathWearSystem';

const CITIZEN_SIGHT = 4;
const SCOUT_SIGHT = 7;
const UNIT_SIGHT = 6;
/** Wer weit schießt, sieht mindestens so weit über seine Reichweite hinaus. */
const SIGHT_BEYOND_RANGE = 1;
/** Sicht von Baustellen und von Gebäuden ohne Betreiber. */
const IDLE_SIGHT = 4;
const FOG_INTERVAL_TICKS = 3;
const START_GOLD = 300;

export interface WorldOptions {
  /** Nachbarvölker, jedes mit eigenem Dorf. Ohne Angabe ist der Spieler allein. */
  neighbors?: readonly NationId[];
  size?: { width: number; height: number };
}

function createRealm(id: number, nation: NationId, controller: RealmState['controller']): RealmState {
  return {
    id, nation, controller, defeated: false,
    finance: {
      gold: START_GOLD, taxIncome: 0, tradeIncome: 0, tradeRunning: 0, upkeep: 0, unitUpkeep: 0, researchBudget: 0, researchSpending: 0, cycle: 0,
    },
    research: { known: [...START_TECHS], queue: [], progress: {}, rate: 0, halt: 'noLaboratory' },
  };
}

/** Kopflose Simulation: kein DOM, kein Rendering, deterministisch über den Seed. */
export class Simulation {
  readonly state: SimState;
  readonly city: CityService;
  readonly tech: TechService;
  readonly economy: EconomyService;
  readonly military: MilitaryService;
  readonly diplomacy: DiplomacyService;
  private readonly neighbors: SimSystem;
  private events: SimEvent[] = [];

  constructor(seed: number, nation: NationId, { neighbors = [], size = CONFIG.map }: WorldOptions = {}) {
    const rng = createRng(seed ^ 0x5f3759df);
    let id = 1;
    const nextId = (): number => id++;
    const map = generateMap({ ...size, seed });
    const realms = [createRealm(nextId(), nation, 'player')];
    const cities: SettlementState[] = [createStartSettlement(map, nation, realms[0]?.id ?? 0, rng, nextId)];
    for (const neighbor of neighbors) {
      const realm = createRealm(nextId(), neighbor, 'neighbor');
      const village = createNeighborSettlement(map, realm, cities, rng, nextId);
      // Auf einer sehr kleinen oder nassen Karte fehlt manchmal der Platz.
      if (!village) continue;
      realms.push(realm);
      cities.push(village);
    }
    this.state = {
      map,
      wear: createPathWear(map),
      fog: createFog(map),
      realms,
      cities,
      animals: [],
      citizens: [],
      criminals: [],
      units: [],
      strikes: [],
      relations: realms.flatMap((a, i) => realms.slice(i + 1).map((b) => ({ a: a.id, b: b.id, stance: 'truce' as const, since: 0 }))),
      offers: [],
      rubble: [],
      options: { autoOperators: true },
      clock: { tick: 0, seconds: 0, speed: 1 },
    };
    const context: SimContext = { state: this.state, rng, nextId, emit: (event) => this.events.push(event) };
    this.city = createCity(context);
    this.tech = createTech(context);
    this.diplomacy = createDiplomacy(context);
    // Truppen und Bürger brauchen einander, deshalb greift das Militär erst beim Aufruf auf die Wirtschaft zu.
    this.military = createMilitary(context, this.city, {
      release: (cityId, at) => this.economy.release(cityId, at),
      wound: (citizenId) => this.economy.wound(citizenId),
    });
    this.economy = createEconomy(context, this.city, this.military);
    this.neighbors = createNeighbors(context, { city: this.city, military: this.military, diplomacy: this.diplomacy });
    this.updateFog();
  }

  step(dt: number): void {
    const { clock, wear } = this.state;
    this.city.tick(dt);
    this.tech.tick(dt);
    this.economy.tick(dt);
    this.military.tick(dt);
    this.diplomacy.tick(dt);
    this.neighbors.tick(dt);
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

  private updateFog(): void {
    const { citizens, fog, units } = this.state;
    const player = playerRealm(this.state).id;
    const own = citiesOf(this.state, player);
    const ownIds = new Set(own.map(({ id }) => id));
    const sources: FogSource[] = own.flatMap(({ buildings }) => buildings).map((b) => ({
      x: b.x + b.size / 2,
      y: b.y + b.size / 2,
      radius: b.status === 'active' ? BUILDINGS[b.type].sight : IDLE_SIGHT,
    }));
    for (const c of citizens) {
      if (c.inside === null && ownIds.has(c.cityId)) sources.push({ x: c.x, y: c.y, radius: c.profession === 'scout' ? SCOUT_SIGHT : CITIZEN_SIGHT });
    }
    for (const { realmId, x, y, unitId } of units) {
      if (realmId === player) sources.push({ x, y, radius: Math.max(UNIT_SIGHT, unitDef(unitId).range + SIGHT_BEYOND_RANGE) });
    }
    fog.update(sources);
  }
}
