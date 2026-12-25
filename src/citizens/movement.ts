/** Gleichmäßige Bewegung entlang eines Kachelwegs, mit Trampelpfaden und Torus-Umlauf. */
import type { CitizenState, SimState, TilePos } from '../core/contracts';
import { tileIndex, wrap, wrapDelta } from '../core/torus';
import type { Pathfinder } from './pathfinding';
import type { Walker } from './walker';

/** Kacheln pro Sekunde auf freiem Boden. */
export const WALK_SPEED = 1.5;
export const CARRY_SPEED_FACTOR = 0.9;
/** Tempo zwischen Bäumen und Felsen. */
export const ROUGH_SPEED_FACTOR = 0.65;
/** Trampelpfad-Zuwachs je betretener Kachel (PathWear-Werte 0..1). */
export const STEP_WEAR = 0.05;

export type TravelResult = 'moving' | 'arrived' | 'blocked';

export function tileCenter(state: SimState, tile: number): TilePos {
  const { width } = state.map;
  return { x: (tile % width) + 0.5, y: Math.floor(tile / width) + 0.5 };
}

/** Bewegt den Bürger um `dt` Sekunden, auch über mehrere Wegpunkte hinweg. */
export function travel(state: SimState, paths: Pathfinder, walker: Walker, dt: number): TravelResult {
  const { citizen } = walker;
  const { map, wear } = state;
  let time = dt;
  while (time > 0) {
    const waypoint = walker.path[walker.step];
    if (waypoint === undefined) return 'arrived';
    if (!paths.isWalkable(waypoint)) return 'blocked';
    const center = tileCenter(state, waypoint);
    const dx = wrapDelta(citizen.x, center.x + walker.laneX, map.width);
    const dy = wrapDelta(citizen.y, center.y + walker.laneY, map.height);
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-6) {
      walker.step += 1;
      continue;
    }
    const speed = WALK_SPEED
      * wear.speedFactor(Math.floor(citizen.x), Math.floor(citizen.y))
      * (paths.isRough(tileIndex(map, citizen.x, citizen.y)) ? ROUGH_SPEED_FACTOR : 1)
      * (citizen.carrying ? CARRY_SPEED_FACTOR : 1);
    const length = Math.min(distance, speed * time);
    citizen.dirX = dx / distance;
    citizen.dirY = dy / distance;
    citizen.x = wrap(citizen.x + citizen.dirX * length, map.width);
    citizen.y = wrap(citizen.y + citizen.dirY * length, map.height);
    citizen.moving = true;
    time -= length / speed;
    if (waypoint !== walker.stampedTile && tileIndex(map, citizen.x, citizen.y) === waypoint) {
      wear.stamp(waypoint % map.width, Math.floor(waypoint / map.width), STEP_WEAR);
      walker.stampedTile = waypoint;
    }
    if (length >= distance) walker.step += 1;
  }
  return 'moving';
}

export function lookAt(state: SimState, citizen: CitizenState, target: TilePos): void {
  const dx = wrapDelta(citizen.x, target.x, state.map.width);
  const dy = wrapDelta(citizen.y, target.y, state.map.height);
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return;
  citizen.dirX = dx / length;
  citizen.dirY = dy / length;
}
