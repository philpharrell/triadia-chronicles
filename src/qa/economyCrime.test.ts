/** Kriminelle, Polizei und Luxusgüter. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { CitizenState, CriminalState } from '../core/contracts';
import { chooseMischief, goldLoot, goodsLoot, MAX_GOLD, SPARED_GOODS, VANDALISM_MIN_HP } from '../economy/crime/loot';
import { LUXURY_SECONDS } from '../economy/PopulationSystem';
import { createRng } from '../core/random';
import { Simulation } from '../sim/Simulation';
import {
  appoint, brokenRule, byProfession, capital, must, placeFinished, run, runUntil, STEP, unlockProfessions,
} from './economyHelpers';

let sim: Simulation;
const criminals = (): readonly CriminalState[] => sim.state.criminals;
/** Hält die Kriminalität fest, src/city würde sie in einem kleinen Dorf senken. */
const unsafe = (seconds: number, done: () => boolean = () => false, crime = 100): number => run(sim, seconds, () => {
  capital(sim.state).settlement.morale.crime = crime;
  expect(brokenRule(sim, null)).toBeNull();
  return done();
});
const police = (index: number): CitizenState => appoint(sim, must(byProfession(sim, 'carrier')[index], 'Träger'), 'policeman');

beforeEach(() => {
  sim = new Simulation(11, 'sylvaris');
  capital(sim.state).finance.gold = 1000;
});

describe('Beute', () => {
  it('bleibt klein und lässt immer einen Vorrat übrig', () => {
    expect(goldLoot(40)).toBe(0);
    expect(goldLoot(100_000)).toBe(MAX_GOLD);
    expect(goodsLoot(SPARED_GOODS)).toBe(0);
    expect(goodsLoot(200)).toBe(3);
    const { settlement } = capital(sim.state);
    for (const building of settlement.buildings) building.hp = building.maxHp * VANDALISM_MIN_HP;
    for (const good of ['wood', 'stone', 'food'] as const) settlement.storage.stock[good] = 5;
    expect(chooseMischief(settlement, 0, createRng(1))).toBeNull();
  });
});

describe('Kriminelle', () => {
  it('kommen nicht in ein sicheres Dorf', () => {
    unsafe(600, () => criminals().length > 0, 0);
    expect(criminals()).toHaveLength(0);
  });

  it.each([1, 2, 3])('Seed %i: ohne Polizei stehlen sie, beschädigen und entkommen, ruinieren aber nichts', (seed) => {
    sim = new Simulation(seed, 'azurier');
    const { finance, settlement } = capital(sim.state);
    finance.gold = 400;
    const hall = must(settlement.buildings[0], 'Rathaus');
    const seen = new Set<string>();
    let thefts = 0;
    let damaged = 0;
    unsafe(900, () => {
      for (const { activity } of criminals()) seen.add(activity);
      for (const { kind } of sim.takeEvents()) {
        if (kind === 'theft') thefts += 1;
        if (kind === 'vandalism') damaged += 1;
      }
      return false;
    });
    expect([...seen]).toEqual(expect.arrayContaining(['sneak', 'steal', 'flee']));
    expect(thefts).toBeGreaterThan(2);
    expect(thefts).toBeLessThan(16);
    expect(damaged > 0).toBe(seen.has('vandalize'));
    expect(settlement.population.hunger).not.toBe('famine');
    expect(finance.gold).toBeGreaterThan(250);
    // Das Rathaus beschädigt niemand, es verfällt höchstens bei schlechter Stimmung.
    expect(hall.hp).toBeGreaterThan(hall.maxHp * 0.95);
    for (const { hp, maxHp } of settlement.buildings) expect(hp).toBeGreaterThan(maxHp * 0.4);
    unsafe(120, () => criminals().length === 0, 0);
    expect(criminals()).toHaveLength(0);
  }, 60_000);

  it.each([1, 2, 3])('Seed %i: ein Polizist in der Wache geht sichtbar Streife und fängt sie', (seed) => {
    sim = new Simulation(seed, 'khitari');
    capital(sim.state).finance.gold = 1000;
    const station = placeFinished(sim, 'police');
    const officer = police(0);
    const tasks = new Set<string>();
    let caught = 0;
    unsafe(900, () => {
      tasks.add(officer.task);
      if (officer.task === 'patrol') expect(officer.inside).toBeNull();
      for (const { kind } of sim.takeEvents()) if (kind === 'criminalCaught') caught += 1;
      return false;
    });
    expect(station.operatorId).toBe(officer.id);
    expect(station.operatorPresent).toBe(true);
    expect([...tasks]).toEqual(expect.arrayContaining(['patrol', 'chase']));
    expect(caught).toBeGreaterThan(0);
  }, 60_000);

  it('ein Rechtsklick schickt gewählte Polizisten hinterher, die Beute kommt zurück', () => {
    const { finance } = capital(sim.state);
    unsafe(600, () => criminals().some(({ loot }) => loot === 'gold'));
    const thief = must(criminals().find(({ loot }) => loot === 'gold'), 'Dieb');
    const { gold } = finance;
    const officer = police(0);
    Object.assign(officer, { x: thief.x, y: thief.y, prevX: thief.x, prevY: thief.y });
    expect(sim.economy.command([officer.id], { kind: 'criminal', id: thief.id })).toBe(1);
    expect(officer.task).toBe('chase');
    runUntil(sim, 30, 'Festnahme', () => !criminals().includes(thief));
    expect(finance.gold).toBeGreaterThan(gold);
    expect(sim.takeEvents().some(({ kind }) => kind === 'criminalCaught')).toBe(true);
  }, 60_000);

  it('andere Berufe gehen nur hin', () => {
    unsafe(600, () => criminals().length > 0);
    const carrier = must(byProfession(sim, 'carrier')[0], 'Träger');
    sim.economy.command([carrier.id], { kind: 'criminal', id: must(criminals()[0], 'Dieb').id });
    expect(carrier.task).toBe('order');
  });
});

describe('Luxusgüter', () => {
  it('die Fabrik macht aus 1 Spezialrohstoff 1 Luxusgut, nur aus dem Lager', () => {
    const { storage: { stock } } = capital(sim.state);
    const factory = placeFinished(sim, 'luxuryFactory');
    appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'innkeeper');
    runUntil(sim, 60, 'Dienst', () => factory.operatorPresent);
    run(sim, 60);
    expect(stock.luxury).toBe(0);
    stock.special = 4;
    runUntil(sim, 200, 'vier Luxusgüter', () => stock.special === 0 && stock.luxury >= 3);
    run(sim, 30);
    expect(stock.luxury + 1).toBeGreaterThanOrEqual(4);
  });

  it('die Bürger verbrauchen sie langsam', () => {
    const { storage: { stock }, citizens } = capital(sim.state);
    stock.luxury = 20;
    run(sim, LUXURY_SECONDS);
    expect(20 - stock.luxury).toBeGreaterThanOrEqual(citizens.length - 1);
    expect(20 - stock.luxury).toBeLessThanOrEqual(citizens.length + 1);
  });
});

describe('Technologien', () => {
  it('ohne Technologie gibt es den Beruf nicht, danach schon', () => {
    const { settlement: { id } } = capital(sim.state);
    expect(sim.economy.train(id, { from: 'carrier' }, 'hunter')).toEqual({ ok: false, reason: 'unknownTech' });
    unlockProfessions(sim, 'hunter');
    expect(sim.economy.train(id, { from: 'carrier' }, 'hunter')).toEqual({ ok: true });
    expect(sim.economy.train(id, { from: 'carrier' }, 'scholar')).toEqual({ ok: true });
  });

  it('niedrige Motivation verhindert Nachwuchs', () => {
    const { settlement } = capital(sim.state);
    placeFinished(sim, 'smallHouse');
    const before = sim.state.citizens.length;
    for (let i = 0; i < 100 / STEP; i += 1) {
      settlement.morale.motivation = 20;
      sim.step(STEP);
    }
    expect(sim.state.citizens).toHaveLength(before);
    settlement.morale.motivation = 60;
    run(sim, 100);
    expect(sim.state.citizens.length).toBeGreaterThan(before);
  });
});
