import type { BuildingId, NationId, ProfessionId } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import { FOOD_PER_SPECIAL, GROWTH_MOTIVATION } from '../data/rules';
import { financeRows, type Row } from './buildingContent';
import type { CityView } from './cityView';
import {
  amountOf, balanceOf, describeResources, foodLasts, freeCarriers,
  type Level, type ResourceId, type StoredGood,
} from './economyContent';
import { isFoodShort, planFood } from './foodContent';
import { formatDuration, formatPercent } from './format';
import type { IconName } from './icons';
import { countProfessions } from './trainingContent';
import { buildAdvice } from './unlockContent';

/** Wohin ein Knopf der Karte führt. */
export type CardJump = 'storage' | 'hall' | 'school' | 'build' | 'research' | 'overview';

export interface CardSource {
  name: string;
  text: string;
  /** Was davon im Dorf gerade da ist. */
  now: string;
}

/** Erklärt einen Vorrat für alle, die das Genre nicht kennen. */
export interface ResourceCardModel {
  id: ResourceId;
  icon: IconName;
  title: string;
  level: Level;
  /** Wie viel da ist und wie viel hineinpasst. */
  amount: string;
  fill: number | null;
  /** Ordnet die Menge ein: viel, genug oder wenig. */
  verdict: string;
  rows: readonly Row[];
  sources: readonly CardSource[];
  uses: string;
  /** Was hilft. `urgent`, wenn es jetzt schon nötig ist. */
  advice: { steps: readonly string[]; urgent: boolean };
  jumps: readonly CardJump[];
}

type Body = Pick<ResourceCardModel, 'amount' | 'verdict' | 'rows' | 'sources' | 'uses' | 'advice' | 'jumps'>;

/** Reicht die Nahrung kürzer, gilt sie der Karte als wenig, auch wenn noch niemand hungert. */
/** Kleinere Änderungen je Minute sind Rauschen. */
const STEADY = 0.5;

const count = (amount: number, one: string, many: string, none: string): string =>
  (amount === 0 ? none : `${amount} ${amount === 1 ? one : many}`);

const workers = (view: CityView, profession: ProfessionId): number => countProfessions(view).get(profession) ?? 0;

/** Berufe enden im Plural wie im Singular, nur „kein“ und die Zahl ändern sich. */
function crew(view: CityView, profession: ProfessionId): string {
  const { name } = PROFESSIONS[profession];
  return count(workers(view, profession), name, name, `kein ${name}`);
}

export function describeTrend(perMinute: number | null): string {
  if (perMinute === null) return 'wird noch beobachtet';
  if (Math.abs(perMinute) < STEADY) return 'bleibt etwa gleich';
  const amount = Math.max(1, Math.round(Math.abs(perMinute)));
  return perMinute > 0 ? `steigt, etwa ${amount} je min` : `sinkt, etwa ${amount} je min`;
}

const nameOf = (type: BuildingId, nation: NationId): string => BUILDINGS[type].names[nation];

function plantations(view: CityView): { working: number; vacant: number; all: number } {
  const farms = view.city.buildings.filter(({ type }) => type === 'plantation');
  return {
    all: farms.length,
    working: farms.filter(({ status, paused }) => status === 'active' && !paused).length,
    vacant: farms.filter(({ status, operatorId }) => status !== 'site' && operatorId === null).length,
  };
}

function plantationNow(view: CityView): string {
  const name = nameOf('plantation', view.city.nation);
  const { all, working } = plantations(view);
  if (all === 0) return `keine ${name}`;
  return working === 0 ? `${name} arbeitet nicht` : `${working} in Betrieb`;
}

function vacancyStep(view: CityView): string[] {
  const name = nameOf('plantation', view.city.nation);
  return plantations(view).vacant > 0 ? [`Deiner ${name} fehlt ein Betreiber: Klicke sie an und weise jemanden zu.`] : [];
}

const moreRoom = ({ realm }: CityView): string => `Das schafft mehr Platz: ${buildAdvice(realm, 'warehouse')}`;

function describeFood(view: CityView, level: Level, trend: number | null): Body {
  const { citizens, city: { nation, storage } } = view;
  const special = NATIONS[nation].goods.special;
  const farm = nameOf('plantation', nation);
  const isShort = level === 'low' || level === 'empty' || isFoodShort(view);
  const verdict = level === 'empty' ? 'Es ist nichts mehr da: Hungersnot.'
    : level === 'full' ? 'Das ist viel: Mehr passt nicht hinein.'
      : isShort ? 'Das ist wenig.' : (trend ?? 0) <= -STEADY ? 'Noch ist es genug, aber es wird weniger.' : 'Das ist genug.';
  const steps = vacancyStep(view);
  steps.push(planFood(view).advice);
  return {
    amount: `${amountOf(view, 'food')} von ${storage.capacityPerGood}`,
    verdict,
    rows: [
      { label: 'Im Moment', value: describeTrend(trend) },
      {
        label: `Reicht bei ${count(citizens.length, 'Bürger', 'Bürgern', '0 Bürgern')}`,
        value: level === 'empty' ? 'gar nicht' : `etwa ${formatDuration(foodLasts(view))}`,
      },
    ],
    sources: [
      {
        name: 'Beeren', now: count(freeCarriers(view).count, 'Träger', 'Träger', 'kein Träger'),
        text: 'Freie Träger pflücken sie, bis das Lager gut zur Hälfte mit Nahrung gefüllt ist. Für ein großes Dorf reicht das nicht.',
      },
      { name: 'Fleisch', text: 'Jäger bringen es von Hasen, Hirschen und Wildschweinen mit.', now: crew(view, 'hunter') },
      {
        name: special,
        text: `Ernte aus der ${farm}. Im Lager wird daraus Nahrung, aus 1 werden ${FOOD_PER_SPECIAL}. `
          + `Eingestellt sind ${formatPercent(storage.specialToFoodPercent / 100)} der Ernte.`,
        now: plantationNow(view),
      },
    ],
    uses: 'Alle Bürger essen davon. Wird sie knapp, kommen keine neuen Bürger dazu. Ist sie leer, arbeiten alle langsamer.',
    advice: { steps, urgent: isShort },
    jumps: ['storage', 'school', 'build', 'research'],
  };
}

function describeMaterial(view: CityView, good: 'wood' | 'stone', level: Level, trend: number | null): Body {
  const wood = good === 'wood';
  const profession = wood ? 'woodcutter' : 'stonemason';
  const { name } = PROFESSIONS[profession];
  const steps = level === 'full' ? [moreRoom(view)]
    : [`Bilde in der Schule ${workers(view, profession) === 0 ? 'einen' : 'noch einen'} ${name} aus.`];
  return {
    amount: `${amountOf(view, good)} von ${view.city.storage.capacityPerGood}`,
    verdict: stockVerdict(level),
    rows: [{ label: 'Im Moment', value: describeTrend(trend) }],
    sources: wood
      ? [{ name: 'Bäume', text: 'Holzfäller fällen sie. Neue Bäume wachsen langsam nach.', now: crew(view, 'woodcutter') }]
      : [
        { name: 'Felsen', text: 'Steinmetze brechen sie. Felsen wachsen nicht nach.', now: crew(view, 'stonemason') },
        {
          name: 'Bauschutt', now: count(view.state.rubble.length, 'Haufen', 'Haufen', 'keiner'),
          text: 'Bleibt nach einem Abriss liegen. Steinmetze und freie Träger bringen den Stein ins Lager.',
        },
      ],
    uses: 'Daraus entstehen deine Gebäude. Träger bringen das Material auf die Baustelle.',
    advice: { steps, urgent: level !== 'normal' },
    jumps: level === 'full' ? ['build', 'storage'] : ['school', 'storage'],
  };
}

function stockVerdict(level: Level): string {
  switch (level) {
    case 'full': return 'Dein Lager ist voll: Mehr passt nicht hinein.';
    case 'low': return 'Das ist wenig.';
    case 'empty': return 'Es ist nichts mehr da. Baustellen müssen warten.';
    case 'normal': return 'Das reicht erst einmal.';
  }
}

function describeSpecial(view: CityView, level: Level, trend: number | null): Body {
  const { storage, nation } = view.city;
  const farm = nameOf('plantation', nation);
  const { all } = plantations(view);
  const steps = level === 'full' ? ['Wandle etwas davon in Nahrung um.', moreRoom(view)]
    : all === 0 ? [buildAdvice(view.realm, 'plantation'), `Dort arbeitet ein ${PROFESSIONS.planter.name}.`] : vacancyStep(view);
  return {
    amount: `${amountOf(view, 'special')} von ${storage.capacityPerGood}`,
    verdict: level === 'full' ? stockVerdict(level)
      : amountOf(view, 'special') === 0 ? 'Davon liegt nichts im Lager.' : 'Das ist ein Vorrat für später.',
    rows: [{ label: 'Im Moment', value: describeTrend(trend) }],
    sources: [{ name: farm, text: `Ein ${PROFESSIONS.planter.name} pflegt die Beete, freie Träger ernten.`, now: plantationNow(view) }],
    uses: `Im Lager wird daraus Nahrung, aus 1 werden ${FOOD_PER_SPECIAL}. Wie viel, stellst du dort ein. `
      + `Jetzt sind es ${formatPercent(storage.specialToFoodPercent / 100)} jeder Ernte.`,
    advice: {
      steps: steps.length > 0 ? steps : ['Ein Jäger in der Nähe hält Tiere von den Beeten fern.'],
      urgent: level === 'full' || plantations(view).vacant > 0,
    },
    jumps: all === 0 ? ['storage', 'build'] : ['storage'],
  };
}

function describeLuxury(view: CityView, level: Level, trend: number | null): Body {
  const { city: { nation, storage, buildings }, realm } = view;
  const { names, operator } = BUILDINGS.luxuryFactory;
  const factories = buildings.filter(({ type }) => type === 'luxuryFactory');
  const working = factories.filter(({ status }) => status === 'active').length;
  const special = NATIONS[nation].goods.special;
  const stock = amountOf(view, 'luxury');
  const steps: string[] = [];
  if (factories.length === 0) steps.push(buildAdvice(realm, 'luxuryFactory'));
  else if (working === 0) steps.push(`Deine ${names[nation]} arbeitet gerade nicht: Klicke sie an und sieh nach, was fehlt.`);
  if (amountOf(view, 'special') === 0) {
    steps.push(`Es liegt nichts zum Verarbeiten im Lager: ${special}. Stelle im Lager ein, dass weniger davon zu Nahrung wird.`);
  }
  if (steps.length === 0) steps.push('Alles läuft. Der Vorrat wächst, solange genug Rohstoff da ist.');
  return {
    amount: `${stock} von ${storage.capacityPerGood}`,
    verdict: level === 'full' ? stockVerdict(level) : stock === 0 ? 'Davon liegt nichts im Lager.' : 'Deine Bürger freuen sich darüber.',
    rows: [{ label: 'Im Moment', value: describeTrend(trend) }],
    sources: [{
      name: names[nation], now: factories.length === 0 ? 'noch keine' : working === 0 ? 'arbeitet nicht' : `${working} in Betrieb`,
      text: `${operator ? `Ein ${PROFESSIONS[operator].name}` : 'Sie'} macht hier aus 1 ${special} ein Stück davon.`,
    }],
    uses: 'Deine Bürger verbrauchen es nach und nach. Solange etwas da ist, steigt die Stimmung in der Stadt.',
    advice: { steps, urgent: factories.length > 0 && working === 0 },
    jumps: factories.length === 0 ? ['build', 'research'] : ['storage', 'overview'],
  };
}

function describeCarrierCard(view: CityView): Body {
  const { citizens, realm, city: { population } } = view;
  const free = freeCarriers(view);
  const isFull = citizens.length >= population.limit;
  const step = isFull ? `Es fehlt Wohnraum. ${buildAdvice(realm, 'smallHouse')}`
    : population.hunger !== 'none' ? `Erst muss es wieder genug Nahrung geben. ${planFood(view).advice}`
      : view.city.morale.motivation < GROWTH_MOTIVATION ? 'Die Stimmung ist zu schlecht. In der Stadtübersicht steht, was hilft.'
      : `Warte etwas, der nächste Bürger kommt bald (${formatPercent(population.growth)}).`;
  return {
    amount: count(free.count, 'Träger', 'Träger', 'keiner'),
    verdict: free.count === 0 ? 'Alle Bürger haben einen Beruf oder lernen gerade.'
      : free.idle === 0 ? 'Alle sind beschäftigt.' : 'Es ist noch jemand frei.',
    rows: [
      { label: 'Ohne Aufgabe', value: `${free.idle} von ${free.count}` },
      { label: 'Bürger und Wohnraum', value: `${citizens.length} von ${population.limit}` },
    ],
    sources: [{
      name: 'Neue Bürger', now: isFull ? 'kein Platz' : 'Platz ist da',
      text: 'Sie kommen von selbst, solange Nahrung, Wohnraum und Stimmung reichen. Zuerst sind sie alle Träger.',
    }],
    uses: 'Sie bringen Material auf Baustellen, ernten und pflücken Beeren. In der Schule können sie einen Beruf lernen.',
    advice: { steps: [step], urgent: free.count === 0 },
    jumps: isFull ? ['build', 'school'] : ['school'],
  };
}

function describeGoldCard(view: CityView, level: Level): Body {
  const balance = balanceOf(view.realm.finance);
  const verdict = level === 'empty' ? 'Dein Gold ist aufgebraucht.'
    : level === 'low' ? 'Das ist wenig, und es wird weniger.'
      : balance < 0 ? 'Noch ist es genug, aber es wird weniger.' : 'Es wird von selbst mehr.';
  return {
    amount: String(Math.floor(view.realm.finance.gold)),
    verdict: `${verdict} Gold braucht keinen Platz im Lager.`,
    rows: financeRows(view),
    sources: [{ name: 'Steuern', text: 'Jeder Bürger zahlt sie von selbst.', now: count(view.citizens.length, 'Bürger', 'Bürger', 'niemand') }],
    uses: 'Neue Gebäude, jede Ausbildung und die Forschung kosten Gold. Fertige Gebäude kosten Unterhalt.',
    advice: {
      steps: ['Mehr und zufriedene Bürger zahlen mehr Steuern.', 'Pausierte Gebäude kosten keinen Unterhalt, arbeiten aber auch nicht.'],
      urgent: level !== 'normal',
    },
    jumps: ['overview', 'research'],
  };
}

/** Inhalt der Karte zu einem Eintrag der Ressourcenleiste. `trend` ist die Änderung je Spielminute. */
export function describeResourceCard(view: CityView, id: ResourceId, trend: (good: StoredGood) => number | null): ResourceCardModel {
  const entry = describeResources(view).find((resource) => resource.id === id);
  const level = entry?.level ?? 'normal';
  const body = ((): Body => {
    switch (id) {
      case 'food': return describeFood(view, level, trend('food'));
      case 'wood': case 'stone': return describeMaterial(view, id, level, trend(id));
      case 'luxury': return describeLuxury(view, level, trend('luxury'));
      case 'special': return describeSpecial(view, level, trend('special'));
      case 'carriers': return describeCarrierCard(view);
      case 'gold': return describeGoldCard(view, level);
    }
  })();
  return { id, level, icon: entry?.icon ?? 'info', title: entry?.label ?? '', fill: entry?.fill ?? null, ...body };
}
