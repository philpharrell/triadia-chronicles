import type { BuildingState, CitizenState, ProfessionId, SimState, TechId } from '../core/contracts';
import { isLastOutside } from '../citizens/fieldWork';
import { BUILDINGS } from '../data/buildings';
import { PROFESSIONS } from '../data/professions';
import { TECHNOLOGIES } from '../data/technologies';
import { viewOfBuilding } from './cityView';
import { trainingOrders } from './economyContent';
import { TASK_LABELS, forBuilding } from './labels';
import { availableByProfession, describeQueue, TRAINABLE } from './trainingContent';
import { missingTechForJob } from './unlockContent';

export interface PostPerson { id: number; name: string; state: string }

/** Wer ein Gebäude führt und wer es nach der Schule übernimmt. */
export interface PostModel {
  profession: ProfessionId;
  holder: PostPerson | null;
  /** `progress` 0..1 der laufenden Ausbildung. */
  successor: (PostPerson & { progress: number }) | null;
  /** Erklärt einen leeren Posten. */
  hint: string;
  /** Diese Technologie fehlt noch, bevor jemand den Beruf lernen kann. */
  locked: TechId | null;
}

/** Beruf, den der Posten verlangt. Null, wenn hier niemand eingeteilt werden kann. */
export function postOf({ type, status }: BuildingState): ProfessionId | null {
  return status === 'site' ? null : BUILDINGS[type].operator;
}

function holderState(building: BuildingState, citizen: CitizenState): string {
  if (building.paused) return 'wartet auf das Ende der Pause';
  if (building.operatorPresent) return 'im Dienst';
  return citizen.task === 'order' ? 'folgt erst deinem Befehl' : 'unterwegs hierher';
}

/** Wer nach dem Abschluss dieses Gebäude übernimmt. */
function successorOf(state: SimState, buildingId: number): PostModel['successor'] {
  for (const school of viewOfBuilding(state, buildingId)?.city.buildings ?? []) {
    const order = school.queue.find(({ postId }) => postId === buildingId);
    const entry = order && describeQueue(state, school.id).find(({ citizenId }) => citizenId === order.citizenId);
    if (!entry) continue;
    const doing = entry.isLearning ? `lernt noch, ${entry.state}` : entry.state === 'wartet' ? 'wartet in der Schule' : 'unterwegs zur Schule';
    return { id: entry.citizenId, name: entry.name, state: doing, progress: entry.progress };
  }
  return null;
}

export function describePost(state: SimState, building: BuildingState): PostModel | null {
  const profession = postOf(building);
  if (!profession) return null;
  const citizen = state.citizens.find(({ id }) => id === building.operatorId);
  const { realm, city } = viewOfBuilding(state, building.id) ?? {};
  const locked = realm ? missingTechForJob(realm, profession) : null;
  const { name } = PROFESSIONS[profession];
  const isNeededOutside = realm !== undefined && city !== undefined && isLastOutside(realm, city, state.citizens, profession);
  return {
    profession,
    locked,
    holder: citizen ? { id: citizen.id, name: citizen.name, state: holderState(building, citizen) } : null,
    successor: successorOf(state, building.id),
    hint: locked ? `${name}: erst nach der Forschung ${TECHNOLOGIES[locked].name}. Danach lernt jemand den Beruf in der Schule.`
      : isNeededOutside ? `Dein einziger ${name} wird draußen gebraucht. Bilde hier noch einen aus.`
      : state.options.autoOperators ? `Wer frei und ${name} ist, übernimmt von selbst. Du kannst auch jemanden auswählen.`
        : 'Hier arbeitet niemand, bis du jemanden zuweist.',
  };
}

export interface Candidate {
  id: number;
  name: string;
  doing: string;
  /** Führt schon ein anderes Gebäude, das dann leer steht. */
  isPosted: boolean;
}

/** Die Mine nimmt dem Dorf sonst unbemerkt den einzigen, der Baumaterial holt. */
const LAST_MASON = 'ist frei, aber danach bricht niemand mehr Stein';

/** Alle anderen mit dem passenden Beruf und alle, die ihn gerade lernen. Wer frei ist, steht vorn. */
export function describeCandidates(state: SimState, building: BuildingState): Candidate[] {
  const profession = postOf(building);
  const { citizens = [], city } = viewOfBuilding(state, building.id) ?? {};
  const orders = trainingOrders(state);
  const ranked: (Candidate & { rank: number })[] = [];
  const free = citizens.filter(({ id, profession: current }) => current === profession && !city?.buildings.some(({ operatorId }) => operatorId === id));
  const isLastMason = profession === 'stonemason' && free.length === 1;
  for (const { id, name, profession: current, task } of citizens) {
    if (id === building.operatorId) continue;
    const order = orders.get(id);
    if (order) {
      if (order.target === profession && order.postId !== building.id) ranked.push({ id, name, doing: 'lernt den Beruf noch', isPosted: false, rank: 1 });
      continue;
    }
    if (current !== profession) continue;
    const post = city?.buildings.find(({ operatorId }) => operatorId === id);
    if (post) ranked.push({ id, name, doing: `arbeitet ${forBuilding(post)} und fehlt dann dort`, isPosted: true, rank: 2 });
    else ranked.push({ id, name, doing: isLastMason ? LAST_MASON : task === 'free' ? 'ist frei' : `ist frei, ${TASK_LABELS[task]}`, isPosted: false, rank: 0 });
  }
  return ranked.sort((a, b) => a.rank - b.rank).map(({ id, name, doing, isPosted }) => ({ id, name, doing, isPosted }));
}

export interface TrainingOffer {
  /** Berufe, aus denen jemand wechseln kann, mit Anzahl. */
  sources: { profession: ProfessionId; name: string; count: number }[];
  /** Preis, Dauer und was bis dahin geschieht. */
  terms: string;
  /** Es fehlt Gold. */
  short: boolean;
}

export function describeTrainingOffer(state: SimState, building: BuildingState): TrainingOffer | null {
  const profession = postOf(building);
  const view = viewOfBuilding(state, building.id);
  if (!profession || !view) return null;
  const { cost, trainingSeconds, name } = PROFESSIONS[profession];
  const available = availableByProfession(view);
  const tech = missingTechForJob(view.realm, profession);
  if (tech) {
    return { sources: [], terms: `Für den Beruf ${name} musst du erst ${TECHNOLOGIES[tech].name} erforschen.`, short: true };
  }
  const holder = state.citizens.find(({ id }) => id === building.operatorId);
  const missing = Math.ceil(cost - view.realm.finance.gold);
  const terms = `Kostet ${cost} Gold und dauert ${trainingSeconds} s in der Schule.`;
  return {
    sources: TRAINABLE.filter((id) => id !== profession)
      .map((id) => ({ profession: id, name: PROFESSIONS[id].name, count: available.get(id) ?? 0 }))
      .filter(({ count }) => count > 0),
    terms: missing > 0 ? `${terms} Dir fehlen ${missing} Gold.` : holder ? `${terms} Bis dahin arbeitet ${holder.name} weiter.` : terms,
    short: missing > 0,
  };
}
