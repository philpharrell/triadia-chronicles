/** Nachbarn als Kunden über eine lange Partie: Sie kaufen immer wieder und horten kein Gold. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../core/Config';
import type { GoodId, NationId } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { WANTED } from '../ai/merchant';
import { Simulation } from '../sim/Simulation';
import { capital, must, run } from './economyHelpers';
import { openIn, setRule } from './economyTowns';

const MINUTES = 20;

describe('Handel über zwanzig Minuten', () => {
  it.each(NATION_IDS)('die Nachbarn der %s bleiben Kunden', (nation: NationId) => {
    const others = NATION_IDS.filter((id) => id !== nation);
    const sim = new Simulation(1, nation, { neighbors: others, size: CONFIG.sharedMap });
    const { settlement } = capital(sim.state);
    openIn(sim, settlement, 'market', 'trader');
    const goods = [...new Set(others.flatMap((id) => Object.keys(WANTED[id]) as GoodId[]))];
    for (const good of goods) setRule(settlement, good, { sell: true, minStock: 0, price: 1 });
    // Auch wer mit leerer Kasse anfängt, muss sich erholen.
    for (const { finance } of sim.state.realms.slice(1)) finance.gold = 0;
    const late = new Map<GoodId, number>();
    let mostGold = 0;
    for (let minute = 1; minute <= MINUTES; minute += 1) {
      for (const good of goods) settlement.storage.stock[good] = 25;
      run(sim, 60);
      for (const event of sim.takeEvents()) {
        if (minute > MINUTES / 2 && event.kind === 'tradeDone' && event.gold > 0) late.set(event.good, (late.get(event.good) ?? 0) + event.amount);
      }
      for (const { finance } of sim.state.realms.slice(1)) mostGold = Math.max(mostGold, finance.gold);
    }
    console.info(nation, Object.fromEntries(late), Math.round(mostGold));
    // Auch in der zweiten Hälfte gehen alle gesuchten Waren weg.
    for (const good of goods) expect(late.get(good) ?? 0, good).toBeGreaterThanOrEqual(10);
    expect(mostGold).toBeLessThan(500);
    for (const { finance } of sim.state.realms.slice(1)) expect(must(finance, 'Kasse').gold).toBeGreaterThan(100);
  }, 60_000);
});
