/** Feinde im Gebiet einer Stadt. Alle Verteidiger teilen sich eine Abfrage. */
import type { MilitaryService, SettlementState, SimSystem, UnitState } from '../core/contracts';

const LOOKOUT_SECONDS = 0.5;

export class Alarm implements SimSystem {
  /** Nächster zum Rathaus zuerst. */
  foes: readonly UnitState[] = [];
  private timer = 0;

  constructor(private readonly military: Pick<MilitaryService, 'threats'>, private readonly settlement: SettlementState) {}

  tick(dt: number): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = LOOKOUT_SECONDS;
    this.foes = this.military.threats(this.settlement.id);
  }
}
