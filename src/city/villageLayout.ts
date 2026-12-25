import { Terrain } from '../core/contracts';
import type { BuildingId, MapData, TilePos } from '../core/contracts';
import { tileIndex, wrap, wrapDelta } from '../core/torus';
import { BUILDINGS } from '../data/buildings';

export interface PlannedBuilding extends TilePos {
  type: BuildingId;
  size: number;
  door: TilePos;
}

interface Placement {
  type: BuildingId;
  /** Winkel um das Rathaus und Wunschabstand der Mittelpunkte in Kacheln. */
  angle: number;
  distance: number;
}

/** Wohnviertel auf einer Seite, Versorgung gegenüber, der Turm am Rand. */
const VILLAGE: readonly Placement[] = [
  { type: 'smallHouse', angle: 0, distance: 5.5 },
  { type: 'smallHouse', angle: 0.8, distance: 6 },
  { type: 'smallHouse', angle: 1.6, distance: 5.5 },
  { type: 'school', angle: 2.6, distance: 5.2 },
  { type: 'warehouse', angle: 3.5, distance: 5.2 },
  { type: 'plantation', angle: 4.4, distance: 7 },
  { type: 'watchtower', angle: 5.35, distance: 7.5 },
];

/** Geprüfte feste Anordnung relativ zur Mitte, reicht samt Rand höchstens COMPACT_RADIUS weit. */
const COMPACT_VILLAGE: readonly { type: BuildingId; x: number; y: number }[] = [
  { type: 'townHall', x: -1, y: -1 },
  { type: 'school', x: 4, y: -2 },
  { type: 'warehouse', x: 3, y: 3 },
  { type: 'plantation', x: -6, y: 3 },
  { type: 'smallHouse', x: -5, y: -2 },
  { type: 'smallHouse', x: -2, y: -6 },
  { type: 'smallHouse', x: 2, y: -6 },
  { type: 'watchtower', x: 0, y: 5 },
];
export const COMPACT_RADIUS = 8;

const SEARCH_RADIUS = 10;
const MAX_TARGET_MISS = 4.5;

/** Alle Kacheln der Grundfläche samt `margin` Kacheln Rand, als Kachelindizes. */
export function footprintTiles(map: MapData, x: number, y: number, size: number, margin: number): number[] {
  const tiles: number[] = [];
  for (let dy = -margin; dy < size + margin; dy++) {
    for (let dx = -margin; dx < size + margin; dx++) tiles.push(tileIndex(map, x + dx, y + dy));
  }
  return tiles;
}

/** Sammelt Gebäude und hält deren Grundflächen samt einer Kachel Rand frei. */
class VillagePlan {
  readonly buildings: PlannedBuilding[] = [];
  private readonly reserved = new Set<number>();
  private readonly doors = new Set<number>();

  constructor(
    private readonly map: MapData,
    private readonly center: TilePos,
    private readonly rng: () => number,
  ) {}

  fits(x: number, y: number, size: number): boolean {
    const { map, reserved } = this;
    return (
      footprintTiles(map, x, y, size, 1).every(
        (tile) => map.terrain[tile] !== Terrain.Water && map.buildingAt[tile] === -1,
      ) && footprintTiles(map, x, y, size, 0).every((tile) => !reserved.has(tile))
    );
  }

  add(type: BuildingId, x: number, y: number): void {
    const { size } = BUILDINGS[type];
    const { width, height } = this.map;
    for (const tile of footprintTiles(this.map, x, y, size, 1)) this.reserved.add(tile);
    const door = this.chooseDoor(x, y, size);
    this.doors.add(tileIndex(this.map, door.x, door.y));
    this.buildings.push({ type, x: wrap(x, width), y: wrap(y, height), size, door });
  }

  /** Türen liegen immer zur Kamera (größeres x oder y), möglichst zur Dorfmitte. */
  private chooseDoor(x: number, y: number, size: number): TilePos {
    const { width, height } = this.map;
    const middle = Math.floor(size / 2);
    const right = { x: wrap(x + size, width), y: wrap(y + middle, height) };
    const bottom = { x: wrap(x + middle, width), y: wrap(y + size, height) };
    const towardX = wrapDelta(x + size / 2, this.center.x + 0.5, width);
    const towardY = wrapDelta(y + size / 2, this.center.y + 0.5, height);
    const preferRight = towardX === towardY ? this.rng() < 0.5 : towardX > towardY;
    const [first, second] = preferRight ? [right, bottom] : [bottom, right];
    return this.doors.has(tileIndex(this.map, first.x, first.y)) ? second : first;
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

/** Lockeres Dorf um `center`, oder null, wenn der Platz nicht reicht. */
export function planVillage(map: MapData, center: TilePos, rng: () => number): PlannedBuilding[] | null {
  const plan = new VillagePlan(map, center, rng);
  if (!plan.fits(center.x - 1, center.y - 1, BUILDINGS.townHall.size)) return null;
  plan.add('townHall', center.x - 1, center.y - 1);

  const turn = rng() * Math.PI * 2;
  for (const { type, angle, distance } of VILLAGE) {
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
export function planCompactVillage(map: MapData, center: TilePos, rng: () => number): PlannedBuilding[] {
  const plan = new VillagePlan(map, center, rng);
  for (const { type, x, y } of COMPACT_VILLAGE) plan.add(type, center.x + x, center.y + y);
  return plan.buildings;
}

/**
 * Flutet zu Fuß ab der ersten Tür: 8 Richtungen, ohne Ecken zu schneiden, nur Wasser und Gebäude sperren.
 * Liefert die Zahl erreichbarer Kacheln oder 0, wenn eine Tür fehlt.
 */
export function walkableAreaFromDoors(map: MapData, buildings: readonly PlannedBuilding[]): number {
  const blocked = new Uint8Array(map.width * map.height);
  for (let i = 0; i < blocked.length; i++) {
    if (map.terrain[i] === Terrain.Water || map.buildingAt[i] !== -1) blocked[i] = 1;
  }
  for (const b of buildings) {
    for (const tile of footprintTiles(map, b.x, b.y, b.size, 0)) blocked[tile] = 1;
  }
  const start = buildings[0]?.door;
  if (!start || blocked[tileIndex(map, start.x, start.y)] === 1) return 0;
  const seen = new Uint8Array(blocked.length);
  const queue = [tileIndex(map, start.x, start.y)];
  seen[tileIndex(map, start.x, start.y)] = 1;
  for (let head = 0; head < queue.length; head++) {
    const tile = queue[head] ?? 0;
    const x = tile % map.width;
    const y = Math.floor(tile / map.width);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const next = tileIndex(map, x + dx, y + dy);
        if (seen[next] === 1 || blocked[next] === 1) continue;
        const cutsCorner =
          dx !== 0 && dy !== 0 &&
          (blocked[tileIndex(map, x + dx, y)] === 1 || blocked[tileIndex(map, x, y + dy)] === 1);
        if (cutsCorner) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
  }
  return buildings.every((b) => seen[tileIndex(map, b.door.x, b.door.y)] === 1) ? queue.length : 0;
}
