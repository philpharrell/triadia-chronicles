import { describe, expect, it } from 'vitest';
import { MIN_NEIGHBOR_DISTANCE } from '../city/NeighborSettlement';
import { CONFIG } from '../core/Config';
import { NATION_IDS, Terrain, type NationId, type SettlementState } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { TECHNOLOGIES } from '../data/technologies';
import { unitsOf } from '../data/units';
import { generateMap } from '../world/generateMap';
import type { CityWorld } from './cityHelpers';
import { addNeighbor, at, flatMap, walkFrom, worldOn } from './cityHelpers';

const VILLAGE = [
  'townHall', 'smallHouse', 'smallHouse', 'smallHouse', 'largeHouse', 'school', 'warehouse', 'plantation', 'market',
  'embassy', 'barracks', 'luxuryFactory', 'tavern', 'smallOutpost',
].sort();

function sharedWorld(seed: number): CityWorld {
  return worldOn(generateMap({ ...CONFIG.sharedMap, seed }), seed);
}

describe('Nachbardörfer', () => {
  it.each(Array.from({ length: 20 }, (_, i) => i * 11 + 1))('Seed %i: zwei fertige, gut erreichbare Dörfer mit viel Abstand', (seed) => {
    const world = sharedWorld(seed);
    const { state: { map, cities }, home } = world;
    const doors = home.buildings.map(({ door }) => door);
    const built = (['azurier', 'sylvaris'] as const).map((nation) => addNeighbor(world, nation));
    cities.forEach((a, i) => cities.slice(i + 1).forEach((b) => {
      expect(torusDistance(map, a.center, b.center)).toBeGreaterThanOrEqual(MIN_NEIGHBOR_DISTANCE);
    }));
    const reach = walkFrom(map, doors[0] ?? home.center);
    for (const door of doors) expect(reach.has(at(map, door.x, door.y))).toBe(true);
    for (const { village, realm } of built) {
      expect(village.buildings.map(({ type }) => type).sort()).toEqual(VILLAGE);
      expect(village.buildings.every((b) => b.construction === 1 && b.hp === b.maxHp && b.nation === realm.nation)).toBe(true);
      const facings = village.buildings.map(({ facing }) => facing);
      expect(facings.filter((facing) => facing === 'left').length).toBeGreaterThan(1);
      expect(facings.filter((facing) => facing === 'right').length).toBeGreaterThan(1);
      for (const b of village.buildings) {
        expect(reach.has(at(map, b.door.x, b.door.y))).toBe(true);
        for (let y = -1; y <= b.size; y += 1) {
          for (let x = -1; x <= b.size; x += 1) {
            const tile = at(map, b.x + x, b.y + y);
            const isInside = x >= 0 && y >= 0 && x < b.size && y < b.size;
            // Rundherum bleibt ein Weg frei: kein Haus, kein Wasser, kein Baum.
            expect(map.buildingAt[tile]).toBe(isInside ? b.id : -1);
            expect(map.terrain[tile]).not.toBe(Terrain.Water);
            expect(map.nodeAt[tile]).toBe(-1);
            if (isInside) expect(torusDistance(map, { x: b.x + x + 0.5, y: b.y + y + 0.5 }, village.center)).toBeLessThanOrEqual(village.territory);
          }
        }
      }
    }
  });

  it('startet mit vollem, aber nicht überfülltem Lager und eigenem Namen', () => {
    const world = sharedWorld(3);
    const villages = NATION_IDS.slice(0, 2).map((nation) => addNeighbor(world, nation).village);
    world.run(0.1);
    for (const { storage: { stock, capacityPerGood }, outposts } of villages) {
      for (const amount of Object.values(stock)) {
        expect(amount).toBeGreaterThan(0);
        expect(amount).toBeLessThanOrEqual(capacityPerGood * 0.8);
      }
      expect(outposts).toHaveLength(1);
    }
    expect(new Set(world.state.cities.map(({ name }) => name)).size).toBe(3);
  });

  it.each(NATION_IDS)('%s kennen, was ihre Gebäude und Grundtruppen voraussetzen, und nicht mehr', (nation) => {
    const world = worldOn(flatMap(96, 96));
    const { realm: { research: { known } }, village } = addNeighbor(world, nation);
    for (const { type } of village.buildings) {
      const { requiresTech } = BUILDINGS[type];
      if (requiresTech) expect(known).toContain(requiresTech);
    }
    for (const id of known) for (const required of TECHNOLOGIES[id].requires) expect(known).toContain(required);
    expect(new Set(known).size).toBe(known.length);
    const trainable = unitsOf(nation, 'barracks').filter(({ requiresTech }) => known.includes(requiresTech)).map(({ role }) => role);
    expect(trainable.sort()).toEqual(['melee', 'ranged']);
    for (const late of ['magic', 'siegecraft', 'eliteTraining', 'founding'] as const) expect(known).not.toContain(late);
  });

  it('gleicher Seed, gleiches Dorf', () => {
    const plan = (nation: NationId): SettlementState => addNeighbor(sharedWorld(8), nation).village;
    expect(plan('azurier')).toEqual(plan('azurier'));
  });

  it('gibt auf, wenn die Karte zu klein oder fast nur Wasser ist', () => {
    expect(() => addNeighbor(worldOn(flatMap(44, 44)))).toThrow('Kein Platz');
    const island = flatMap(96, 96, (x, y) => x > 24 || y > 24);
    expect(() => addNeighbor(worldOn(island))).toThrow('Kein Platz');
    // Zwei Inseln: Auf der zweiten wäre Platz, aber niemand käme je dorthin.
    const twoIslands = flatMap(96, 96, (x, y) => y > 30 || (x > 30 && x < 48) || x > 80);
    expect(() => addNeighbor(worldOn(twoIslands))).toThrow('Kein Platz');
  });
});
