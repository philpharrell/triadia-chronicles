import { TECH_IDS, type NationId, type RealmState, type ResearchHalt, type TechId } from '../core/contracts';
import { FINANCE_CYCLE_SECONDS } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import type { CityView } from './cityView';
import { formatDuration, formatSigned } from './format';
import type { Lead } from './leads';
import { describeUnlocks } from './unlockContent';

export type TechStatus = 'known' | 'running' | 'queued' | 'available' | 'locked';

export interface TechCard {
  id: TechId;
  name: string;
  status: TechStatus;
  /** Platz in der Warteschlange ab 1, sonst null. */
  position: number | null;
  /** 0..1 */
  progress: number;
  /** Kurz, was sie bringt. */
  brings: string;
  /** Alles, was sie freischaltet, kommt erst in einer späteren Version. */
  isLater: boolean;
  facts: readonly string[];
  /** Wirkung eines Klicks. */
  hint: string;
}

/** Weiter voraus lohnt keine genaue Angabe. */
const LONG_SECONDS = 3600;

const STATUS_WORDS: Readonly<Record<TechStatus, string>> = {
  known: 'Erforscht', running: 'Wird gerade erforscht', queued: 'Eingeplant', available: 'Kannst du jetzt erforschen',
  locked: 'Braucht erst andere Technologien',
};

const nameOf = (tech: TechId): string => TECHNOLOGIES[tech].name;

/** Noch unbekannte Voraussetzungen in der Reihenfolge, in der sie erforscht werden. */
export function missingBefore({ research: { known } }: RealmState, tech: TechId): TechId[] {
  const found = new Set<TechId>();
  const visit = (id: TechId): void => {
    for (const required of TECHNOLOGIES[id].requires) {
      if (known.includes(required) || found.has(required)) continue;
      visit(required);
      found.add(required);
    }
  };
  visit(tech);
  return [...found];
}

/** Technologien, die unmittelbar auf dieser aufbauen. */
const followers = (tech: TechId): TechId[] => TECH_IDS.filter((id) => TECHNOLOGIES[id].requires.includes(tech));

/** Führt sie, auch über Umwege, zu etwas, das es im Spiel schon gibt? */
function leadsSomewhere(tech: TechId, nation: NationId): boolean {
  return followers(tech).some((id) => describeUnlocks(TECHNOLOGIES[id], nation).now.length > 0 || leadsSomewhere(id, nation));
}

export function statusOf({ research }: RealmState, tech: TechId): TechStatus {
  if (research.known.includes(tech)) return 'known';
  const place = research.queue.indexOf(tech);
  if (place === 0 && research.halt === null) return 'running';
  if (place >= 0) return 'queued';
  return TECHNOLOGIES[tech].requires.every((id) => research.known.includes(id)) ? 'available' : 'locked';
}

const pointsLeft = ({ research }: RealmState, tech: TechId): number => (
  Math.max(0, TECHNOLOGIES[tech].cost - (research.progress[tech] ?? 0))
);

/** Spielzeit in Sekunden bis zum Abschluss, samt allem, was in der Warteschlange davor steht. Null bei Stillstand. */
export function secondsUntil(realm: RealmState, tech: TechId): number | null {
  const { queue, rate } = realm.research;
  const place = queue.indexOf(tech);
  if (place < 0 || rate <= 0) return null;
  const points = queue.slice(0, place + 1).reduce((sum, id) => sum + pointsLeft(realm, id), 0);
  return (points / rate) * FINANCE_CYCLE_SECONDS;
}

export function describeTech(realm: RealmState, tech: TechId): TechCard {
  const { nation, research } = realm;
  const def = TECHNOLOGIES[tech];
  const status = statusOf(realm, tech);
  const { short, now, later } = describeUnlocks(def, nation);
  const missing = missingBefore(realm, tech);
  const place = research.queue.indexOf(tech);
  const left = Math.ceil(pointsLeft(realm, tech));
  const facts = [def.description];
  if (now.length > 0) facts.push(`Bringt: ${now.join(', ')}`);
  if (later.length > 0) {
    facts.push(`${later.join(', ')}: Das kommt erst in einer späteren Version des Spiels.`);
    if (now.length === 0) {
      facts.push(leadsSomewhere(tech, nation)
        ? `Du brauchst sie trotzdem, zum Beispiel für ${followers(tech).slice(0, 2).map(nameOf).join(' und ')}.`
        : 'Im Moment bringt sie dir noch nichts.');
    }
  }
  if (status !== 'known') {
    facts.push(left < def.cost ? `Kostet noch ${left} von ${def.cost} Gold` : `Kostet ${def.cost} Gold`);
    const seconds = secondsUntil(realm, tech);
    if (seconds !== null) facts.push(`Fertig in etwa ${formatDuration(seconds)}`);
  }
  facts.push(place > 0 ? `Eingeplant auf Platz ${place + 1}` : STATUS_WORDS[status]);
  if (missing.length > 0) facts.push(`Vorher nötig: ${missing.map(nameOf).join(', ')}`);
  const waiting = missing.filter((id) => !research.queue.includes(id)).length;
  return {
    id: tech, name: def.name, status, facts,
    position: place < 0 ? null : place + 1,
    progress: status === 'known' ? 1 : 1 - pointsLeft(realm, tech) / def.cost,
    brings: short || 'kommt später',
    isLater: now.length === 0,
    hint: status === 'known' ? '' : place >= 0 ? 'Klick: aus der Warteschlange nehmen'
      : waiting > 0 ? `Klick: einplanen, samt ${waiting} ${waiting === 1 ? 'Voraussetzung' : 'Voraussetzungen'}` : 'Klick: einplanen',
  };
}

export interface ResearchQueueEntry { id: TechId; name: string; state: string; progress: number }

export function describeResearchQueue(realm: RealmState): ResearchQueueEntry[] {
  return realm.research.queue.map((id) => {
    const seconds = secondsUntil(realm, id);
    return {
      id, name: nameOf(id), progress: 1 - pointsLeft(realm, id) / TECHNOLOGIES[id].cost,
      state: seconds === null ? `noch ${Math.ceil(pointsLeft(realm, id))} Gold` : `fertig in ${formatDuration(seconds)}`,
    };
  });
}

/** Wie es um die Forschung steht und, wenn sie ruht, was hilft. */
export interface ResearchReport { text: string; help: string; isHalted: boolean; action: { label: string; lead: Lead } | null }

/** Labor, an dem es gerade hängt, egal in welcher Stadt. */
function laboratoryReport({ state, realm }: CityView): Pick<ResearchReport, 'text' | 'help' | 'action'> {
  const labs = state.cities.filter(({ realmId }) => realmId === realm.id)
    .flatMap(({ buildings }) => buildings).filter(({ type }) => type === 'laboratory');
  const open = (id: number): ResearchReport['action'] => ({ label: 'Zum Labor', lead: { to: 'building', id } });
  const paused = labs.find((lab) => lab.paused);
  const vacant = labs.find(({ status, operatorId }) => status !== 'site' && operatorId === null);
  const [any] = labs;
  if (!any) {
    return {
      text: 'Dir fehlt ein Forschungslabor.', help: 'Baue eins. Danach braucht es noch einen Gelehrten.',
      action: { label: 'Labor bauen', lead: { to: 'build', type: 'laboratory' } },
    };
  }
  if (labs.every(({ status }) => status === 'site')) {
    return { text: 'Dein Forschungslabor ist noch im Bau.', help: 'Du kannst schon planen, was es erforschen soll.', action: open(any.id) };
  }
  if (vacant && !vacant.paused) {
    return { text: 'Im Labor arbeitet niemand.', help: 'Öffne das Labor und teile einen Gelehrten ein.', action: open(vacant.id) };
  }
  if (paused) return { text: 'Dein Labor ist pausiert.', help: 'Öffne es und drücke auf Fortsetzen.', action: open(paused.id) };
  return { text: 'Der Gelehrte ist noch nicht im Labor.', help: 'Sobald er dort ist, geht es los.', action: open(any.id) };
}

const HALTS: Readonly<Record<Exclude<ResearchHalt, 'noLaboratory' | 'noScholar'>, Pick<ResearchReport, 'text' | 'help'>>> = {
  noBudget: { text: 'Du investierst nichts in Forschung', help: 'Schiebe den Regler nach rechts, dann geht es weiter.' },
  noGold: { text: 'Dein Gold ist aufgebraucht.', help: 'Mit den nächsten Steuern geht es weiter. Ein kleineres Budget schont die Kasse.' },
  noTarget: { text: 'Es ist nichts eingeplant.', help: 'Klicke eine Technologie an, die du haben möchtest.' },
  complete: { text: 'Alles ist erforscht.', help: 'Mehr gibt es im Moment nicht zu entdecken.' },
};

export function describeResearch(view: CityView): ResearchReport {
  const { halt, queue } = view.realm.research;
  if (halt === 'noLaboratory' || halt === 'noScholar') return { ...laboratoryReport(view), isHalted: true };
  if (halt) return { ...HALTS[halt], isHalted: halt !== 'complete', action: null };
  const [current] = queue;
  const seconds = current ? secondsUntil(view.realm, current) : null;
  return {
    text: current ? `${nameOf(current)} wird erforscht` : 'Die Forschung läuft.',
    help: seconds === null ? '' : `Fertig in etwa ${formatDuration(seconds)}.`,
    isHalted: false, action: null,
  };
}

/** Was das eingestellte Budget für die Kasse bedeutet, auch wenn die Forschung gerade ruht. */
export function describeBudget({ finance }: RealmState): string {
  const { researchBudget, gold } = finance;
  const rest = Math.round(finance.taxIncome + finance.tradeIncome - finance.upkeep - researchBudget);
  if (researchBudget <= 0) return `Ohne Gold ruht die Forschung. Deine Kasse: ${formatSigned(rest)} je Abrechnung.`;
  if (rest >= 0) return `Danach bleiben dir ${formatSigned(rest)} Gold je Abrechnung.`;
  const seconds = (gold / -rest) * FINANCE_CYCLE_SECONDS;
  const lasts = seconds > LONG_SECONDS ? 'noch lange' : `noch etwa ${formatDuration(seconds)}`;
  return `Das ist mehr, als du einnimmst: ${formatSigned(rest)} je Abrechnung. Dein Gold reicht so ${lasts}.`;
}
