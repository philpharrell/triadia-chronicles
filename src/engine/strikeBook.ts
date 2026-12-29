import type { SimState, StrikeState, TilePos, UnitState } from '../core/contracts';
import { CONFIG } from '../core/Config';
import { torusDistance } from '../core/torus';
import { unitSize } from '../assets/figures/unitSizes';
import { newPlace, placeOf } from './unitPlace';

/** Woher ein Schlag kommt und in welcher Höhe er losgeht und ankommt. */
export interface Launch { unitId: string | null; dx: number; from: number; to: number }

const CHEST = 16;

/** Merkt sich zu jedem gezeigten Schlag, wer ihn in welcher Höhe geführt hat. */
export class StrikeBook {
  private readonly launches = new Map<number, Launch>();
  private readonly struck = new Map<number, number>();
  /** Gezeigte Spielzeit in Sekunden, zwischen zwei Simulationsschritten interpoliert. */
  now = 0;

  reset(): void {
    this.launches.clear();
    this.struck.clear();
  }

  update(state: SimState, alpha: number): void {
    this.now = state.clock.seconds - (1 - alpha) / CONFIG.tickRate;
    const live = new Set(state.strikes.map(({ id }) => id));
    for (const id of this.launches.keys()) if (!live.has(id)) this.launches.delete(id);
    if (state.strikes.length === 0) this.struck.clear();
    for (const strike of state.strikes) if (!this.launches.has(strike.id)) this.launches.set(strike.id, this.trace(state, strike));
  }

  launchOf(strikeId: number): Launch { return this.launches.get(strikeId) ?? { unitId: null, dx: 0, from: CHEST, to: CHEST }; }

  /** Sekunden seit dem letzten Schlag dieser Einheit oder null. */
  since(unitId: number): number | null {
    const at = this.struck.get(unitId);
    return at === undefined ? null : this.now - at;
  }

  private trace(state: SimState, { unitId, to, startedAt }: StrikeState): Launch {
    const by = unitId === null ? null : state.units.find(({ id }) => id === unitId) ?? null;
    const at = nearest(state, to, 0.6, (unit) => unit !== by);
    if (by) this.struck.set(by.id, startedAt);
    const place = newPlace();
    const height = (unit: UnitState | null): number => (unit ? unitSize(unit.unitId, unit.nation).top * 0.5 - placeOf(state, unit, 1, place).dy : CHEST);
    const target = height(at);
    const own = height(by);
    return { unitId: by?.unitId ?? null, dx: by ? place.dx : 0, from: own, to: target };
  }
}

function nearest(state: SimState, at: TilePos, within: number, accept: (unit: UnitState) => boolean): UnitState | null {
  let best: UnitState | null = null;
  let bestDistance = within;
  for (const unit of state.units) {
    const distance = torusDistance(state.map, unit, at);
    if (distance >= bestDistance || !accept(unit)) continue;
    best = unit;
    bestDistance = distance;
  }
  return best;
}
