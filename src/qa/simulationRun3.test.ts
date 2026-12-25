import { describe, it } from 'vitest';
import { runWorld } from './simulationChecks';

describe('Simulation über mehrere Spielminuten', () => {
  it.each([8, 99, 20261225, 0xffffffff])('Seed %i: niemand hängt fest, alle bleiben auf Land und in der Karte', (seed) => {
    runWorld(seed);
  }, 60_000);
});
