import { describe, expect, it } from 'vitest';
import { doorOptions } from '../city/ground';
import { Terrain, type BuildingId, type Facing, type TilePos } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import type { CityWorld } from './cityHelpers';
import { addCitizen, addNeighbor, at, findSpot, flatMap, learnAll, walkFrom, worldFor, worldOn } from './cityHelpers';
import { PLAYER } from './helpers';

const FACINGS: readonly Facing[] = ['left', 'right'];
/** Je Größe ein Gebäude. */
const SIZES: readonly BuildingId[] = ['smallOutpost', 'smallHouse', 'temple'];

/** Tür nach SPEC.md: links vorne bei y + size, rechts vorne bei x + size, in der Mitte der Seite. */
function doorOf(facing: Facing, x: number, y: number, size: number, width: number): TilePos {
  const middle = Math.floor(size / 2);
  const [dx, dy] = facing === 'left' ? [middle, size] : [size, middle];
  return { x: (x + dx + width) % width, y: (y + dy + width) % width };
}

/** Die ganze Karte gehört zur Stadt, damit auch der Rand zählt. */
function wideWorld(water?: (x: number, y: number) => boolean): CityWorld {
  const world = worldOn(flatMap(60, 60, water));
  world.home.territory = 60;
  world.realm.finance.gold = 100_000;
  return world;
}

describe('Eingangsseite', () => {
  it('die Tür liegt bei jeder Größe auf der gewählten Seite, auch über den Kartenrand', () => {
    for (const type of SIZES) {
      const { size } = BUILDINGS[type];
      for (const facing of FACINGS) {
        for (const [x, y] of [[-1, 30], [59, 30], [58, 58], [30, -2], [30, 59], [10, 10]] as const) {
          const world = wideWorld();
          world.home.center = { x: 35, y: 35 };
          const check = world.city.checkPlacement(type, x, y, { facing });
          if (check.problems.length > 0) continue;
          const door = doorOf(facing, x, y, size, 60);
          expect(check).toMatchObject({ facing, door });
          expect(world.city.place(PLAYER, type, x, y, facing)).toEqual({ ok: true });
          expect(world.home.buildings.at(-1)).toMatchObject({ type, facing, door });
        }
      }
    }
  });

  it('beide Seiten kommen genau einmal vor, zuerst die näher am Rathaus', () => {
    const map = flatMap(60, 60);
    const place = { x: 58, y: 58, size: 3 };
    // Über den Rand hinweg liegt (4, 59) rechts vom Gebäude.
    expect(doorOptions(map, place, { x: 8, y: 59 }).map(({ facing }) => facing)).toEqual(['right', 'left']);
    expect(doorOptions(map, place, { x: 59, y: 8 }).map(({ facing }) => facing)).toEqual(['left', 'right']);
    for (const { facing, ...door } of doorOptions(map, place, { x: 0, y: 0 })) expect(door).toEqual(doorOf(facing, 58, 58, 3, 60));
  });

  it('ist nur die gewählte Seite versperrt, hilft Drehen', () => {
    const { x, y } = findSpot(wideWorld(), 'smallHouse');
    const right = doorOf('right', x, y, 2, 60);
    const left = doorOf('left', x, y, 2, 60);
    const lake = (tiles: readonly TilePos[]) => (wx: number, wy: number) => tiles.some((t) => t.x === wx && t.y === wy);
    const world = wideWorld(lake([right]));
    const { city, home } = world;
    expect(city.checkPlacement('smallHouse', x, y, { facing: 'right' })).toMatchObject({ problems: ['doorBlocked'], facing: 'right' });
    expect(city.checkPlacement('smallHouse', x, y, { facing: 'right' }).tiles.every(({ ok }) => !ok)).toBe(true);
    expect(city.checkPlacement('smallHouse', x, y, { facing: 'left' })).toMatchObject({ problems: [], door: left });
    expect(city.checkPlacement('smallHouse', x, y)).toMatchObject({ problems: [], facing: 'left' });
    const count = home.buildings.length;
    expect(city.place(PLAYER, 'smallHouse', x, y, 'right')).toEqual({ ok: false, reason: 'doorBlocked' });
    expect(home.buildings).toHaveLength(count);
    const island = wideWorld(lake([right, left]));
    for (const facing of FACINGS) expect(island.city.checkPlacement('smallHouse', x, y, { facing }).problems).toEqual(['unreachable']);
  });

  it.each([1, 2, 3, 4, 5, 6])('Seed %i: Beide Seiten zusammen erlauben genau das, was die freie Wahl erlaubt', (seed) => {
    const world = worldFor(seed);
    const { city, home, state } = world;
    world.realm.finance.gold = 100_000;
    learnAll(world.realm);
    let blocked = 0;
    for (const type of SIZES) {
      const { size } = BUILDINGS[type];
      for (let dy = -15; dy <= 15; dy += 1) {
        for (let dx = -15; dx <= 15; dx += 1) {
          const [x, y] = [Math.floor(home.center.x) + dx, Math.floor(home.center.y) + dy];
          const free = city.checkPlacement(type, x, y);
          const [left, right] = FACINGS.map((facing) => city.checkPlacement(type, x, y, { facing }));
          if (!left || !right) throw new Error('Prüfung fehlt.');
          expect(free.problems.length === 0).toBe(left.problems.length === 0 || right.problems.length === 0);
          for (const [mine, other] of [[left, right], [right, left]] as const) {
            if (mine.problems.includes('doorBlocked')) blocked += 1;
            expect(mine.problems.includes('doorBlocked')).toBe(mine.problems.length > 0 && other.problems.length === 0);
            const door = doorOf(mine.facing, x, y, size, state.map.width);
            expect(at(state.map, mine.door.x, mine.door.y)).toBe(at(state.map, door.x, door.y));
          }
          expect([left.facing, right.facing]).toEqual(FACINGS);
        }
      }
    }
    expect(blocked).toBeGreaterThan(0);
  }, 30_000);

  it('gilt auch bei der Gründung', () => {
    for (const facing of FACINGS) {
      const world = worldOn(flatMap(72, 72));
      const { city, home, state } = world;
      const founder = addCitizen(world, 'cityFounder', home.buildings[0]?.door);
      world.realm.finance.gold = 1000;
      const [x, y] = [Math.floor(home.center.x) + 34, Math.floor(home.center.y) + 5];
      const check = city.checkPlacement('townHall', x, y, { founderId: founder.id, facing });
      expect(check).toMatchObject({ problems: [], facing });
      const [hall] = city.found(x, y, founder.id, facing)?.buildings ?? [];
      const door = doorOf(facing, check.x, check.y, 3, 72);
      expect(hall).toMatchObject({ facing, door });
      const reach = walkFrom(state.map, home.buildings[0]?.door ?? home.center);
      expect(reach.has(at(state.map, door.x, door.y))).toBe(true);
    }
  });

  it('nennt beim Gründen fehlende Vorräte und eine versperrte Seite zugleich', () => {
    const world = worldOn(flatMap(72, 72));
    const [x, y] = [Math.floor(world.home.center.x + 34) % 72, Math.floor(world.home.center.y + 5) % 72];
    const door = doorOf('right', x, y, 3, 72);
    world.state.map.terrain[at(world.state.map, door.x, door.y)] = Terrain.Water;
    const founder = addCitizen(world, 'cityFounder', world.home.buildings[0]?.door);
    world.home.storage.stock.food = 0;
    world.realm.finance.gold = 1000;
    expect(world.city.checkPlacement('townHall', x, y, { founderId: founder.id, facing: 'right' }).problems).toEqual(['doorBlocked', 'supplies']);
  });
});

describe('Fremdes Gebiet', () => {
  it('gehört nicht dem Spieler, und ein Nachbar baut nicht beim Spieler', () => {
    const world = worldOn(flatMap(96, 96));
    const { city, home, realm } = world;
    const { realm: neighbor, village } = addNeighbor(world);
    learnAll(neighbor);
    neighbor.finance.gold = 0;
    let own: TilePos | null = null;
    for (let i = 0; i < 29 * 29 && !own; i += 1) {
      const pos = { x: Math.floor(village.center.x) - 14 + (i % 29), y: Math.floor(village.center.y) - 14 + Math.floor(i / 29) };
      const check = city.checkPlacement('smallHouse', pos.x, pos.y);
      // Preis und Volk der Vorschau sind immer die des Spielers.
      expect(check).toMatchObject({ cityId: null, nation: realm.nation });
      expect(check.problems[0]).toBe('outsideTerritory');
      expect(check.problems).not.toContain('gold');
      neighbor.finance.gold = 100;
      if (city.place(neighbor.id, 'smallHouse', pos.x, pos.y).ok) own = pos;
      neighbor.finance.gold = 0;
    }
    expect(own).not.toBeNull();
    expect(village.buildings.at(-1)).toMatchObject({ type: 'smallHouse', nation: 'sylvaris' });
    const count = home.buildings.length;
    const spot = findSpot(world, 'smallHouse');
    neighbor.finance.gold = 100;
    expect(city.place(neighbor.id, 'smallHouse', spot.x, spot.y)).toEqual({ ok: false, reason: 'outsideTerritory' });
    expect(city.place(4711, 'smallHouse', spot.x, spot.y)).toEqual({ ok: false, reason: 'notFound' });
    expect(home.buildings).toHaveLength(count);
    expect(neighbor.finance.gold).toBe(100);
    expect(city.hasRoom(village.id, 'smallHouse')).toBe(true);
    expect(city.hasRoom(home.id, 'smallHouse')).toBe(true);
  });
});
