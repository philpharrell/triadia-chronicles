import type {
  BuildingState, CommandResult, RealmState, ResearchHalt, SimContext, SimEvent, TechId, TechService,
} from '../core/contracts';
import { citiesOf, playerRealm } from '../core/realm';
import { NATIONS } from '../data/nations';
import { FINANCE_CYCLE_SECONDS, MAX_RESEARCH_BUDGET } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import { dequeue, enqueue, TECH_COUNT } from './queue';

/** Bonuspunkte je weiterem arbeitenden Labor, höchstens so viele Labore zählen. */
export const EXTRA_LAB_BONUS = 0.15;
export const MAX_EXTRA_LABS = 3;
export const LIBRARY_BONUS = 0.25;
/** Hinweise auf brachliegende Forschung sind ein Rat, kein Alarm. */
const REMIND_SECONDS = 150;
/** Kurze Umschaltmomente, etwa zwischen zwei Zielen, sind keine Meldung wert. */
const GRACE_SECONDS = 5;
/** Gleicht Rundungsfehler beim Aufsummieren kleiner Schritte aus. */
const EPSILON = 1e-6;

const OK: CommandResult = { ok: true };

/** Punkte je Goldstück. */
export function researchFactor(labs: number, libraries: number): number {
  return 1 + Math.min(MAX_EXTRA_LABS, Math.max(0, labs - 1)) * EXTRA_LAB_BONUS + (libraries > 0 ? LIBRARY_BONUS : 0);
}

interface Survey { halt: ResearchHalt | null; factor: number; lab: BuildingState | null }

const REMINDERS: Partial<Record<ResearchHalt, 'noResearchBudget' | 'noResearchTarget' | 'goldGone'>> = {
  noBudget: 'noResearchBudget', noTarget: 'noResearchTarget', noGold: 'goldGone',
};

class Research implements TechService {
  /** Seit wann der jetzige Stillstand dauert und wann er zuletzt gemeldet wurde, nur für das Reich des Spielers. */
  private stall: { halt: ResearchHalt | null; since: number } = { halt: null, since: 0 };
  private readonly reminded = new Map<ResearchHalt, number>();

  constructor(private readonly context: SimContext) {
    for (const realm of context.state.realms) this.refresh(realm);
  }

  research(realmId: number, tech: TechId, first = false): CommandResult {
    const realm = this.find(realmId);
    if (!realm) return { ok: false, reason: 'notFound' };
    if (!Object.hasOwn(TECHNOLOGIES, tech)) return { ok: false, reason: 'unknownTech' };
    if (realm.research.known.includes(tech)) return { ok: false, reason: 'alreadyKnown' };
    enqueue(realm.research, tech, first);
    this.refresh(realm);
    return OK;
  }

  cancelResearch(realmId: number, tech: TechId): CommandResult {
    const realm = this.find(realmId);
    if (!realm?.research.queue.includes(tech)) return { ok: false, reason: 'notFound' };
    dequeue(realm.research, tech);
    this.refresh(realm);
    return OK;
  }

  setResearchBudget(realmId: number, gold: number): void {
    const realm = this.find(realmId);
    if (!realm || !Number.isFinite(gold)) return;
    realm.finance.researchBudget = Math.round(Math.max(0, Math.min(MAX_RESEARCH_BUDGET, gold)));
    this.refresh(realm);
  }

  tick(dt: number): void {
    for (const realm of this.context.state.realms) {
      const survey = this.refresh(realm);
      if (survey.halt === null) this.advance(realm, survey, dt);
    }
    this.remind();
  }

  private find(realmId: number): RealmState | null {
    return this.context.state.realms.find(({ id }) => id === realmId) ?? null;
  }

  private survey({ id, nation, finance, research }: RealmState): Survey {
    const buildings = citiesOf(this.context.state, id).flatMap((city) => city.buildings);
    const labs = buildings.filter((b) => b.type === 'laboratory' && b.construction >= 1 && !b.paused);
    const working = labs.filter((b) => b.status === 'active');
    const libraries = buildings.filter((b) => b.type === 'library' && b.status === 'active').length;
    const halt = ((): ResearchHalt | null => {
      if (research.known.length >= TECH_COUNT) return 'complete';
      if (labs.length === 0) return 'noLaboratory';
      if (working.length === 0) return 'noScholar';
      if (research.queue.length === 0) return 'noTarget';
      if (finance.researchBudget <= 0) return 'noBudget';
      return finance.gold < EPSILON ? 'noGold' : null;
    })();
    return { halt, factor: researchFactor(working.length, libraries) * NATIONS[nation].bonus.research, lab: working[0] ?? null };
  }

  /** Bringt Anzeige und Stillstand auf den aktuellen Stand, auch bei angehaltenem Spiel. */
  private refresh(realm: RealmState): Survey {
    const survey = this.survey(realm);
    const { finance, research } = realm;
    research.halt = survey.halt;
    finance.researchSpending = survey.halt === null ? finance.researchBudget : 0;
    research.rate = finance.researchSpending * survey.factor;
    return survey;
  }

  /** Gibt höchstens so viel aus, wie bis zum Ende der Warteschlange noch gebraucht wird. */
  private advance(realm: RealmState, { factor, lab }: Survey, dt: number): void {
    const { finance, research: { known, queue, progress } } = realm;
    let gold = Math.min(finance.gold, (finance.researchBudget * dt) / FINANCE_CYCLE_SECONDS);
    finance.gold -= gold;
    while (gold > 0) {
      const [tech] = queue;
      if (!tech) break;
      const { cost } = TECHNOLOGIES[tech];
      const points = (progress[tech] ?? 0) + gold * factor;
      if (points < cost - EPSILON) {
        progress[tech] = points;
        return;
      }
      gold = Math.max(0, points - cost) / factor;
      delete progress[tech];
      queue.shift();
      known.push(tech);
      this.announce(realm, { kind: 'researchFinished', tech, at: lab?.door ?? null });
    }
    finance.gold += gold;
    this.refresh(realm);
  }

  private remind(): void {
    const { state } = this.context;
    const realm = playerRealm(state);
    const { halt } = realm.research;
    const { seconds } = state.clock;
    if (halt !== this.stall.halt) this.stall = { halt, since: seconds };
    const kind = halt === null ? undefined : REMINDERS[halt];
    if (halt === null || !kind || seconds - this.stall.since < GRACE_SECONDS) return;
    const last = this.reminded.get(halt);
    if (last !== undefined && seconds - last < REMIND_SECONDS) return;
    this.reminded.set(halt, seconds);
    this.context.emit({ kind, at: null });
  }

  private announce(realm: RealmState, event: SimEvent): void {
    if (realm === playerRealm(this.context.state)) this.context.emit(event);
  }
}

export function createTech(context: SimContext): TechService {
  return new Research(context);
}
