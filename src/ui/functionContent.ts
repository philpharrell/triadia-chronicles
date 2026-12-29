/** Wofür ein Gebäude da ist: der Bereich, den es öffnet, und wie es dort gerade steht. */
import { BANK_BONUS } from '../city/finance';
import { nextSettlement } from '../city/forecast';
import type { BuildingId, BuildingState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { RECIPES } from '../economy/production';
import { populationRows, type Row } from './buildingContent';
import type { CityView } from './cityView';
import { describeEmbassy, describeNeighbours, hasOpenOffer } from './diplomacyContent';
import { amountOf, goodIcon, type StoredGood } from './economyContent';
import { formatPercent, formatSigned } from './format';
import type { HudAction } from './hotkeys';
import type { IconName } from './icons';
import { STANCE_LABELS } from './labels';
import type { Lead } from './leads';
import { describeCauses, describeCrime, describeMood } from './moodContent';
import { balanceOf } from './moneyContent';
import { describeResearch } from './techContent';

/** Knopf, der vom Gebäude zu seiner Aufgabe führt. `action` ist die Taste, die dasselbe tut. */
export interface FunctionLink { label: string; icon: IconName; action: HudAction | null; lead: Lead; fact: string }

/** Kurzer Stand der Dinge neben dem Betreiber. */
export interface FunctionStatus { title: string; rows: readonly Row[]; hint: string }

const RESEARCH: FunctionLink = { label: 'Forschung öffnen', icon: 'flask', action: 'research', lead: { to: 'research' }, fact: 'Hier wählst du, was als Nächstes erforscht wird.' };
const MOOD: FunctionLink = { label: 'Stimmung ansehen', icon: 'mood', action: 'overview', lead: { to: 'overview' }, fact: 'Was deine Bürger freut, was sie stört und was sie sich wünschen.' };
const OVERVIEW: FunctionLink = { ...MOOD, label: 'Stadtübersicht', fact: 'Bürger, Stimmung, Wünsche und Gold auf einen Blick.' };
const TROOPS: FunctionLink = { label: 'Truppen auswählen', icon: 'units', action: 'allUnits', lead: { to: 'troops' }, fact: 'Wählt alle deine Einheiten. Ein Rechtsklick schickt sie los.' };

const LINKS: Partial<Record<BuildingId, FunctionLink>> = {
  laboratory: RESEARCH, library: RESEARCH,
  embassy: { label: 'Verhandeln', icon: 'neighbours', action: 'neighbours', lead: { to: 'neighbours' }, fact: 'Hier bietest du Waffenstillstand oder Frieden an.' },
  market: { label: 'Nachbarn ansehen', icon: 'neighbours', action: 'neighbours', lead: { to: 'neighbours' }, fact: 'Im Krieg handelt niemand mit dir, im Frieden sind die Preise besser.' },
  tavern: MOOD, newsstand: MOOD, temple: MOOD, theater: MOOD,
  townHall: OVERVIEW, smallHouse: OVERVIEW, largeHouse: OVERVIEW,
  police: { ...OVERVIEW, label: 'Kriminalität ansehen', fact: 'In der Stadtübersicht steht, wie sicher deine Stadt ist.' },
  bank: { ...OVERVIEW, label: 'Einnahmen ansehen', fact: 'In der Stadtübersicht steht, was hereinkommt und hinausgeht.' },
  barracks: TROOPS, beastFarm: TROOPS, mageTower: TROOPS,
};

/** Was das Gebäude herstellt. */
const PRODUCTS: Partial<Record<BuildingId, StoredGood>> = {
  plantation: 'special', luxuryFactory: 'luxury', mine: 'iron', weaponsmith: 'weapons',
};

/** Null auf der Baustelle und wo das Menü selbst schon alles zeigt. */
export function functionLink(view: CityView, { type, status }: Pick<BuildingState, 'type' | 'status'>): FunctionLink | null {
  if (status === 'site') return null;
  const good = PRODUCTS[type];
  if (good) {
    const name = NATIONS[view.city.nation].goods[good];
    return {
      label: `${name}: Vorrat ansehen`, icon: goodIcon(good, view.city.nation), action: null, lead: { to: 'resource', id: good },
      fact: 'Woher es kommt, wofür du es brauchst und was gerade fehlt.',
    };
  }
  const link = LINKS[type];
  const hasTroops = view.state.units.some(({ realmId }) => realmId === view.realm.id);
  return !link || (link === TROOPS && !hasTroops) ? null : link;
}

function moodStatus(view: CityView, type: BuildingId): FunctionStatus {
  const { word, effect } = describeMood(view);
  const name = BUILDINGS[type].names[view.city.nation];
  const share = describeCauses(view).find((cause) => cause.name === name)?.points ?? 0;
  return {
    title: 'Stimmung', hint: effect,
    rows: [{ label: 'Motivation', value: `${word}, ${Math.round(view.city.morale.motivation)} %` }, { label: 'Beitrag von hier', value: share === 0 ? 'keiner' : formatSigned(share) }],
  };
}

function researchStatus(view: CityView, type: 'laboratory' | 'library'): FunctionStatus {
  const { text, help: advice } = describeResearch(view);
  const { queue, halt } = view.realm.research;
  // Im Menü des Labors steht der fehlende Gelehrte schon daneben.
  const help = type === 'laboratory' && halt === 'noScholar' ? '' : advice;
  return {
    title: 'Forschung', hint: `${text.replace(/[.]?$/, '.')} ${help}`.trim(),
    rows: [
      { label: 'Gold dafür', value: `${view.realm.finance.researchBudget} je Minute` },
      { label: 'Eingeplant', value: queue.length === 0 ? 'nichts' : `${queue.length} ${queue.length === 1 ? 'Technologie' : 'Technologien'}` },
    ],
  };
}

function goodsStatus({ city }: CityView, type: 'mine' | 'weaponsmith' | 'luxuryFactory'): FunctionStatus {
  const { from, to } = RECIPES[type];
  const { goods } = NATIONS[city.nation];
  const row = (good: StoredGood): Row => ({ label: goods[good], value: `${amountOf({ city }, good)} von ${city.storage.capacityPerGood}` });
  return { title: 'Im Lager', rows: [row(from), row(to)], hint: `Verwandelt ${goods[from]} in ${goods[to]}, immer eins zu eins.` };
}

/** Null bei Gebäuden, deren Menü den Stand schon ausführlich zeigt. */
export function functionStatus(view: CityView, { type, status }: Pick<BuildingState, 'type' | 'status'>): FunctionStatus | null {
  if (status === 'site') return null;
  switch (type) {
    case 'laboratory': case 'library': return researchStatus(view, type);
    case 'tavern': case 'newsstand': case 'temple': case 'theater': return moodStatus(view, type);
    case 'mine': case 'weaponsmith': case 'luxuryFactory': return goodsStatus(view, type);
    case 'embassy': return {
      title: 'Nachbarvölker',
      rows: describeNeighbours(view.state).map(({ name, stance, defeated }) => ({ label: name, value: defeated ? 'besiegt' : STANCE_LABELS[stance] })),
      hint: hasOpenOffer(view.state) ? 'Ein Angebot wartet auf deine Antwort.' : describeEmbassy(view).text,
    };
    case 'police': {
      const { value, text } = describeCrime(view);
      return { title: 'Sicherheit', rows: [{ label: 'Kriminalität', value }], hint: text };
    }
    case 'bank': return {
      title: 'Gold je Spielminute',
      rows: [
        { label: 'Steuern', value: formatSigned(nextSettlement(view.realm).taxes) },
        { label: 'Übrig bleiben', value: formatSigned(balanceOf(view.realm)) },
      ],
      hint: `Mit einem Bankier zahlt diese Stadt ${formatPercent(BANK_BONUS)} mehr Steuern.`,
    };
    case 'smallHouse': case 'largeHouse': return { title: 'Bevölkerung', rows: populationRows(view).slice(0, 2), hint: '' };
    default: return null;
  }
}
