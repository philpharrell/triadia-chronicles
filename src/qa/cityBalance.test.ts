import { PLAYER } from './helpers';
import { describe, expect, it } from 'vitest';
import type { BuildingId, BuildingState, NationId } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { playerRealm } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { CityPlayer } from './cityPlayer';

const BUILD_MENU: readonly BuildingId[] = ['smallHouse', 'school', 'laboratory', 'plantation', 'tavern', 'warehouse', 'watchtower'];
const GAMES: readonly [number, NationId][] = NATION_IDS.map((nation, i) => [i * 7 + 1, nation]);

/** Spielt weiter, bis die Stadt wieder satt, zufrieden und bei Kasse ist. Liefert die Minuten. */
function recovery(player: CityPlayer, limit: number): number {
  const { state } = player.sim;
  const start = state.clock.seconds;
  player.run(limit, () => {
    const { morale, population } = player.city;
    return morale.motivation >= 42 && playerRealm(state).finance.gold > 50 && population.hunger === 'none';
  });
  return (state.clock.seconds - start) / 60;
}

describe('Gleichgewicht mit einem gemütlichen Anfänger', () => {
  it.each(GAMES)('Seed %i, %s: Forschung und Wünsche kommen in gutem Tempo', (seed, nation) => {
    const player = new CityPlayer(seed, nation);
    let famine = 0;
    let looks = 0;
    let lowest = 100;
    player.run(180, () => player.reached.allTechs !== undefined, () => {
      looks += 1;
      if (player.city.population.hunger === 'famine') famine += 1;
      lowest = Math.min(lowest, player.city.morale.motivation);
    });
    const {
      firstTech = 999, tavern = 999, market = 999, troops = 999, tier3 = 999, founding = 999, arcane = 999, allTechs = 999,
    } = player.reached;
    console.info([seed, nation, ...[firstTech, tavern, market, troops, tier3, founding, arcane, allTechs].map((m) => m.toFixed(1))].join(' '));
    // Ziele seit Phase 4: Wirtshaus nach 8 bis 10 Minuten, Marktplatz nach 15 bis 18, erste Truppen nach 28 bis 35,
    // Magie oder Belagerung nach 55 bis 65, alles nach 75 bis 90. Die Grenzen lassen etwas Spiel für schwierige Karten.
    expect(firstTech).toBeLessThan(4);
    expect(tavern).toBeGreaterThan(7);
    expect(tavern).toBeLessThan(12);
    expect(market).toBeGreaterThan(13);
    expect(market).toBeLessThan(20);
    expect(troops).toBeGreaterThan(26);
    expect(troops).toBeLessThan(40);
    expect(tier3).toBeLessThan(45);
    expect(founding).toBeLessThan(50);
    expect(arcane).toBeGreaterThan(52);
    expect(arcane).toBeLessThan(68);
    expect(allTechs).toBeGreaterThan(70);
    expect(allTechs).toBeLessThan(92);
    expect(famine / looks).toBeLessThan(0.08);
    expect(lowest).toBeGreaterThan(30);
  }, 60_000);

  it.each(['ohne Baumeister', 'halb zerfallen', 'alles zugleich'] as const)('%s, ohne Gold und Nahrung: Die Stadt kommt zurück', (kind) => {
    const player = new CityPlayer(3, 'sylvaris');
    player.run(20);
    const { city, sim } = player;
    const { stock } = city.storage;
    playerRealm(sim.state).finance.gold = 0;
    stock.food = 0;
    if (kind !== 'halb zerfallen') {
      for (const citizen of sim.state.citizens) if (kind === 'alles zugleich' || citizen.profession === 'builder') citizen.profession = 'carrier';
    }
    if (kind !== 'ohne Baumeister') {
      for (const building of [...city.buildings]) sim.city.damage(building, building.maxHp * 0.5, 'crime');
      city.morale.motivation = 0;
    }
    if (kind === 'alles zugleich') {
      Object.assign(stock, { wood: 0, stone: 0 });
      city.morale.crime = 100;
    }
    expect(recovery(player, 40)).toBeLessThan(25);
  }, 60_000);

  it('jedes frühe Gebäude passt in ein Lager ohne Lagerhaus', () => {
    for (const type of BUILD_MENU) {
      expect(BUILDINGS[type].cost.wood).toBeLessThanOrEqual(25);
      expect(BUILDINGS[type].cost.stone).toBeLessThanOrEqual(25);
    }
  });
});

describe('Zweite Stadt', () => {
  it.each([2, 9])('Seed %i: Aus Gründer und Begleitern wird ein lebensfähiges Dorf', (seed) => {
    const player = new CityPlayer(seed, 'khitari');
    const { sim, city } = player;
    const { state } = sim;
    player.run(35);
    player.learn('trade', 'diplomacy', 'law', 'printing', 'faith', 'banking', 'urbanism', 'founding');
    const { finance } = playerRealm(state);
    finance.gold = 400;
    expect(sim.economy.train(city.id, { from: 'carrier' }, 'cityFounder')).toEqual({ ok: true });
    player.run(3);
    const founder = state.citizens.find(({ profession }) => profession === 'cityFounder');
    if (!founder) throw new Error('Kein Stadtgründer.');
    finance.gold = 400;
    Object.assign(city.storage.stock, { wood: 25, stone: 25, food: 25 });
    let sent = false;
    for (let i = 0; i < 72 * 72 && !sent; i += 1) {
      const [x, y] = [i % 72, Math.floor(i / 72)];
      if (sim.city.checkPlacement('townHall', x, y, { founderId: founder.id }).problems.length === 0) sent = sim.economy.sendFounder(founder.id, x, y).ok;
    }
    expect(sent).toBe(true);
    player.run(5, () => state.cities.length > 1);
    const next = state.cities[1];
    if (!next) throw new Error('Nicht gegründet.');
    const plan: BuildingId[] = ['school', 'smallHouse', 'smallHouse', 'smallHouse'];
    const people = () => state.citizens.filter(({ cityId }) => cityId === next.id);
    const isSite = (b: BuildingState): boolean => b.construction < 1;
    player.run(20, () => false, () => {
      for (const job of ['woodcutter', 'stonemason', 'hunter'] as const) {
        const busy = next.buildings.some((b) => b.queue.length > 0);
        if (!busy && people().length > (job === 'woodcutter' ? 1 : 4) && !people().some((c) => c.profession === job)) {
          sim.economy.train(next.id, { from: 'carrier' }, job);
        }
      }
      const [type] = plan;
      if (!type || next.buildings.some(isSite)) return;
      for (let i = 0; i < 24 * 24; i += 1) {
        if (!sim.city.place(PLAYER, type, Math.floor(next.center.x) + (i % 24) - 12, Math.floor(next.center.y) + Math.floor(i / 24) - 12).ok) continue;
        plan.shift();
        return;
      }
    });
    expect(next.buildings.filter((b) => !isSite(b))).toHaveLength(5);
    expect(people().length).toBeGreaterThanOrEqual(9);
    expect(next.population.hunger).toBe('none');
  }, 60_000);
});
