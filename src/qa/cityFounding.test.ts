import { PLAYER } from './helpers';
import { describe, expect, it } from 'vitest';
import { TAX_PER_CITIZEN } from '../city/finance';
import { ownerOf } from '../city/territory';
import { Fog } from '../core/contracts';
import type { TilePos } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { FOUNDING_SUPPLIES } from '../data/rules';
import type { CityWorld } from './cityHelpers';
import { addCitizen, at, createRealm, finish, flatMap, walkFrom, worldFor, worldOn } from './cityHelpers';

const FOUNDER = 10_000;

function ready(world: CityWorld): CityWorld {
  addCitizen(world, 'cityFounder', world.home.buildings[0]?.door);
  world.realm.finance.gold = 1000;
  return world;
}

function sites({ state, city }: CityWorld): TilePos[] {
  const found: TilePos[] = [];
  for (let y = 0; y < state.map.height; y += 3) {
    for (let x = 0; x < state.map.width; x += 3) {
      if (city.checkPlacement('townHall', x, y, { founderId: FOUNDER }).problems.length === 0) found.push({ x, y });
    }
  }
  return found;
}

describe('Stadtgründung', () => {
  it('stellt sofort ein Rathaus mit Startvorrat hin', () => {
    const world = ready(worldOn(flatMap(72, 72)));
    const { city, state, home, realm } = world;
    const [site] = sites(world);
    if (!site) throw new Error('Kein Platz.');
    const gold = realm.finance.gold;
    const next = city.found(site.x, site.y, FOUNDER);
    if (!next) throw new Error('Nicht gegründet.');
    expect(state.cities).toEqual([home, next]);
    const { wood, stone, food } = FOUNDING_SUPPLIES;
    expect(next.storage.stock).toMatchObject({ wood, stone, food });
    // Gold und Vorräte zieht die Wirtschaft schon beim Aufbruch ab.
    expect(realm.finance.gold).toBe(gold);
    expect(next.buildings).toMatchObject([{ type: 'townHall', construction: 1, status: 'active' }]);
    expect(next.name).not.toBe(home.name);
    expect(torusDistance(state.map, home.center, next.center)).toBeGreaterThanOrEqual(home.territory + next.territory);
    expect(world.events.at(-1)).toMatchObject({ kind: 'cityFounded', name: next.name });
    expect(city.found(site.x, site.y, FOUNDER)).toBeNull();
    expect(city.found(site.x, site.y, 4711)).toBeNull();
  });

  it('nennt die Gründe, wenn es nicht geht', () => {
    const world = ready(worldOn(flatMap(72, 72)));
    const { city, home, realm, state } = world;
    const [site] = sites(world);
    if (!site) throw new Error('Kein Platz.');
    const problems = (pos: TilePos): readonly string[] => city.checkPlacement('townHall', pos.x, pos.y, { founderId: FOUNDER }).problems;
    expect(problems({ x: home.center.x + 20, y: home.center.y })).toEqual(['nearCity']);
    home.storage.stock.food = 0;
    realm.finance.gold = 10;
    expect(problems(site)).toEqual(['supplies', 'gold']);
    expect(city.found(site.x, site.y, FOUNDER)).not.toBeNull();
    home.storage.stock.food = 20;
    realm.finance.gold = 1000;
    state.fog.values.fill(Fog.Hidden);
    expect(problems({ x: site.x, y: site.y })).toContain('unexplored');
  });

  it('hält zwei Städte sauber getrennt', () => {
    const world = ready(worldOn(flatMap(72, 72)));
    const { city, home, state, realm } = world;
    const [site] = sites(world);
    const next = site && city.found(site.x, site.y, FOUNDER);
    if (!next) throw new Error('Nicht gegründet.');
    for (let i = 0; i < 3; i += 1) addCitizen(world, 'carrier', next.center, next);
    let built = false;
    for (let y = 0; y < 72 && !built; y += 1) {
      for (let x = 0; x < 72 && !built; x += 1) {
        const check = city.checkPlacement('warehouse', x, y);
        if (check.cityId === next.id && check.problems.length === 0) built = city.place(PLAYER, 'warehouse', x, y).ok;
      }
    }
    const store = next.buildings[1];
    if (!store) throw new Error('Kein Lagerhaus.');
    expect(home.buildings).toHaveLength(3);
    finish(world, store);
    expect([home.storage.capacityPerGood, next.storage.capacityPerGood]).toEqual([25, 50]);
    expect([home.population.limit, next.population.limit]).toEqual([6, 3]);
    world.run(1);
    expect([home.budget.taxIncome, next.budget.taxIncome, realm.finance.taxIncome]).toEqual([1, 3, 4].map((people) => people * TAX_PER_CITIZEN));
    expect(realm.finance.upkeep).toBe(home.budget.upkeep + next.budget.upkeep);
    for (let i = 0; i < 72 * 72; i += 7) {
      const pos = { x: i % 72, y: Math.floor(i / 72) };
      const inside = state.cities.filter((c) => torusDistance(state.map, pos, c.center) <= c.territory);
      expect(inside.length).toBeLessThanOrEqual(1);
      expect(ownerOf(state.map, state.cities, pos)).toBe(inside[0] ?? null);
    }
  });

  it('prüft Namen und schweigt über fremde Städte', () => {
    const world = ready(worldOn(flatMap(72, 72)));
    const { city, home, state } = world;
    expect(city.rename(home.id, '  Neu   Berlin ')).toEqual({ ok: true });
    expect(home.name).toBe('Neu Berlin');
    expect(city.rename(home.id, '   ')).toEqual({ ok: false, reason: 'notAllowed' });
    expect(city.rename(999, 'x')).toEqual({ ok: false, reason: 'notFound' });
    city.rename(home.id, 'x'.repeat(200));
    expect(home.name).toHaveLength(24);
    state.realms.push(createRealm(700, 'khitari'));
    const [site] = sites(world);
    const next = site && city.found(site.x, site.y, FOUNDER);
    if (!next) throw new Error('Nicht gegründet.');
    next.realmId = 700;
    const [hall] = next.buildings;
    world.events.length = 0;
    next.morale.motivation = 0;
    next.morale.wishes.push({ wish: 'tavern', since: -1000 });
    world.run(100);
    expect(world.events).toEqual([]);
    expect(hall?.hp).toBeLessThan(hall?.maxHp ?? 0);
  });

  it.each(Array.from({ length: 30 }, (_, i) => i + 1))('Seed %i: bietet Platz für eine zweite Stadt mit Bauland', (seed) => {
    const world = ready(worldFor(seed));
    const { city, state } = world;
    const options = sites(world);
    expect(options.length).toBeGreaterThan(5);
    const site = options[Math.floor(options.length / 2)] ?? { x: 0, y: 0 };
    const next = city.found(site.x, site.y, FOUNDER);
    if (!next) throw new Error('Nicht gegründet.');
    const [hall] = next.buildings;
    const reach = walkFrom(state.map, world.home.buildings[0]?.door ?? world.home.center);
    expect(hall && reach.has(at(state.map, hall.door.x, hall.door.y))).toBe(true);
  });
});
