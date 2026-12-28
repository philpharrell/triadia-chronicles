import { PLAYER } from './helpers';
import { createCity } from '../city/createCity';
import { createNeighborSettlement } from '../city/NeighborSettlement';
import { createStartSettlement } from '../city/StartSettlement';
import { CONFIG } from '../core/Config';
import { Fog, Terrain } from '../core/contracts';
import type {
  BuildingId, BuildingState, CitizenState, CityService, MapData, NationId, ProfessionId, SettlementState, SimContext,
  RealmState, SimEvent, SimState, TechService, TilePos,
} from '../core/contracts';
import { createRng } from '../core/random';
import { wrap } from '../core/torus';
import { START_TECHS } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import { createTech } from '../tech/createTech';
import { createFog } from '../world/FogOfWar';
import { generateMap } from '../world/generateMap';
import { createPathWear } from '../world/PathWearSystem';

export interface CityWorld {
  state: SimState;
  /** Hauptstadt und Reich des Spielers. */
  home: SettlementState;
  realm: RealmState;
  city: CityService;
  tech: TechService;
  events: SimEvent[];
  rng: () => number;
  /** Lässt nur Stadt, Forschung und Uhr laufen. */
  run(seconds: number): void;
}

export const STEP = 1 / CONFIG.tickRate;

/** Unabhängig von tileIndex gerechnet, damit Fehler dort nicht verdeckt werden. */
export function at(map: { width: number; height: number }, x: number, y: number): number {
  return wrap(Math.floor(y), map.height) * map.width + wrap(Math.floor(x), map.width);
}

/** Karte ganz aus Wiese, `water` macht einzelne Kacheln zu Wasser. */
export function flatMap(width: number, height: number, water: (x: number, y: number) => boolean = () => false): MapData {
  const size = width * height;
  const terrain = Uint8Array.from({ length: size }, (_, i) =>
    (water(i % width, Math.floor(i / width)) ? Terrain.Water : Terrain.Grass));
  return {
    width, height, seed: 0, terrain, tint: new Uint8Array(size), nodes: new Map(), nodesRevision: 0,
    nodeAt: new Int32Array(size).fill(-1), buildingAt: new Int32Array(size).fill(-1),
  };
}

/** Eigenes Reich ohne Städte, kennt nur die Start-Technologien. */
export function createRealm(id: number, nation: NationId, gold = 300): RealmState {
  return {
    id,
    nation,
    controller: 'player',
    defeated: false,
    finance: { gold, taxIncome: 0, tradeIncome: 0, tradeRunning: 0, upkeep: 0, unitUpkeep: 0, researchBudget: 0, researchSpending: 0, cycle: 0 },
    research: { known: [...START_TECHS], queue: [], progress: {}, rate: 0, halt: 'noLaboratory' },
  };
}

/** Schaltet alles frei, für Tests, in denen Forschung keine Rolle spielt. */
export function learnAll({ research }: RealmState): void {
  research.known = Object.values(TECHNOLOGIES).map(({ id }) => id);
  research.queue.length = 0;
}

/** Volles Lager und alle Technologien, damit jeder Test nur prüft, worum es ihm geht. */
export function worldOn(map: MapData, seed = 1, edit?: (settlement: SettlementState) => void): CityWorld {
  const rng = createRng(seed ^ 0x5f3759df);
  const events: SimEvent[] = [];
  let id = 1;
  const nextId = (): number => id++;
  // Die Khitari haben weder bei Forschung noch bei Restaurierung einen Bonus.
  const realm = createRealm(nextId(), 'khitari');
  learnAll(realm);
  const home = createStartSettlement(map, 'khitari', realm.id, rng, nextId);
  Object.assign(home.storage.stock, { wood: 25, stone: 20, food: 20 });
  edit?.(home);
  const state: SimState = {
    map, realms: [realm], cities: [home], wear: createPathWear(map), fog: createFog(map), animals: [], citizens: [],
    criminals: [], rubble: [], units: [], strikes: [], relations: [], offers: [],
    clock: { tick: 0, seconds: 0, speed: 1 },
    options: { autoOperators: true },
  };
  // Ohne laufende Sicht gilt die Karte als erkundet, Nebel prüfen die Tests einzeln.
  state.fog.values.fill(Fog.Explored);
  const context: SimContext = { state, rng, nextId, emit: (event) => events.push(event) };
  const city = createCity(context);
  const tech = createTech(context);
  const run = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / STEP); i += 1) {
      city.tick(STEP);
      tech.tick(STEP);
      state.clock.tick += 1;
      state.clock.seconds += STEP;
    }
  };
  return { state, home, realm, city, tech, events, rng, run };
}

/** Setzt ein fertiges Nachbardorf dazu, ohne Bürger. */
export function addNeighbor({ state, rng }: CityWorld, nation: NationId = 'sylvaris'): { realm: RealmState; village: SettlementState } {
  const realm = createRealm(700 + state.realms.length, nation);
  realm.controller = 'neighbor';
  let id = realm.id * 100;
  const village = createNeighborSettlement(state.map, realm, state.cities, rng, () => id++);
  if (!village) throw new Error('Kein Platz für Nachbarn.');
  state.realms.push(realm);
  state.cities.push(village);
  return { realm, village };
}

export function worldFor(seed: number): CityWorld {
  return worldOn(generateMap({ ...CONFIG.map, seed }), seed);
}

export function addCitizen(
  { state, home }: CityWorld, profession: ProfessionId, pos: TilePos = home.center, city: SettlementState = home,
): CitizenState {
  const citizen: CitizenState = {
    id: 10_000 + state.citizens.length, cityId: city.id, name: 'Test', nation: city.nation, profession,
    x: pos.x, y: pos.y, prevX: pos.x, prevY: pos.y, dirX: 1, dirY: 0, moving: false,
    carrying: null, order: null, activity: 'idle', task: 'free', inside: null,
  };
  state.citizens.push(citizen);
  return citizen;
}

/** Erster erlaubter Bauplatz, zeilenweise über die ganze Karte gesucht. */
export function findSpot({ state, city }: CityWorld, type: BuildingId): TilePos {
  for (let y = 0; y < state.map.height; y += 1) {
    for (let x = 0; x < state.map.width; x += 1) {
      if (city.checkPlacement(type, x, y).problems.length === 0) return { x, y };
    }
  }
  throw new Error(`Kein Bauplatz für ${type}.`);
}

export function placeSite(world: CityWorld, type: BuildingId): BuildingState {
  const { x, y } = findSpot(world, type);
  const result = world.city.place(PLAYER, type, x, y);
  const building = world.home.buildings.at(-1);
  if (!result.ok || !building) throw new Error(`${type} ließ sich nicht bauen.`);
  return building;
}

/** Fertiges Gebäude, dessen Betreiber schon arbeitet. */
export function addWorking(world: CityWorld, type: BuildingId): BuildingState {
  const building = placeSite(world, type);
  finish(world, building);
  building.operatorId = 1;
  building.operatorPresent = true;
  return building;
}

/** Baut sofort fertig, ohne das Lager zu belasten. */
export function finish({ city }: CityWorld, building: BuildingState): void {
  for (const good of ['wood', 'stone'] as const) city.deliver(building, good, 1000);
  for (let i = 0; i < 10_000 && building.construction < 1; i += 1) city.construct(building, 1);
}

/** Zu Fuß erreichbar, acht Richtungen ohne Eckenschneiden, bewusst anders gerechnet als in src/city. */
export function walkFrom(map: MapData, start: TilePos): Set<number> {
  const open = (x: number, y: number): boolean => {
    const i = at(map, x, y);
    return map.terrain[i] !== Terrain.Water && map.buildingAt[i] === -1;
  };
  const seen = new Set<number>();
  const stack: TilePos[] = [start];
  while (stack.length > 0) {
    const { x, y } = stack.pop() ?? start;
    if (seen.has(at(map, x, y)) || !open(x, y)) continue;
    seen.add(at(map, x, y));
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx !== 0 && dy !== 0 && !(open(x + dx, y) && open(x, y + dy))) continue;
        if (open(x + dx, y + dy)) stack.push({ x: wrap(x + dx, map.width), y: wrap(y + dy, map.height) });
      }
    }
  }
  return seen;
}
