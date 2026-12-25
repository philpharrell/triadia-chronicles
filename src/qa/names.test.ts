import { describe, expect, it } from 'vitest';
import { citizenName } from '../citizens/names';
import { NATION_IDS } from '../core/contracts';

describe('Bürgernamen', () => {
  it.each(NATION_IDS)('%s: 200 Bürger heißen alle verschieden und lesbar', (nation) => {
    const names = Array.from({ length: 200 }, (_, index) => citizenName(nation, index));
    expect(new Set(names).size).toBe(200);
    expect(names.slice(0, 180).every((name) => !/[\d.]/.test(name))).toBe(true);
    expect(citizenName(nation, 18)).toBe(`${citizenName(nation, 0)} II`);
  });
});
