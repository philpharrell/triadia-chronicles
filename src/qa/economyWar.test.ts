import { describe, expect, it } from 'vitest';
import type { BuildingState, CitizenState, MusterOrder, UnitState } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { MILITIA } from '../citizens/jobs/defend';
import { RECOVER_SECONDS } from '../citizens/jobs/recover';
import { UNITS } from '../data/units';
import { Simulation } from '../sim/Simulation';
import {
  appoint, brokenRule, byProfession, capital, economyOf, must, onlyWorking, placeFinished, prepareFounder, removeAnimals, run, runUntil,
  siteForCity, STEP, unlock,
} from './economyHelpers';
import { addTown, addUnit, fakeWar, openIn, runEconomy, setStance, spawnIn } from './economyTowns';
import type { FakeWar } from './economyTowns';
import { PLAYER } from './helpers';

const ENEMY = 1_001;

/** Stadt im Krieg mit einem Volk ohne eigene Truppen. Feinde stellt der Test auf. */
function siege(seed = 1): { sim: Simulation; war: FakeWar; foe: () => UnitState } {
  const sim = new Simulation(seed, 'azurier');
  removeAnimals(sim);
  addTown(sim, 'khitari');
  const war = fakeWar(sim);
  setStance(sim, PLAYER, ENEMY, 'war');
  const { settlement } = capital(sim.state);
  const door = must(settlement.buildings[0], 'Rathaus').door;
  const foe = (): UnitState => {
    const unit = addUnit(sim, ENEMY, 'khitari', { x: door.x + 0.5, y: door.y + 0.5 });
    war.foes.push(unit);
    return unit;
  };
  return { sim, war, foe };
}

const home = (sim: Simulation) => capital(sim.state).settlement;

describe('Verteidigung', () => {
  it.each(['hunter', 'policeman'] as const)('%s schlägt Feinde im Stadtgebiet und lässt danach ab', (profession) => {
    const { sim, war, foe } = siege();
    const fighter = appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), profession);
    run(sim, 3);
    expect(fighter.task).not.toBe('defend');
    const enemy = foe();
    runUntil(sim, 60, 'erster Treffer', () => war.strikes.length > 0);
    expect(fighter.task).toBe('defend');
    expect(war.strikes[0]).toEqual({ unitId: enemy.id, amount: MILITIA[profession]?.damage });
    expect(torusDistance(sim.state.map, fighter, enemy)).toBeLessThanOrEqual(MILITIA[profession]?.range ?? 0);
    const { length } = war.strikes;
    run(sim, 10);
    expect(war.strikes.length - length, 'fester Schlagabstand').toBeLessThanOrEqual(7);
    war.foes.length = 0;
    run(sim, 2);
    expect(fighter.task).not.toBe('defend');
  });

  it('ist deutlich schwächer als jeder Soldat', () => {
    const soldiers = UNITS.filter(({ role }) => role === 'melee' || role === 'ranged').map(({ damage }) => damage);
    for (const { damage } of Object.values(MILITIA)) expect(damage).toBeLessThanOrEqual(Math.min(...soldiers) * 0.65);
  });

  it('lässt Betreiber und Schüler arbeiten, Polizisten der Wache kämpfen und behalten ihren Dienst', () => {
    const { sim, war, foe } = siege();
    onlyWorking(sim, []);
    const farm = openIn(sim, home(sim), 'beastFarm', 'hunter');
    sim.economy.assignOperator(farm.building.id, { ids: [farm.operator.id] });
    const station = openIn(sim, home(sim), 'police', 'policeman');
    runUntil(sim, 30, 'Dienst', () => farm.building.operatorPresent && station.building.operatorPresent);
    unlock(sim, 'farming');
    const pupil = spawnIn(sim, home(sim), 'hunter');
    expect(sim.economy.train(home(sim).id, { ids: [pupil.id] }, 'planter').ok).toBe(true);
    foe();
    runUntil(sim, 60, 'Treffer', () => {
      expect([farm.operator.task, pupil.task]).not.toContain('defend');
      return war.strikes.length > 0;
    });
    expect(station.operator.task).toBe('defend');
    expect(station.building.operatorPresent).toBe(true);
  });

  it('holt Jäger auch mitten aus der Jagd', () => {
    const sim = new Simulation(4, 'azurier');
    addTown(sim, 'khitari');
    const war = fakeWar(sim);
    setStance(sim, PLAYER, ENEMY, 'war');
    onlyWorking(sim, []);
    const hunter = spawnIn(sim, home(sim), 'hunter');
    runUntil(sim, 60, 'Jagd', () => hunter.task === 'hunt');
    war.foes.push(addUnit(sim, ENEMY, 'khitari', { ...home(sim).center }));
    run(sim, 1);
    expect(hunter.task).toBe('defend');
  });
});

describe('Verwundung', () => {
  it('schickt Verwundete heim, nimmt keine Befehle an und endet nach einer Minute', () => {
    const { sim } = siege();
    const hunter = appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'hunter');
    run(sim, 2);
    sim.economy.wound(hunter.id);
    expect(hunter.task).toBe('recover');
    const order = { kind: 'tile', ...home(sim).center } as const;
    expect(sim.economy.command([hunter.id], order)).toBe(0);
    run(sim, RECOVER_SECONDS - 1);
    expect(hunter.task).toBe('recover');
    expect(home(sim).buildings.some(({ id }) => id === hunter.inside)).toBe(true);
    run(sim, 2);
    expect(hunter).toMatchObject({ inside: null });
    expect(hunter.task).not.toBe('recover');
    expect(sim.economy.command([hunter.id], order)).toBe(1);
  });

  it('lässt dem Polizisten seine Wache', () => {
    const { sim } = siege();
    const { building, operator } = openIn(sim, home(sim), 'police', 'policeman');
    runUntil(sim, 30, 'Dienst', () => building.operatorPresent);
    sim.economy.wound(operator.id);
    run(sim, 5);
    expect(building).toMatchObject({ operatorId: operator.id, operatorPresent: false });
    runUntil(sim, 120, 'wieder im Dienst', () => building.operatorPresent);
  });
});

describe('Rekruten', () => {
  function muster(count: number): { sim: Simulation; barracks: BuildingState; orders: readonly MusterOrder[] } {
    const { sim } = siege();
    capital(sim.state).finance.gold = 1_000;
    const barracks = placeFinished(sim, 'barracks');
    for (let id = 1; id <= count; id += 1) barracks.muster.push({ id, unitId: 'azurierArcher', recruitId: null, arrived: false, progress: 0 });
    return { sim, barracks, orders: [...barracks.muster] };
  }
  const recruits = (sim: Simulation): CitizenState[] => sim.state.citizens.filter(({ task }) => task === 'recruit');

  it('macht aus freien Trägern Rekruten, einer bleibt immer zu Hause', () => {
    const { sim, orders } = muster(6);
    sim.city.tick(STEP);
    capital(sim.state).population.limit = 0;
    must(sim.state.cities[1], 'Nachbar').population.limit = 0;
    const living = sim.state.citizens.length;
    const carriers = byProfession(sim, 'carrier').length;
    runEconomy(sim, 90, () => {
      expect(brokenRule(sim, null)).toBeNull();
      for (const { recruitId, arrived } of orders) if (recruitId !== null) expect([arrived, sim.state.citizens.some(({ id }) => id === recruitId)]).toEqual([false, true]);
    });
    const arrived = orders.filter((order) => order.arrived);
    expect(arrived).toHaveLength(carriers - 1);
    expect(arrived.every(({ recruitId }) => recruitId === null)).toBe(true);
    expect(byProfession(sim, 'carrier')).toHaveLength(1);
    expect(sim.state.citizens).toHaveLength(living - arrived.length);
    expect(new Set(sim.state.citizens.map(({ name }) => name)).size).toBe(sim.state.citizens.length);
  });

  it.each([
    ['Eintrag gestrichen', (_sim: Simulation, barracks: BuildingState) => { barracks.muster.length = 0; }],
    ['Kaserne abgerissen', (sim: Simulation, barracks: BuildingState) => { sim.city.demolish(barracks.id); }],
  ])('%s: Der Träger ist wieder frei', (_name, disturb) => {
    const { sim, barracks, orders } = muster(1);
    runEconomy(sim, 30, () => recruits(sim).length > 0);
    const recruit = must(recruits(sim)[0], 'Rekrut');
    expect(orders[0]?.recruitId).toBe(recruit.id);
    disturb(sim, barracks);
    runEconomy(sim, 0.2);
    expect(recruit.task).not.toBe('recruit');
    expect(orders[0]).toMatchObject({ recruitId: null, arrived: false });
    expect(sim.state.citizens).toContain(recruit);
  });

  it('sucht Ersatz, wenn der Spieler den Rekruten abberuft', () => {
    const { sim, orders } = muster(1);
    runEconomy(sim, 30, () => recruits(sim).length > 0);
    const first = must(recruits(sim)[0], 'Rekrut');
    sim.economy.command([first.id], { kind: 'tile', ...home(sim).center });
    expect(orders[0]?.recruitId).toBeNull();
    runEconomy(sim, 90, () => orders[0]?.arrived === true);
    expect(orders[0]?.arrived).toBe(true);
    expect(sim.state.citizens).toContain(first);
  });

  it('entlässt einen Träger vor die Tür', () => {
    const { sim, barracks } = muster(0);
    const { length } = sim.state.citizens;
    sim.economy.release(home(sim).id, { x: barracks.door.x + 0.5, y: barracks.door.y + 0.5 });
    expect(sim.state.citizens).toHaveLength(length + 1);
    const carrier = must(sim.state.citizens.at(-1), 'Träger');
    expect(carrier).toMatchObject({ profession: 'carrier', cityId: home(sim).id });
    expect(torusDistance(sim.state.map, carrier, { x: barracks.door.x + 0.5, y: barracks.door.y + 0.5 })).toBeLessThan(0.5);
    sim.economy.release(-1, barracks.door);
    expect(sim.state.citizens).toHaveLength(length + 1);
  });
});

describe('Befehle im Krieg', () => {
  it('nimmt nur Befehle für eigene Bürger an', () => {
    const { sim } = siege();
    const stranger = spawnIn(sim, must(sim.state.cities[1], 'Stadt'), 'carrier');
    expect(sim.economy.command([stranger.id], { kind: 'tile', x: stranger.x + 2, y: stranger.y })).toBe(0);
    expect(stranger.order).toBeNull();
  });

  it('lässt nur Jäger und Polizisten im Krieg eine Einheit angreifen, alle anderen gehen hin', () => {
    const { sim, war } = siege();
    const [carrier, other] = byProfession(sim, 'carrier');
    const hunter = appoint(sim, must(other, 'Träger'), 'hunter');
    const unit = addUnit(sim, ENEMY, 'khitari', { ...home(sim).center });
    const ids = [must(carrier, 'Träger').id, hunter.id];
    expect(sim.economy.command(ids, { kind: 'unit', id: unit.id })).toBe(2);
    expect([carrier?.task, hunter.task]).toEqual(['order', 'defend']);
    runUntil(sim, 60, 'Treffer', () => war.strikes.length > 0);
    setStance(sim, PLAYER, ENEMY, 'truce');
    run(sim, 1);
    expect(sim.economy.command(ids, { kind: 'unit', id: unit.id })).toBe(2);
    expect(hunter.task).toBe('order');
  });
});

describe('Gefallene Stadt', () => {
  it('nimmt Bürger, Kriminelle, Gründer und alle Reservierungen mit', () => {
    const { sim } = siege(3);
    const lost = home(sim);
    runEconomy(sim, 200, () => { lost.morale.crime = 100; return sim.state.criminals.length > 0; });
    expect(sim.state.criminals.length).toBeGreaterThan(0);
    const founder = prepareFounder(sim);
    const { x, y } = siteForCity(sim, founder);
    expect(sim.economy.sendFounder(founder.id, x, y).ok).toBe(true);
    runEconomy(sim, 1);
    expect(founder.task).toBe('found');
    const people = sim.state.citizens.filter(({ cityId }) => cityId === lost.id);
    const others = sim.state.citizens.filter(({ cityId }) => cityId !== lost.id);
    others.push(spawnIn(sim, must(sim.state.cities[1], 'Stadt'), 'carrier'));
    sim.state.cities.splice(sim.state.cities.indexOf(lost), 1);
    runEconomy(sim, STEP);
    expect(sim.state.citizens.map(({ id }) => id)).toEqual(others.map(({ id }) => id));
    expect(sim.state.criminals).toEqual([]);
    const { claims, cities, citizens } = economyOf(sim);
    expect(cities).toHaveLength(1);
    expect(citizens.workers).toHaveLength(others.length);
    for (const { id } of people) expect(claims.owners()).not.toContain(id);
    runEconomy(sim, 30, () => { expect(brokenRule(sim, null)).toBeNull(); });
  });

  it('lässt Umziehende in ihre alte Stadt zurückkehren', () => {
    const sim = new Simulation(2, 'azurier');
    const target = addTown(sim);
    const carrier = must(byProfession(sim, 'carrier')[0], 'Träger');
    expect(sim.economy.command([carrier.id], { kind: 'building', id: must(target.buildings[0], 'Rathaus').id })).toBe(1);
    expect(carrier.task).toBe('move');
    runEconomy(sim, 2);
    sim.state.cities.splice(sim.state.cities.indexOf(target), 1);
    runEconomy(sim, 1);
    expect(carrier).toMatchObject({ cityId: home(sim).id });
    expect(carrier.task).not.toBe('move');
  });
});
