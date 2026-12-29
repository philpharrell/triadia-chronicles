import { describe, expect, it } from 'vitest';
import type { BuildingId, BuildingState, SettlementState } from '../core/contracts';
import { Fog } from '../core/contracts';
import type { CityWorld } from './cityHelpers';
import { addCitizen, addNeighbor, flatMap, worldFor, worldOn } from './cityHelpers';
import { PLAYER } from './helpers';

const DESTROY = 1e9;

function find(city: SettlementState, type: BuildingId): BuildingState {
  const building = city.buildings.find((b) => b.type === type);
  if (!building) throw new Error(`${type} fehlt.`);
  return building;
}
const kinds = ({ events }: CityWorld): string[] => events.map(({ kind }) => kind);

/** Zweite Stadt des Spielers auf der anderen Seite der Karte. */
function secondCity(world: CityWorld): SettlementState {
  const { city, home, realm } = world;
  const founder = addCitizen(world, 'cityFounder', home.buildings[0]?.door);
  realm.finance.gold = 1000;
  const next = city.found(Math.floor(home.center.x) + 40, Math.floor(home.center.y), founder.id);
  if (!next) throw new Error('Nicht gegründet.');
  return next;
}

describe('Bauschäden im Krieg', () => {
  it('treffen auch die letzte Schule, Kriminelle verschonen sie', () => {
    const { city, home } = worldOn(flatMap(72, 72));
    const school = find(home, 'school');
    expect(city.damage(school, DESTROY, 'crime')).toBe(false);
    expect(school.hp).toBeCloseTo(school.maxHp * 0.2);
    expect(city.damage(school, school.maxHp * 0.1, 'war')).toBe(false);
    expect(school.hp).toBeCloseTo(school.maxHp * 0.1);
    expect(city.damage(school, DESTROY, 'war')).toBe(true);
    expect(home.buildings.map(({ type }) => type)).toEqual(['townHall', 'smallHouse']);
    // Ohne Schule lässt sich trotzdem eine neue bauen, das braucht keine Technologie.
    expect(home.alarmUntil).toBe(0);
    expect(city.damage(school, 1, 'war')).toBe(false);
  });
});

describe('Fall einer Stadt', () => {
  it('ein Nachbar verliert alles und ist besiegt, und jeder erfährt es', () => {
    const world = worldOn(flatMap(96, 96));
    const { city, state, home } = world;
    const { realm, village } = addNeighbor(world);
    const { realm: other, village: third } = addNeighbor(world, 'azurier');
    const ids = new Set(village.buildings.map(({ id }) => id));
    const hall = find(village, 'townHall');
    world.run(1);
    world.events.length = 0;
    expect(city.damage(hall, hall.maxHp / 2, 'war')).toBe(false);
    expect(world.events).toEqual([]);
    expect(city.damage(hall, hall.maxHp / 2, 'war')).toBe(true);
    expect(state.cities).toEqual([home, third]);
    expect(realm.defeated).toBe(true);
    expect(other.defeated).toBe(false);
    expect([...state.map.buildingAt].some((id) => ids.has(id))).toBe(false);
    expect(world.events).toEqual([
      { kind: 'cityLost', name: village.name, own: false, at: village.center },
      { kind: 'realmDefeated', realmId: realm.id, at: village.center },
    ]);
    expect(realm.finance).toMatchObject({ taxIncome: 0, upkeep: 0 });
    // Schutt gibt es, aber er bedeckt nicht das ganze Dorf.
    expect(state.rubble.length).toBeGreaterThan(5);
    expect(state.rubble.length).toBeLessThanOrEqual(36);
    expect(new Set(state.rubble.map(({ x, y }) => `${x}:${y}`)).size).toBe(state.rubble.length);
    const { gold } = realm.finance;
    realm.finance.researchBudget = 50;
    world.run(130);
    expect(realm.finance.gold).toBe(gold);
    expect(realm.research.halt).toBe('noLaboratory');
    for (const building of village.buildings) expect(city.damage(building, DESTROY, 'war')).toBe(false);
    expect(city.damage(hall, DESTROY, 'war')).toBe(false);
  });

  it('mit einer zweiten Stadt geht das Spiel weiter, ohne ist es verloren', () => {
    const world = worldOn(flatMap(96, 96));
    const { city, state, home, realm } = world;
    const next = secondCity(world);
    world.events.length = 0;
    expect(city.damage(find(home, 'townHall'), DESTROY, 'war')).toBe(true);
    expect(world.events).toMatchObject([{ kind: 'cityLost', own: true, name: home.name }]);
    expect(realm.defeated).toBe(false);
    // Die Bürger der verlorenen Stadt räumt die Wirtschaft erst im nächsten Schritt auf.
    addCitizen(world, 'carrier');
    world.run(70);
    expect(state.cities).toEqual([next]);
    expect(realm.finance.upkeep).toBe(next.budget.upkeep);

    world.events.length = 0;
    expect(city.damage(find(next, 'townHall'), DESTROY, 'war')).toBe(true);
    expect(kinds(world)).toEqual(['cityLost', 'realmDefeated']);
    expect(realm.defeated).toBe(true);
    world.run(200);
    expect(kinds(world)).toEqual(['cityLost', 'realmDefeated']);
    expect(city.checkPlacement('smallHouse', 10, 10).problems).toEqual(['outsideTerritory']);
    expect(city.place(PLAYER, 'smallHouse', 10, 10)).toEqual({ ok: false, reason: 'outsideTerritory' });
    expect(city.hasRoom(home.id, 'smallHouse')).toBe(false);
    expect(city.restoreAll(home.id)).toEqual({ ok: false, reason: 'notFound' });
  });

  it('auf dem alten Platz kann eine neue Stadt entstehen', () => {
    const world = worldFor(5);
    const { city, state } = world;
    const next = ((): SettlementState => {
      const founder = addCitizen(world, 'cityFounder', world.home.buildings[0]?.door);
      world.realm.finance.gold = 1000;
      for (let i = 0; i < 72 * 72; i += 1) {
        const made = city.found(i % 72, Math.floor(i / 72), founder.id);
        if (made) return made;
      }
      throw new Error('Nicht gegründet.');
    })();
    const hall = find(next, 'townHall');
    city.damage(hall, DESTROY, 'war');
    expect(state.cities).toEqual([world.home]);
    state.rubble.length = 0;
    state.fog.values.fill(Fog.Explored);
    const founder = state.citizens.find(({ profession }) => profession === 'cityFounder');
    expect(city.checkPlacement('townHall', hall.x, hall.y, { founderId: founder?.id ?? -1 }).problems).toEqual([]);
  });
});
