import type { SettlementState, SimState } from '../core/contracts';
import { MEAL_SECONDS } from '../data/rules';
import type { StoredGood } from './economyContent';

/** Betrachteter Zeitraum: Darin isst jeder einmal, einzelne Mahlzeiten und Beutetiere fallen kaum auf. */
export const TREND_WINDOW = MEAL_SECONDS;
/** Vorher ließe sich nur raten. */
export const TREND_MINIMUM = MEAL_SECONDS / 3;
const SAMPLE_SECONDS = 3;

type Stock = Readonly<Record<StoredGood, number>>;

/** Beobachtet das Lager über die Spielzeit und sagt, ob ein Vorrat gerade steigt oder sinkt. */
export class StockTrend {
  private samples: { clock: number; stock: Stock }[] = [];

  /** Darf beliebig oft gerufen werden, gemerkt wird alle paar Spielsekunden. */
  sample({ seconds }: Pick<SimState['clock'], 'seconds'>, { stock }: Pick<SettlementState['storage'], 'stock'>): void {
    const last = this.samples.at(-1);
    if (last && seconds < last.clock) this.samples = [];
    else if (last && seconds - last.clock < SAMPLE_SECONDS) return;
    const { wood, stone, food, special, luxury } = stock;
    this.samples.push({ clock: seconds, stock: { wood, stone, food, special, luxury } });
    while ((this.samples[1]?.clock ?? Infinity) <= seconds - TREND_WINDOW) this.samples.shift();
  }

  /** Veränderung je Spielminute, null solange zu wenig beobachtet wurde. */
  perMinute(good: StoredGood): number | null {
    const first = this.samples[0];
    const last = this.samples.at(-1);
    if (!first || !last || last.clock - first.clock < TREND_MINIMUM) return null;
    return ((last.stock[good] - first.stock[good]) * 60) / (last.clock - first.clock);
  }

  clear(): void { this.samples = []; }
}
