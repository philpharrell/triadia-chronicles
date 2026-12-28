/** Kleine Kriegsschauplätze auf flacher Wiese: Reiche, Dörfer, Truppen und eine Wirtschaft, die nur zuhört. */
import { createRng } from '../core/random';
import { torusDistance, wrap } from '../core/torus';
import { Fog } from '../core/contracts';
import type {
  BuildingId, BuildingState, CitizenState, CityService, DiplomacyService, DiplomaticStance, MapData, MilitaryService, NationId,
  ProfessionId, RealmState, SettlementState, SimContext, SimEvent, SimState, SimSystem, TilePos, UnitState,
} from '../core/contracts';
import { createNeighbors } from '../ai/createNeighbors';
import { createBuilding } from '../city/buildingState';
import { createCity } from '../city/createCity';
import { createSettlement } from '../city/createSettlement';
import { footprintTiles } from '../city/ground';
import { BUILDINGS } from '../data/buildings';
import { UNITS } from '../data/units';
import { createDiplomacy } from '../diplomacy/createDiplomacy';
import { createMilitary } from '../military/createMilitary';
import { createUnit } from '../military/soldier';
import { createFog } from '../world/FogOfWar';
import { createPathWear } from '../world/PathWearSystem';
import { createRealm, flatMap, learnAll } from './cityHelpers';
import { indexOf, STEP } from './helpers';

export interface WarWorld {
  state: SimState;
  context: SimContext;
  city: CityService;
  military: MilitaryService;
  diplomacy: DiplomacyService;
  neighbors: SimSystem | null;
  events: SimEvent[];
  /** Entlassene Rekruten und verwundete Bürger, wie sie die Wirtschaft gemeldet bekäme. */
  released: { cityId: number; at: TilePos }[];
  wounded: number[];
  /** Ein Schritt in der Reihenfolge der Simulation, ohne Forschung und Wirtschaft. */
  step(): void;
  run(seconds: number, done?: () => boolean): number;
}

export interface WarOptions {
  map?: MapData;
  seed?: number;
  /** Das erste Volk gehört dem Spieler. */
  nations?: readonly NationId[];
  stance?: DiplomaticStance;
  /** Mit dem Verhalten der Nachbarn aus src/ai. */
  ai?: boolean;
  /** Baut die Dörfer, bevor das Militär beginnt. */
  setup?: (context: SimContext) => void;
}

export function warWorld({
  map = flatMap(64, 64), seed = 1, nations = ['azurier', 'sylvaris'], stance = 'war', ai = false, setup,
}: WarOptions = {}): WarWorld {
  const rng = createRng(seed);
  const events: SimEvent[] = [];
  let id = 1;
  const nextId = (): number => id++;
  const realms = nations.map((nation, i): RealmState => {
    const realm = createRealm(nextId(), nation, 1000);
    realm.controller = i === 0 ? 'player' : 'neighbor';
    learnAll(realm);
    return realm;
  });
  const state: SimState = {
    map, realms, cities: [], wear: createPathWear(map), fog: createFog(map), animals: [], citizens: [], criminals: [], rubble: [],
    units: [], strikes: [], offers: [],
    relations: realms.flatMap((a, i) => realms.slice(i + 1).map((b) => ({ a: a.id, b: b.id, stance, since: 0 }))),
    clock: { tick: 0, seconds: 0, speed: 1 },
    options: { autoOperators: true },
  };
  state.fog.values.fill(Fog.Explored);
  const context: SimContext = { state, rng, nextId, emit: (event) => events.push(event) };
  setup?.(context);
  const city = createCity(context);
  const released: WarWorld['released'] = [];
  const wounded: number[] = [];
  const military = createMilitary(context, city, {
    release: (cityId, at) => released.push({ cityId, at }),
    wound: (citizenId) => {
      wounded.push(citizenId);
      const citizen = state.citizens.find((entry) => entry.id === citizenId);
      if (citizen) citizen.task = 'recover';
    },
  });
  const diplomacy = createDiplomacy(context);
  const neighbors = ai ? createNeighbors(context, { city, military, diplomacy }) : null;
  const step = (): void => {
    city.tick(STEP);
    military.tick(STEP);
    diplomacy.tick(STEP);
    neighbors?.tick(STEP);
    // Ohne Wirtschaft geht kein Träger zur Kaserne, deshalb sind alle Rekruten gleich da.
    if (ai) for (const order of state.cities.flatMap(({ buildings }) => buildings).flatMap(({ muster }) => muster)) order.arrived = true;
    state.clock.tick += 1;
    state.clock.seconds += STEP;
  };
  const run = (seconds: number, done: () => boolean = () => false): number => {
    const steps = Math.round(seconds / STEP);
    for (let i = 1; i <= steps; i += 1) {
      step();
      if (done()) return i * STEP;
    }
    return seconds;
  };
  return { state, context, city, military, diplomacy, neighbors, events, released, wounded, step, run };
}

/** Wie run, scheitert aber, wenn die Bedingung nicht rechtzeitig eintritt. */
export function waitFor(world: WarWorld, seconds: number, what: string, done: () => boolean): number {
  const elapsed = world.run(seconds, done);
  if (!done()) throw new Error(`Nach ${seconds} Sekunden noch nicht: ${what}`);
  return elapsed;
}

/** Fertiges Gebäude mit der kleinsten Ecke auf dieser Kachel, Tür vorne links. */
export function erect({ state, nextId }: SimContext, city: SettlementState, type: BuildingId, x: number, y: number): BuildingState {
  const { map } = state;
  const { size } = BUILDINGS[type];
  const at = { x: wrap(x, map.width), y: wrap(y, map.height) };
  const door = { x: wrap(x + Math.floor(size / 2), map.width), y: wrap(y + size, map.height) };
  const building = createBuilding({ id: nextId(), type, nation: city.nation, ...at, door, facing: 'left', finished: true });
  building.operatorId = BUILDINGS[type].operator === null ? null : -1;
  building.operatorPresent = building.operatorId !== null;
  building.status = 'active';
  for (const tile of footprintTiles(map, at.x, at.y, size, 0)) map.buildingAt[tile] = building.id;
  city.buildings.push(building);
  return building;
}

/** Stadt mit Rathaus rund um diese Kachel. */
export function village(context: SimContext, realm: RealmState, x: number, y: number, name = `Dorf ${realm.id}`): SettlementState {
  const { map, cities } = context.state;
  const city = createSettlement({
    id: context.nextId(), realmId: realm.id, nation: realm.nation, name,
    center: { x: wrap(x + 0.5, map.width), y: wrap(y + 0.5, map.height) }, buildings: [],
    stock: { wood: 20, stone: 20, food: 20, weapons: 20 },
  });
  cities.push(city);
  erect(context, city, 'townHall', x - 1, y - 1);
  return city;
}

/** Ein Dorf, wie es ein Nachbar haben könnte. */
export function neighborVillage(context: SimContext, realm: RealmState, x: number, y: number): SettlementState {
  const city = village(context, realm, x, y);
  const plan: readonly [BuildingId, number, number][] = [
    ['school', -7, -2], ['smallHouse', 5, -4], ['smallHouse', 5, 0], ['largeHouse', -7, 3], ['barracks', 4, 4],
    ['market', -2, 6], ['embassy', -2, -7], ['tavern', 3, -8], ['smallOutpost', -6, 8],
  ];
  for (const [type, dx, dy] of plan) erect(context, city, type, x + dx, y + dy);
  return city;
}

export function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`${what} fehlt.`);
  return value;
}

export const realmAt = (state: SimState, index: number): RealmState => must(state.realms[index], `Reich ${index}`);

/** Einheiten in einer Reihe, jede auf eigener Kachel. */
export function troop({ context }: Pick<WarWorld, 'context'>, realm: RealmState, unitIds: readonly string[], x: number, y: number): UnitState[] {
  const { map } = context.state;
  const width = Math.max(4, Math.ceil(Math.sqrt(unitIds.length)));
  return unitIds.map((unitId, i) => createUnit(context, {
    unitId, realmId: realm.id,
    at: { x: wrap(x + (i % width) + 0.5, map.width), y: wrap(y + Math.floor(i / width) + 0.5, map.height) },
  }));
}

export const idsOf = (units: readonly UnitState[]): number[] => units.map(({ id }) => id);

/** Jäger oder Polizist, der seine Stadt verteidigt. */
export function defender({ context }: WarWorld, city: SettlementState, x: number, y: number, profession: ProfessionId = 'hunter'): CitizenState {
  const citizen: CitizenState = {
    id: context.nextId(), cityId: city.id, name: 'Wache', nation: city.nation, profession, x, y, prevX: x, prevY: y, dirX: 1, dirY: 0,
    moving: false, carrying: null, order: null, activity: 'work', task: 'defend', inside: null,
  };
  context.state.citizens.push(citizen);
  return citizen;
}

/** Erste Verletzung einer Regel, die immer gilt, oder null. */
export function brokenRule({ state }: WarWorld): string | null {
  const { units, map, strikes, realms, cities } = state;
  const ids = [...units, ...strikes, ...cities, ...cities.flatMap(({ buildings }) => [...buildings, ...buildings.flatMap(({ muster }) => muster)])]
    .map(({ id }) => id);
  if (new Set(ids).size !== ids.length) return 'Doppelte Id';
  for (const { id, x, y, hp, maxHp, experience, unitId, inside, dirX, dirY, name } of units) {
    if (![x, y, hp, experience, dirX, dirY].every(Number.isFinite)) return `${name} hat keine Zahl`;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return `${name} ist außerhalb der Karte`;
    if (hp <= 0 || hp > maxHp) return `${name} hat ${hp} Leben`;
    const flies = must(UNITS.find((def) => def.id === unitId), unitId).role === 'flyer';
    if (!flies && map.terrain[indexOf(map, x, y)] === 0) return `${name} (${id}) steht im Wasser`;
    if (inside !== null && !cities.some(({ buildings }) => buildings.some((b) => b.id === inside))) return `${name} steht in einem Haus, das es nicht gibt`;
  }
  for (const { finance: { gold } } of realms) if (!(gold >= 0)) return `Gold: ${gold}`;
  for (const { buildings } of cities) for (const { hp } of buildings) if (!(hp > 0)) return 'Gebäude ohne Zustand';
  for (const { storage: { stock } } of cities) if (Object.values(stock).some((amount) => !(amount >= 0))) return 'Lager unter null';
  return null;
}

/** Kleinster Abstand zweier Einheiten, die beide stehen und draußen sind. */
export function closestPair({ state: { units, map } }: WarWorld): number {
  const standing = units.filter(({ inside, moving }) => inside === null && !moving);
  let closest = Infinity;
  standing.forEach((a, i) => standing.slice(i + 1).forEach((b) => { closest = Math.min(closest, torusDistance(map, a, b)); }));
  return closest;
}
