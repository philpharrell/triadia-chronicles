import type { MapData, SettlementState, TilePos } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { BUILDINGS } from '../data/buildings';

/** Ab so vielen Einwohnern wächst das Gebiet, um eine Kachel je weitere Gruppe. */
const GROWS_FROM = 16;
const RESIDENTS_PER_TILE = 8;
const MAX_GROWTH = 4;

/** Mehr Bürger brauchen mehr Platz. Verlorenes Gebiet gibt es nicht, sonst stünden Häuser plötzlich draußen. */
export function growTerritory(city: SettlementState, residents: number): void {
  const extra = Math.min(MAX_GROWTH, Math.max(0, Math.floor((residents - GROWS_FROM) / RESIDENTS_PER_TILE)));
  city.territory = Math.max(city.territory, BUILDINGS.townHall.territory + extra);
}

/** Die Stadt, der ein Punkt gehört. Reichen mehrere Gebiete dorthin, gewinnt die nächste Mitte, bei Gleichstand die ältere. */
export function ownerOf(map: MapData, cities: readonly SettlementState[], pos: TilePos): SettlementState | null {
  let owner: SettlementState | null = null;
  let nearest = Infinity;
  for (const city of cities) {
    const distance = torusDistance(map, pos, city.center);
    if (distance > city.territory || distance >= nearest) continue;
    owner = city;
    nearest = distance;
  }
  return owner;
}

/** Abstand zweier Stadtmitten: Die Startgebiete berühren sich nicht. Was später dazuwächst, teilen sie nach der Nähe auf. */
export const isNearCity = (map: MapData, cities: readonly SettlementState[], center: TilePos): boolean => (
  cities.some((city) => torusDistance(map, center, city.center) < BUILDINGS.townHall.territory * 2)
);
