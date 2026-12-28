import type { SettlementState, SimContext, SimEvent } from '../core/contracts';
import { playerRealm } from '../core/realm';

/** Dauerzustände meldet die Simulation höchstens in diesem Abstand (Spielsekunden). */
export const REPEAT_SECONDS = 45;

/** Meldungen einer Stadt. Was in fremden Reichen geschieht, erfährt der Spieler nicht. */
export class Announcer {
  private readonly last = new Map<string, number>();

  constructor(private readonly context: SimContext, private readonly settlement: SettlementState) {}

  tell(event: SimEvent): void {
    if (this.settlement.realmId === playerRealm(this.context.state).id) this.context.emit(event);
  }

  /** Meldet einen Dauerzustand, aber nicht öfter als alle 45 Spielsekunden je Schlüssel. */
  repeat(key: string, event: SimEvent): void {
    const now = this.context.state.clock.seconds;
    const before = this.last.get(key);
    if (before !== undefined && now - before < REPEAT_SECONDS) return;
    this.last.set(key, now);
    this.tell(event);
  }
}
