import type { ProfessionId, SimState, Trainee } from '../core/contracts';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { trainingOrders } from './economyContent';
import { formatPercent } from './format';
import { forBuilding } from './labels';

/** Berufe, die es im jetzigen Entwicklungsstand gibt, in Katalogreihenfolge. */
export const TRAINABLE: readonly ProfessionId[] =
  Object.values(PROFESSIONS).filter(({ phase }) => phase <= CURRENT_PHASE).map(({ id }) => id);

/** Anzahl je Beruf. Wer gerade lernt, zählt bis zum Abschluss zu seinem alten Beruf. */
export function countProfessions({ citizens }: Pick<SimState, 'citizens'>): Map<ProfessionId, number> {
  const counts = new Map<ProfessionId, number>();
  for (const { profession } of citizens) counts.set(profession, (counts.get(profession) ?? 0) + 1);
  return counts;
}

/** Wie viele Bürger je Beruf noch in die Schule geschickt werden können. */
export function availableByProfession(state: SimState): Map<ProfessionId, number> {
  const learning = trainingOrders(state);
  return countProfessions({ citizens: state.citizens.filter(({ id }) => !learning.has(id)) });
}

export interface JobOffer {
  name: string;
  price: string;
  /** So viele Bürger haben den Beruf schon. */
  count: string;
  /** Lohnt keinen Klick: zu teuer oder schon der jetzige Beruf. Die genaue Antwort gibt die Simulation. */
  dim: boolean;
  facts: readonly string[];
}

/** Berufe der Gemeinten, bei `from` genau einer. */
function traineeProfessions(state: SimState, who: Trainee): ProfessionId[] {
  if ('from' in who) return [who.from];
  return state.citizens.filter(({ id }) => who.ids.includes(id)).map(({ profession }) => profession);
}

export function describeJob(state: SimState, who: Trainee, target: ProfessionId): JobOffer {
  const { name, task, cost, trainingSeconds } = PROFESSIONS[target];
  const current = traineeProfessions(state, who);
  const learners = current.filter((profession) => profession !== target).length;
  const facts = [task];
  if (learners > 1) facts.push(`Für ${learners} Bürger zusammen ${cost * learners} Gold`);
  if (learners === 0) facts.push('Das ist schon der jetzige Beruf.');
  else if (state.finance.gold < cost) facts.push(`Dir fehlen ${Math.ceil(cost - state.finance.gold)} Gold.`);
  return {
    name,
    price: `${cost === 0 ? 'kostenlos' : `${cost} Gold`}, ${trainingSeconds} s`,
    count: String(countProfessions(state).get(target) ?? 0),
    dim: learners === 0 || state.finance.gold < cost,
    facts,
  };
}

export interface QueueEntry {
  citizenId: number;
  name: string;
  target: string;
  /** „für die Pilzfarm“, wenn danach ein Posten wartet, sonst leer. */
  post: string;
  state: string;
  /** Sitzt vorn und lernt, `state` ist dann der Fortschritt. */
  isLearning: boolean;
  /** 0..1 */
  progress: number;
}

/** Warteschlange einer Schule, vorderster zuerst. */
export function describeQueue(state: SimState, buildingId: number): QueueEntry[] {
  const queue = state.settlement.buildings.find(({ id }) => id === buildingId)?.queue ?? [];
  // Nur der vorderste Anwesende lernt, alle anderen warten oder sind noch unterwegs.
  const learner = queue.find(({ arrived }) => arrived)?.citizenId;
  const postText = (postId: number | null): string => {
    const post = state.settlement.buildings.find(({ id }) => id === postId);
    return post ? forBuilding(post) : '';
  };
  return queue.map(({ citizenId, target, arrived, progress, postId }) => ({
    citizenId,
    post: postText(postId),
    name: state.citizens.find(({ id }) => id === citizenId)?.name ?? 'Unbekannt',
    target: PROFESSIONS[target].name,
    state: !arrived ? 'unterwegs' : citizenId === learner ? formatPercent(progress) : 'wartet',
    isLearning: arrived && citizenId === learner,
    progress,
  }));
}
