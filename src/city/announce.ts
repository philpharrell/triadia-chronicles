import type { SettlementState, SimContext, SimEvent } from '../core/contracts';
import { playerRealm } from '../core/realm';

/** Meldet nur, was eigene Städte betrifft. Fremde Reiche gehen den Spieler nichts an. */
export function announce({ state, emit }: SimContext, { realmId }: SettlementState, event: SimEvent): void {
  if (realmId === playerRealm(state).id) emit(event);
}
