import type {
  BuildGood, BuildingState, Refusal, RubbleState, SimContext, SimState,
} from '../core/contracts';
import { usedMaterial } from './construction';
import { footprintTiles, isWalkable, tilePos } from './ground';

/**
 * Warum das Gebäude nicht abgerissen werden darf, sonst null.
 * Die letzte Schule bleibt immer: Ohne sie könnte ein fehlender Beruf die Stadt für immer lahmlegen.
 */
export function demolitionRefusal(state: SimState, building: BuildingState): Refusal | null {
  if (building.type === 'townHall') return 'notAllowed';
  if (building.type !== 'school' || building.construction < 1) return null;
  const otherSchool = state.settlement.buildings.some(
    (b) => b !== building && b.type === 'school' && b.construction >= 1,
  );
  return otherSchool ? null : 'lastSchool';
}

/** Unverbautes Material einer Baustelle kommt ins Lager zurück, soweit Platz ist. */
export function returnMaterial({ storage }: SimState, building: BuildingState): void {
  if (building.construction >= 1) return;
  const used = usedMaterial(building);
  for (const good of ['wood', 'stone'] as const satisfies readonly BuildGood[]) {
    const room = Math.max(0, storage.capacityPerGood - storage.stock[good]);
    storage.stock[good] += Math.min(room, building.delivered[good] - used[good]);
  }
}

/** Steine im Bauschutt: die Hälfte des verbauten Steins, mindestens einer. Eine unberührte Baustelle hinterlässt nichts. */
export function rubbleStones(building: BuildingState): number {
  if (building.construction <= 0) return 0;
  return Math.max(1, Math.floor(usedMaterial(building).stone / 2));
}

/** Verteilt ganze Steine möglichst gleichmäßig auf höchstens `places` Haufen. */
export function splitStones(stones: number, places: number): number[] {
  const piles = Math.min(stones, places);
  return Array.from({ length: piles }, (_, i) => Math.floor(stones / piles) + (i < stones % piles ? 1 : 0));
}

/** Legt den Bauschutt auf die frei gewordene Grundfläche, ein Haufen je Kachel. */
export function leaveRubble({ state, nextId }: SimContext, building: BuildingState): void {
  const { map, rubble } = state;
  const ground = footprintTiles(map, building.x, building.y, building.size, 0).filter((tile) => isWalkable(map, tile));
  const piles = splitStones(rubbleStones(building), ground.length);
  piles.forEach((stone, i) => {
    const tile = ground[Math.floor((i * ground.length) / piles.length)];
    if (tile === undefined) return;
    rubble.push({ id: nextId(), ...tilePos(map, tile), nation: building.nation, stone, maxStone: stone });
  });
}

/** Nimmt ganze Steine, leerer Schutt verschwindet. */
export function takeStones(rubble: RubbleState[], id: number, amount: number): number {
  const index = rubble.findIndex((entry) => entry.id === id);
  const entry = rubble[index];
  if (!entry) return 0;
  const taken = Math.max(0, Math.min(Math.floor(amount), entry.stone));
  entry.stone -= taken;
  if (entry.stone <= 0) rubble.splice(index, 1);
  return taken;
}
