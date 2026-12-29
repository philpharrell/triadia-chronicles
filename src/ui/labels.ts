import {
  Terrain,
  type AnimalKind, type AnimalState, type BuildingCategory, type BuildingId, type BuildingState, type CitizenTask, type CriminalState,
  type DiplomaticStance, type ExperienceStar, type NationId, type NodeKind, type ProfessionId, type TerrainCode,
} from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';

export const TERRAIN_LABELS: Record<TerrainCode, string> = {
  [Terrain.Water]: 'Wasser',
  [Terrain.Sand]: 'Sandufer',
  [Terrain.Grass]: 'Grasland',
  [Terrain.Meadow]: 'Blumenwiese',
  [Terrain.ForestFloor]: 'Waldboden',
  [Terrain.Rocky]: 'Felsgrund',
};

export const NODE_LABELS: Record<NodeKind, string> = {
  broadleaf: 'Laubbaum',
  conifer: 'Nadelbaum',
  birch: 'Birke',
  rock: 'Felsen',
  berries: 'Beerenstrauch',
};

export const ANIMAL_LABELS: Record<AnimalKind, string> = { deer: 'Hirsch', boar: 'Wildschwein', rabbit: 'Hase' };

export const ANIMAL_ACTIVITY: Record<AnimalState['activity'], string> = {
  graze: 'frisst',
  wander: 'streift umher',
  flee: 'flieht',
  raid: 'frisst deine Beete leer',
};

/** Was ein Krimineller gerade tut. */
export const CRIMINAL_ACTIVITY: Record<CriminalState['activity'], string> = {
  sneak: 'schleicht durch die Stadt',
  steal: 'stiehlt gerade',
  vandalize: 'beschädigt ein Gebäude',
  flee: 'flieht',
};

/** Was ein Bürger gerade tut, als Satzteil ohne Namen. */
export const TASK_LABELS: Record<CitizenTask, string> = {
  free: 'hat nichts zu tun',
  order: 'folgt deinem Befehl',
  deliver: 'beliefert eine Baustelle',
  haul: 'bringt Waren ins Lager',
  build: 'baut',
  chop: 'fällt Bäume',
  mine: 'bricht Steine',
  hunt: 'ist auf der Jagd',
  plant: 'pflegt die Beete',
  harvest: 'erntet',
  pick: 'pflückt Beeren',
  clearRubble: 'räumt Bauschutt',
  scout: 'erkundet die Gegend',
  operate: 'ist im Dienst',
  toSchool: 'geht zur Schule',
  learn: 'lernt in der Schule',
  patrol: 'geht Streife',
  chase: 'verfolgt einen Kriminellen',
  found: 'zieht los, um eine Stadt zu gründen',
  move: 'zieht in eine andere Stadt',
  trade: 'ist mit Waren unterwegs',
  recruit: 'geht zur Truppe',
  defend: 'verteidigt die Stadt',
  recover: 'ist verwundet und ruht sich aus',
};

export const CATEGORY_LABELS: Record<BuildingCategory, string> = {
  center: 'Stadtzentrum',
  housing: 'Wohnen',
  civic: 'Verwaltung und Wissen',
  production: 'Produktion',
  culture: 'Kultur',
  trade: 'Handel',
  military: 'Militär',
};

export const STANCE_LABELS: Readonly<Record<DiplomaticStance, string>> = { war: 'Krieg', truce: 'Waffenstillstand', peace: 'Frieden' };
export const STAR_LABELS: Readonly<Record<ExperienceStar, string>> = {
  none: 'noch kein Stern', bronze: 'Bronzestern', silver: 'Silberstern', gold: 'Goldstern',
};

/** „mit den Azuriern“, „mit den Sylvaris“. */
export const withNation = (nation: NationId | null): string => (
  nation === null ? 'mit den Nachbarn' : `mit den ${NATIONS[nation].name.replace(/er$/, 'ern')}`
);

type Gender = 'm' | 'f' | 'n';
/** Das Grundwort am Ende des Namens bestimmt den Artikel. Alles Übrige ist weiblich: Wabe, Halle, Farm, Schule. */
function genderOf(name: string): Gender {
  if (/(haus|labor|theater|nest)$/i.test(name)) return 'n';
  return /(turm|ausguck|stand|tempel|zirkus|platz|stollen|posten|bau)$/i.test(name) ? 'm' : 'f';
}
const A: Readonly<Record<Gender, string>> = { m: 'einen', f: 'eine', n: 'ein' };
const THE: Readonly<Record<Gender, string>> = { m: 'den', f: 'die', n: 'das' };

/** Beiwort im vierten Fall: „Kleinen Außenposten“. */
const inflected = (name: string): string => name.replace(/^(Klein|Groß)er /, '$1en ');

/** „einen Spähturm“, „eine Pilzfarm“, „ein Lagerhaus“, im vierten Fall. */
export const aBuilding = (type: BuildingId, nation: NationId): string => {
  const name = inflected(BUILDINGS[type].names[nation]);
  return `${A[genderOf(name)]} ${name}`;
};

/** „für die Pilzfarm“, „für den Spähturm“. */
export function forBuilding({ type, nation }: Pick<BuildingState, 'type' | 'nation'>): string {
  const name = BUILDINGS[type].names[nation];
  return `für ${THE[genderOf(name)]} ${name}`;
}

const WEAK_NAMES: Readonly<Partial<Record<ProfessionId, string>>> = {
  stonemason: 'Steinmetzen', scholar: 'Gelehrten', policeman: 'Polizisten', newsboy: 'Zeitungsjungen', diplomat: 'Diplomaten',
};
/** Beruf im vierten Fall: „einen Späher“, „einen Gelehrten“. */
export const asObject = (profession: ProfessionId): string => WEAK_NAMES[profession] ?? PROFESSIONS[profession].name;
