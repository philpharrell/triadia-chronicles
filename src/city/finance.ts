import type { RealmState, SettlementState, SimState } from '../core/contracts';
import { citiesOf } from '../core/realm';
import { FINANCE_CYCLE_SECONDS } from '../data/rules';
import { totalUpkeep } from './capacity';

/** Steuer je Bürger bei mittlerer Motivation. */
export const TAX_PER_CITIZEN = 3;
/** Eine Bank mit Bankier hebt die Steuern der Stadt um diesen Anteil, jede weitere bringt nichts. */
export const BANK_BONUS = 0.3;
/** Fängt Rundungsfehler ab, damit jede Abrechnung genau 600 Schritte dauert. */
const EPSILON = 1e-6;

/** Halbe Steuer bei Motivation 0, normale bei 50, anderthalbfache bei 100. */
export const taxFactor = (motivation: number): number => 0.5 + motivation / 100;

/** Beträge je Zyklus beim jetzigen Stand, in ganzen Goldstücken. */
export function updateBudget({ buildings, morale, budget }: SettlementState, residents: number): void {
  const bank = buildings.some((b) => b.type === 'bank' && b.status === 'active');
  budget.taxIncome = Math.round(residents * TAX_PER_CITIZEN * taxFactor(morale.motivation) * (bank ? 1 + BANK_BONUS : 1));
  budget.upkeep = totalUpkeep(buildings);
}

/** Summen über alle Städte des Reichs. */
export function updateFigures(state: SimState, { id, finance }: RealmState): void {
  const cities = citiesOf(state, id);
  finance.taxIncome = cities.reduce((sum, { budget }) => sum + budget.taxIncome, 0);
  finance.upkeep = cities.reduce((sum, { budget }) => sum + budget.upkeep, 0);
}

/**
 * Rechnet nach jedem vollen Zyklus ab. Liefert true, wenn das Gold dabei ausgegangen ist.
 * Forschung steht nicht in der Abrechnung, sie nimmt ihr Gold laufend (src/tech).
 */
export function advanceFinance({ finance }: RealmState, dt: number): boolean {
  finance.cycle += dt / FINANCE_CYCLE_SECONDS;
  if (finance.cycle < 1 - EPSILON) return false;
  finance.cycle = Math.max(0, finance.cycle - 1);
  const net = finance.taxIncome + finance.tradeIncome - finance.upkeep;
  const balance = finance.gold + net;
  finance.gold = Math.max(0, balance);
  return net < 0 && balance <= 0;
}
