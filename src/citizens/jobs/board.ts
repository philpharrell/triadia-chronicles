/** Wer macht was? Reihenfolge der Arbeiten je Beruf und Spielerbefehle mit passender Arbeit. */
import type { BuildingState, GoodId, PointTarget, ProfessionId, ResourceNode } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import { BUILDINGS } from '../../data/buildings';
import { setClearing } from '../../economy/clearing';
import { ClaimKind } from '../claims';
import type { Order } from '../orders';
import { NODE_REACH } from '../orders';
import type { Services } from '../services';
import { isSite } from '../town';
import type { Job, Worker } from '../worker';
import { isWounded } from '../worker';
import { tileCenter } from '../movement';
import { AttendSchool } from './attendSchool';
import { buildAt, findSite } from './build';
import { attack, defendCity, isMilitia } from './defend';
import { findDelivery } from './deliver';
import { clearRubble, findMarked, findNode, findRubble, gatherNode } from './gather';
import { findHarvest } from './harvest';
import { Haul, UnloadFirst } from './haul';
import { findPrey, huntAnimal } from './hunt';
import { MoveOrder, Wait } from './idle';
import { findDuty } from './duty';
import { ChaseJob, patrol } from './police';
import { RecoverJob } from './recover';
import { findUnknown } from './scout';

type Finder = (services: Services, worker: Worker) => Job | null;

const findGood = (good: GoodId): Finder => (services, worker) => findNode(services, worker, good, worker.citizen);

const findChosen = (good: GoodId): Finder => (services, worker) => findMarked(services, worker, good);

/** Arbeiten je Beruf, die wichtigste zuerst. Ein eigener Posten geht immer vor. */
const DUTIES: Partial<Record<ProfessionId, readonly Finder[]>> = {
  carrier: [findDelivery, findHarvest, findRubble, findGood('food')],
  builder: [findSite],
  woodcutter: [findChosen('wood'), findGood('wood')],
  stonemason: [findChosen('stone'), findRubble, findGood('stone')],
  hunter: [defendCity, findPrey],
  scout: [findUnknown],
  policeman: [patrol],
};

const GATHERED_BY: Partial<Record<ProfessionId, GoodId>> = { woodcutter: 'wood', stonemason: 'stone' };

export const operatorOf = (building: BuildingState): ProfessionId | null => BUILDINGS[building.type].operator;

export class JobBoard {
  constructor(private readonly services: Services) {}

  /** Nächste Aufgabe: Verwundete erholen sich, sonst zuerst Ware wegbringen, dann Schule, dann Arbeit, sonst warten. */
  next(worker: Worker): Job {
    if (isWounded(worker, this.services.state)) return new RecoverJob(this.services, worker);
    if (worker.load > 0) return new Haul(this.services, worker);
    if (worker.training) return new AttendSchool(this.services, worker, worker.training);
    return this.work(worker) ?? new Wait(this.services, worker);
  }

  work(worker: Worker): Job | null {
    const duty = findDuty(this.services, worker);
    if (duty) return duty;
    for (const find of DUTIES[worker.citizen.profession] ?? []) {
      const job = find(this.services, worker);
      if (job) return job;
    }
    return null;
  }

  /** Aufgabe nach einem Spielerbefehl. Ohne passende Arbeit geht der Bürger nur hin. */
  ordered(worker: Worker, target: PointTarget, order: Order): Job {
    const work = this.matchingWork(worker, target, order.tile);
    if (work) return worker.load > 0 ? new UnloadFirst(this.services, worker, work) : work;
    const building = target.kind === 'building' ? this.services.town.find(target.id) : null;
    return new MoveOrder(this.services, worker, order.tile, order.face, building);
  }

  private matchingWork(worker: Worker, target: PointTarget, tile: number): Job | null {
    const { services } = this;
    const { state, town } = services;
    const { profession } = worker.citizen;
    switch (target.kind) {
      case 'node': {
        const node = state.map.nodes.get(target.id);
        if (!node || GATHERED_BY[profession] !== node.good) return null;
        // Bäume wachsen nach, deshalb fällt er genau diesen ganz. Vom Felsen holt er, was ins Lager passt.
        if (node.good === 'wood') setClearing(services, services.realm.id, [node.id], true);
        return this.gather(worker, node, tile);
      }
      case 'rubble': {
        const rubble = state.rubble.find((entry) => entry.id === target.id);
        if (!rubble || profession !== 'stonemason') return null;
        return clearRubble(services, worker, rubble, services.nav.tileOf(rubble)) ?? findRubble(services, worker);
      }
      case 'animal': {
        const animal = state.animals.find((entry) => entry.id === target.id);
        return animal && profession === 'hunter' ? huntAnimal(services, worker, animal) : null;
      }
      case 'criminal': {
        const criminal = state.criminals.find((entry) => entry.id === target.id);
        return criminal && profession === 'policeman' ? new ChaseJob(services, worker, criminal) : null;
      }
      case 'unit': {
        const unit = state.units.find((entry) => entry.id === target.id);
        return unit && isMilitia(services, worker) ? attack(services, worker, unit) : null;
      }
      case 'building': {
        const building = town.find(target.id);
        if (!building) return null;
        if (isSite(building)) return profession === 'builder' ? buildAt(services, worker, building) : null;
        // Wer übernimmt, steht schon fest. Alle anderen gehen nur hin.
        return worker.postId === building.id ? findDuty(services, worker) : null;
      }
      default:
        return null;
    }
  }

  /** Am gewünschten Rohstoff, wenn dort noch Platz und Vorrat ist, sonst am nächsten gleicher Art. */
  private gather(worker: Worker, node: ResourceNode, tile: number): Job | null {
    const { services } = this;
    const { map } = services.state;
    const own = tileCenter(services.state, services.nav.tileOf(node));
    const isBeside = torusDistance(map, own, tileCenter(services.state, tile)) <= NODE_REACH
      && services.claims.isFree(ClaimKind.Tile, tile, worker.citizen.id);
    return (isBeside ? gatherNode(services, worker, node, tile) : null) ?? findNode(services, worker, node.good, node);
  }
}
