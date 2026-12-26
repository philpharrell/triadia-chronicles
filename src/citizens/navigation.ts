/** Wege für alle Aufgaben: ein Aufruf je Schritt, Wegsuchen mit festem Budget. */
import type { SimState, TilePos } from '../core/contracts';
import { tileIndex } from '../core/torus';
import { travel } from './movement';
import { Pathfinder } from './pathfinding';
import { Regions } from './regions';
import type { Worker } from './worker';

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

  canReach(worker: Worker, tile: number): boolean {
    return this.regions.connected(this.tileOf(worker.citizen), tile);
  }

  /** Wie canReach, aber wer gerade aus einer Baustelle hinausläuft, gilt auch: Er kommt gleich an. */
  isWithinReach(worker: Worker, tile: number): boolean {
    return !this.paths.isWalkable(this.tileOf(worker.citizen)) || this.canReach(worker, tile);
  }

  /** Geht weiter zur Kachel. Jeden Schritt mit demselben Ziel aufrufen, bis `arrived` kommt. */
  walkTo(worker: Worker, tile: number, dt: number): WalkResult {
    if (worker.destination !== tile) {
      if (!this.canReach(worker, tile)) return 'unreachable';
      if (this.tileOf(worker.citizen) !== tile && !this.takeSearch()) return 'walking';
      if (!this.route(worker, tile)) return 'unreachable';
    }
    const result = travel(this.state, this.paths, worker, dt);
    if (result === 'blocked') this.halt(worker);
    if (result !== 'arrived') return 'walking';
    worker.citizen.moving = false;
    return 'arrived';
  }

  /** Sucht den Weg sofort, ohne Budget. */
  route(worker: Worker, tile: number): boolean {
    const path = this.tileOf(worker.citizen) === tile ? [tile] : this.paths.find(worker.citizen, tile);
    if (!path) {
      this.regions.rebuild();
      this.halt(worker);
      return false;
    }
    this.follow(worker, path, tile);
    return true;
  }

  follow(worker: Worker, path: readonly number[], destination: number): void {
    worker.path = path;
    worker.step = 0;
    worker.destination = destination;
  }

  halt(worker: Worker): void { this.follow(worker, [], -1); }

  private takeSearch(): boolean {
    if (this.budget <= 0) {
      this.starved = true;
      return false;
    }
    this.budget -= 1;
    return true;
  }
}
