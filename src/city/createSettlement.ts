import type { BuildingState, GoodAmounts, NationId, SettlementState, TilePos } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { createTradeRules } from '../data/trade';
import { populationLimit, storageCapacity, totalUpkeep } from './capacity';
import { START_MOTIVATION } from './morale';

const CITY_NAMES: Record<NationId, readonly string[]> = {
  azurier: ['Blaubrunn', 'Schnurrhafen', 'Pilzingen', 'Kesselbach'],
  sylvaris: ['Goldlaub', 'Silberhain', 'Eschenwacht', 'Morgenlichtung'],
  khitari: ['Bernsteinbau', 'Wabenfels', 'Sirrgrund', 'Chitinheim'],
};

export interface NewSettlement {
  id: number;
  realmId: number;
  nation: NationId;
  name: string;
  center: TilePos;
  buildings: BuildingState[];
  stock: GoodAmounts;
}

/** Ein noch freier Name. Sind alle vergeben, wird gezählt: „Neu-Goldlaub“, „Neu-Goldlaub 2“. */
export function pickCityName(nation: NationId, taken: readonly string[], rng: () => number): string {
  const names = CITY_NAMES[nation];
  const free = names.filter((name) => !taken.includes(name));
  const pool = free.length > 0 ? free : names;
  const name = pool[Math.floor(rng() * pool.length)] ?? 'Neustadt';
  if (free.length > 0) return name;
  let next = `Neu-${name}`;
  for (let count = 2; taken.includes(next); count += 1) next = `Neu-${name} ${count}`;
  return next;
}

/** Vollständig vorbelegte Stadt, für den Spielstart und für jede Gründung. */
export function createSettlement({ id, realmId, nation, name, center, buildings, stock }: NewSettlement): SettlementState {
  return {
    id, realmId, name, nation, center, buildings,
    territory: BUILDINGS.townHall.territory,
    outposts: [],
    trade: createTradeRules(),
    clearing: [],
    alarmUntil: 0,
    storage: {
      stock: { wood: 0, stone: 0, food: 0, iron: 0, weapons: 0, special: 0, luxury: 0, ...stock },
      delicacies: { azurier: 0, sylvaris: 0, khitari: 0 },
      capacityPerGood: storageCapacity(buildings),
      specialToFoodPercent: 50,
    },
    population: { limit: populationLimit(buildings), growth: 0, hunger: 'none' },
    morale: { motivation: START_MOTIVATION, causes: [], crime: 0, wishes: [], tempo: 1 },
    budget: { taxIncome: 0, upkeep: totalUpkeep(buildings) },
  };
}
