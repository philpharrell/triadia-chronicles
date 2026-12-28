/** Bewegung der Truppen: zu Fuß über Kachelwege und Trampelpfade, Flieger geradeaus. */
import type { SimState, TilePos } from '../core/contracts';
import { tileIndex, wrap, wrapDelta } from '../core/torus';
import { tileCenter, travel, WALK_SPEED } from '../citizens/movement';
import type { WalkResult } from '../citizens/navigation';
import { Navigator } from '../citizens/navigation';
import { NO_REGION } from '../citizens/regions';
import type { Soldier } from './soldier';
import { isFlying, paceOf } from './soldier';

/** Höchstzahl an Wegsuchen je Schritt. Wer leer ausgeht, sucht im nächsten Schritt. */
export const MAX_ROUTES_PER_TICK = 10;

export class March {
  readonly nav: Navigator;
  private budget = MAX_ROUTES_PER_TICK;

  constructor(private readonly state: SimState) {
    this.nav = new Navigator(state);
  }

  beginTick(): void {
    this.nav.refresh();
    this.budget = MAX_ROUTES_PER_TICK;
  }

  tileOf(pos: TilePos): number { return tileIndex(this.state.map, pos.x, pos.y); }

  centerOf(tile: number): TilePos { return tileCenter(this.state, tile); }

  /** Ob die Einheit auf dieser Kachel stehen kann. */
  canStand(soldier: Soldier, tile: number): boolean {
    return isFlying(soldier) || this.nav.paths.isWalkable(tile);
  }

  canReach(soldier: Soldier, tile: number): boolean {
    return isFlying(soldier) || this.nav.canReach(soldier, tile);
  }

  /** Eigene Kachel oder, wenn dort gebaut wurde, der nächste Ausgang. -1, wenn es keinen gibt. */
  startOf({ unit }: Soldier): number {
    const { paths } = this.nav;
    const here = this.tileOf(unit);
    return paths.isWalkable(here) ? here : paths.nearestWalkable(unit);
  }

  /** Nächste Kachel im Umkreis, zu der die Einheit gelangt, oder -1. */
  nearestReachable(soldier: Soldier, tile: number, radius: number): number {
    if (isFlying(soldier)) return tile;
    const { regions } = this.nav;
    const region = regions.label(this.startOf(soldier));
    return region === NO_REGION ? -1 : regions.nearest(tile, region, radius);
  }

  /** Geht oder fliegt weiter zur Kachel. Jeden Schritt aufrufen, bis `arrived` kommt. */
  walk(soldier: Soldier, tile: number, dt: number): WalkResult {
    if (isFlying(soldier)) return this.fly(soldier, tile, dt);
    if (soldier.destination !== tile) {
      if (!this.nav.canReach(soldier, tile)) return 'unreachable';
      if (this.budget <= 0) return 'walking';
      this.budget -= 1;
      if (!this.nav.route(soldier, tile)) return 'unreachable';
    }
    return this.nav.walkTo(soldier, tile, dt);
  }

  halt(soldier: Soldier): void { this.nav.halt(soldier); }

  setPace(soldier: Soldier, speed = soldier.def.speed): void { soldier.pace = paceOf(speed); }

  /** Auf ihr wurde gebaut: zuerst hinaus. Liefert true, solange sie noch hinausgeht. */
  leaveBuilding(soldier: Soldier, dt: number): boolean {
    const { paths } = this.nav;
    if (this.canStand(soldier, this.tileOf(soldier.unit))) return false;
    const exit = paths.nearestWalkable(soldier.unit);
    if (exit === -1) return true;
    if (soldier.path[0] !== exit) this.nav.follow(soldier, [exit], -1);
    travel(this.state, paths, soldier, dt);
    return true;
  }

  private fly(soldier: Soldier, tile: number, dt: number): WalkResult {
    const { unit, laneX, laneY, pace } = soldier;
    const { width, height } = this.state.map;
    const goal = this.centerOf(tile);
    const dx = wrapDelta(unit.x, goal.x + laneX, width);
    const dy = wrapDelta(unit.y, goal.y + laneY, height);
    const distance = Math.hypot(dx, dy);
    if (distance < 1e-6) return 'arrived';
    const length = Math.min(distance, pace * WALK_SPEED * dt);
    unit.dirX = dx / distance;
    unit.dirY = dy / distance;
    unit.x = wrap(unit.x + unit.dirX * length, width);
    unit.y = wrap(unit.y + unit.dirY * length, height);
    unit.moving = true;
    return length >= distance ? 'arrived' : 'walking';
  }
}
