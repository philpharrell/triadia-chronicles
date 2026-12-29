import { describe, expect, it } from 'vitest';
import type { BuildingId, NationId } from '../core/contracts';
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
    // Ziele seit Phase 4: erste Technologie nach etwa 4 Minuten, Wirtshaus nach 8 bis 10 Minuten, Marktplatz nach 15 bis 18, erste Truppen nach 28 bis 35,
    // Magie oder Belagerung nach 55 bis 65, alles nach 75 bis 90. Die Grenzen lassen etwas Spiel für schwierige Karten.
    expect(firstTech).toBeLessThan(5);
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
