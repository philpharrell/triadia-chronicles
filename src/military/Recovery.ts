/** Erholung im eigenen Stadtgebiet und Heilung durch Tempel. */
import type { BuildingState, SimContext, TilePos } from '../core/contracts';
import { citiesOf } from '../core/realm';
import { torusDistance, wrap } from '../core/torus';
import { ownerOf } from '../city/territory';
import type { Combat } from './Combat';
import type { Soldier } from './soldier';

/** So weit reicht der Segen eines Tempels mit Priester. */
export const TEMPLE_RADIUS = 8;
export const TEMPLE_HEALING = 6;
export const TEMPLE_SECONDS = 3;
/** Anteil der Lebenspunkte, der daheim je Sekunde zurückkommt. */
export const REST_SHARE = 0.008;
/** So lange nach dem letzten Schlag beginnt die Erholung. */
export const REST_AFTER_SECONDS = 8;
const REST_INTERVAL = 1;

export class Recovery {
  private rest = 0;
  private blessing = 0;

  constructor(
    private readonly context: SimContext,
    private readonly soldiers: ReadonlyMap<number, Soldier>,
    private readonly combat: Combat,
  ) {}

  tick(dt: number): void {
    this.rest += dt;
    this.blessing += dt;
    if (this.rest >= REST_INTERVAL) {
      this.restAtHome(this.rest);
      this.rest = 0;
    }
    if (this.blessing >= TEMPLE_SECONDS) {
      this.bless();
      this.blessing = 0;
    }
  }

  private restAtHome(seconds: number): void {
    const { map, cities, clock } = this.context.state;
    for (const soldier of this.soldiers.values()) {
      const { unit, foughtAt } = soldier;
      if (unit.hp >= unit.maxHp || clock.seconds - foughtAt < REST_AFTER_SECONDS) continue;
      if (ownerOf(map, cities, unit)?.realmId === unit.realmId) this.combat.restore(soldier, unit.maxHp * REST_SHARE * seconds);
    }
  }

  private bless(): void {
    const { state } = this.context;
    const wounded = [...this.soldiers.values()].filter(({ unit }) => unit.hp < unit.maxHp);
    if (wounded.length === 0) return;
    const { width, height } = state.map;
    const middle = ({ x, y, size }: BuildingState): TilePos => ({ x: wrap(x + size / 2, width), y: wrap(y + size / 2, height) });
    for (const { id } of state.realms) {
      const temples = citiesOf(state, id).flatMap(({ buildings }) => buildings)
        .filter(({ type, status }) => type === 'temple' && status === 'active').map(middle);
      if (temples.length === 0) continue;
      for (const soldier of wounded) {
        if (soldier.unit.realmId !== id) continue;
        // Mehrere Tempel wirken nicht mehrfach.
        const temple = temples.find((at) => torusDistance(state.map, at, soldier.unit) <= TEMPLE_RADIUS);
        if (temple) this.combat.bless(soldier, TEMPLE_HEALING, temple);
      }
    }
  }
}
