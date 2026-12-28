/** Gleichmäßige Bewegung entlang eines Kachelwegs, mit Trampelpfaden und Torus-Umlauf. */
import type { MovingEntity, ProfessionId, SimState, TilePos } from '../core/contracts';
import { tileIndex, wrap, wrapDelta } from '../core/torus';
import { NATIONS } from '../data/nations';
import type { Pathfinder } from './pathfinding';
import type { Traveller } from './worker';

/** Kacheln pro Sekunde auf freiem Boden. */
export const WALK_SPEED = 1.5;
export const CARRY_SPEED_FACTOR = 0.9;
/** Tempo zwischen Bäumen und Felsen. */
export const ROUGH_SPEED_FACTOR = 0.65;
/** Trampelpfad-Zuwachs je betretener Kachel (PathWear-Werte 0..1). */
export const STEP_WEAR = 0.05;

/** Wer Waren trägt oder handelt, nutzt den Tempobonus seines Volks. */
export const isPorter = (profession: ProfessionId | undefined): boolean => profession === 'carrier' || profession === 'trader';

export type TravelResult = 'moving' | 'arrived' | 'blocked';

export function tileCenter(state: SimState, tile: number): TilePos {
  const { width } = state.map;
  return { x: (tile % width) + 0.5, y: Math.floor(tile / width) + 0.5 };
}

/** Bewegt die Figur um `dt` Sekunden, auch über mehrere Wegpunkte hinweg. */
export function travel(state: SimState, paths: Pathfinder, traveller: Traveller, dt: number): TravelResult {
  const { figure } = traveller;
  const { map, wear } = state;
  let time = dt;
  while (time > 0) {
    const waypoint = traveller.path[traveller.step];
    if (waypoint === undefined) return 'arrived';
    if (!paths.isWalkable(waypoint)) return 'blocked';
    const center = tileCenter(state, waypoint);
    const dx = wrapDelta(figure.x, center.x + traveller.laneX, map.width);
    const dy = wrapDelta(figure.y, center.y + traveller.laneY, map.height);
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-6) {
      traveller.step += 1;
      continue;
    }
    const speed = WALK_SPEED * traveller.pace
      * (isPorter(figure.profession) ? NATIONS[figure.nation].bonus.carrierSpeed : 1)
      * wear.speedFactor(Math.floor(figure.x), Math.floor(figure.y))
      * (paths.isRough(tileIndex(map, figure.x, figure.y)) ? ROUGH_SPEED_FACTOR : 1)
      * (figure.carrying ? CARRY_SPEED_FACTOR : 1);
    const length = Math.min(distance, speed * time);
    figure.dirX = dx / distance;
    figure.dirY = dy / distance;
    figure.x = wrap(figure.x + figure.dirX * length, map.width);
    figure.y = wrap(figure.y + figure.dirY * length, map.height);
    figure.moving = true;
    time -= length / speed;
    if (waypoint !== traveller.stampedTile && tileIndex(map, figure.x, figure.y) === waypoint) {
      wear.stamp(waypoint % map.width, Math.floor(waypoint / map.width), STEP_WEAR);
      traveller.stampedTile = waypoint;
    }
    if (length >= distance) traveller.step += 1;
  }
  return 'moving';
}

export function lookAt(state: SimState, figure: MovingEntity, target: TilePos): void {
  const dx = wrapDelta(figure.x, target.x, state.map.width);
  const dy = wrapDelta(figure.y, target.y, state.map.height);
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return;
  figure.dirX = dx / length;
  figure.dirY = dy / length;
}
