/** Eisen und Waffen auf der Vorratskarte: woher sie kommen und wofür man sie braucht. */
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import { RECIPES } from '../economy/production';
import type { CityView } from './cityView';
import { amountOf, type Level } from './economyContent';
import type { CardBody } from './resourceContent';
import { describeTrend, stockVerdict } from './stockWords';
import { buildAdvice } from './unlockContent';

const CHAINS = {
  iron: { source: 'mine', uses: 'Die Schmiede macht daraus Waffen. Auf dem Marktplatz kannst du es auch verkaufen.' },
  weapons: { source: 'weaponsmith', uses: 'Die meisten Truppen brauchen Waffen, bevor sie ausgebildet werden. Auf dem Marktplatz bringen sie viel Gold.' },
} as const;

export function describeForged(view: CityView, good: 'iron' | 'weapons', level: Level, trend: number | null): CardBody {
  const { realm, city: { nation, storage, buildings } } = view;
  const { source, uses } = CHAINS[good];
  const { from: raw, reserve } = RECIPES[source];
  const { names, operator } = BUILDINGS[source];
  const works = buildings.filter(({ type }) => type === source);
  const working = works.filter(({ status }) => status === 'active').length;
  const rawName = NATIONS[nation].goods[raw];
  const isDry = amountOf(view, raw) <= reserve;
  const steps: string[] = [];
  if (works.length === 0) steps.push(buildAdvice(realm, source));
  else if (working === 0) steps.push('Dort arbeitet gerade niemand: Klicke das Gebäude an und sieh nach, was fehlt.');
  if (works.length > 0 && isDry) steps.push(`Es fehlt ${rawName}, daraus wird es gemacht.`);
  if (steps.length === 0) steps.push(`Alles läuft. Der Vorrat wächst, solange genug ${rawName} da ist.`);
  const spared = reserve > 0 ? ` ${reserve} ${rawName} bleiben immer für Baustellen liegen.` : '';
  return {
    amount: `${amountOf(view, good)} von ${storage.capacityPerGood}`,
    verdict: level === 'full' ? stockVerdict(level) : amountOf(view, good) === 0 ? 'Davon liegt nichts im Lager.' : 'Das ist ein Vorrat für später.',
    rows: [{ label: 'Im Moment', value: describeTrend(trend) }],
    sources: [{
      name: names[nation], now: works.length === 0 ? 'noch nicht gebaut' : working === 0 ? 'arbeitet nicht' : `${working} in Betrieb`,
      text: `${operator ? `Ein ${PROFESSIONS[operator].name}` : 'Jemand'} macht hier aus 1 ${rawName} 1 ${NATIONS[nation].goods[good]}.${spared}`,
    }],
    uses,
    advice: { steps, urgent: works.length > 0 && working === 0 },
    jumps: works.length === 0 ? ['build', 'research'] : ['storage'],
  };
}
