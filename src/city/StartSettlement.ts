import { Terrain } from '../core/contracts';
import type { BuildingState, MapData, NationId, SettlementState, TilePos } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { createBuilding } from './buildingState';
import { centerOf, footprintTiles } from './ground';
import { rankSites } from './siteSearch';
import { surveyQuality, surveySite } from './siteSurvey';
import { COMPACT_RADIUS, planCompactVillage, planVillage } from './villageLayout';
import type { PlannedBuilding } from './villageLayout';

const CITY_NAMES: Record<NationId, readonly string[]> = {
  azurier: ['Blaubrunn', 'Schnurrhafen', 'Pilzingen', 'Kesselbach'],
  sylvaris: ['Goldlaub', 'Silberhain', 'Eschenwacht', 'Morgenlichtung'],
  khitari: ['Bernsteinbau', 'Wabenfels', 'Sirrgrund', 'Chitinheim'],
};

/** So viele mögliche Dörfer werden höchstens verglichen, falls keines alle Wünsche erfüllt. */
const MAX_SURVEYS = 150;
/** Weniger Bauplätze wären ein Start ohne Zukunft. */
const MIN_SPOTS = 2;

/** Der erste rundum gute Platz, sonst der beste brauchbare. */
function findVillage(map: MapData, sites: readonly TilePos[], rng: () => number): PlannedBuilding[] | null {
  let best: PlannedBuilding[] | null = null;
  let bestQuality = -1;
  let surveys = 0;
  for (const site of sites) {
    if (surveys >= MAX_SURVEYS) break;
    const plan = planVillage(map, site, rng);
    if (!plan) continue;
    surveys += 1;
    const survey = surveySite(map, plan);
    if (!survey || survey.spots < MIN_SPOTS) continue;
    const quality = surveyQuality(survey);
    if (quality >= 1) return plan;
    if (quality > bestQuality) {
      best = plan;
      bestQuality = quality;
    }
  }
  return best;
}

/** Letzter Ausweg: legt eine Fläche trocken, auf die das kompakte Dorf sicher passt. */
function reclaimVillage(map: MapData, center: TilePos): PlannedBuilding[] {
  const size = COMPACT_RADIUS * 2 + 1;
  for (const tile of footprintTiles(map, center.x - COMPACT_RADIUS, center.y - COMPACT_RADIUS, size, 0)) {
    if (map.terrain[tile] === Terrain.Water) map.terrain[tile] = Terrain.Grass;
  }
  return planCompactVillage(map, center);
}

/** Trägt ein geplantes Gebäude in die Karte ein und räumt Grundfläche und Rand frei (die Tür liegt im Rand). */
function erect(map: MapData, nation: NationId, plan: PlannedBuilding, id: number): BuildingState {
  const { type, x, y, size, door } = plan;
  for (const tile of footprintTiles(map, x, y, size, 1)) {
    const node = map.nodeAt[tile] ?? -1;
    if (node === -1) continue;
    map.nodes.delete(node);
    map.nodeAt[tile] = -1;
    map.nodesRevision += 1;
  }
  for (const tile of footprintTiles(map, x, y, size, 0)) map.buildingAt[tile] = id;
  return createBuilding({ id, type, nation, x, y, door, finished: true });
}

/**
 * Spielstart: Rathaus, kleines Wohnhaus und Schule stehen fertig auf einem Platz mit Bauland,
 * Bäumen, Felsen und Wasser. Liefert immer eine Siedlung (Karte mindestens 17×17 Kacheln).
 */
export function createStartSettlement(
  map: MapData,
  nation: NationId,
  rng: () => number,
  nextId: () => number,
): SettlementState {
  const sites = rankSites(map, rng);
  const middle = { x: Math.floor(map.width / 2), y: Math.floor(map.height / 2) };
  const plans = findVillage(map, sites, rng) ?? reclaimVillage(map, sites[0] ?? middle);
  const id = nextId();
  const buildings = plans.map((plan) => erect(map, nation, plan, nextId()));
  const names = CITY_NAMES[nation];
  return {
    id,
    name: names[Math.floor(rng() * names.length)] ?? 'Neustadt',
    nation,
    center: centerOf(map, plans[0] ?? { ...middle, size: 1 }),
    territory: BUILDINGS.townHall.territory,
    buildings,
  };
}
