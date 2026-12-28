/** Jagd: anschleichen, zwei Würfe aus der Entfernung, der dritte Schlag aus der Nähe. */
import type { AnimalKind, AnimalState, BuildingState, CitizenTask } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import { isProtected, PROTECTION_RADIUS } from '../../economy/protection';
import { NATIONS } from '../../data/nations';
import { MEAT } from '../../data/rules';
import { HITS_TO_KILL } from '../../economy/wildlife/species';
import { ClaimKind } from '../claims';
import { lookAt } from '../movement';
import type { Services } from '../services';
import { workRate } from '../services';
import { buildingCenter, isOpen } from '../town';
import type { Job, JobResult, Worker } from '../worker';
import { findFoe, THROW_RANGE } from './defend';
import { Haul } from './haul';

export { THROW_RANGE };
/** Der letzte Schlag eines verletzten Tiers gelingt nur aus der Nähe. */
export const CLOSE_RANGE = 1.4;
export const AIM_SECONDS = 1;
/** Wer schon zielt, trifft auch noch ein Tier, das ein Stück weiterläuft. */
export const AIM_TOLERANCE = 1.2;
/** So lange nach Beginn oder dem letzten Treffer gibt der Jäger das Tier auf und meidet es eine Weile. */
export const HUNT_TIMEOUT_SECONDS = 60;
export const AVOID_SECONDS = 60;
/** Von sich aus jagt niemand die letzten Tiere einer Art. */
export const SPARED_PER_KIND = 2;
/**
 * Nach dem Erlegen ruht der Jäger, bis seit dem Aufbruch je Nahrung so viel Zeit vergangen ist. Das hält den Ertrag
 * auf jeder Karte ähnlich, und er bewacht so lange die Plantage. Bei Hunger jagt er ohne Pause.
 */
export const SECONDS_PER_MEAT = 30;
/** So viele Kacheln Umweg ist eine Nahrung mehr je Tier wert. */
export const MEAT_BONUS = 5;
/** So viele Kacheln Umweg ist ein Tier in der Nähe einer Plantage wert. */
export const PLANTATION_BONUS = 20;

const REPATH_SECONDS = 0.8;

/** Der Volksbonus verlängert den Wurf. Der letzte Schlag bleibt nah, sonst sähe er falsch aus. */
export const strikeRange = (hits: number, ranged = 1): number => (hits >= HITS_TO_KILL - 1 ? CLOSE_RANGE : THROW_RANGE * ranged);

class HuntJob implements Job {
  readonly rank = 'work';
  private spot = -1;
  private repath = 0;
  private aim = 0;
  private age = 0;
  private hauling = false;
  private readonly haul: Haul;
  private readonly startedAt: number;

  constructor(private readonly services: Services, private readonly worker: Worker, private readonly animal: AnimalState) {
    this.haul = new Haul(services, worker);
    this.startedAt = services.state.clock.seconds;
  }

  /** Mehr Schaden heißt bei der Jagd: Treffer folgen schneller aufeinander. */
  private get ranged(): number { return NATIONS[this.worker.citizen.nation].bonus.ranged; }

  get task(): CitizenTask { return this.hauling ? 'haul' : 'hunt'; }

  tick(dt: number): JobResult {
    if (this.hauling) return this.haul.tick(dt);
    const { services, worker, animal } = this;
    if (!services.wildlife.has(animal)) return 'failed';
    // Feinde im Stadtgebiet gehen vor. Wer schon Fleisch trägt, bringt es erst weg.
    if (findFoe(services, worker)) return 'done';
    this.age += dt;
    if (this.age > HUNT_TIMEOUT_SECONDS) return this.giveUp();
    const range = strikeRange(animal.hits, this.ranged) + (this.aim > 0 ? AIM_TOLERANCE : 0);
    if (torusDistance(services.state.map, worker.citizen, animal) <= range) return this.strike(dt);
    this.aim = 0;
    return this.approach(dt);
  }

  private strike(dt: number): JobResult {
    const { services, worker, animal } = this;
    services.nav.halt(worker);
    this.spot = -1;
    lookAt(services.state, worker.citizen, animal);
    worker.working = true;
    this.aim += dt * workRate(services) * this.ranged;
    if (this.aim < AIM_SECONDS) return 'busy';
    this.aim = 0;
    this.age = 0;
    if (!services.wildlife.strike(animal, worker.citizen)) return 'busy';
    worker.load = MEAT[animal.kind];
    worker.citizen.carrying = 'food';
    worker.restUntil = this.startedAt + worker.load * SECONDS_PER_MEAT;
    this.hauling = true;
    return 'busy';
  }

  private approach(dt: number): JobResult {
    const { services, worker, animal } = this;
    this.repath -= dt;
    if (this.spot === -1 || this.repath <= 0) {
      this.spot = services.nav.tileOf(animal);
      this.repath = REPATH_SECONDS;
    }
    const walk = services.nav.walkTo(worker, this.spot, dt);
    if (walk === 'unreachable') return this.giveUp();
    if (walk === 'arrived') this.spot = -1;
    return 'busy';
  }

  private giveUp(): JobResult {
    this.worker.avoid = { animalId: this.animal.id, until: this.services.state.clock.seconds + AVOID_SECONDS };
    return 'failed';
  }
}

export function huntAnimal(services: Services, worker: Worker, animal: AnimalState): Job | null {
  const meat = MEAT[animal.kind];
  if (services.storage.free('food') < meat) {
    services.storage.reportFull('food', services.town.hall?.door ?? null);
    return null;
  }
  const owner = worker.citizen.id;
  services.claims.add(owner, ClaimKind.Animal, animal.id);
  services.claims.add(owner, ClaimKind.StockIn, services.storage.claimId('food'), meat);
  return new HuntJob(services, worker, animal);
}

/** Nächstes Tier, bevorzugt in der Nähe einer Plantage und bereits verletzte. */
export function findPrey(services: Services, worker: Worker): Job | null {
  const { state: { map, animals, clock }, settlement: { population }, claims, nav, storage } = services;
  if (population.hunger === 'none' && clock.seconds < worker.restUntil) return null;
  const plantations = services.town.buildings.filter((b) => b.type === 'plantation');
  const room = storage.free('food');
  const count: Record<AnimalKind, number> = { deer: 0, boar: 0, rabbit: 0 };
  for (const { id, kind } of animals) if (claims.total(ClaimKind.Animal, id) === 0) count[kind] += 1;
  let best: AnimalState | null = null;
  let bestScore = Infinity;
  for (const animal of animals) {
    if (count[animal.kind] <= SPARED_PER_KIND || MEAT[animal.kind] > room || claims.total(ClaimKind.Animal, animal.id) > 0) continue;
    if (worker.avoid?.animalId === animal.id && clock.seconds < worker.avoid.until) continue;
    if (!nav.canReach(worker, nav.tileOf(animal))) continue;
    const nearPlantation = plantations.some((p) => torusDistance(map, buildingCenter(p), animal) <= PROTECTION_RADIUS + 3);
    const score = torusDistance(map, worker.citizen, animal) - (nearPlantation ? PLANTATION_BONUS : 0) - animal.hits * 4
      - MEAT[animal.kind] * MEAT_BONUS;
    if (score >= bestScore) continue;
    best = animal;
    bestScore = score;
  }
  if (!best && room < 1) storage.reportFull('food', services.town.hall?.door ?? null);
  return best && huntAnimal(services, worker, best);
}

/** Freie Jäger warten bei einer Plantage, zuerst bei einer noch ungeschützten. */
export function plantationToGuard({ town, state }: Services, worker: Worker): BuildingState | null {
  const plantations = town.buildings.filter((b) => b.type === 'plantation' && isOpen(b));
  const near = plantations.find((b) => torusDistance(state.map, buildingCenter(b), worker.citizen) <= PROTECTION_RADIUS);
  return plantations.find((b) => !isProtected(state, b, worker.citizen.id)) ?? near ?? plantations[0] ?? null;
}
