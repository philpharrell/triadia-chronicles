/** Die Kasse des Reichs in einfachen Worten: was je Spielminute hereinkommt, was hinausgeht und wie lange es reicht. */
import { nextSettlement } from '../city/forecast';
import type { RealmState } from '../core/contracts';
import { citiesOf } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { MAX_RESEARCH_BUDGET } from '../data/rules';
import type { Row } from './buildingContent';
import type { CityView } from './cityView';
import { formatDuration, formatSigned } from './format';

/** Weiter voraus lohnt keine genaue Angabe. */
const LONG_SECONDS = 3600;

export const MONEY_TITLE = 'Gold je Spielminute';
export const MONEY_HINT = 'Einmal je Spielminute kommt Gold herein und geht hinaus. Neue und zufriedene Bürger bringen mehr Steuern, '
  + 'jedes neue Gebäude kostet Unterhalt. Darum ändert sich die Zahl immer wieder.';

/** Was je Spielminute übrig bleibt, samt Handel der letzten Minute und dem Gold, das die Forschung wirklich verbraucht. */
export const balanceOf = (realm: RealmState): number => nextSettlement(realm).total + realm.finance.tradeIncome;

/** Sekunden, die das Gold bei diesem Verlust je Minute reicht, unbegrenzt ohne Verlust. */
const lastsFor = (gold: number, balance: number): number => (balance < 0 ? (Math.max(0, gold) / -balance) * 60 : Infinity);

const lasting = (seconds: number): string => (seconds > LONG_SECONDS ? 'noch lange' : `noch etwa ${formatDuration(seconds)}`);

/** „noch etwa 12 min“, null solange das Gold nicht weniger wird. */
export function goldLasts(realm: RealmState): string | null {
  const balance = balanceOf(realm);
  return Math.round(balance) < 0 ? lasting(lastsFor(realm.finance.gold, balance)) : null;
}

/** Bezeichnung mit Anzahl, ohne Zahl bei null. */
const counted = (amount: number, one: string, many: string): string => (amount === 1 ? `1 ${one}` : `${amount} ${many}`);

/** Die Rechnung Zeile für Zeile. Was gerade nichts kostet und nichts bringt, fehlt, außer den drei Grundposten. */
export function moneyRows({ state, realm }: CityView): Row[] {
  const { taxes, upkeep, pay, research, seconds } = nextSettlement(realm);
  const { tradeIncome } = realm.finance;
  const cities = citiesOf(state, realm.id);
  const homes = new Set(cities.map(({ id }) => id));
  const citizens = state.citizens.filter(({ cityId }) => homes.has(cityId)).length;
  const houses = cities.flatMap(({ buildings }) => buildings)
    .filter(({ type, status, paused }) => status !== 'site' && !paused && BUILDINGS[type].upkeep > 0).length;
  const troops = state.units.filter(({ realmId }) => realmId === realm.id).length;
  const balance = Math.round(balanceOf(realm));
  const lasts = goldLasts(realm);
  return [
    { label: `Steuern von ${counted(citizens, 'Bürger', 'Bürgern')}`, value: formatSigned(taxes) },
    ...(tradeIncome === 0 ? [] : [{ label: 'Handel, letzte Minute', value: formatSigned(tradeIncome) }]),
    { label: `Unterhalt für ${counted(houses, 'Gebäude', 'Gebäude')}`, value: formatSigned(-upkeep) },
    ...(pay === 0 && troops === 0 ? [] : [{ label: `Sold für ${counted(troops, 'Einheit', 'Einheiten')}`, value: formatSigned(-pay) }]),
    { label: 'Forschung', value: formatSigned(-research) },
    { label: balance < 0 ? 'Es fehlen' : 'Übrig bleiben', value: formatSigned(balance), isSum: true },
    { label: 'Nächstes Mal in', value: formatDuration(seconds) },
    ...(lasts === null ? [] : [{ label: 'Dein Gold reicht', value: lasts }]),
  ];
}

/** Kurzfassung für den Tooltip am Gold. */
export function moneyFacts({ realm }: CityView): string[] {
  const { taxes, upkeep, pay, research, seconds } = nextSettlement(realm);
  const { tradeIncome } = realm.finance;
  const parts = [`Steuern ${formatSigned(taxes)}`, `Unterhalt ${formatSigned(-upkeep)}`];
  if (tradeIncome !== 0) parts.push(`Handel ${formatSigned(tradeIncome)}`);
  if (pay > 0) parts.push(`Sold ${formatSigned(-pay)}`);
  if (research > 0) parts.push(`Forschung ${formatSigned(-research)}`);
  const lasts = goldLasts(realm);
  const facts = [
    `Je Spielminute: ${parts.join(', ')}`,
    `Zusammen ${formatSigned(balanceOf(realm))}, das nächste Mal in ${formatDuration(seconds)}`,
  ];
  if (lasts !== null && realm.finance.gold >= 1) facts.push(`Dein Gold reicht so ${lasts}.`);
  return facts;
}

export interface BudgetReport {
  text: string;
  /** So viel Forschung, dass jede Minute noch Gold übrig bleibt. Null, wenn es nichts vorzuschlagen gibt. */
  suggestion: number | null;
}

/** Was das eingestellte Forschungsgold bedeutet, auch wenn die Forschung gerade ruht. */
/** Ab diesem Vorrat liegt Gold brach, wenn zugleich viel mehr hereinkommt, als die Forschung bekommt. */
const IDLE_GOLD = 500;

/** Höheres Budget, wenn sich Gold ungenutzt ansammelt, sonst null. */
export function raisedBudget(realm: RealmState): number | null {
  const { researchBudget, researchSpending, gold } = realm.finance;
  if (researchBudget <= 0 || gold < IDLE_GOLD || realm.research.halt === 'complete') return null;
  const half = Math.min(MAX_RESEARCH_BUDGET, Math.floor((balanceOf(realm) + researchSpending) / 2));
  return half >= researchBudget * 1.5 ? half : null;
}

export function describeBudget(realm: RealmState): BudgetReport {
  const { researchBudget, gold } = realm.finance;
  const income = balanceOf(realm) + realm.finance.researchSpending;
  const rest = income - researchBudget;
  // Es soll wirklich etwas übrig bleiben, nicht bloß nichts fehlen.
  const affordable = Math.max(0, Math.ceil(income) - 1);
  const suggestion = affordable > 0 && (researchBudget <= 0 || Math.round(rest) < 1) ? Math.min(MAX_RESEARCH_BUDGET, affordable) : raisedBudget(realm);
  if (affordable === 0) {
    const lasts = lasting(lastsFor(gold, rest));
    return {
      suggestion,
      text: researchBudget > 0
        ? `Im Moment kommt kaum Gold herein. So reicht deins ${lasts}. Mehr Bürger zahlen mehr Steuern.`
        : 'Ohne Gold ruht die Forschung. Im Moment kommt aber kaum Gold herein. Mehr Bürger zahlen mehr Steuern.',
    };
  }
  if (researchBudget <= 0) return { suggestion, text: `Ohne Gold ruht die Forschung. Bis ${affordable} bleibt noch etwas übrig.` };
  if (Math.round(rest) > 0) return { suggestion, text: `Danach bleiben dir jede Spielminute noch ${Math.round(rest)} Gold übrig.` };
  if (Math.round(rest) === 0) return { suggestion, text: `Dein Gold bleibt so gleich. Damit etwas übrig bleibt: höchstens ${affordable}.` };
  return {
    suggestion,
    text: `Dein Gold wird jede Spielminute um ${-Math.round(rest)} weniger und reicht ${lasting(lastsFor(gold, rest))}. `
      + `Damit etwas übrig bleibt: höchstens ${affordable}.`,
  };
}
