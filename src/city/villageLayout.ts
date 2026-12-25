import { Terrain } from '../core/contracts';
import type { BuildingId, MapData, TilePos } from '../core/contracts';
import { wrap } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { doorOptions, footprintTiles } from './ground';
import type { Footprint } from './ground';

export interface PlannedBuilding extends Footprint {
  type: BuildingId;
  door: TilePos;
}

interface Placement {
  type: BuildingId;
  /** Winkel um das Rathaus und Wunschabstand der Mittelpunkte in Kacheln. */
  angle: number;
  distance: number;
}

/** Zwei Gebäude an verschiedenen Seiten des Rathauses, der übrige Platz bleibt frei. */
const START_VILLAGE: readonly Placement[] = [
  { type: 'smallHouse', angle: 0, distance: 5 },
  { type: 'school', angle: 2.2, distance: 5.2 },
];

/** Feste Anordnung relativ zur Mitte, reicht samt Rand höchstens COMPACT_RADIUS weit. */
const COMPACT_VILLAGE: readonly { type: BuildingId; x: number; y: number }[] = [
  { type: 'townHall', x: -1, y: -1 },
  { type: 'smallHouse', x: -5, y: -2 },
  { type: 'school', x: 4, y: -2 },
];
export const COMPACT_RADIUS = 8;

const SEARCH_RADIUS = 10;
const MAX_TARGET_MISS = 4.5;

/** Sammelt Gebäude und hält deren Grundflächen samt einer Kachel Rand frei. */
class VillagePlan {
  readonly buildings: PlannedBuilding[] = [];
  private readonly reserved = new Set<number>();
  private readonly middle: TilePos;

  constructor(private readonly map: MapData, center: TilePos) {
    this.middle = { x: center.x + 0.5, y: center.y + 0.5 };
  }

  fits(x: number, y: number, size: number): boolean {
    const { map, reserved } = this;
    return (
      footprintTiles(map, x, y, size, 1).every(
        (tile) => map.terrain[tile] !== Terrain.Water && map.buildingAt[tile] === -1,
      ) && footprintTiles(map, x, y, size, 0).every((tile) => !reserved.has(tile))
    );
  }

  add(type: BuildingId, rawX: number, rawY: number): void {
    const { size } = BUILDINGS[type];
    const place = { x: wrap(rawX, this.map.width), y: wrap(rawY, this.map.height), size };
    for (const tile of footprintTiles(this.map, place.x, place.y, size, 1)) this.reserved.add(tile);
    const [door] = doorOptions(this.map, place, this.middle);
    this.buildings.push({ type, ...place, door });
  }

  /** Strafe für Sand und Fels sowie für Reihen, damit das Dorf gewachsen wirkt. */
  penalty(x: number, y: number, size: number): number {
    const ground = footprintTiles(this.map, x, y, size, 0);
    const poor = ground.filter((tile) => {
      const terrain = this.map.terrain[tile];
      return terrain === Terrain.Sand || terrain === Terrain.Rocky;
    }).length;
    const wx = wrap(x, this.map.width);
    const wy = wrap(y, this.map.height);
    const aligned = this.buildings.filter((b) => b.x === wx || b.y === wy).length;
    return (poor / ground.length) * 1.5 + aligned * 0.5;
  }
}

/** Lockeres Startdorf um `center`, oder null, wenn der Platz nicht reicht. Das Rathaus steht immer an erster Stelle. */
export function planVillage(map: MapData, center: TilePos, rng: () => number): PlannedBuilding[] | null {
  const plan = new VillagePlan(map, center);
  if (!plan.fits(center.x - 1, center.y - 1, BUILDINGS.townHall.size)) return null;
  plan.add('townHall', center.x - 1, center.y - 1);

  const turn = rng() * Math.PI * 2;
  for (const { type, angle, distance } of START_VILLAGE) {
    const { size } = BUILDINGS[type];
    const direction = turn + angle + (rng() - 0.5) * 0.4;
    const reach = distance + (rng() - 0.5) * 1.6;
    const targetX = 0.5 + Math.cos(direction) * reach;
    const targetY = 0.5 + Math.sin(direction) * reach;
    let best: TilePos | null = null;
    let bestScore = Infinity;
    for (let dy = -SEARCH_RADIUS; dy <= SEARCH_RADIUS; dy++) {
      for (let dx = -SEARCH_RADIUS; dx <= SEARCH_RADIUS; dx++) {
        const miss = Math.hypot(dx + size / 2 - targetX, dy + size / 2 - targetY);
        if (miss > MAX_TARGET_MISS) continue;
        const x = center.x + dx;
        const y = center.y + dy;
        if (!plan.fits(x, y, size)) continue;
        const score = miss + plan.penalty(x, y, size) + rng() * 0.9;
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }
    if (!best) return null;
    plan.add(type, best.x, best.y);
  }
  return plan.buildings;
}

/** Feste Notlösung. Setzt voraus, dass das Umfeld im COMPACT_RADIUS begehbar ist. */
export function planCompactVillage(map: MapData, center: TilePos): PlannedBuilding[] {
  const plan = new VillagePlan(map, center);
  for (const { type, x, y } of COMPACT_VILLAGE) plan.add(type, center.x + x, center.y + y);
  return plan.buildings;
}
