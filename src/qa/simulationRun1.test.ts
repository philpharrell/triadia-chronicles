import { describe, it } from 'vitest';
import { runWorld } from './simulationChecks';

describe('Simulation über mehrere Spielminuten', () => {
  it.each([1, 2, 3, 13])('Seed %i: niemand hängt fest, alle bleiben auf Land und in der Karte', (seed) => {
    runWorld(seed);
  }, 60_000);
});
