import type { MapData, SettlementState, TilePos } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { isRunning } from './buildingState';
import { centerOf } from './ground';

/** Ab so vielen Einwohnern wächst das Gebiet, um eine Kachel je weitere Gruppe. */
const GROWS_FROM = 16;
const RESIDENTS_PER_TILE = 8;
const MAX_GROWTH = 4;

/** Mehr Bürger brauchen mehr Platz. Verlorenes Gebiet gibt es nicht, sonst stünden Häuser plötzlich draußen. */
export function growTerritory(city: SettlementState, residents: number): void {
  const extra = Math.min(MAX_GROWTH, Math.max(0, Math.floor((residents - GROWS_FROM) / RESIDENTS_PER_TILE)));
  city.territory = Math.max(city.territory, BUILDINGS.townHall.territory + extra);
}

/** Fertige, laufende Außenposten der Stadt. Die Liste bleibt dieselbe, solange sich nichts ändert. */
export function updateOutposts(map: MapData, city: SettlementState): void {
  const next = city.buildings
    .filter((b) => BUILDINGS[b.type].territory > 0 && b.type !== 'townHall' && isRunning(b))
    .map((b) => ({ ...centerOf(map, b), radius: BUILDINGS[b.type].territory }));
  const { outposts } = city;
  const isSame = next.length === outposts.length
    && next.every(({ x, y, radius }, i) => outposts[i]?.x === x && outposts[i].y === y && outposts[i].radius === radius);
  if (!isSame) city.outposts = next;
}

/**
 * Die Stadt, der ein Punkt gehört. Reichen mehrere Gebiete dorthin, gewinnt die nächste Mitte, bei Gleichstand die ältere.
 * Außenposten zählen erst danach: Niemand baut sich in das Kernland einer anderen Stadt hinein.
 */
export function ownerOf(map: MapData, cities: readonly SettlementState[], pos: TilePos): SettlementState | null {
  return nearestOf(map, cities, pos, ({ center, territory }) => [{ ...center, radius: territory }])
    ?? nearestOf(map, cities, pos, ({ outposts }) => outposts);
}

function nearestOf(
  map: MapData, cities: readonly SettlementState[], pos: TilePos, areasOf: (city: SettlementState) => SettlementState['outposts'],
): SettlementState | null {
  let owner: SettlementState | null = null;
  let nearest = Infinity;
  for (const city of cities) {
    for (const area of areasOf(city)) {
      const distance = torusDistance(map, pos, area);
      if (distance > area.radius || distance >= nearest) continue;
      owner = city;
      nearest = distance;
    }
  }
  return owner;
}

/**
 * Abstand zweier Stadtmitten: Die Startgebiete berühren sich nicht. Was später dazuwächst, teilen sie nach der Nähe auf.
 * Auch im Umkreis eines Außenpostens entsteht keine neue Stadt.
 */
export const isNearCity = (map: MapData, cities: readonly SettlementState[], center: TilePos): boolean => (
  cities.some((city) => torusDistance(map, center, city.center) < BUILDINGS.townHall.territory * 2)
  || ownerOf(map, cities, center) !== null
);
