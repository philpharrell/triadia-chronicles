import {
  Terrain,
  type AnimalKind, type AnimalState, type BuildingCategory, type CitizenState, type NodeKind,
  type ProfessionId, type TerrainCode,
} from '../core/contracts';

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

/** Was ein Bürger dort tut, als Ergänzung zu „Rechtsklick:“. */
export const NODE_WORK: Record<NodeKind, string> = {
  broadleaf: 'Holz schlagen',
  conifer: 'Holz schlagen',
  birch: 'Holz schlagen',
  rock: 'Stein hauen',
  berries: 'Beeren pflücken',
};

export const ANIMAL_LABELS: Record<AnimalKind, string> = { deer: 'Hirsch', boar: 'Wildschwein', rabbit: 'Hase' };

export const ANIMAL_ACTIVITY: Record<AnimalState['activity'], string> = {
  graze: 'frisst',
  wander: 'streift umher',
  flee: 'flieht',
};

export const CITIZEN_ACTIVITY: Record<CitizenState['activity'], string> = {
  idle: 'ruht sich aus',
  walk: 'ist unterwegs',
  work: 'arbeitet',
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

export const PROFESSION_LABELS: Record<ProfessionId, string> = {
  carrier: 'Träger',
  builder: 'Baumeister',
  woodcutter: 'Holzfäller',
  stonemason: 'Steinmetz',
  hunter: 'Jäger',
  scholar: 'Gelehrter',
  planter: 'Plantagenbauer',
  scout: 'Späher',
  trader: 'Händler',
  diplomat: 'Diplomat',
  policeman: 'Polizist',
  innkeeper: 'Wirt',
  newsboy: 'Zeitungsjunge',
  banker: 'Bankier',
  priest: 'Priester',
  weaponsmith: 'Waffenschmied',
  cityFounder: 'Stadtgründer',
};
