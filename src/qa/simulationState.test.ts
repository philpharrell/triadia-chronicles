import { describe, expect, it } from 'vitest';
import { Simulation } from '../sim/Simulation';
import { snapshot, STEP } from './helpers';

function runFor(seed: number, seconds: number): Simulation {
  const sim = new Simulation(seed, 'sylvaris');
  for (let i = 0; i < Math.round(seconds / STEP); i += 1) sim.step(STEP);
  return sim;
}

describe('Simulationszustand', () => {
  it('ist für denselben Seed nach zwei Spielminuten identisch', () => {
    const first = snapshot(runFor(77, 120).state);
    expect(snapshot(runFor(77, 120).state)).toEqual(first);
    expect(snapshot(runFor(78, 120).state)).not.toEqual(first);
  }, 60_000);

  it('vergibt jede Id nur einmal', () => {
    // Nach zwei Minuten sind neue Tiere und Bürger dazugekommen.
    const { realms, cities, citizens, criminals, animals, rubble } = runFor(3, 120).state;
    const buildings = cities.flatMap((city) => city.buildings);
    const ids = [...realms, ...cities, ...buildings, ...citizens, ...criminals, ...animals, ...rubble].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
