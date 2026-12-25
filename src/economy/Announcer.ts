import type { SimContext, SimEvent } from '../core/contracts';

/** Dauerzustände meldet die Simulation höchstens in diesem Abstand (Spielsekunden). */
export const REPEAT_SECONDS = 45;

export class Announcer {
  private readonly last = new Map<string, number>();

  constructor(private readonly context: SimContext) {}

  /** Meldet einen Dauerzustand, aber nicht öfter als alle 45 Spielsekunden je Schlüssel. */
  repeat(key: string, event: SimEvent): void {
    const now = this.context.state.clock.seconds;
    const before = this.last.get(key);
    if (before !== undefined && now - before < REPEAT_SECONDS) return;
    this.last.set(key, now);
    this.context.emit(event);
  }
}
