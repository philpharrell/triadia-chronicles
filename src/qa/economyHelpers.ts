/** Bausteine für Tests ganzer Spiele: laufen lassen, bauen, zählen und Reservierungen prüfen. */
import { NATIONS } from '../data/nations';
import { CONFIG } from '../core/Config';
import { Terrain } from '../core/contracts';
import type {
  AnimalState, BuildingId, BuildingState, CitizenState, MapData, PointTarget, ProfessionId, RealmState, SettlementState,
  SimEvent, SimState, StorageState, PopulationState, TechId, TilePos,
} from '../core/contracts';
import { playerRealm, realmOf } from '../core/realm';
import { torusDistance, wrap } from '../core/torus';
import { CHASE_PACE } from '../citizens/jobs/police';
import { isPorter } from '../citizens/movement';
import type { Worker } from '../citizens/worker';
import { BUILDINGS } from '../data/buildings';
import { FOOD_PER_SPECIAL, TRADE_LOAD } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import type { Economy } from '../economy/createEconomy';
import { techFor } from '../economy/School';
import { Simulation } from '../sim/Simulation';

export const STEP = 1 / CONFIG.tickRate;
/** Schnellster Schritt auf festem Pfad plus Rundung. */
export const MAX_STEP = 1.5 * 1.5 * STEP + 1e-6;

/** Unabhängig von tileIndex gerechnet, damit Fehler dort nicht verdeckt werden. */
export function indexOf(map: { width: number; height: number }, x: number, y: number): number {
  return wrap(Math.floor(y), map.height) * map.width + wrap(Math.floor(x), map.width);
}

export function must<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`${what} fehlt.`);
  return value;
}

export function isWalkable(map: MapData, index: number): boolean {
  return map.terrain[index] !== Terrain.Water && map.buildingAt[index] === -1;
}

/** Spielzustand mit der ersten Stadt des Spielers griffbereit. */
export interface CapitalView extends SimState {
  readonly settlement: SettlementState;
  readonly storage: StorageState;
  readonly population: PopulationState;
  readonly finance: RealmState['finance'];
}

export function capital(state: SimState): CapitalView {
  const settlement = must(state.cities[0], 'Hauptstadt');
  const { storage, population } = settlement;
  return { ...state, settlement, storage, population, finance: realmOf(state, settlement).finance };
}

/** Schaltet Technologien ohne Forschung frei. */
export function unlock(sim: Simulation, ...techs: readonly (TechId | null)[]): void {
  const { research } = playerRealm(sim.state);
  for (const tech of techs) if (tech && !research.known.includes(tech)) research.known.push(tech);
}

/** Alle Berufe lernbar, ohne die Wirkung von Technologien, die keinen Beruf bringen. */
export function unlockProfessions(sim: Simulation, ...professions: readonly ProfessionId[]): void {
  unlock(sim, ...professions.map(techFor));
}

export const unlockAll = (sim: Simulation): void => unlock(sim, ...Object.values(TECHNOLOGIES).map(({ id }) => id));

/** Alle zu Fuß erreichbaren Kacheln, vier Nachbarn, über die Kartenränder hinweg. */
export function reachableFrom(map: MapData, start: TilePos): Set<number> {
  const first = indexOf(map, start.x, start.y);
  const seen = new Set([first]);
  const queue = [first];
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head] ?? 0;
    const x = current % map.width;
    const y = Math.floor(current / map.width);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = indexOf(map, x + dx, y + dy);
      if (seen.has(next) || !isWalkable(map, next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

/** Die Simulation gibt nur EconomyService heraus, Tests sehen auch Reservierungen und Aufgaben. */
export const economyOf = (sim: Simulation): Economy => sim.economy as Economy;
export const workerOf = (sim: Simulation, citizen: CitizenState): Worker => (
  must(economyOf(sim).citizens.workerOf(citizen.id), citizen.name)
);

/** Prüft in jedem Schritt: niemand im Wasser, niemand springt. Liefert die vergangenen Sekunden. */
export function run(sim: Simulation, seconds: number, done: () => boolean = () => false): number {
  const { map, citizens } = sim.state;
  const steps = Math.round(seconds / STEP);
  for (let i = 1; i <= steps; i += 1) {
    const before = new Map(citizens.map((citizen) => [citizen, { x: citizen.x, y: citizen.y }]));
    sim.step(STEP);
    citizens.forEach((citizen) => {
      const from = before.get(citizen) ?? citizen;
      const haste = isPorter(citizen.profession) ? NATIONS[citizen.nation].bonus.carrierSpeed : 1;
      const limit = MAX_STEP * (citizen.profession === 'policeman' ? CHASE_PACE : haste);
      if (torusDistance(map, from, citizen) > limit) throw new Error(`${citizen.name} springt.`);
      if (map.terrain[indexOf(map, citizen.x, citizen.y)] === Terrain.Water) throw new Error(`${citizen.name} steht im Wasser.`);
    });
    if (done()) return i * STEP;
  }
  return seconds;
}

/** Wie run, scheitert aber, wenn die Bedingung nicht rechtzeitig eintritt. */
export function runUntil(sim: Simulation, seconds: number, what: string, done: () => boolean): number {
  const elapsed = run(sim, seconds, done);
  if (!done()) throw new Error(`Nach ${seconds} Sekunden noch nicht: ${what}`);
  return elapsed;
}

export const byProfession = (sim: Simulation, profession: ProfessionId): CitizenState[] => (
  sim.state.citizens.filter((citizen) => citizen.profession === profession)
);

export const buildingOf = (sim: Simulation, type: BuildingId): BuildingState => (
  must(sim.state.cities.flatMap(({ buildings }) => buildings).find((building) => building.type === type), type)
);

/** Setzt eine Baustelle auf den ersten erlaubten Platz nahe der Mitte, ohne Angabe in der ersten Stadt. */
export function placeSite(
  sim: Simulation, type: BuildingId, minDistance = 0, { realmId, center, buildings } = capital(sim.state).settlement,
): BuildingState {
  const { map, realms } = sim.state;
  const { requiresTech } = BUILDINGS[type];
  const { known } = must(realms.find(({ id }) => id === realmId), 'Reich').research;
  if (requiresTech && !known.includes(requiresTech)) known.push(requiresTech);
  for (let ring = 2; ring <= 14; ring += 1) {
    for (let dy = -ring; dy <= ring; dy += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const spot = { x: center.x + dx, y: center.y + dy };
        if (torusDistance(map, spot, center) < minDistance || !sim.city.place(realmId, type, spot.x, spot.y).ok) continue;
        return must(buildings.at(-1), type);
      }
    }
  }
  throw new Error(`Kein Bauplatz für ${type}.`);
}

/** Stellt ein Gebäude fertig hin, ohne das Lager zu belasten. */
export function placeFinished(sim: Simulation, type: BuildingId, minDistance = 0, settlement?: SettlementState): BuildingState {
  const building = placeSite(sim, type, minDistance, settlement);
  for (const good of ['wood', 'stone'] as const) sim.city.deliver(building, good, 1000);
  sim.city.construct(building, 10_000);
  sim.takeEvents();
  return building;
}

/** Macht aus einem Bürger ohne Schule sofort eine Fachkraft. */
export function appoint(sim: Simulation, citizen: CitizenState, profession: ProfessionId): CitizenState {
  economyOf(sim).citizens.interrupt(workerOf(sim, citizen));
  citizen.profession = profession;
  return citizen;
}

/** Nimmt allen die Arbeit: nur `keep` behalten ihren Beruf, die anderen bekommen einen, der noch nichts zu tun hat. */
export function onlyWorking(sim: Simulation, keep: readonly CitizenState[]): void {
  for (const citizen of sim.state.citizens) if (!keep.includes(citizen)) appoint(sim, citizen, 'scholar');
}

/** Freie Sicht, volle Lager und ein fertiger Stadtgründer. */
export function prepareFounder(sim: Simulation): CitizenState {
  sim.state.fog.enabled = false;
  const { storage, finance } = capital(sim.state);
  Object.assign(storage.stock, { wood: 25, stone: 25, food: 25 });
  finance.gold = 1000;
  return appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'cityFounder');
}

/** Nächster erlaubter Platz für ein neues Rathaus oder null. */
export function findCitySite(sim: Simulation, founder: CitizenState): TilePos | null {
  const { map } = sim.state;
  const spots: TilePos[] = [];
  for (let y = 0; y < map.height; y += 2) for (let x = 0; x < map.width; x += 2) spots.push({ x, y });
  spots.sort((a, b) => torusDistance(map, a, founder) - torusDistance(map, b, founder));
  return spots.find(({ x, y }) => sim.city.checkPlacement('townHall', x, y, { founderId: founder.id }).problems.length === 0) ?? null;
}

export const siteForCity = (sim: Simulation, founder: CitizenState): TilePos => must(findCitySite(sim, founder), 'Platz');

export function foundCity(sim: Simulation, founder: CitizenState): SettlementState {
  const { x, y } = siteForCity(sim, founder);
  if (!sim.economy.sendFounder(founder.id, x, y).ok) throw new Error('Der Gründer bleibt zu Hause.');
  const { length } = sim.state.cities;
  runUntil(sim, 400, 'Gründung', () => sim.state.cities.length > length);
  return must(sim.state.cities[length], 'Neue Stadt');
}

export function removeAnimals(sim: Simulation, spare: (animal: AnimalState) => boolean = () => false): void {
  const { animals } = sim.state;
  for (let i = animals.length - 1; i >= 0; i -= 1) {
    const animal = must(animals[i], 'Tier');
    if (spare(animal)) continue;
    for (let hit = 0; hit < 3; hit += 1) economyOf(sim).wildlife.strike(animal, animal);
  }
}

export const eventsOf = (sim: Simulation): string[] => sim.takeEvents().map((event: SimEvent) => event.kind);

/** Ware im Lager, in Händen und an Gebäuden. */
export function goodsTotal(state: SimState, workers: readonly Worker[], good: 'wood' | 'stone'): number {
  const { storage, settlement } = capital(state);
  const carried = workers.reduce((sum, { citizen, load }) => sum + (citizen.carrying === good ? load : 0), 0);
  return storage.stock[good] + carried + settlement.buildings.reduce((sum, { delivered }) => sum + delivered[good], 0);
}

/** Alles, was nach jedem Schritt gelten muss. Liefert die erste Verletzung oder null. `previousStock` gilt der ersten Stadt. */
export function brokenRule(sim: Simulation, previousStock: Readonly<Record<string, number>> | null): string | null {
  const { claims, citizens } = economyOf(sim);
  const { cities, realms } = sim.state;
  for (const { finance: { gold } } of realms) if (!(gold >= 0)) return `Gold: ${gold}`;
  for (const [index, { storage, name, buildings }] of cities.entries()) {
    // Schrumpft das Lager, während ein Händler unterwegs ist, passt seine Ladung trotzdem noch hinein.
    const slack = TRADE_LOAD * FOOD_PER_SPECIAL * buildings.filter(({ type }) => type === 'market').length;
    for (const [nation, amount] of Object.entries(storage.delicacies)) {
      if (amount < 0 || !Number.isInteger(amount)) return `Genussmittel ${name} ${nation}: ${amount}`;
    }
    for (const [good, amount] of Object.entries(storage.stock)) {
      if (amount < 0 || !Number.isInteger(amount)) return `Lager ${name} ${good}: ${amount}`;
      // Sinkt die Kapazität, bleibt der alte Bestand liegen, wächst aber nicht.
      const before = index === 0 ? previousStock?.[good] ?? 0 : Infinity;
      if (amount > storage.capacityPerGood && amount > before + slack) return `Lager ${name} ${good} über Kapazität`;
    }
  }
  for (const owner of claims.owners()) {
    if (!citizens.workerOf(owner)?.job) return `Reservierung ohne Aufgabe, Bürger ${owner}`;
  }
  for (const worker of citizens.workers) {
    const broken = brokenWorker(sim, worker);
    if (broken) return `${worker.citizen.name} ${broken}`;
  }
  for (const { buildings, id } of cities) {
    const broken = brokenBuildings(sim, buildings, id);
    if (broken) return broken;
  }
  return null;
}

function brokenWorker(sim: Simulation, worker: Worker): string | null {
  const { citizen, load, training, home } = worker;
  const { settlement } = home.services;
  const { buildings } = settlement;
  if (citizen.cityId !== settlement.id || !sim.state.cities.includes(settlement)) return 'gehört zur falschen Stadt';
  const isHome = economyOf(sim).cities.every((entry) => entry.home.workers.includes(worker) === (entry.home === home));
  if (!isHome) return 'steht in der falschen Liste';
  if ((citizen.carrying !== null) !== (load > 0)) return `trägt ${citizen.carrying} ${load}`;
  if (citizen.inside !== null && !buildings.some((b) => b.id === citizen.inside)) return 'sitzt im Nichts';
  if (worker.postId !== null && !buildings.some((b) => b.id === worker.postId && b.operatorId === citizen.id)) {
    return 'hält einen Posten, den es nicht gibt';
  }
  if (training && worker.postId !== null) return 'lernt und hält einen Posten';
  if (training && !(buildings.includes(training.school) && training.school.queue.includes(training.order))) return 'lernt ohne Schule';
  return null;
}

function brokenBuildings(sim: Simulation, buildings: readonly BuildingState[], cityId: number): string | null {
  const { citizens } = economyOf(sim);
  const planned = buildings.flatMap(({ queue }) => queue.flatMap(({ postId }) => (postId === null ? [] : [postId])));
  if (new Set(planned).size !== planned.length) return 'Zwei Schüler für denselben Posten';
  for (const { type, operatorId, operatorPresent, id, queue, beds } of buildings) {
    const operator = operatorId === null ? null : citizens.workerOf(operatorId);
    if (operatorId === null ? operatorPresent : operator?.postId !== id) return `Betreiber von ${type}`;
    if (operator && operator.citizen.cityId !== cityId) return `Betreiber von ${type} aus einer anderen Stadt`;
    if (queue.some(({ postId }) => postId !== null && !buildings.some((b) => b.id === postId))) return `Vormerkung in ${type}`;
    if (queue.some((order) => citizens.workerOf(order.citizenId)?.training?.order !== order)) return `Warteschlange von ${type}`;
    if (beds.some((growth) => growth < 0 || growth > 1)) return `Beete von ${type}`;
  }
  return null;
}

export const asTile = (map: MapData, index: number): PointTarget & TilePos => (
  { kind: 'tile', x: index % map.width, y: Math.floor(index / map.width) }
);

/** Vollständiger, vergleichbarer Abzug des Zustands. */
export function snapshotOf({ map, wear, fog, ...rest }: SimState): unknown {
  return structuredClone({
    ...rest, nodes: [...map.nodes.values()], terrain: map.terrain, wear: wear.values, fog: fog.values,
  });
}
