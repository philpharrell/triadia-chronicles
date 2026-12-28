import { Terrain } from '../core/contracts';
import type { BuildingId, Facing, MapData, TilePos } from '../core/contracts';
import { wrap } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { doorOptions, footprintTiles } from './ground';
import type { Footprint } from './ground';

export interface PlannedBuilding extends Footprint {
  type: BuildingId;
  door: TilePos;
  facing: Facing;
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
export class VillagePlan {
  readonly buildings: PlannedBuilding[] = [];
  private readonly reserved = new Set<number>();
  private readonly middle: TilePos;

  constructor(private readonly map: MapData, private readonly center: TilePos) {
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

  /** Mit `turned` zeigt der Eingang auf die Seite, die vom Rathaus weiter weg liegt. */
  add(type: BuildingId, rawX: number, rawY: number, turned = false): void {
    const { size } = BUILDINGS[type];
    const place = { x: wrap(rawX, this.map.width), y: wrap(rawY, this.map.height), size };
    for (const tile of footprintTiles(this.map, place.x, place.y, size, 1)) this.reserved.add(tile);
    const [near, far] = doorOptions(this.map, place, this.middle);
    const { facing, ...door } = turned ? far : near;
    this.buildings.push({ type, ...place, door, facing });
  }

  /** Bester freier Platz nahe dem Wunschort, der in Kacheln von der Dorfmitte aus zählt. */
  spotNear(size: number, targetX: number, targetY: number, reach: number, rng: () => number): TilePos | null {
    let best: TilePos | null = null;
    let bestScore = Infinity;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const miss = Math.hypot(dx + size / 2 - targetX, dy + size / 2 - targetY);
        if (miss > MAX_TARGET_MISS) continue;
        const x = this.center.x + dx;
        const y = this.center.y + dy;
        if (!this.fits(x, y, size)) continue;
        const score = miss + this.penalty(x, y, size) + rng() * 0.9;
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }
    return best;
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
    const best = plan.spotNear(size, 0.5 + Math.cos(direction) * reach, 0.5 + Math.sin(direction) * reach, SEARCH_RADIUS, rng);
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
