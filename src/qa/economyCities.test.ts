/** Mehrere Städte: gründen, umkehren, umziehen und getrennt wirtschaften. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { CitizenState, SettlementState } from '../core/contracts';
import { FOUNDING_SUPPLIES } from '../data/rules';
import { Simulation } from '../sim/Simulation';
import {
  appoint, brokenRule, byProfession, capital, economyOf, foundCity, must, placeFinished, prepareFounder, run, runUntil, siteForCity,
  STEP, unlock, unlockProfessions, workerOf,
} from './economyHelpers';

let sim: Simulation;
let founder: CitizenState;
const hallOf = (city: SettlementState): number => must(city.buildings.find(({ type }) => type === 'townHall'), 'Rathaus').id;
const checked = (seconds: number, done?: () => boolean): number => run(sim, seconds, () => {
  expect(brokenRule(sim, null)).toBeNull();
  return done?.() ?? false;
});

beforeEach(() => {
  sim = new Simulation(5, 'azurier');
  founder = prepareFounder(sim);
});

describe('Stadt gründen', () => {
  it.each([1, 2, 3, 4, 5, 6])('Seed %i: Gründer und Träger errichten eine Stadt mit eigenem Leben', (seed) => {
    sim = new Simulation(seed, (['azurier', 'sylvaris', 'khitari'] as const)[seed % 3] ?? 'azurier');
    founder = prepareFounder(sim);
    const { storage: { stock }, finance } = capital(sim.state);
    const before = { ...stock, gold: finance.gold };
    const site = siteForCity(sim, founder);
    expect(sim.economy.sendFounder(founder.id, site.x, site.y)).toEqual({ ok: true });
    for (const good of ['wood', 'stone', 'food'] as const) expect(stock[good]).toBe(before[good] - FOUNDING_SUPPLIES[good]);
    expect(finance.gold).toBe(before.gold - FOUNDING_SUPPLIES.gold);
    expect(founder).toMatchObject({ task: 'found' });
    expect(founder.order).not.toBeNull();
    const group = sim.state.citizens.filter(({ task }) => task === 'move');
    expect(group.length).toBeLessThanOrEqual(2);
    checked(400, () => sim.state.cities.length === 2);
    const city = must(sim.state.cities[1], 'Neue Stadt');
    expect(founder).toMatchObject({ profession: 'builder', cityId: city.id });
    for (const companion of group) expect(companion.cityId).toBe(city.id);
    expect(city.storage.stock).toMatchObject({ wood: FOUNDING_SUPPLIES.wood, food: FOUNDING_SUPPLIES.food });
    expect(sim.takeEvents().filter(({ kind }) => kind === 'cityFounded')).toHaveLength(1);
    checked(300);
    expect(city.population.hunger).toBe('none');
  }, 60_000);

  it('gibt bei Umkehr alles zurück und lässt niemanden hängen', () => {
    const { storage: { stock }, finance } = capital(sim.state);
    const site = siteForCity(sim, founder);
    const { gold } = finance;
    for (const good of ['wood', 'stone', 'food'] as const) stock[good] = FOUNDING_SUPPLIES[good];
    expect(sim.economy.sendFounder(founder.id, site.x, site.y).ok).toBe(true);
    expect(stock.wood).toBe(0);
    sim.economy.command([founder.id], { kind: 'tile', x: founder.x, y: founder.y });
    expect(stock).toMatchObject({ wood: FOUNDING_SUPPLIES.wood, stone: FOUNDING_SUPPLIES.stone, food: FOUNDING_SUPPLIES.food });
    expect(finance.gold).toBe(gold);
    checked(5);
    expect(sim.state.citizens.some(({ task }) => task === 'move' || task === 'found')).toBe(false);
    expect(sim.state.cities).toHaveLength(1);
  });

  it('gibt alles zurück, wenn der Platz inzwischen belegt ist', () => {
    const { finance } = capital(sim.state);
    const site = siteForCity(sim, founder);
    const { gold } = finance;
    expect(sim.economy.sendFounder(founder.id, site.x, site.y).ok).toBe(true);
    const stone = { id: 9999, x: site.x + 1, y: site.y + 1, stone: 2, maxStone: 2, nation: founder.nation };
    sim.state.rubble.push(stone);
    runUntil(sim, 400, 'Umkehr', () => founder.task !== 'found');
    expect(sim.state.cities).toHaveLength(1);
    expect(founder.profession).toBe('cityFounder');
    expect(finance.gold).toBeGreaterThanOrEqual(gold);
  }, 60_000);

  it('ein neues Ziel ersetzt das alte, ohne doppelt zu zahlen', () => {
    const { finance } = capital(sim.state);
    const site = siteForCity(sim, founder);
    const { gold } = finance;
    finance.gold = FOUNDING_SUPPLIES.gold;
    expect(sim.economy.sendFounder(founder.id, site.x, site.y).ok).toBe(true);
    expect(sim.economy.sendFounder(founder.id, site.x, site.y).ok).toBe(true);
    expect(finance.gold).toBe(0);
    expect(gold).toBeGreaterThan(0);
  });

  it('nennt den Grund, wenn es nicht geht', () => {
    const { storage: { stock }, finance, settlement } = capital(sim.state);
    const site = siteForCity(sim, founder);
    const send = (id: number): unknown => sim.economy.sendFounder(id, site.x, site.y);
    expect(send(-1)).toEqual({ ok: false, reason: 'notFound' });
    expect(send(must(byProfession(sim, 'carrier')[0], 'Träger').id)).toEqual({ ok: false, reason: 'notFounder' });
    expect(sim.economy.sendFounder(founder.id, settlement.center.x + 6, settlement.center.y).ok).toBe(false);
    stock.wood = 0;
    expect(send(founder.id)).toEqual({ ok: false, reason: 'supplies' });
    stock.wood = 25;
    finance.gold = 10;
    expect(send(founder.id)).toEqual({ ok: false, reason: 'gold' });
    expect(finance.gold).toBe(10);
  });
});

describe('Zwei Städte', () => {
  let second: SettlementState;
  beforeEach(() => { second = foundCity(sim, founder); });

  it('ein Rechtsklick auf das andere Rathaus bedeutet Umzug samt Posten und Ausbildung', () => {
    unlockProfessions(sim, 'planter');
    const farm = placeFinished(sim, 'plantation');
    const planter = appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'planter');
    expect(sim.economy.assignOperator(farm.id, { ids: [planter.id] }).ok).toBe(true);
    const { id: home } = capital(sim.state).settlement;
    expect(sim.economy.command([planter.id], { kind: 'building', id: hallOf(second) })).toBe(1);
    expect(planter).toMatchObject({ task: 'move', cityId: home });
    checked(400, () => planter.cityId === second.id);
    expect(planter.cityId).toBe(second.id);
    expect(farm.operatorId).not.toBe(planter.id);
    expect(workerOf(sim, planter).home.services.settlement).toBe(second);
  }, 60_000);

  it('Lager, Konverter, Schule und Betreiber sind getrennt', () => {
    const { settlement: first, storage } = capital(sim.state);
    unlock(sim, 'hunting');
    storage.stock.special = 4;
    second.storage.stock.special = 4;
    const food = storage.stock.food;
    expect(sim.economy.convertNow(second.id).ok).toBe(true);
    expect(storage.stock).toMatchObject({ special: 4, food });
    sim.economy.setConversion(second.id, 10);
    expect(first.storage.specialToFoodPercent).toBe(50);
    expect(sim.economy.train(second.id, { from: 'carrier' }, 'hunter')).toEqual({ ok: false, reason: 'noSchool' });
    const resident = must(sim.state.citizens.find(({ cityId }) => cityId === first.id), 'Bürger');
    expect(sim.economy.train(second.id, { ids: [resident.id] }, 'hunter').ok).toBe(false);
    expect(sim.economy.train(-1, { from: 'carrier' }, 'hunter')).toEqual({ ok: false, reason: 'notFound' });
  });

  it('jeder Strauch gehört nur einer Stadt', () => {
    const patches = economyOf(sim).cities.map(({ berries }) => berries.bushes);
    expect(patches).toHaveLength(2);
    for (const patch of patches) expect(patch.length).toBeGreaterThan(0);
    const all = patches.flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it('Hunger in einer Stadt trifft die andere nicht', () => {
    const { settlement: first } = capital(sim.state);
    checked(20, () => {
      second.storage.stock.food = 0;
      return false;
    });
    expect(second.population.hunger).toBe('famine');
    expect(first.population.hunger).toBe('none');
    expect(first.morale.tempo).toBeGreaterThan(second.morale.tempo);
  });

  it('ein zweites Reich bleibt für sich: kein Umzug, keine Meldungen', () => {
    second.realmId = 777;
    sim.state.realms.push({ ...structuredClone(must(sim.state.realms[0], 'Reich')), id: 777 });
    const walker = must(byProfession(sim, 'carrier')[0], 'Träger');
    const { cityId } = walker;
    sim.economy.command([walker.id], { kind: 'building', id: hallOf(second) });
    expect(walker.task).toBe('order');
    sim.takeEvents();
    second.storage.stock.food = 0;
    run(sim, STEP * 20);
    expect(sim.takeEvents().filter(({ kind }) => kind === 'foodGone')).toHaveLength(0);
    expect(walker.cityId).toBe(cityId);
  });
});
