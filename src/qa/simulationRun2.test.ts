import { describe, it } from 'vitest';
import { runWorld } from './simulationChecks';

describe('Simulation über mehrere Spielminuten', () => {
  it.each([4, 5, 6, 21])('Seed %i: alle bleiben in Bewegung, auf Land und in der Karte', (seed) => {
    runWorld(seed);
  }, 60_000);
});
