import { describe, expect, it } from 'vitest';
import { Terrain } from '../core/contracts';
import { indexOf, mapFor } from './helpers';

const SEEDS = [1, 2, 3, 7, 42, 99, 1234, 20261225, 0x7fffffff, 0xffffffff];

describe('Kartenerzeugung', () => {
  it('liefert je Seed dieselbe Welt und für andere Seeds andere', () => {
    expect(mapFor(42)).toEqual(mapFor(42));
    expect(mapFor(42).terrain).not.toEqual(mapFor(43).terrain);
  });

  it.each(SEEDS)('Seed %i: Gelände ist gültig und abwechslungsreich', (seed) => {
    const map = mapFor(seed);
    const size = map.width * map.height;
    for (const layer of [map.terrain, map.tint, map.nodeAt, map.buildingAt]) expect(layer).toHaveLength(size);
    const codes = new Set<number>(Object.values(Terrain));
    expect(map.terrain.every((code) => codes.has(code))).toBe(true);
    expect(new Set(map.terrain).size).toBe(codes.size);
    const water = map.terrain.filter((code) => code === Terrain.Water).length / size;
    expect(water).toBeGreaterThan(0.02);
    expect(water).toBeLessThan(0.5);
  });

  it.each(SEEDS)('Seed %i: Knoten und nodeAt stimmen überein', (seed) => {
    const map = mapFor(seed);
    expect(map.nodes.size).toBeGreaterThan(0);
    expect(map.nodeAt.filter((id) => id !== -1)).toHaveLength(map.nodes.size);
    for (const [id, node] of map.nodes) {
      const index = indexOf(map, node.x, node.y);
      expect(node.id).toBe(id);
      expect(map.nodeAt[index]).toBe(id);
      expect(map.terrain[index]).not.toBe(Terrain.Water);
      expect(node.amount).toBeGreaterThan(0);
      expect(node.amount).toBeLessThanOrEqual(node.maxAmount);
      expect(node.x >= 0 && node.x < map.width && node.y >= 0 && node.y < map.height).toBe(true);
    }
    const kinds = new Set([...map.nodes.values()].map((node) => node.good));
    for (const good of ['wood', 'stone', 'food'] as const) expect(kinds).toContain(good);
  });

  it('läuft an den Rändern so glatt weiter wie im Inneren', () => {
    let seam = 0;
    let seamCount = 0;
    let inner = 0;
    let innerCount = 0;
    let seamTerrain = 0;
    let innerTerrain = 0;
    for (const seed of SEEDS) {
      const map = mapFor(seed);
      for (let y = 0; y < map.height; y += 1) {
        for (let x = 0; x < map.width; x += 1) {
          const here = indexOf(map, x, y);
          for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
            const there = indexOf(map, x + dx, y + dy);
            const tint = Math.abs((map.tint[here] ?? 0) - (map.tint[there] ?? 0));
            const changed = map.terrain[here] === map.terrain[there] ? 0 : 1;
            if (x + dx === map.width || y + dy === map.height) {
              seam += tint;
              seamTerrain += changed;
              seamCount += 1;
            } else {
              inner += tint;
              innerTerrain += changed;
              innerCount += 1;
            }
          }
        }
      }
    }
    expect(seam / seamCount).toBeLessThan((inner / innerCount) * 1.5);
    expect(seamTerrain / seamCount).toBeLessThan((innerTerrain / innerCount) * 1.5);
  });
});
