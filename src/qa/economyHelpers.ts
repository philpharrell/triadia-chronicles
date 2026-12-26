/** Bausteine für Tests ganzer Spiele: laufen lassen, bauen, zählen und Reservierungen prüfen. */
import { CONFIG } from '../core/Config';
import { Terrain } from '../core/contracts';
import type {
  AnimalState, BuildingId, BuildingState, CitizenState, MapData, PointTarget, ProfessionId, SimEvent, SimState, TilePos,
} from '../core/contracts';
import { torusDistance, wrap } from '../core/torus';
import type { Worker } from '../citizens/worker';
import type { Economy } from '../economy/createEconomy';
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
    const before = citizens.map(({ x, y }) => ({ x, y }));
    sim.step(STEP);
    citizens.forEach((citizen, index) => {
      const from = before[index] ?? citizen;
      if (torusDistance(map, from, citizen) > MAX_STEP) throw new Error(`${citizen.name} springt.`);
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
  must(sim.state.settlement.buildings.find((building) => building.type === type), type)
);

/** Setzt eine Baustelle auf den ersten erlaubten Platz nahe der Mitte. */
export function placeSite(sim: Simulation, type: BuildingId, minDistance = 0): BuildingState {
  const { settlement: { center, buildings }, map } = sim.state;
  for (let ring = 2; ring <= 14; ring += 1) {
    for (let dy = -ring; dy <= ring; dy += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
        const spot = { x: center.x + dx, y: center.y + dy };
        if (torusDistance(map, spot, center) < minDistance || !sim.city.place(type, spot.x, spot.y).ok) continue;
        return must(buildings.at(-1), type);
      }
    }
  }
  throw new Error(`Kein Bauplatz für ${type}.`);
}

/** Stellt ein Gebäude fertig hin, ohne das Lager zu belasten. */
export function placeFinished(sim: Simulation, type: BuildingId, minDistance = 0): BuildingState {
  const building = placeSite(sim, type, minDistance);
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
export function goodsTotal({ storage, settlement }: SimState, workers: readonly Worker[], good: 'wood' | 'stone'): number {
  const carried = workers.reduce((sum, { citizen, load }) => sum + (citizen.carrying === good ? load : 0), 0);
  return storage.stock[good] + carried + settlement.buildings.reduce((sum, { delivered }) => sum + delivered[good], 0);
}

/** Alles, was nach jedem Schritt gelten muss. Liefert die erste Verletzung oder null. */
export function brokenRule(sim: Simulation, previousStock: Readonly<Record<string, number>>): string | null {
  const { claims, citizens } = economyOf(sim);
  const { storage, settlement: { buildings } } = sim.state;
  for (const [good, amount] of Object.entries(storage.stock)) {
    if (amount < 0 || !Number.isInteger(amount)) return `Lager ${good}: ${amount}`;
    // Sinkt die Kapazität, bleibt der alte Bestand liegen, wächst aber nicht.
    if (amount > storage.capacityPerGood && amount > (previousStock[good] ?? 0)) return `Lager ${good} über Kapazität`;
  }
  for (const owner of claims.owners()) {
    if (!citizens.workerOf(owner)?.job) return `Reservierung ohne Aufgabe, Bürger ${owner}`;
  }
  for (const worker of citizens.workers) {
    const { citizen, load, training } = worker;
    if ((citizen.carrying !== null) !== (load > 0)) return `${citizen.name} trägt ${citizen.carrying} ${load}`;
    if (citizen.inside !== null && !buildings.some((b) => b.id === citizen.inside)) return `${citizen.name} sitzt im Nichts`;
    if (worker.postId !== null && !buildings.some((b) => b.id === worker.postId && b.operatorId === citizen.id)) {
      return `${citizen.name} hält einen Posten, den es nicht gibt`;
    }
    if (training && worker.postId !== null) return `${citizen.name} lernt und hält einen Posten`;
    if (training && !training.school.queue.includes(training.order)) return `${citizen.name} lernt ohne Schule`;
  }
  const planned = buildings.flatMap(({ queue }) => queue.flatMap(({ postId }) => (postId === null ? [] : [postId])));
  if (new Set(planned).size !== planned.length) return 'Zwei Schüler für denselben Posten';
  for (const { type, operatorId, operatorPresent, id, queue, beds } of buildings) {
    if (operatorId === null ? operatorPresent : citizens.workerOf(operatorId)?.postId !== id) return `Betreiber von ${type}`;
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
