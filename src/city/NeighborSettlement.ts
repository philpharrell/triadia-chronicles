import type { BuildingId, MapData, RealmState, SettlementState, TechId, TilePos } from '../core/contracts';
import { TECH_IDS } from '../core/contracts';
import { tileIndex, torusDistance } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { TECHNOLOGIES } from '../data/technologies';
import { createSettlement, pickCityName } from './createSettlement';
import { centerOf, floodFrom, footprintTiles, tilePos } from './ground';
import { rankSites } from './siteSearch';
import { surveyQuality, surveySite } from './siteSurvey';
import { erect } from './StartSettlement';
import { VillagePlan } from './villageLayout';
import type { PlannedBuilding } from './villageLayout';

/** So viele Kacheln liegen mindestens zwischen zwei Rathäusern. Gebiete samt Außenposten berühren sich dann noch nicht. */
export const MIN_NEIGHBOR_DISTANCE = 34;
/** Eine Kachel mehr Abstand wiegt so viel wie dieser Anteil eines Punkts beim Bauland. */
const DISTANCE_WEIGHT = 0.12;
/** So viele mögliche Dörfer werden höchstens verglichen. */
const MAX_SURVEYS = 60;
/** Ab dieser Güte ist ein Platz gut genug. */
const GOOD_QUALITY = 0.85;
/** Anteil der Häuser, deren Eingang nicht zum Rathaus zeigt. Das lockert das Dorf auf. */
const TURNED_SHARE = 0.4;

/** Reichlich, aber mit Platz für die ersten Lieferungen. Rathaus und Lagerhaus fassen zusammen 50 je Gut. */
const NEIGHBOR_STOCK = { wood: 35, stone: 30, food: 40, iron: 8, weapons: 10, special: 15, luxury: 12 } as const;

/** Winkel um das Rathaus und Wunschabstand der Mittelpunkte in Kacheln, große Gebäude zuerst. */
const NEIGHBOR_VILLAGE: readonly { type: BuildingId; angle: number; distance: number }[] = [
  { type: 'market', angle: 0.7, distance: 5.6 },
  { type: 'barracks', angle: 3.6, distance: 8.6 },
  { type: 'plantation', angle: 5.3, distance: 9.4 },
  { type: 'school', angle: 2.3, distance: 5 },
  { type: 'tavern', angle: 4.7, distance: 4.8 },
  { type: 'embassy', angle: 5.9, distance: 5.4 },
  { type: 'warehouse', angle: 3.1, distance: 5 },
  { type: 'luxuryFactory', angle: 4.4, distance: 8.4 },
  { type: 'largeHouse', angle: 1.6, distance: 5.8 },
  { type: 'smallHouse', angle: 1.2, distance: 8.6 },
  { type: 'smallHouse', angle: 2, distance: 8.8 },
  { type: 'smallHouse', angle: 2.7, distance: 8.6 },
  { type: 'smallOutpost', angle: 0.2, distance: 10.8 },
];

/** Technologien, die das Dorf nicht an einem Gebäude erkennen lässt: die Grundtruppen. */
const BASIC_TECHS: readonly TechId[] = ['warfare'];

function planNeighbor(map: MapData, center: TilePos, rng: () => number): PlannedBuilding[] | null {
  const plan = new VillagePlan(map, center);
  const { size: hallSize, territory } = BUILDINGS.townHall;
  if (!plan.fits(center.x - 1, center.y - 1, hallSize)) return null;
  plan.add('townHall', center.x - 1, center.y - 1);
  const middle = { x: center.x + 0.5, y: center.y + 0.5 };
  const turn = rng() * Math.PI * 2;
  for (const { type, angle, distance } of NEIGHBOR_VILLAGE) {
    const { size } = BUILDINGS[type];
    const direction = turn + angle + (rng() - 0.5) * 0.3;
    const reach = distance + (rng() - 0.5) * 1.2;
    const spot = plan.spotNear(size, 0.5 + Math.cos(direction) * reach, 0.5 + Math.sin(direction) * reach, territory, rng);
    if (!spot) return null;
    const isInside = footprintTiles(map, spot.x, spot.y, size, 0).every((tile) => {
      const { x, y } = tilePos(map, tile);
      return torusDistance(map, { x: x + 0.5, y: y + 0.5 }, middle) <= territory;
    });
    if (!isInside) return null;
    plan.add(type, spot.x, spot.y, rng() < TURNED_SHARE);
  }
  return plan.buildings;
}

/** Alles, was das Volk für seine Gebäude und Grundtruppen gelernt haben muss, samt Voraussetzungen. */
function knowledge(types: readonly BuildingId[]): TechId[] {
  const needed = new Set<TechId>(BASIC_TECHS);
  for (const type of types) {
    const { requiresTech } = BUILDINGS[type];
    if (requiresTech) needed.add(requiresTech);
  }
  for (const id of needed) for (const required of TECHNOLOGIES[id].requires) needed.add(required);
  return TECH_IDS.filter((id) => needed.has(id));
}

/** Weit weg von allen anderen und trotzdem gutes Bauland. Null, wenn kein Platz bleibt. */
function findSite(map: MapData, cities: readonly SettlementState[], rng: () => number): PlannedBuilding[] | null {
  const door = cities[0]?.buildings.find(({ type }) => type === 'townHall')?.door;
  // Händler und Truppen kommen nur zu Fuß.
  const land = door ? floodFrom(map, tileIndex(map, door.x, door.y)).tiles : null;
  const sites = rankSites(map, rng)
    .map(({ x, y, score }) => {
      const middle = { x: x + 0.5, y: y + 0.5 };
      const distance = Math.min(map.width, ...cities.map(({ center }) => torusDistance(map, middle, center)));
      return { x, y, distance, value: score + distance * DISTANCE_WEIGHT };
    })
    .filter(({ x, y, distance }) => distance >= MIN_NEIGHBOR_DISTANCE && (!land || land[tileIndex(map, x, y)] === 1))
    .sort((a, b) => b.value - a.value);
  let best: PlannedBuilding[] | null = null;
  let bestQuality = -1;
  let surveys = 0;
  for (const site of sites) {
    if (surveys >= MAX_SURVEYS) break;
    const plan = planNeighbor(map, site, rng);
    const survey = plan && surveySite(map, plan);
    if (!survey) continue;
    surveys += 1;
    const quality = surveyQuality(survey);
    if (quality >= GOOD_QUALITY) return plan;
    if (quality > bestQuality) {
      best = plan;
      bestQuality = quality;
    }
  }
  return best;
}

/** Fertiges Dorf eines Nachbarvolks samt dem Wissen, das dazugehört. Null, wenn die Karte keinen Platz bietet. */
export function createNeighborSettlement(
  map: MapData, realm: RealmState, cities: readonly SettlementState[], rng: () => number, nextId: () => number,
): SettlementState | null {
  const plans = findSite(map, cities, rng);
  const [hall] = plans ?? [];
  if (!plans || !hall) return null;
  const { nation, research } = realm;
  const id = nextId();
  const buildings = plans.map((plan) => erect(map, nation, plan, nextId()));
  research.known = [...new Set([...research.known, ...knowledge(plans.map(({ type }) => type))])];
  return createSettlement({
    id,
    realmId: realm.id,
    nation,
    name: pickCityName(nation, cities.map(({ name }) => name), rng),
    center: centerOf(map, hall),
    buildings,
    stock: NEIGHBOR_STOCK,
  });
}
