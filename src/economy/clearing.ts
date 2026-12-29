/** Vorgemerkte Bäume und Felsen: Sie kommen vor allen anderen dran und verschwinden ganz. */
import type { CommandResult, Refusal, SettlementState, SimState, TilePos } from '../core/contracts';
import { canClear } from '../core/clearing';
import { citiesOf } from '../core/realm';
import { torusDistance } from '../core/torus';
import type { Navigator } from '../citizens/navigation';
import { NODE_REACH } from '../citizens/orders';
import { GATHER_RADIUS } from '../citizens/jobs/gather';
import type { Announcer } from './Announcer';

export interface ClearingContext { readonly state: SimState; readonly nav: Navigator }

/** Nächste Stadt des Reichs, deren Leute dorthin kommen. */
function cityFor({ state, nav }: ClearingContext, realmId: number, at: TilePos): SettlementState | null {
  const tile = nav.tileOf(at);
  let best: SettlementState | null = null;
  let bestDistance = GATHER_RADIUS;
  for (const city of citiesOf(state, realmId)) {
    const hall = city.buildings.find(({ type }) => type === 'townHall');
    const distance = torusDistance(state.map, city.center, at);
    if (!hall || distance > bestDistance) continue;
    if (nav.regions.nearest(tile, nav.regions.label(nav.tileOf(hall.door)), NODE_REACH) === -1) continue;
    best = city;
    bestDistance = distance;
  }
  return best;
}

/** Merkt vor oder hebt es auf. Abgelehnt wird nur, wenn sich gar nichts davon vormerken lässt. */
export function setClearing(context: ClearingContext, realmId: number, nodeIds: readonly number[], wanted: boolean): CommandResult {
  const cities = citiesOf(context.state, realmId);
  let reason: Refusal | null = 'notFound';
  for (const id of nodeIds) {
    const holder = cities.find(({ clearing }) => clearing.includes(id));
    if (holder || !wanted) {
      if (holder && !wanted) holder.clearing = holder.clearing.filter((entry) => entry !== id);
      reason = null;
      continue;
    }
    const node = context.state.map.nodes.get(id);
    if (!node || !canClear(node)) continue;
    const city = cityFor(context, realmId, node);
    if (city) city.clearing.push(id);
    reason = city ? null : reason && 'outOfReach';
  }
  return reason === null ? { ok: true } : { ok: false, reason };
}

/** Streicht, was verschwunden ist, und meldet, wenn alles Vorgemerkte weg ist. */
export class ClearingWatch {
  private spot: TilePos | null = null;

  constructor(private readonly state: SimState, private readonly settlement: SettlementState, private readonly announcer: Announcer) {}

  tick(): void {
    const { settlement, state: { map: { nodes } } } = this;
    if (settlement.clearing.length === 0) return;
    const left = settlement.clearing.filter((id) => nodes.has(id));
    const done = left.length === 0;
    if (left.length < settlement.clearing.length) settlement.clearing = left;
    if (done) this.announcer.tell({ kind: 'clearingDone', at: this.spot });
    const next = nodes.get(left[0] ?? -1);
    this.spot = next ? { x: next.x, y: next.y } : null;
  }
}
