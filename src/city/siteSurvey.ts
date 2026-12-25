import { Terrain } from '../core/contracts';
import type { MapData } from '../core/contracts';
import { tileIndex, torusDistance } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { centerOf, floodFrom, footprintTiles, tilePos } from './ground';
import type { PlannedBuilding } from './villageLayout';

/** Was ein Startplatz bietet. Rohstoffe zählen nur, wenn man sie zu Fuß erreicht. */
export interface SiteSurvey {
  /** Zusammenhängend begehbare Kacheln. */
  area: number;
  /** Freie Bauplätze für 3×3-Gebäude im Hoheitsgebiet, samt Abstand zueinander. */
  spots: number;
  trees: number;
  rocks: number;
  berries: number;
  /** Wasserkacheln in Sichtweite. */
  water: number;
}

/** Ab diesen Werten gilt ein Platz als gut. */
const WANTED: SiteSurvey = { area: 400, spots: 6, trees: 25, rocks: 4, berries: 2, water: 6 };
const SPOT_SIZE = 3;
/** Rohstoffe dürfen etwas außerhalb des Hoheitsgebiets liegen. */
const RESOURCE_MARGIN = 3;

/** Prüft das Umfeld eines geplanten Dorfs, oder null, wenn eine Tür nicht erreichbar ist. */
export function surveySite(map: MapData, plan: readonly PlannedBuilding[]): SiteSurvey | null {
  const hall = plan[0];
  if (!hall) return null;
  const walls = plan.flatMap((b) => footprintTiles(map, b.x, b.y, b.size, 0));
  const region = floodFrom(map, tileIndex(map, hall.door.x, hall.door.y), walls);
  if (!plan.every((b) => region.tiles[tileIndex(map, b.door.x, b.door.y)] === 1)) return null;

  const center = centerOf(map, hall);
  const { territory } = BUILDINGS.townHall;
  const survey: SiteSurvey = { area: region.count, spots: 0, trees: 0, rocks: 0, berries: 0, water: 0 };
  for (const node of map.nodes.values()) {
    if (torusDistance(map, center, node) > territory + RESOURCE_MARGIN) continue;
    if (region.tiles[tileIndex(map, node.x, node.y)] !== 1) continue;
    if (node.kind === 'rock') survey.rocks += 1;
    else if (node.kind === 'berries') survey.berries += 1;
    else survey.trees += 1;
  }

  const taken = new Set(plan.flatMap((b) => footprintTiles(map, b.x, b.y, b.size, 1)));
  const isFree = (tile: number): boolean => {
    if (region.tiles[tile] !== 1 || map.nodeAt[tile] !== -1 || taken.has(tile)) return false;
    const { x, y } = tilePos(map, tile);
    return torusDistance(map, center, { x: x + 0.5, y: y + 0.5 }) <= territory;
  };
  for (let dy = -territory; dy <= territory; dy++) {
    for (let dx = -territory; dx <= territory; dx++) {
      const x = Math.floor(center.x) + dx;
      const y = Math.floor(center.y) + dy;
      if (map.terrain[tileIndex(map, x, y)] === Terrain.Water) survey.water += 1;
      else if (footprintTiles(map, x, y, SPOT_SIZE, 0).every(isFree)) {
        survey.spots += 1;
        for (const tile of footprintTiles(map, x, y, SPOT_SIZE, 1)) taken.add(tile);
      }
    }
  }
  return survey;
}

/** 0..1, genau 1, wenn alle Wünsche erfüllt sind. */
export function surveyQuality(survey: SiteSurvey): number {
  const keys = ['area', 'spots', 'trees', 'rocks', 'berries', 'water'] as const;
  const sum = keys.reduce((total, key) => total + Math.min(1, survey[key] / WANTED[key]), 0);
  return sum / keys.length;
}
