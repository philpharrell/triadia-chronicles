/**
 * Die nächste Abrechnung in Einzelposten, für das HUD. Rein, liest nur.
 *
 *   nextSettlement(realm: RealmState): NextSettlement
 *
 * Alle Posten sind ganze, positive Goldbeträge je Abrechnung. Nur `taxes` kommt herein, der Rest geht ab.
 * `total` ist die Summe mit Vorzeichen, `minutesLeft` ist null, solange das Gold nicht weniger wird.
 * Die Forschung nimmt ihr Gold nicht auf einmal, sondern verteilt über den ganzen Zyklus.
 * Handel fehlt hier mit Absicht: Was ein Händler einnimmt, steht vorher nicht fest (`finance.tradeRunning`, `tradeIncome`).
 */
import type { RealmState } from '../core/contracts';
import { FINANCE_CYCLE_SECONDS } from '../data/rules';

export interface NextSettlement {
  taxes: number;
  /** Unterhalt der Gebäude. */
  upkeep: number;
  /** Sold der Truppen. */
  pay: number;
  research: number;
  total: number;
  /** Sekunden bis zur Abrechnung, aufgerundet. */
  seconds: number;
  /** So viele Minuten reicht das Gold bei diesem Tempo. */
  minutesLeft: number | null;
}

/** Sonst machte ein Rundungsfehler aus 30 Sekunden 31. */
const EPSILON = 1e-6;

export function nextSettlement({ finance }: RealmState): NextSettlement {
  const { gold, taxIncome: taxes, upkeep, unitUpkeep: pay, researchSpending: research, cycle } = finance;
  const total = taxes - upkeep - pay - research;
  return {
    taxes, upkeep, pay, research, total,
    seconds: Math.max(0, Math.ceil((1 - cycle) * FINANCE_CYCLE_SECONDS - EPSILON)),
    minutesLeft: total < 0 ? ((gold / -total) * FINANCE_CYCLE_SECONDS) / 60 : null,
  };
}
