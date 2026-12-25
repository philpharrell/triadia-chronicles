import { describe, expect, it } from 'vitest';
import { NATION_IDS } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { indexOf, isWalkable, reachableFrom, villageFor } from './helpers';

const SEEDS = [...Array.from({ length: 24 }, (_, i) => i + 1), 20261225, 0xffffffff];

describe('Startsiedlung im Zusammenspiel mit der Karte', () => {
  it.each(SEEDS)('Seed %i: Grundflächen überlappen nicht und liegen auf Land', (seed) => {
    const { map, settlement } = villageFor(seed);
    expect(settlement.buildings.map((b) => b.type).sort()).toEqual(['school', 'smallHouse', 'townHall']);
    expect(settlement.name.trim()).not.toBe('');
    const taken = new Set<number>();
    for (const b of settlement.buildings) {
      expect(b.size).toBe(BUILDINGS[b.type].size);
      for (let dy = 0; dy < b.size; dy += 1) {
        for (let dx = 0; dx < b.size; dx += 1) {
          const index = indexOf(map, b.x + dx, b.y + dy);
          expect(taken.has(index), `Überlappung bei ${b.type}`).toBe(false);
          taken.add(index);
          expect(map.buildingAt[index]).toBe(b.id);
          expect(map.nodeAt[index]).toBe(-1);
          expect(map.terrain[index]).not.toBe(0);
        }
      }
      expect(torusDistance(map, settlement.center, { x: b.x + b.size / 2, y: b.y + b.size / 2 }))
        .toBeLessThanOrEqual(settlement.territory);
    }
    expect(map.buildingAt.filter((id) => id !== -1)).toHaveLength(taken.size);
  });

  it.each(SEEDS)('Seed %i: alle Türen sind begehbar und untereinander erreichbar', (seed) => {
    const { map, settlement } = villageFor(seed);
    const [first] = settlement.buildings;
    if (!first) throw new Error('Das Dorf hat keine Gebäude.');
    const reachable = reachableFrom(map, first.door);
    for (const { type, door } of settlement.buildings) {
      const index = indexOf(map, door.x, door.y);
      expect(isWalkable(map, index), `Tür von ${type}`).toBe(true);
      expect(reachable.has(index), `Weg zu ${type}`).toBe(true);
    }
  });

  it('entsteht für jedes Volk mit eindeutigen Ids', () => {
    for (const nation of NATION_IDS) {
      const { settlement } = villageFor(5, nation);
      expect(settlement.nation).toBe(nation);
      expect(settlement.buildings.every((b) => b.nation === nation)).toBe(true);
      const ids = [settlement.id, ...settlement.buildings.map((b) => b.id)];
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
