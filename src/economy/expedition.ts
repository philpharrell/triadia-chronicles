/** Stadtgründung: prüft den Platz, nimmt den Einsatz und schickt Gründer und Gefolge los. */
import type { CommandResult, Facing, PlacementOptions, Refusal, SettlementState, TilePos } from '../core/contracts';
import { torusDistance } from '../core/torus';
import type { CitizenSystem } from '../citizens/CitizenSystem';
import type { Home } from '../citizens/home';
import type { Expedition } from '../citizens/jobs/travel';
import { FollowJob, FoundJob, payExpedition } from '../citizens/jobs/travel';
import { burden } from '../citizens/Posts';
import type { SharedServices } from '../citizens/services';
import type { Worker } from '../citizens/worker';
import { FOUNDING_COMPANIONS } from '../data/rules';

/** So viele Träger bleiben mindestens zu Hause, sonst käme dort keine Ware mehr an. */
export const CARRIERS_AT_HOME = 2;

const refuse = (reason: Refusal): CommandResult => ({ ok: false, reason });

function chooseCompanions({ state: { map }, nav }: SharedServices, founder: Worker, door: number): Worker[] {
  const carriers = founder.home.workers.filter(({ citizen, training }) => citizen.profession === 'carrier' && !training);
  const count = Math.max(0, Math.min(FOUNDING_COMPANIONS, carriers.length - CARRIERS_AT_HOME));
  return carriers
    .filter((worker) => burden(worker) === 0 && worker.load === 0 && nav.canReach(worker, door))
    .map((worker) => ({ worker, distance: torusDistance(map, worker.citizen, founder.citizen) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count)
    .map(({ worker }) => worker);
}

export function sendExpedition(
  shared: SharedServices, citizens: CitizenSystem, founderId: number, place: TilePos, join: (city: SettlementState) => Home,
  facing?: Facing,
): CommandResult {
  const { city, nav } = shared;
  const founder = citizens.workerOf(founderId);
  if (!founder) return refuse('notFound');
  if (founder.citizen.profession !== 'cityFounder') return refuse('notFounder');
  if (founder.training) return refuse('alreadyTraining');
  const isTravelling = founder.job instanceof FoundJob;
  const options: PlacementOptions = facing ? { founderId, facing } : { founderId };
  const check = city.checkPlacement('townHall', place.x, place.y, options);
  // Wer schon unterwegs ist, hat den Einsatz dabei. Er zählt für den neuen Platz mit.
  const [problem] = check.problems.filter((entry) => !isTravelling || (entry !== 'supplies' && entry !== 'gold'));
  if (problem) return refuse(problem);
  const door = nav.tileOf(check.door);
  if (!nav.isWithinReach(founder, door)) return refuse('unreachable');
  if (isTravelling) {
    citizens.interrupt(founder);
    const [late] = city.checkPlacement('townHall', place.x, place.y, options).problems;
    if (late) return refuse(late);
  }
  const { home } = founder;
  const trip: Expedition = {
    door,
    from: home,
    companions: chooseCompanions(shared, founder, door),
    found: (id) => {
      const settlement = city.found(check.x, check.y, id, check.facing);
      return settlement && join(settlement);
    },
    resettle: (worker, next) => citizens.resettle(worker, next),
    isOver: false,
  };
  citizens.interrupt(founder);
  payExpedition(home);
  citizens.dispatch(founder, new FoundJob(founder, trip));
  for (const companion of trip.companions) {
    citizens.interrupt(companion);
    citizens.dispatch(companion, new FollowJob(companion, trip));
  }
  return { ok: true };
}
