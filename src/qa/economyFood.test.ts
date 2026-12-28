/** Balance der Nahrung über mehrere Karten und alle Völker. */
import { describe, expect, it } from 'vitest';
import type { NationId, ProfessionId } from '../core/contracts';
import { Simulation } from '../sim/Simulation';
import { capital, appoint, byProfession, must, placeFinished, run, runUntil, STEP } from './economyHelpers';

const MAPS: readonly (readonly [number, NationId])[] = [
  [97, 'azurier'], [194, 'sylvaris'], [291, 'khitari'], [388, 'azurier'], [485, 'sylvaris'], [582, 'khitari'],
];
const LONG = 60_000;

/** Dorf mit so vielen Häusern, dessen erste Träger schon umgeschult sind. */
function village(seed: number, nation: NationId, houses: number, ...trained: ProfessionId[]): Simulation {
  const sim = new Simulation(seed, nation);
  for (let i = 0; i < houses; i += 1) placeFinished(sim, 'smallHouse');
  for (const profession of trained) {
    if (profession === 'planter') placeFinished(sim, 'plantation');
    appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), profession);
  }
  return sim;
}

/** Sekunden mit Hunger, ab `from` gezählt. */
function hungrySeconds(sim: Simulation, from: number, to: number): number {
  let ticks = 0;
  for (let t = 0; t < to; t += STEP) {
    sim.step(STEP);
    if (t >= from && capital(sim.state).population.hunger !== 'none') ticks += 1;
  }
  return ticks * STEP;
}

describe.each(MAPS)('Nahrung auf Karte %i (%s)', (seed, nation) => {
  it('das Startdorf lebt eine halbe Stunde von Beeren, das Lager ist nicht sofort voll', () => {
    const sim = village(seed, nation, 0);
    const { storage } = capital(sim.state);
    expect(run(sim, 180, () => storage.stock.food >= storage.capacityPerGood)).toBeGreaterThanOrEqual(180 - STEP);
    expect(hungrySeconds(sim, 0, 1620)).toBe(0);
  }, LONG);

  it('12 Bürger ohne Jäger und Plantage geraten in Not, ein Jäger rettet sie', () => {
    const sim = village(seed, nation, 2);
    const { population, citizens } = capital(sim.state);
    const scarce = runUntil(sim, 720, 'knapp', () => population.hunger !== 'none');
    expect(scarce).toBeGreaterThan(180);
    runUntil(sim, 600, 'Hungersnot', () => population.hunger === 'famine');
    expect(citizens).toHaveLength(12);
    appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'hunter');
    runUntil(sim, 300, 'Erholung', () => population.hunger === 'none');
    expect(hungrySeconds(sim, 300, 1200)).toBeLessThan(180);
  }, LONG);

  it('12 Bürger mit Jäger und Plantage sind immer satt', () => {
    const sim = village(seed, nation, 2, 'hunter', 'planter');
    expect(hungrySeconds(sim, 0, 1500)).toBe(0);
    expect(sim.state.citizens).toHaveLength(12);
  }, LONG);
});
