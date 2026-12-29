import type { ProfessionId, SimState, TechId, Trainee } from '../core/contracts';
import { buildingById } from '../core/realm';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { TECHNOLOGIES } from '../data/technologies';
import type { CityView } from './cityView';
import { trainingOrders } from './economyContent';
import { formatPercent, formatSpan } from './format';
import { asObject, forBuilding } from './labels';
import { missingTechForJob } from './unlockContent';

/** Berufe, die es im jetzigen Entwicklungsstand gibt, in Katalogreihenfolge. */
export const TRAINABLE: readonly ProfessionId[] =
  Object.values(PROFESSIONS).filter(({ phase }) => phase <= CURRENT_PHASE).map(({ id }) => id);

/** Anzahl je Beruf. Wer gerade lernt, zählt bis zum Abschluss zu seinem alten Beruf. */
export function countProfessions({ citizens }: Pick<CityView, 'citizens'>): Map<ProfessionId, number> {
  const counts = new Map<ProfessionId, number>();
  for (const { profession } of citizens) counts.set(profession, (counts.get(profession) ?? 0) + 1);
  return counts;
}

/** Wie viele Bürger der Stadt je Beruf noch in die Schule geschickt werden können. */
export function availableByProfession({ state, citizens }: CityView): Map<ProfessionId, number> {
  const learning = trainingOrders(state);
  return countProfessions({ citizens: citizens.filter(({ id }) => !learning.has(id)) });
}

export interface JobOffer {
  name: string;
  price: string;
  /** So viele Bürger haben den Beruf schon. */
  count: string;
  /** Geht gerade nicht: nicht erforscht, zu teuer oder schon der jetzige Beruf. Die genaue Antwort gibt die Simulation. */
  dim: boolean;
  /** Diese Technologie fehlt noch, der Klick führt dorthin. */
  locked: TechId | null;
  facts: readonly string[];
}

/** Berufe der Gemeinten, bei `from` genau einer. */
function traineeProfessions({ citizens }: CityView, who: Trainee): ProfessionId[] {
  if ('from' in who) return [who.from];
  return citizens.filter(({ id }) => who.ids.includes(id)).map(({ profession }) => profession);
}

export function describeJob(view: CityView, who: Trainee, target: ProfessionId): JobOffer {
  const { name, task, cost, trainingSeconds } = PROFESSIONS[target];
  const { gold } = view.realm.finance;
  const locked = missingTechForJob(view.realm, target);
  const current = traineeProfessions(view, who);
  const learners = current.filter((profession) => profession !== target).length;
  const facts = [task];
  if (learners > 1) facts.push(`Für ${learners} Bürger zusammen ${cost * learners} Gold`);
  if (locked) facts.push(`Dafür musst du erst ${TECHNOLOGIES[locked].name} erforschen.`);
  else if (learners === 0) facts.push('Das ist schon der jetzige Beruf.');
  else if (gold < cost) facts.push(`Dir fehlen ${Math.ceil(cost - gold)} Gold.`);
  return {
    name,
    price: locked ? `erst nach der Forschung ${TECHNOLOGIES[locked].name}` : `${cost === 0 ? 'kostenlos' : `${cost} Gold`}, ${formatSpan(trainingSeconds)}`,
    count: String(countProfessions(view).get(target) ?? 0),
    dim: locked !== null || learners === 0 || gold < cost,
    locked,
    facts,
  };
}

/** Was ein Bürger gerade lernt. */
export interface TrainingView {
  /** Beruf nach dem Abschluss. */
  target: string;
  /** „wird Gelehrter“ */
  becomes: string;
  /** Aufgabe im neuen Beruf. */
  duty: string;
  /** Beschriftung des Balkens: „Ausbildung zum Gelehrten“. */
  label: string;
  /** „noch etwa 40 s“, „unterwegs zur Schule“ oder „wartet auf einen Platz“. */
  state: string;
  progress: number;
  postId: number | null;
}

/** Null für alle, die nicht zur Schule gehen. */
export function describeTraining(state: SimState, citizenId: number): TrainingView | null {
  const order = trainingOrders(state).get(citizenId);
  if (!order) return null;
  const { target, progress, arrived, postId } = order;
  const { name, task, trainingSeconds } = PROFESSIONS[target];
  const school = state.cities.flatMap(({ buildings }) => buildings).find(({ queue }) => queue.includes(order));
  const isLearning = arrived && school?.queue.find((entry) => entry.arrived) === order;
  return {
    target: name, becomes: `wird ${name}`, duty: `Danach: ${task}`, label: `Ausbildung zum ${asObject(target)}`, progress, postId,
    state: isLearning ? `noch etwa ${formatSpan(trainingSeconds * (1 - progress))}` : arrived ? 'wartet auf einen Platz' : 'unterwegs zur Schule',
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
  const queue = buildingById(state, buildingId)?.queue ?? [];
  // Nur der vorderste Anwesende lernt, alle anderen warten oder sind noch unterwegs.
  const learner = queue.find(({ arrived }) => arrived)?.citizenId;
  const postText = (postId: number | null): string => {
    const post = buildingById(state, postId);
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
