import { describe, expect, it } from 'vitest';
import { TAX_PER_CITIZEN } from '../city/finance';
import type { BuildingId } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import type { CityWorld } from './cityHelpers';
import { addCitizen, at, finish, flatMap, placeSite, STEP, worldOn } from './cityHelpers';

const meadow = (): CityWorld => worldOn(flatMap(60, 60));
const count = (world: CityWorld, kind: string): number => world.events.filter((e) => e.kind === kind).length;
const idOf = ({ home }: CityWorld, type: BuildingId): number => home.buildings.find((b) => b.type === type)?.id ?? -1;

describe('Baustelle', () => {
  it('nimmt nur fehlendes Material an und baut höchstens bis zu dessen Anteil', () => {
    const world = meadow();
    const { city } = world;
    const site = placeSite(world, 'smallHouse');
    expect(site).toMatchObject({ status: 'site', construction: 0, delivered: { wood: 0, stone: 0 } });
    expect([city.missing(site, 'wood'), city.missing(site, 'stone')]).toEqual([8, 4]);
    expect(city.construct(site, STEP)).toBe(false);
    expect(city.deliver(site, 'wood', 6)).toBe(6);
    expect(city.deliver(site, 'wood', 6)).toBe(2);
    expect(city.deliver(site, 'wood', 1)).toBe(0);
    let steps = 0;
    while (city.construct(site, STEP)) steps += 1;
    expect(site.construction).toBeCloseTo(8 / 12);
    expect(steps).toBeLessThanOrEqual(Math.ceil((BUILDINGS.smallHouse.buildSeconds * 8) / 12 / STEP) + 1);
    city.deliver(site, 'stone', 4);
    while (city.construct(site, STEP)) steps += 1;
    expect(site.construction).toBe(1);
    expect(site.status).toBe('active');
    expect(steps * STEP).toBeCloseTo(BUILDINGS.smallHouse.buildSeconds, 0);
    expect(count(world, 'buildingFinished')).toBe(1);
    expect(world.home.population.limit).toBe(9);
    expect(city.missing(site, 'wood')).toBe(0);
    expect(city.construct(site, STEP)).toBe(false);
  });

  it('meldet fehlende Baumeister und fehlendes Material höchstens alle 45 Sekunden', () => {
    const world = meadow();
    const site = placeSite(world, 'smallHouse');
    placeSite(world, 'watchtower');
    world.run(44);
    expect(site.issue).toBe('builder');
    expect(count(world, 'builderMissing')).toBe(1);
    world.run(4);
    expect(count(world, 'builderMissing')).toBe(2);
    addCitizen(world, 'builder');
    addCitizen(world, 'carrier');
    world.home.storage.stock.stone = 0;
    world.run(3);
    expect(site.issue).toBe('materials');
    expect(world.events.filter((e) => e.kind === 'materialsMissing')).toMatchObject([{ good: 'stone', at: site.door }]);
    world.home.storage.stock.stone = 1;
    world.run(1);
    expect(site.issue).toBeNull();
  });
});

describe('Abriss', () => {
  it('gibt unverbautes Material zurück, soweit Platz ist', () => {
    const world = meadow();
    const { state, city } = world;
    const { stock } = world.home.storage;
    const site = placeSite(world, 'plantation');
    stock.wood = 5;
    stock.stone = 24;
    city.deliver(site, 'wood', 10);
    city.deliver(site, 'stone', 4);
    expect(city.demolish(site.id)).toEqual({ ok: true });
    expect([stock.wood, stock.stone]).toEqual([15, 25]);
    expect(state.rubble).toHaveLength(0);
    expect(city.demolish(site.id)).toEqual({ ok: false, reason: 'notFound' });
    expect([city.missing(site, 'wood'), city.deliver(site, 'wood', 2)]).toEqual([0, 0]);
    expect(city.construct(site, 1)).toBe(false);
  });

  it('behält bei halbem Bau nur das Verbaute ein', () => {
    const world = meadow();
    const { state, city } = world;
    const site = placeSite(world, 'warehouse');
    city.deliver(site, 'wood', 16);
    city.deliver(site, 'stone', 8);
    city.construct(site, BUILDINGS.warehouse.buildSeconds / 2);
    world.home.storage.stock.wood = 0;
    world.home.storage.stock.stone = 0;
    city.demolish(site.id);
    expect(world.home.storage.stock).toMatchObject({ wood: 8, stone: 4 });
    expect(state.rubble.reduce((sum, r) => sum + r.stone, 0)).toBe(2);
  });

  it.each(['smallHouse', 'plantation', 'watchtower', 'warehouse', 'school'] as const)('%s hinterlässt Bauschutt mit ganzen Steinen', (type) => {
    const world = meadow();
    const { state, city, events } = world;
    const { map, rubble } = state;
    const building = placeSite(world, type);
    finish(world, building);
    building.operatorId = 5;
    building.operatorPresent = true;
    city.demolish(building.id);
    expect(building).toMatchObject({ operatorId: null, operatorPresent: false });
    expect([...map.buildingAt]).not.toContain(building.id);
    expect(rubble.reduce((sum, r) => sum + r.stone, 0)).toBe(Math.max(1, Math.floor(BUILDINGS[type].cost.stone / 2)));
    expect(new Set(rubble.map((r) => at(map, r.x, r.y))).size).toBe(rubble.length);
    for (const r of rubble) expect(Number.isInteger(r.stone) && r.stone > 0 && r.stone === r.maxStone).toBe(true);
    expect(city.checkPlacement(type, building.x, building.y).problems).toEqual(['rubble']);
    expect(events.at(-1)).toMatchObject({ kind: 'buildingDemolished', building: type });
    for (const { id, stone } of [...rubble]) {
      expect(city.takeRubble(id, 1)).toBe(1);
      expect(city.takeRubble(id, 99)).toBe(stone - 1);
      expect(city.takeRubble(id, 1)).toBe(0);
    }
    expect(rubble).toHaveLength(0);
    expect(city.checkPlacement(type, building.x, building.y).problems).toEqual([]);
  });

  it('schützt das Rathaus und immer die letzte Schule', () => {
    const world = meadow();
    const { city } = world;
    const school = idOf(world, 'school');
    expect(city.demolish(idOf(world, 'townHall'))).toEqual({ ok: false, reason: 'notAllowed' });
    expect(city.demolish(school)).toEqual({ ok: false, reason: 'lastSchool' });
    const second = placeSite(world, 'school');
    expect(city.demolish(school)).toEqual({ ok: false, reason: 'lastSchool' });
    finish(world, second);
    expect(city.demolish(school)).toEqual({ ok: true });
    expect(city.demolish(second.id)).toEqual({ ok: false, reason: 'lastSchool' });
    addCitizen(world, 'builder');
    expect(city.demolish(second.id)).toEqual({ ok: false, reason: 'lastSchool' });
  });
});

describe('Betrieb', () => {
  it('beginnt genau einmal, wenn der Betreiber ankommt', () => {
    const world = meadow();
    const farm = placeSite(world, 'plantation');
    expect(farm.beds).toHaveLength(9);
    finish(world, farm);
    expect(farm).toMatchObject({ status: 'waiting', issue: 'operator' });
    world.run(50);
    expect(count(world, 'operatorMissing')).toBe(2);
    farm.operatorId = 7;
    world.run(1);
    expect(farm).toMatchObject({ status: 'waiting', issue: null });
    farm.operatorPresent = true;
    world.run(1);
    expect(farm).toMatchObject({ status: 'active', issue: null });
    farm.operatorPresent = false;
    world.run(1);
    farm.operatorPresent = true;
    world.run(60);
    expect(count(world, 'operationStarted')).toBe(1);
    expect(count(world, 'operatorMissing')).toBe(2);
    farm.beds[0] = 1;
    world.home.storage.stock.special = 25;
    world.run(1);
    expect(farm.issue).toBe('storageFull');
    world.home.storage.specialToFoodPercent = 100;
    world.run(1);
    expect(farm.issue).toBeNull();
    world.home.storage.stock.food = 24;
    world.run(1);
    expect(farm.issue).toBe('storageFull');
    farm.raidedUntil = world.state.clock.seconds + 5;
    world.run(1);
    expect(farm.issue).toBe('raided');
    world.run(6);
    expect(farm.issue).toBe('storageFull');
  });

  it('nimmt pausierten Gebäuden Wirkung und Unterhalt, ohne Waren zu vernichten', () => {
    const world = meadow();
    const { city } = world;
    const { school, smallHouse, warehouse } = BUILDINGS;
    const before = school.upkeep + smallHouse.upkeep;
    expect([world.home.population.limit, world.home.storage.capacityPerGood, world.realm.finance.upkeep]).toEqual([6, 25, before]);
    const store = placeSite(world, 'warehouse');
    expect(city.setPaused(store.id, true)).toEqual({ ok: false, reason: 'notAllowed' });
    expect(world.realm.finance.upkeep).toBe(before);
    finish(world, store);
    expect([world.home.storage.capacityPerGood, world.realm.finance.upkeep]).toEqual([50, before + warehouse.upkeep]);
    world.home.storage.stock.wood = 48;
    expect(city.setPaused(store.id, true)).toEqual({ ok: true });
    expect(city.setPaused(idOf(world, 'smallHouse'), true)).toEqual({ ok: true });
    expect([world.home.population.limit, world.home.storage.capacityPerGood, world.realm.finance.upkeep]).toEqual([3, 25, school.upkeep]);
    expect(store.status).toBe('paused');
    world.run(1);
    expect(world.home.storage.stock.wood).toBe(48);
    city.setPaused(store.id, false);
    expect(store.status).toBe('active');
    expect(city.setPaused(idOf(world, 'townHall'), true)).toEqual({ ok: false, reason: 'notAllowed' });
    expect(city.setPaused(12345, true)).toEqual({ ok: false, reason: 'notFound' });
  });

  it('rechnet alle 60 Sekunden ab und fällt nie unter 0 Gold', () => {
    const world = meadow();
    for (let i = 0; i < 6; i += 1) addCitizen(world, 'carrier');
    world.run(59.9);
    expect(world.realm.finance.gold).toBe(300);
    world.run(0.1);
    // Sechs Bürger bei ausgeglichener Stimmung, abzüglich Schule und Wohnhaus.
    const net = 6 * TAX_PER_CITIZEN - BUILDINGS.school.upkeep - BUILDINGS.smallHouse.upkeep;
    expect(world.realm.finance.gold).toBe(300 + net);
    world.run(600);
    expect(world.realm.finance.gold).toBe(300 + 11 * net);
    expect(count(world, 'goldGone')).toBe(0);
    // Ganz ohne Bürger bleibt nur der Unterhalt. Das Gold reicht für eine Abrechnung und einen Rest.
    world.state.citizens.length = 0;
    world.realm.finance.gold = BUILDINGS.school.upkeep + BUILDINGS.smallHouse.upkeep + 1;
    world.run(120);
    expect(world.realm.finance.gold).toBe(0);
    expect(count(world, 'goldGone')).toBe(1);
    world.run(60);
    expect(count(world, 'goldGone')).toBe(2);
  });
});
