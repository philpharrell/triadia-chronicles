import type { BuildingId, NationId, ProfessionId, SimState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import { FOOD_PER_SPECIAL } from '../data/rules';
import { financeRows, type Row } from './buildingContent';
import {
  amountOf, balanceOf, describeResources, foodLasts, freeCarriers,
  type Level, type ResourceId, type StoredGood,
} from './economyContent';
import { formatDuration, formatPercent } from './format';
import type { IconName } from './icons';
import { foodAdvice } from './labels';
import { countProfessions } from './trainingContent';

/** Wohin ein Knopf der Karte führt. */
export type CardJump = 'storage' | 'hall' | 'school' | 'build';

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
const SHORT_SUPPLY_SECONDS = 60;
/** Kleinere Änderungen je Minute sind Rauschen. */
const STEADY = 0.5;

const count = (amount: number, one: string, many: string, none: string): string =>
  (amount === 0 ? none : `${amount} ${amount === 1 ? one : many}`);

const workers = (state: SimState, profession: ProfessionId): number => countProfessions(state).get(profession) ?? 0;

/** Berufe enden im Plural wie im Singular, nur „kein“ und die Zahl ändern sich. */
function crew(state: SimState, profession: ProfessionId): string {
  const { name } = PROFESSIONS[profession];
  return count(workers(state, profession), name, name, `kein ${name}`);
}

export function describeTrend(perMinute: number | null): string {
  if (perMinute === null) return 'wird noch beobachtet';
  if (Math.abs(perMinute) < STEADY) return 'bleibt etwa gleich';
  const amount = Math.max(1, Math.round(Math.abs(perMinute)));
  return perMinute > 0 ? `steigt, etwa ${amount} je min` : `sinkt, etwa ${amount} je min`;
}

const nameOf = (type: BuildingId, nation: NationId): string => BUILDINGS[type].names[nation];

function plantations(state: SimState): { working: number; vacant: number; all: number } {
  const farms = state.settlement.buildings.filter(({ type }) => type === 'plantation');
  return {
    all: farms.length,
    working: farms.filter(({ status, paused }) => status === 'active' && !paused).length,
    vacant: farms.filter(({ status, operatorId }) => status !== 'site' && operatorId === null).length,
  };
}

function plantationNow(state: SimState): string {
  const name = nameOf('plantation', state.settlement.nation);
  const { all, working } = plantations(state);
  if (all === 0) return `keine ${name}`;
  return working === 0 ? `${name} arbeitet nicht` : `${working} in Betrieb`;
}

function vacancyStep(state: SimState): string[] {
  const name = nameOf('plantation', state.settlement.nation);
  return plantations(state).vacant > 0 ? [`Deiner ${name} fehlt ein Betreiber: Klicke sie an und weise jemanden zu.`] : [];
}

const moreRoom = (state: SimState): string => `Baue ein Gebäude für mehr Lagerplatz: ${nameOf('warehouse', state.settlement.nation)}.`;

function describeFood(state: SimState, level: Level, trend: number | null): Body {
  const { citizens, settlement: { nation }, storage } = state;
  const special = NATIONS[nation].goods.special;
  const farm = nameOf('plantation', nation);
  const isShort = level === 'low' || level === 'empty' || foodLasts(state) < SHORT_SUPPLY_SECONDS;
  const verdict = level === 'empty' ? 'Es ist nichts mehr da: Hungersnot.'
    : level === 'full' ? 'Das ist viel: Mehr passt nicht hinein.'
      : isShort ? 'Das ist wenig.' : (trend ?? 0) <= -STEADY ? 'Noch ist es genug, aber es wird weniger.' : 'Das ist genug.';
  const steps = vacancyStep(state);
  const spare = amountOf(state, 'special');
  if (spare > 0 && level !== 'full') {
    steps.push(`Im Lager: ${spare} ${special}. Dort kannst du alles sofort in Nahrung umwandeln.`);
  }
  steps.push(foodAdvice(nation, plantations(state).all > 0));
  return {
    amount: `${amountOf(state, 'food')} von ${storage.capacityPerGood}`,
    verdict,
    rows: [
      { label: 'Im Moment', value: describeTrend(trend) },
      {
        label: `Reicht bei ${count(citizens.length, 'Bürger', 'Bürgern', '0 Bürgern')}`,
        value: level === 'empty' ? 'gar nicht' : `etwa ${formatDuration(foodLasts(state))}`,
      },
    ],
    sources: [
      {
        name: 'Beeren', now: count(freeCarriers(state).count, 'Träger', 'Träger', 'kein Träger'),
        text: 'Freie Träger pflücken sie von Sträuchern. Das reicht nur für ein kleines Dorf.',
      },
      { name: 'Fleisch', text: 'Jäger bringen es von Hasen, Hirschen und Wildschweinen mit.', now: crew(state, 'hunter') },
      {
        name: special,
        text: `Ernte aus der ${farm}. Im Lager wird daraus Nahrung, aus 1 werden ${FOOD_PER_SPECIAL}. `
          + `Eingestellt sind ${formatPercent(storage.specialToFoodPercent / 100)} der Ernte.`,
        now: plantationNow(state),
      },
    ],
    uses: 'Alle Bürger essen davon. Wird sie knapp, kommen keine neuen Bürger dazu. Ist sie leer, arbeiten alle langsamer.',
    advice: { steps, urgent: isShort },
    jumps: ['storage', 'school', 'build'],
  };
}

function describeMaterial(state: SimState, good: 'wood' | 'stone', level: Level, trend: number | null): Body {
  const wood = good === 'wood';
  const profession = wood ? 'woodcutter' : 'stonemason';
  const { name } = PROFESSIONS[profession];
  const steps = level === 'full' ? [moreRoom(state)]
    : [`Bilde in der Schule ${workers(state, profession) === 0 ? 'einen' : 'noch einen'} ${name} aus.`];
  return {
    amount: `${amountOf(state, good)} von ${state.storage.capacityPerGood}`,
    verdict: stockVerdict(level),
    rows: [{ label: 'Im Moment', value: describeTrend(trend) }],
    sources: wood
      ? [{ name: 'Bäume', text: 'Holzfäller fällen sie. Neue Bäume wachsen langsam nach.', now: crew(state, 'woodcutter') }]
      : [
        { name: 'Felsen', text: 'Steinmetze brechen sie. Felsen wachsen nicht nach.', now: crew(state, 'stonemason') },
        {
          name: 'Bauschutt', now: count(state.rubble.length, 'Haufen', 'Haufen', 'keiner'),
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

function describeSpecial(state: SimState, level: Level, trend: number | null): Body {
  const { storage, settlement: { nation } } = state;
  const farm = nameOf('plantation', nation);
  const { all } = plantations(state);
  const steps = level === 'full' ? ['Wandle etwas davon in Nahrung um.', moreRoom(state)]
    : all === 0 ? [`Baue eine ${farm}. Dort arbeitet ein ${PROFESSIONS.planter.name}.`] : vacancyStep(state);
  return {
    amount: `${amountOf(state, 'special')} von ${storage.capacityPerGood}`,
    verdict: level === 'full' ? stockVerdict(level)
      : amountOf(state, 'special') === 0 ? 'Davon liegt nichts im Lager.' : 'Das ist ein Vorrat für später.',
    rows: [{ label: 'Im Moment', value: describeTrend(trend) }],
    sources: [{ name: farm, text: `Ein ${PROFESSIONS.planter.name} pflegt die Beete, freie Träger ernten.`, now: plantationNow(state) }],
    uses: `Im Lager wird daraus Nahrung, aus 1 werden ${FOOD_PER_SPECIAL}. Wie viel, stellst du dort ein. `
      + `Jetzt sind es ${formatPercent(storage.specialToFoodPercent / 100)} jeder Ernte.`,
    advice: {
      steps: steps.length > 0 ? steps : ['Ein Jäger in der Nähe hält Tiere von den Beeten fern.'],
      urgent: level === 'full' || plantations(state).vacant > 0,
    },
    jumps: all === 0 ? ['storage', 'build'] : ['storage'],
  };
}

function describeCarrierCard(state: SimState): Body {
  const { citizens, population, settlement: { nation } } = state;
  const free = freeCarriers(state);
  const isFull = citizens.length >= population.limit;
  const step = isFull ? `Baue mehr Wohnraum: ${nameOf('smallHouse', nation)}.`
    : population.hunger !== 'none' ? `Erst muss es wieder genug Nahrung geben. ${foodAdvice(nation, plantations(state).all > 0)}`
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
      text: 'Sie kommen von selbst, solange es genug Nahrung und Wohnraum gibt. Zuerst sind sie alle Träger.',
    }],
    uses: 'Sie bringen Material auf Baustellen, ernten und pflücken Beeren. In der Schule können sie einen Beruf lernen.',
    advice: { steps: [step], urgent: free.count === 0 },
    jumps: isFull ? ['build', 'school'] : ['school'],
  };
}

function describeGoldCard(state: SimState, level: Level): Body {
  const balance = balanceOf(state.finance);
  const verdict = level === 'empty' ? 'Dein Gold ist aufgebraucht.'
    : level === 'low' ? 'Das ist wenig, und es wird weniger.'
      : balance < 0 ? 'Noch ist es genug, aber es wird weniger.' : 'Es wird von selbst mehr.';
  return {
    amount: String(Math.floor(state.finance.gold)),
    verdict: `${verdict} Gold braucht keinen Platz im Lager.`,
    rows: financeRows(state),
    sources: [{ name: 'Steuern', text: 'Jeder Bürger zahlt sie von selbst.', now: count(state.citizens.length, 'Bürger', 'Bürger', 'niemand') }],
    uses: 'Neue Gebäude und jede Ausbildung kosten Gold. Fertige Gebäude kosten Unterhalt.',
    advice: {
      steps: ['Mehr Bürger zahlen mehr Steuern.', 'Pausierte Gebäude kosten keinen Unterhalt, arbeiten aber auch nicht.'],
      urgent: level !== 'normal',
    },
    jumps: ['hall', 'build'],
  };
}

/** Inhalt der Karte zu einem Eintrag der Ressourcenleiste. `trend` ist die Änderung je Spielminute. */
export function describeResourceCard(state: SimState, id: ResourceId, trend: (good: StoredGood) => number | null): ResourceCardModel {
  const entry = describeResources(state).find((resource) => resource.id === id);
  const level = entry?.level ?? 'normal';
  const body = ((): Body => {
    switch (id) {
      case 'food': return describeFood(state, level, trend('food'));
      case 'wood': case 'stone': return describeMaterial(state, id, level, trend(id));
      case 'special': return describeSpecial(state, level, trend('special'));
      case 'carriers': return describeCarrierCard(state);
      case 'gold': return describeGoldCard(state, level);
    }
  })();
  return { id, level, icon: entry?.icon ?? 'info', title: entry?.label ?? '', fill: entry?.fill ?? null, ...body };
}
