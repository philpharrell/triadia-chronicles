/** Stimmung, Wünsche und nächste Schritte einer Stadt in einfachen Worten. */
import type { BuildingId, MoraleCause, NationId, RealmState, TechId, Wish } from '../core/contracts';
import { restorePrice } from '../core/realm';
import { isLastOutside } from '../citizens/fieldWork';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { CRIME_POPULATION, DECAY_MOTIVATION, GROWTH_MOTIVATION } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import { describeStatus } from './buildingContent';
import type { CityView } from './cityView';
import { countGatherers, foodLasts } from './economyContent';
import { isFoodShort, isStorageSmall, planFood } from './foodContent';
import { formatDuration } from './format';
import { describeIdeas, suggestResearch } from './ideas';
import { asObject } from './labels';
import { balanceOf } from './moneyContent';
import { buildingForWish, finished, leadToBuilding, leadToMore, type Lead } from './leads';
import { describeResearch } from './techContent';
import { buildOrSave, missingTechFor } from './unlockContent';

/** Ab hier gilt die Kriminalität der Übersicht als Problem. */
const NOTABLE_CRIME = 25;
/** Schlechterer Zustand ist einen Hinweis wert. */
const WORN = 0.6;
const STEPS = 3;

export interface MoodCause {
  name: string;
  points: number;
  /** Was hilft, leer bei allem, was die Stimmung hebt. */
  advice: string;
  lead: Lead | null;
}

export type MoodLevel = 'good' | 'fair' | 'bad';
export const moodLevel = (motivation: number): MoodLevel => (
  motivation >= 60 ? 'good' : motivation >= GROWTH_MOTIVATION ? 'fair' : 'bad'
);

/** Was die jetzige Stimmung bewirkt. */
export function describeMood({ city: { morale: { motivation } } }: CityView): { word: string; effect: string } {
  if (motivation < DECAY_MOTIVATION) {
    return { word: 'schlecht', effect: 'Alle arbeiten langsam, zahlen weniger Steuern, und Gebäude verfallen.' };
  }
  if (motivation < GROWTH_MOTIVATION) return { word: 'schlecht', effect: 'Es kommen keine neuen Bürger dazu.' };
  return moodLevel(motivation) === 'good'
    ? { word: 'gut', effect: 'Zufriedene Bürger arbeiten schneller und zahlen mehr Steuern.' }
    : { word: 'mittel', effect: 'Steigt sie, arbeiten alle schneller und zahlen mehr Steuern.' };
}

const isBuilding = (cause: MoraleCause): cause is BuildingId => cause in BUILDINGS;

const CAUSES: Readonly<Record<Exclude<MoraleCause, BuildingId>, (nation: NationId, good: boolean) => string>> = {
  base: () => 'Grundstimmung',
  food: (_, good) => (good ? 'Genug zu essen' : 'Zu wenig Nahrung'),
  housing: (_, good) => (good ? 'Genug Wohnraum' : 'Zu wenig Wohnraum'),
  luxury: (nation) => NATIONS[nation].goods.luxury,
  delicacy: () => 'Genussmittel der Nachbarn',
  crime: () => 'Kriminalität',
  wishes: () => 'Unerfüllte Wünsche',
  decay: () => 'Beschädigte Gebäude',
};

function remedyFor(view: CityView, cause: MoraleCause): Pick<MoodCause, 'advice' | 'lead'> {
  const { realm, city } = view;
  switch (cause) {
    case 'food': return { advice: planFood(view).advice, lead: planFood(view).lead };
    case 'housing': return { advice: buildOrSave(realm, 'smallHouse', true), lead: { to: 'build', type: 'smallHouse' } };
    case 'luxury': return { advice: buildOrSave(realm, 'luxuryFactory'), lead: leadToBuilding(view, 'luxuryFactory') };
    case 'crime': return { advice: policeAdvice(view), lead: finished(city, 'police') === null ? leadToBuilding(view, 'police') : { to: 'school' } };
    case 'wishes': {
      const [oldest] = city.morale.wishes;
      return { advice: 'Erfülle einen der Wünsche.', lead: oldest ? { to: 'wish', wish: oldest.wish } : null };
    }
    case 'decay': return { advice: 'Lass die Gebäude im Rathaus restaurieren.', lead: { to: 'hall' } };
    default: return { advice: '', lead: null };
  }
}

function policeAdvice({ realm, city }: CityView): string {
  const station = city.buildings.find(({ type }) => type === 'police');
  if (!station) return buildOrSave(realm, 'police');
  return station.status === 'active' ? `Bilde weitere ${asObject('policeman')} aus.` : `${BUILDINGS.police.names[realm.nation]}: ${describeStatus(station)}.`;
}

export function describeCauses(view: CityView): MoodCause[] {
  const { morale: { causes }, nation } = view.city;
  return causes.map(({ cause, points }) => ({
    name: isBuilding(cause) ? BUILDINGS[cause].names[nation] : CAUSES[cause](nation, points > 0),
    points: Math.round(points),
    ...(points < 0 ? remedyFor(view, cause) : { advice: '', lead: null }),
  })).filter(({ points }) => points !== 0);
}

export interface WishLine { wish: Wish; name: string; text: string; label: string }

/** Jeder offene Wunsch mit dem, was als Nächstes dafür zu tun ist. */
export function describeWishes(view: CityView): WishLine[] {
  const { city, realm } = view;
  return city.morale.wishes.map(({ wish }) => {
    const type = buildingForWish(wish);
    const name = wish === 'luxury' ? NATIONS[city.nation].goods.luxury : BUILDINGS[type].names[city.nation];
    const existing = city.buildings.find((building) => building.type === type);
    const tech = missingTechFor(realm, type);
    if (existing) {
      const doing = existing.status === 'active' ? 'arbeitet, aber es reicht noch nicht' : describeStatus(existing);
      return { wish, name, text: wish === 'luxury' ? `${BUILDINGS[type].names[city.nation]}: ${doing}` : doing, label: 'Ansehen' };
    }
    if (tech) return { wish, name, text: `Erst ${TECHNOLOGIES[tech].name} erforschen`, label: 'Forschen' };
    const isAffordable = realm.finance.gold >= BUILDINGS[type].cost.gold;
    return { wish, name, text: wish === 'luxury' || !isAffordable ? buildOrSave(realm, type) : 'Kannst du jetzt bauen', label: 'Bauen' };
  });
}

export function describeCrime({ city, citizens }: CityView): { value: string; text: string } {
  const crime = Math.round(city.morale.crime);
  const word = crime === 0 ? 'keine' : crime < NOTABLE_CRIME ? 'gering' : crime < 60 ? 'spürbar' : 'hoch';
  const police = city.buildings.some(({ type, status }) => type === 'police' && status === 'active');
  const text = police ? 'Deine Polizei senkt sie deutlich. Ganz verschwindet sie nicht.'
    : citizens.length >= CRIME_POPULATION ? 'Ohne Polizei stehlen Kriminelle Waren und Gold.'
      : `Ab ${CRIME_POPULATION} Bürgern kommen die ersten Kriminellen.`;
  return { value: crime === 0 ? word : `${word}, ${crime} %`, text };
}

/** Preis, um alles in der Stadt zu restaurieren. */
export const cityRestorePrice = ({ realm, city }: CityView): number => (
  city.buildings.reduce((sum, building) => sum + restorePrice(realm, building), 0)
);

/** Ab so vielen wartenden Baustellen lohnt ein weiterer Holzfäller oder Steinmetz. */
const CROWDED_SITES = 2;

/** Ohne sie geht das Baumaterial früh zur Neige. */
const GATHERERS = [
  { good: 'stone', profession: 'stonemason', text: 'Niemand bricht Stein, und dein Vorrat reicht nicht lange.' },
  { good: 'wood', profession: 'woodcutter', text: 'Niemand schlägt Holz, und dein Vorrat reicht nicht lange.' },
] as const;

const isPlanned = ({ research }: RealmState, tech?: TechId): boolean => tech !== undefined && research.queue.includes(tech);

export interface NextStep { text: string; urgent: boolean; lead: Lead }

/** Das Wichtigste zuerst, damit auch ein Neuling immer weiß, was zu tun ist. Nie leer. */
export function describeNextSteps(view: CityView): NextStep[] {
  const { city, realm, citizens } = view;
  const { morale, population, buildings } = city;
  const { finance } = realm;
  const steps: NextStep[] = [];
  // Ohne Schule, etwa in einer neuen Stadt, führt jeder Rat zum Ausbilden ins Leere.
  const hasSchool = finished(city, 'school') !== null;
  const add = (text: string, lead: Lead, urgent = false): void => {
    if (lead.to !== 'school' || hasSchool) steps.push({ text, lead, urgent });
  };
  if (!buildings.some(({ type }) => type === 'school')) {
    add(`Hier gibt es noch keine Schule. ${buildOrSave(realm, 'school')} Dann kannst du neue Berufe lehren.`, { to: 'build', type: 'school' }, true);
  }

  const isHungry = isFoodShort(view);
  if (isHungry) {
    const { advice, lead, isUnderway } = planFood(view);
    add(`Nahrung wird knapp. ${advice}`, lead, !isUnderway);
  }
  const balance = balanceOf(realm);
  if (balance < 0 && finance.gold < -balance * 3) {
    if (finance.researchSpending > 0) add('Dein Gold geht zur Neige. Gib weniger für Forschung aus.', { to: 'research' }, true);
    else add('Dein Gold geht zur Neige. Pausiere Gebäude, die du gerade nicht brauchst.', { to: 'hall' }, true);
  }
  const vacant = buildings.find(({ status, operatorId, paused }) => status === 'waiting' && operatorId === null && !paused);
  const operator = vacant && BUILDINGS[vacant.type].operator;
  if (vacant && operator) {
    const deed = isLastOutside(realm, city, citizens, operator) ? `Bilde dort noch einen ${asObject(operator)} aus` : `Teile einen ${asObject(operator)} ein`;
    add(`${BUILDINGS[vacant.type].names[city.nation]}: ${deed}.`, { to: 'building', id: vacant.id }, true);
  }
  if (buildings.some(({ issue }) => issue === 'builder')) add('Eine Baustelle wartet. Bilde einen Baumeister aus.', { to: 'school' }, true);
  if (buildings.some(({ hp, maxHp, status }) => status !== 'site' && hp < maxHp * WORN)) {
    add('Gebäude sind beschädigt. Lass sie im Rathaus restaurieren.', { to: 'hall' }, morale.motivation < DECAY_MOTIVATION);
  }
  if (morale.crime >= NOTABLE_CRIME) {
    const lead = leadToBuilding(view, 'police');
    const station = buildings.find(({ type }) => type === 'police');
    if (station?.status === 'active') add(`Kriminelle machen sich breit. ${policeAdvice(view)}`, { to: 'school' }, true);
    else if (!station && (lead.to !== 'research' || !isPlanned(realm, lead.tech))) add(`Kriminelle machen sich breit. ${policeAdvice(view)}`, lead, true);
  }
  for (const { good, profession, text } of GATHERERS) {
    const short = buildings.filter(({ type, status, delivered }) => (
      status === 'site' && BUILDINGS[type].cost[good] - delivered[good] > city.storage.stock[good]
    )).length;
    const count = countGatherers(view, profession);
    // Einer genügt am Anfang. Warten mehrere Baustellen, kommt er nicht mehr hinterher.
    if (count > 0 && (short < CROWDED_SITES || count >= short)) continue;
    const name = NATIONS[city.nation].goods[good];
    const need = short === 0 ? text : short === 1 ? `Einer Baustelle fehlt ${name}.` : `${short} Baustellen fehlt ${name}.`;
    add(`${need} Bilde in der Schule ${count > 0 ? 'noch ' : ''}einen ${asObject(profession)} aus.`, { to: 'school' }, short > 0);
  }
  // Woran schon gebaut oder geforscht wird, braucht keinen Klick mehr.
  const wish = describeWishes(view).find(({ wish: wanted }) => {
    const lead = leadToBuilding(view, buildingForWish(wanted));
    return lead.to === 'build' || (lead.to === 'research' && !isPlanned(realm, lead.tech));
  });
  if (wish) add(`Deine Bürger wünschen sich: ${wish.name}. ${wish.text}.`.replace('..', '.'), { to: 'wish', wish: wish.wish });
  const research = describeResearch(view);
  // Fehlt nur der Gelehrte, steht das schon oben beim Labor.
  const isLabPlanned = buildings.some(({ type, status }) => type === 'laboratory' && status === 'site');
  if (research.isHalted && vacant?.type !== 'laboratory' && !(isLabPlanned && realm.research.queue.length > 0)) {
    const lead: Lead = isLabPlanned ? { to: 'research' } : research.action?.lead ?? { to: 'research' };
    const tip = realm.research.halt === 'noTarget' ? suggestResearch(view) : null;
    if (tip) add(`${research.text} ${tip.text}`, tip.lead);
    else add(`${research.text.replace(/\.$/, '')}. ${research.help}`, lead);
  }
  if (isStorageSmall(view) && !buildings.some(({ type, status }) => type === 'warehouse' && status === 'site')) {
    const lead = leadToMore(view, 'warehouse');
    if (lead.to !== 'research' || !isPlanned(realm, lead.tech)) add(`Dein Lager ist für so viele Bürger zu klein. ${buildOrSave(realm, 'warehouse')}`, lead);
  }
  const isHousingPlanned = buildings.some(({ type, status }) => status === 'site' && BUILDINGS[type].population > 0);
  if (citizens.length >= population.limit && !isHousingPlanned && !isHungry) {
    add(`Alle Wohnungen sind belegt. ${buildOrSave(realm, 'smallHouse', true)}`, { to: 'build', type: 'smallHouse' });
  }
  for (const { text, lead } of describeIdeas(view)) add(text, lead);
  if (steps.length === 0) {
    if (realm.research.queue.length > 0) add('Alles läuft gut. Sieh deinem Dorf zu oder baue etwas Neues.', { to: 'build' });
    else add('Alles läuft gut. Plane, was du als Nächstes erforschen möchtest.', { to: 'research' });
  }
  return steps.sort((a, b) => Number(b.urgent) - Number(a.urgent)).slice(0, STEPS);
}

/** „reicht noch etwa 3 min“ */
export const foodOutlook = (view: CityView): string => (
  view.city.storage.stock.food > 0 ? `reicht ohne Nachschub ${formatDuration(foodLasts(view))}` : 'nichts mehr da'
);
