import type { BuildingState, SettlementState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { isRunning } from './buildingState';

const sumOf = (buildings: readonly BuildingState[], key: 'population' | 'storageBonus' | 'upkeep'): number =>
  buildings.reduce((total, b) => total + (isRunning(b) ? BUILDINGS[b.type][key] : 0), 0);

export const populationLimit = (buildings: readonly BuildingState[]): number => sumOf(buildings, 'population');
export const storageCapacity = (buildings: readonly BuildingState[]): number => sumOf(buildings, 'storageBonus');
export const totalUpkeep = (buildings: readonly BuildingState[]): number => sumOf(buildings, 'upkeep');

/** Bestände über einer gesunkenen Kapazität bleiben liegen, es kommt nur nichts mehr dazu. */
export function updateCapacity({ buildings, population, storage }: SettlementState): void {
  population.limit = populationLimit(buildings);
  storage.capacityPerGood = storageCapacity(buildings);
}
