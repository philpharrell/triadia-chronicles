import { describe, it } from 'vitest';
import { runWorld } from './simulationChecks';

describe('Simulation über mehrere Spielminuten', () => {
  it.each([1, 2, 3, 13])('Seed %i: alle bleiben in Bewegung, auf Land und in der Karte', (seed) => {
    runWorld(seed);
  }, 60_000);
});
