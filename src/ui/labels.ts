import {
  Terrain,
  type AnimalKind, type AnimalState, type BuildingCategory, type BuildingId, type BuildingState, type CitizenTask,
  type NationId, type NodeKind, type TerrainCode,
} from '../core/contracts';
import { BUILDINGS } from '../data/buildings';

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

/** Artikel im vierten Fall für Gebäude mit Betreiber. Er passt für die Namen aller Völker. */
const POST_ARTICLE: Partial<Record<BuildingId, string>> = { plantation: 'die', watchtower: 'den' };

/** „für die Pilzfarm“, „für den Spähturm“. */
export function forBuilding({ type, nation }: Pick<BuildingState, 'type' | 'nation'>): string {
  const name = BUILDINGS[type].names[nation];
  const article = POST_ARTICLE[type];
  return article ? `für ${article} ${name}` : `für: ${name}`;
}

/** Was bei Hunger hilft, mit dem Namen der Plantage dieses Volkes. */
export function foodAdvice(nation: NationId, hasPlantation = false): string {
  return `Bilde in der Schule einen Jäger aus oder baue ${hasPlantation ? 'noch eine' : 'eine'} ${BUILDINGS.plantation.names[nation]}.`;
}
