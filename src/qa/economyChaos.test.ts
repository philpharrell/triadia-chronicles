import { describe, expect, it } from 'vitest';
import type { BuildingId, CitizenTask, ProfessionId } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { Simulation } from '../sim/Simulation';
import {
  capital, unlockProfessions, appoint, brokenRule, byProfession, economyOf, must, placeFinished, placeSite, run, snapshotOf, workerOf,
} from './economyHelpers';
import { playWild } from './economyWild';

/** Aufgaben, die von einem bestimmten Gebäude abhängen, samt dem Weg dorthin. */
const TIED: readonly { task: CitizenTask; profession: ProfessionId; building: BuildingId; finished: boolean }[] = [
  { task: 'deliver', profession: 'carrier', building: 'smallHouse', finished: false },
  { task: 'build', profession: 'builder', building: 'smallHouse', finished: false },
  { task: 'harvest', profession: 'carrier', building: 'plantation', finished: true },
  { task: 'plant', profession: 'planter', building: 'plantation', finished: true },
  { task: 'operate', profession: 'planter', building: 'plantation', finished: true },
  { task: 'operate', profession: 'scout', building: 'watchtower', finished: true },
  { task: 'haul', profession: 'woodcutter', building: 'warehouse', finished: true },
  { task: 'toSchool', profession: 'carrier', building: 'school', finished: true },
  { task: 'learn', profession: 'carrier', building: 'school', finished: true },
];
describe('Abriss und Pause mitten in jeder Aufgabe', () => {
  it.each(TIED)('$task ($profession, $building)', ({ task, profession, building: type, finished }) => {
    for (const delay of [0.1, 1.5, 4]) {
      for (const action of ['demolish', 'pause'] as const) {
        if (action === 'pause' && !finished) continue;
        const sim = new Simulation(21, 'azurier');
        const state = capital(sim.state);
        state.finance.gold = 1000;
        unlockProfessions(sim, 'hunter');
        const building = finished ? placeFinished(sim, type, 5) : placeSite(sim, type, 5);
        const citizen = appoint(sim, must(state.citizens[3], 'Bürger'), profession);
        building.beds.fill(1);
        if (task === 'plant') building.beds.fill(0);
        if (type === 'school') {
          for (const other of state.settlement.buildings) {
            if (other.type === 'school' && other !== building) sim.city.setPaused(other.id, true);
          }
          expect(sim.economy.train(capital(sim.state).settlement.id, { ids: [citizen.id] }, 'hunter').ok).toBe(true);
        }
        state.storage.stock.wood = 10;
        run(sim, 90, () => citizen.task === task);
        expect(citizen.task, `${task} beginnt`).toBe(task);
        run(sim, delay);
        const result = action === 'demolish' ? sim.city.demolish(building.id) : sim.city.setPaused(building.id, true);
        expect(result.ok).toBe(true);
        let stock = { ...state.storage.stock };
        run(sim, 60, () => {
          expect(brokenRule(sim, stock)).toBeNull();
          stock = { ...state.storage.stock };
          return false;
        });
        const waitsInSchool = action === 'pause' && type === 'school';
        if (!waitsInSchool) expect(citizen.inside).toBeNull();
        expect(building.operatorPresent).toBe(false);
        if (action === 'demolish') expect(building.operatorId).toBeNull();
        expect(workerOf(sim, citizen).job).not.toBeNull();
      }
    }
  });
});

describe('Lange Spiele mit zufälligen Eingaben', () => {
  it.each([31, 32, 33, 34, 35, 36, 37, 38])('Seed %i: zwölf Minuten ohne Hänger, Lecks oder Fehlbestände', (seed) => {
    const sim = playWild(seed, 12);
    const { citizens, claims } = economyOf(sim);
    expect(sim.state.animals.length).toBeGreaterThan(5);
    expect(sim.state.cities.length).toBeGreaterThan(1);
    for (const worker of citizens.workers) citizens.interrupt(worker);
    expect(claims.owners()).toHaveLength(0);
  }, 60_000);

  it('verlaufen bei gleichem Seed und gleicher Eingabe gleich', () => {
    expect(snapshotOf(playWild(39, 4).state)).toEqual(snapshotOf(playWild(39, 4).state));
  }, 60_000);

  it.each([41, 42, 43, 44])('Seed %i: das Startdorf hält sich zehn Minuten ohne jede Eingabe', (seed) => {
    const sim = new Simulation(seed, 'azurier');
    run(sim, 600);
    const { storage, finance, map, citizens, settlement } = capital(sim.state);
    expect(finance.gold).toBeGreaterThan(300);
    expect(storage.stock.wood).toBeGreaterThan(20);
    expect(storage.stock.food).toBeGreaterThan(5);
    expect(citizens.length).toBe(capital(sim.state).population.limit);
    for (const citizen of byProfession(sim, 'carrier')) {
      expect(torusDistance(map, citizen, settlement.center)).toBeLessThan(35);
    }
  });
});
