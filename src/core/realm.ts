/** Nachschlagen von Reichen, Städten und freigeschalteten Technologien. Ohne eigenen Zustand. */
import type { BuildingState, DiplomaticStance, RealmState, SettlementState, SimState, TechEffects, TechId } from './contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { RESTORE_SHARE } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';

export function playerRealm({ realms }: SimState): RealmState {
  const [first] = realms;
  if (!first) throw new Error('Ohne Reich gibt es kein Spiel.');
  return first;
}

export const cityById = ({ cities }: SimState, id: number | null): SettlementState | null => (
  cities.find((city) => city.id === id) ?? null
);

export const citiesOf = ({ cities }: SimState, realmId: number): SettlementState[] => (
  cities.filter((city) => city.realmId === realmId)
);

export function realmOf({ realms }: SimState, city: SettlementState): RealmState {
  const realm = realms.find(({ id }) => id === city.realmId);
  if (!realm) throw new Error(`Die Stadt ${city.name} gehört zu keinem Reich.`);
  return realm;
}

export function buildingById({ cities }: SimState, id: number | null): BuildingState | null {
  for (const { buildings } of cities) {
    const found = buildings.find((building) => building.id === id);
    if (found) return found;
  }
  return null;
}

export const cityOfBuilding = ({ cities }: SimState, id: number): SettlementState | null => (
  cities.find(({ buildings }) => buildings.some((building) => building.id === id)) ?? null
);

export const knows = ({ research }: RealmState, tech: TechId | null): boolean => tech === null || research.known.includes(tech);

/** Produkt aller Faktoren aus erforschten Technologien, 1 ohne Wirkung. */
export const techFactor = ({ research }: RealmState, effect: keyof TechEffects): number => (
  research.known.reduce((product, tech) => product * (TECHNOLOGIES[tech].effects?.[effect] ?? 1), 1)
);

/** Gold, um den Zustand ganz herzustellen, 0 bei einem unbeschädigten Gebäude oder einer Baustelle. */
export function restorePrice(realm: RealmState, { type, hp, maxHp, construction }: BuildingState): number {
  if (construction < 1 || hp >= maxHp) return 0;
  const full = BUILDINGS[type].cost.gold * RESTORE_SHARE * techFactor(realm, 'restoreCost') * NATIONS[realm.nation].bonus.restoreCost;
  return Math.max(1, Math.ceil(full * (1 - hp / maxHp)));
}

export function realmById({ realms }: SimState, id: number): RealmState | null {
  return realms.find((realm) => realm.id === id) ?? null;
}

/** Verhältnis zweier Reiche. Mit sich selbst herrscht Frieden. */
export function stanceBetween({ relations }: SimState, a: number, b: number): DiplomaticStance {
  if (a === b) return 'peace';
  return relations.find((entry) => (entry.a === a && entry.b === b) || (entry.a === b && entry.b === a))?.stance ?? 'truce';
}

export const atWar = (state: SimState, a: number, b: number): boolean => stanceBetween(state, a, b) === 'war';

/** Verloren ohne eigene Stadt, gewonnen, wenn kein Nachbar mehr eine hat. */
export function outcomeOf({ realms: [player, ...others] }: SimState): 'won' | 'lost' | null {
  if (player?.defeated) return 'lost';
  return others.length > 0 && others.every(({ defeated }) => defeated) ? 'won' : null;
}
