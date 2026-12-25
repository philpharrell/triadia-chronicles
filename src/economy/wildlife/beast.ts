/** Innerer Zustand eines Wildtiers und seine Bewegung. */
import type { AnimalKind, AnimalState, BuildingState, MapData, TilePos } from '../../core/contracts';
import { torusDistance, wrap } from '../../core/torus';
import type { Navigator } from '../../citizens/navigation';
import type { Countryside } from './Countryside';

/** So weit voraus prüft ein Tier Ufer und Gebäude. */
export const LOOK_AHEAD = 0.45;
/** Ausweichwinkel im Bogenmaß, vom kleinsten zum größten. */
const DEFLECTIONS = [0, 0.4, 0.8, 1.2, 1.6, 2] as const;

export interface Herd { readonly kind: AnimalKind; readonly size: number; anchor: TilePos; timer: number }

export interface Raid {
  readonly plantation: BuildingState;
  bites: number;
  timer: number;
}

export interface Beast {
  readonly animal: AnimalState;
  readonly herd: Herd;
  timer: number;
  blocked: number;
  /** Bevorzugte Ausweichseite, verhindert Zittern am Ufer. */
  side: 1 | -1;
  target: TilePos;
  threat: TilePos | null;
  /** Restzeit der Schrecksekunden nach einem Treffer. */
  alarm: number;
  /** Kachelmitten eines gesuchten Wegs, sonst leer. */
  path: readonly TilePos[];
  step: number;
  raid: Raid | null;
}

/** Ein Schritt in Wunschrichtung, an Hindernissen seitlich vorbei. Liefert true ohne Ausweichen. */
export function steer(land: Countryside, map: MapData, beast: Beast, heading: number, stride: number): boolean {
  const { animal } = beast;
  for (const deflection of DEFLECTIONS) {
    for (const side of [beast.side, -beast.side as 1 | -1]) {
      const angle = heading + deflection * side;
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      const reach = Math.max(stride, Math.min(LOOK_AHEAD, stride * 4));
      const free = land.isFree(animal.x + dirX * stride, animal.y + dirY * stride)
        && land.isFree(animal.x + dirX * reach, animal.y + dirY * reach);
      if (!free) continue;
      moveBy(map, animal, dirX, dirY, stride);
      if (deflection > 0) beast.side = side;
      return deflection === 0;
    }
  }
  animal.moving = false;
  return false;
}

/** Folgt dem gesuchten Weg. `blocked`, sobald die nächste Kachel verbaut ist. */
export function followPath(land: Countryside, map: MapData, beast: Beast, stride: number): 'moving' | 'arrived' | 'blocked' {
  const { animal } = beast;
  let rest = stride;
  while (rest > 1e-9) {
    const next = beast.path[beast.step];
    if (!next) return 'arrived';
    if (!land.isFree(next.x, next.y)) return 'blocked';
    const distance = torusDistance(map, animal, next);
    if (distance > 1e-6) {
      const length = Math.min(distance, rest);
      const angle = land.angleTo(animal, next);
      moveBy(map, animal, Math.cos(angle), Math.sin(angle), length);
      rest -= length;
      if (length < distance) return 'moving';
    }
    beast.step += 1;
  }
  return 'moving';
}

export function moveBy(map: MapData, animal: AnimalState, dirX: number, dirY: number, length: number): void {
  animal.x = wrap(animal.x + dirX * length, map.width);
  animal.y = wrap(animal.y + dirY * length, map.height);
  animal.dirX = dirX;
  animal.dirY = dirY;
  animal.moving = true;
}

/** Erreichbare Kachel am Rand des Gebäudes, leicht zufällig, damit sich Tiere verteilen. -1 ohne Zugang. */
export function nearestEdge(nav: Navigator, building: BuildingState, from: TilePos, rng: () => number): number {
  const region = nav.regions.label(nav.tileOf(from));
  let best = -1;
  let bestDistance = Infinity;
  for (let dy = -1; dy <= building.size; dy += 1) {
    for (let dx = -1; dx <= building.size; dx += 1) {
      const pos = { x: building.x + dx + 0.5, y: building.y + dy + 0.5 };
      const tile = nav.tileOf(pos);
      if (nav.regions.label(tile) !== region) continue;
      const distance = torusDistance(nav.state.map, from, pos) + rng() * 2;
      if (distance >= bestDistance) continue;
      best = tile;
      bestDistance = distance;
    }
  }
  return best;
}

/** Herde, der am meisten Tiere fehlen, oder null, wenn alle vollzählig sind. */
export function weakestHerd(herds: readonly Herd[], beasts: readonly Beast[]): Herd | null {
  let weakest: Herd | null = null;
  let missing = 0;
  for (const herd of herds) {
    const gap = herd.size - beasts.filter((beast) => beast.herd === herd).length;
    if (gap <= missing) continue;
    weakest = herd;
    missing = gap;
  }
  return weakest;
}
