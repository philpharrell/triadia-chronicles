import { Terrain } from '../core/contracts';
import type { BuildingState, MapData, NationId, SettlementState, TilePos } from '../core/contracts';
import { wrap } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { rankSites } from './siteSearch';
import {
  COMPACT_RADIUS, footprintTiles, planCompactVillage, planVillage, walkableAreaFromDoors,
} from './villageLayout';
import type { PlannedBuilding } from './villageLayout';

const CITY_NAMES: Record<NationId, readonly string[]> = {
  azurier: ['Blaubrunn', 'Schnurrhafen', 'Pilzingen', 'Kesselbach'],
  sylvaris: ['Goldlaub', 'Silberhain', 'Eschenwacht', 'Morgenlichtung'],
  khitari: ['Bernsteinbau', 'Wabenfels', 'Sirrgrund', 'Chitinheim'],
};

/** Erst Bauplätze mit viel begehbarem Umland, dann auch kleine Inseln. */
const MIN_WALKABLE_AREAS = [400, 1] as const;

function findVillage(map: MapData, sites: readonly TilePos[], rng: () => number): PlannedBuilding[] | null {
  for (const minArea of MIN_WALKABLE_AREAS) {
    for (const site of sites) {
      const plan = planVillage(map, site, rng);
      if (plan && walkableAreaFromDoors(map, plan) >= minArea) return plan;
    }
  }
  return null;
}

/** Letzter Ausweg: legt eine Fläche trocken, auf die das kompakte Dorf sicher passt. */
function reclaimVillage(map: MapData, center: TilePos, rng: () => number): PlannedBuilding[] {
  const size = COMPACT_RADIUS * 2 + 1;
  for (const tile of footprintTiles(map, center.x - COMPACT_RADIUS, center.y - COMPACT_RADIUS, size, 0)) {
    if (map.terrain[tile] === Terrain.Water) map.terrain[tile] = Terrain.Grass;
  }
  return planCompactVillage(map, center, rng);
}

function removeNode(map: MapData, tile: number): void {
  const id = map.nodeAt[tile];
  if (id === undefined || id === -1) return;
  map.nodes.delete(id);
  map.nodeAt[tile] = -1;
}

/** Trägt ein geplantes Gebäude in die Karte ein und räumt Grundfläche und Rand frei (der Eingang liegt im Rand). */
function erect(map: MapData, nation: NationId, plan: PlannedBuilding, id: number): BuildingState {
  const { type, x, y, size, door } = plan;
  for (const tile of footprintTiles(map, x, y, size, 1)) removeNode(map, tile);
  for (const tile of footprintTiles(map, x, y, size, 0)) map.buildingAt[tile] = id;
  const { maxHp } = BUILDINGS[type];
  return { id, type, nation, x, y, size, hp: maxHp, maxHp, construction: 1, door };
}

/** Fertiges Vorschaudorf für Phase 1. Liefert immer eine Siedlung (Karte mindestens 17×17 Kacheln). */
export function createPreviewSettlement(
  map: MapData,
  nation: NationId,
  rng: () => number,
  nextId: () => number,
): SettlementState {
  const sites = rankSites(map, rng);
  const fallback = sites[0] ?? { x: Math.floor(map.width / 2), y: Math.floor(map.height / 2) };
  const plans = findVillage(map, sites, rng) ?? reclaimVillage(map, fallback, rng);
  const id = nextId();
  const buildings = plans.map((plan) => erect(map, nation, plan, nextId()));
  const hall = plans.find((plan) => plan.type === 'townHall') ?? { ...fallback, size: 1 };
  const names = CITY_NAMES[nation];
  return {
    id,
    name: names[Math.floor(rng() * names.length)] ?? 'Neustadt',
    nation,
    center: { x: wrap(hall.x + hall.size / 2, map.width), y: wrap(hall.y + hall.size / 2, map.height) },
    territory: BUILDINGS.townHall.territory,
    buildings,
  };
}
