import type { SimState } from '../core/contracts';
import { FINANCE_CYCLE_SECONDS } from '../data/rules';
import { totalUpkeep } from './capacity';

export const TAX_PER_CITIZEN = 3;
/** Fängt Rundungsfehler ab, damit jede Abrechnung genau 600 Schritte dauert. */
const EPSILON = 1e-6;

/** Beträge je Zyklus beim jetzigen Stand. */
export function updateFigures({ settlement, citizens, finance }: SimState): void {
  finance.taxIncome = citizens.length * TAX_PER_CITIZEN;
  finance.upkeep = totalUpkeep(settlement.buildings);
}

/** Rechnet nach jedem vollen Zyklus ab. Liefert true, wenn das Gold dabei ausgegangen ist. */
export function advanceFinance(state: SimState, dt: number): boolean {
  const { finance } = state;
  finance.cycle += dt / FINANCE_CYCLE_SECONDS;
  if (finance.cycle < 1 - EPSILON) return false;
  finance.cycle = Math.max(0, finance.cycle - 1);
  const net = finance.taxIncome + finance.tradeIncome - finance.upkeep - finance.researchBudget;
  const balance = finance.gold + net;
  finance.gold = Math.max(0, balance);
  return net < 0 && balance <= 0;
}
