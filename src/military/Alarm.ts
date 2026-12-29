import type { SettlementState, SimContext, TilePos } from '../core/contracts';
import { playerRealm } from '../core/realm';

/** So lange gilt eine Stadt nach einem Treffer als angegriffen. */
export const ALARM_SECONDS = 20;
/** Die Meldung kommt höchstens in diesem Abstand je Stadt. */
export const ATTACK_NOTICE_SECONDS = 45;

export class Alarm {
  private readonly noticed = new Map<number, number>();

  constructor(private readonly context: SimContext) {}

  raise(city: SettlementState, at: TilePos): void {
    const { state, emit } = this.context;
    const now = state.clock.seconds;
    city.alarmUntil = Math.max(city.alarmUntil, now + ALARM_SECONDS);
    if (city.realmId !== playerRealm(state).id || now - (this.noticed.get(city.id) ?? -Infinity) < ATTACK_NOTICE_SECONDS) return;
    this.noticed.set(city.id, now);
    emit({ kind: 'underAttack', city: city.name, at: { x: at.x, y: at.y } });
  }
}
