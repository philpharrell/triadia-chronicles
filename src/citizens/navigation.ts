/** Wege für alle Aufgaben: ein Aufruf je Schritt, Wegsuchen mit festem Budget. */
import type { SimState, TilePos } from '../core/contracts';
import { tileIndex } from '../core/torus';
import { travel } from './movement';
import { Pathfinder } from './pathfinding';
import { Regions } from './regions';
import type { Traveller } from './worker';

/** Höchstzahl an Wegsuchen je Simulationsschritt. Spielerbefehle zählen nicht mit. */
export const MAX_SEARCHES_PER_TICK = 4;

export type WalkResult = 'walking' | 'arrived' | 'unreachable';

export class Navigator {
  readonly paths: Pathfinder;
  readonly regions: Regions;
  /** Jemand musste in diesem Schritt auf eine Wegsuche warten. */
  starved = false;
  private budget = 0;

  constructor(readonly state: SimState) {
    this.paths = new Pathfinder(state);
    this.regions = new Regions(state, this.paths);
    this.regions.refresh();
  }

  beginTick(): void {
    this.refresh();
    this.budget = MAX_SEARCHES_PER_TICK;
    this.starved = false;
  }

  /** Türen und Landflächen auf den Stand der Gebäude bringen. */
  refresh(): void {
    this.paths.refreshDoors();
    this.regions.refresh();
  }

  tileOf(pos: TilePos): number { return tileIndex(this.state.map, pos.x, pos.y); }

  canReach(traveller: Traveller, tile: number): boolean {
    return this.regions.connected(this.tileOf(traveller.figure), tile);
  }

  /** Wie canReach, aber wer gerade aus einer Baustelle hinausläuft, gilt auch: Er kommt gleich an. */
  isWithinReach(traveller: Traveller, tile: number): boolean {
    return !this.paths.isWalkable(this.tileOf(traveller.figure)) || this.canReach(traveller, tile);
  }

  /** Geht weiter zur Kachel. Jeden Schritt mit demselben Ziel aufrufen, bis `arrived` kommt. */
  walkTo(traveller: Traveller, tile: number, dt: number): WalkResult {
    if (traveller.destination !== tile) {
      if (!this.canReach(traveller, tile)) return 'unreachable';
      if (this.tileOf(traveller.figure) !== tile && !this.takeSearch()) return 'walking';
      if (!this.route(traveller, tile)) return 'unreachable';
    }
    const result = travel(this.state, this.paths, traveller, dt);
    if (result === 'blocked') this.halt(traveller);
    if (result !== 'arrived') return 'walking';
    traveller.figure.moving = false;
    return 'arrived';
  }

  /** Sucht den Weg sofort, ohne Budget. */
  route(traveller: Traveller, tile: number): boolean {
    const path = this.tileOf(traveller.figure) === tile ? [tile] : this.paths.find(traveller.figure, tile);
    if (!path) {
      this.regions.rebuild();
      this.halt(traveller);
      return false;
    }
    this.follow(traveller, path, tile);
    return true;
  }

  follow(traveller: Traveller, path: readonly number[], destination: number): void {
    traveller.path = path;
    traveller.step = 0;
    traveller.destination = destination;
  }

  halt(traveller: Traveller): void { this.follow(traveller, [], -1); }

  private takeSearch(): boolean {
    if (this.budget <= 0) {
      this.starved = true;
      return false;
    }
    this.budget -= 1;
    return true;
  }
}
