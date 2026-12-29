import { describe, expect, it } from 'vitest';
import { CONFIG } from '../core/Config';
import type { NationId, SettlementState } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { operatorOf } from '../citizens/jobs/board';
import { Simulation } from '../sim/Simulation';
import { brokenRule, capital, economyOf, must, run, runUntil } from './economyHelpers';
import { openIn, setRule } from './economyTowns';
import { playWar } from './economyWarfare';

const world = (seed: number, nation: NationId = 'azurier'): Simulation => (
  new Simulation(seed, nation, { neighbors: NATION_IDS.filter((id) => id !== nation), size: CONFIG.sharedMap })
);
const villages = (sim: Simulation): SettlementState[] => sim.state.cities.slice(1);

describe('Dörfer der Nachbarn', () => {
  it.each([1, 2, 3])('haben von Anfang an alle Posten besetzt, auch ohne die Automatik des Spielers (Seed %i)', (seed) => {
    const sim = world(seed);
    sim.economy.setAutoOperators(false);
    expect(villages(sim)).toHaveLength(2);
    run(sim, 5);
    for (const { id, buildings } of villages(sim)) {
      const people = sim.state.citizens.filter(({ cityId }) => cityId === id);
      for (const building of buildings) {
        if (operatorOf(building) !== null) expect(building.status, building.type).toBe('active');
      }
      for (const [profession, count] of [['carrier', 4], ['woodcutter', 1], ['hunter', 1], ['trader', 1], ['diplomat', 1]] as const) {
        expect(people.filter((citizen) => citizen.profession === profession).length, profession).toBeGreaterThanOrEqual(count);
      }
    }
  });

  it('leben eine Viertelstunde lang ohne Hungersnot', () => {
    const sim = world(4, 'khitari');
    run(sim, 900, () => {
      const starving = villages(sim).filter(({ population: { hunger } }) => hunger === 'famine');
      expect(starving.map(({ name }) => name)).toEqual([]);
      return false;
    });
  }, 60_000);

  it('handeln mit dem Spieler', () => {
    const sim = world(1);
    const { settlement } = capital(sim.state);
    openIn(sim, settlement, 'market', 'trader');
    for (const good of ['wood', 'stone', 'special', 'luxury'] as const) setRule(settlement, good, { sell: true, minStock: 0, price: 1 });
    settlement.storage.stock.luxury = 20;
    const { finance } = must(sim.state.realms[0], 'Reich');
    runUntil(sim, 400, 'Geschäft', () => finance.tradeRunning > 0);
    expect(sim.takeEvents().some((event) => event.kind === 'tradeDone' && event.gold > 0)).toBe(true);
  });

  it('verschwinden spurlos, wenn ihr Rathaus fällt', () => {
    const sim = world(2);
    const [village] = villages(sim);
    if (!village) throw new Error('Dorf fehlt');
    run(sim, 60);
    must(sim.state.relations.find(({ a, b }) => a === 1 && b === village.realmId), 'Verhältnis').stance = 'war';
    const hall = must(village.buildings.find(({ type }) => type === 'townHall'), 'Rathaus');
    sim.city.damage(hall, 1e6, 'war');
    expect(sim.state.cities).not.toContain(village);
    run(sim, 30, () => {
      expect(sim.state.citizens.some(({ cityId }) => cityId === village.id)).toBe(false);
      expect(brokenRule(sim, null)).toBeNull();
      return false;
    });
    expect(economyOf(sim).cities).toHaveLength(2);
  });
});

describe('Wilde Partien mit Nachbarn', () => {
  it.each([1, 2, 3, 4, 5, 6])('bleiben bei wechselnden Verhältnissen fehlerfrei (Seed %i)', (seed) => {
    const { sim, trades, recruits } = playWar(seed, 12);
    expect(sim.state.clock.seconds).toBeCloseTo(720, 3);
    expect(trades + recruits, 'Handel oder Rekruten').toBeGreaterThan(0);
  }, 120_000);
});
