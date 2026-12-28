/** Wer am Spielstart in einer Stadt lebt und wo. */
import type { BuildingState, ProfessionId, RealmState, SettlementState } from '../core/contracts';
import { operatorOf } from '../citizens/jobs/board';
import { isSite } from '../citizens/town';

export const START_CITIZENS: readonly ProfessionId[] = [
  'builder', 'woodcutter', 'carrier', 'carrier', 'carrier', 'carrier',
];
/** Nachbarn bauen nichts, sie brauchen Nahrung, Holz und Träger. */
export const NEIGHBOR_CITIZENS: readonly ProfessionId[] = [
  'woodcutter', 'hunter', 'carrier', 'carrier', 'carrier', 'carrier',
];

export interface Starter { readonly profession: ProfessionId; readonly building: BuildingState | null }

/** In einem Dorf der Nachbarn ist jeder Betreiberposten von Anfang an besetzt. */
export function startCrew({ controller }: RealmState, { buildings }: SettlementState): Starter[] {
  const atDoors = (professions: readonly ProfessionId[]): Starter[] => (
    professions.map((profession, i) => ({ profession, building: buildings[i % Math.max(1, buildings.length)] ?? null }))
  );
  if (controller === 'player') return atDoors(START_CITIZENS);
  const operators = buildings.flatMap((building) => {
    const profession = isSite(building) ? null : operatorOf(building);
    return profession ? [{ profession, building }] : [];
  });
  return [...operators, ...atDoors(NEIGHBOR_CITIZENS)];
}
