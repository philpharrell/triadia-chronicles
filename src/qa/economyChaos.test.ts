import { describe, expect, it } from 'vitest';
import type { BuildingId, CitizenTask, PointTarget, ProfessionId } from '../core/contracts';
import { createRng } from '../core/random';
import { torusDistance } from '../core/torus';
import { Simulation } from '../sim/Simulation';
import {
  appoint, brokenRule, byProfession, economyOf, must, placeFinished, placeSite, run, snapshotOf, STEP, workerOf,
} from './economyHelpers';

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
const PROFESSIONS: readonly ProfessionId[] = ['carrier', 'builder', 'woodcutter', 'stonemason', 'hunter', 'planter', 'scout'];
const TYPES: readonly BuildingId[] = ['smallHouse', 'school', 'warehouse', 'watchtower', 'plantation'];
/** Aufgaben, bei denen Stillstand erlaubt ist. */
const PATIENT = new Set<CitizenTask>(['free', 'learn', 'operate', 'plant', 'build', 'order']);
/** Länger wartet niemand, auch nicht vor einem vollen Lager. */
const STUCK_SECONDS = 45;

describe('Abriss und Pause mitten in jeder Aufgabe', () => {
  it.each(TIED)('$task ($profession, $building)', ({ task, profession, building: type, finished }) => {
    for (const delay of [0.1, 1.5, 4]) {
      for (const action of ['demolish', 'pause'] as const) {
        if (action === 'pause' && !finished) continue;
        const sim = new Simulation(21, 'azurier');
        const { state } = sim;
        state.finance.gold = 1000;
        const building = finished ? placeFinished(sim, type, 5) : placeSite(sim, type, 5);
        const citizen = appoint(sim, must(state.citizens[3], 'Bürger'), profession);
        building.beds.fill(1);
        if (task === 'plant') building.beds.fill(0);
        if (type === 'school') {
          for (const other of state.settlement.buildings) {
            if (other.type === 'school' && other !== building) sim.city.setPaused(other.id, true);
          }
          expect(sim.economy.train({ ids: [citizen.id] }, 'hunter').ok).toBe(true);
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

/** Spielt mit zufälligen Eingaben und prüft jeden Schritt. */
function playWild(seed: number, minutes: number): Simulation {
  const sim = new Simulation(seed, (['azurier', 'sylvaris', 'khitari'] as const)[seed % 3] ?? 'azurier');
  const { state, economy, city } = sim;
  const rng = createRng(seed * 7919);
  const pick = <T>(items: readonly T[]): T => must(items[Math.floor(rng() * items.length)], 'Auswahl');
  const near = (): { x: number; y: number } => ({
    x: state.settlement.center.x + (rng() * 2 - 1) * 14, y: state.settlement.center.y + (rng() * 2 - 1) * 14,
  });
  const target = (): PointTarget => pick<() => PointTarget>([
    () => ({ kind: 'tile', ...near() }),
    () => ({ kind: 'node', id: pick([...state.map.nodes.values()]).id }),
    () => ({ kind: 'building', id: pick(state.settlement.buildings).id }),
    () => ({ kind: 'animal', id: pick(state.animals).id }),
    () => ({ kind: 'rubble', id: state.rubble[0]?.id ?? -1 }),
  ])();
  const actions: readonly (() => unknown)[] = [
    () => { const { x, y } = near(); return city.place(pick(TYPES), x, y); },
    () => { const { x, y } = near(); return city.place(pick(TYPES), x, y); },
    () => economy.train({ from: pick(PROFESSIONS) }, pick(PROFESSIONS)),
    () => economy.train({ ids: [pick(state.citizens).id, pick(state.citizens).id] }, pick(PROFESSIONS)),
    () => economy.assignOperator(pick(state.settlement.buildings).id, { ids: [pick(state.citizens).id, pick(state.citizens).id] }),
    () => economy.assignOperator(pick(state.settlement.buildings).id, { from: pick(PROFESSIONS) }),
    () => rng() < 0.5 && economy.assignOperator(pick(state.settlement.buildings).id, null),
    () => economy.setAutoOperators(rng() < 0.5),
    () => economy.cancelTraining(pick(state.citizens).id),
    () => rng() < 0.4 && city.demolish(pick(state.settlement.buildings).id),
    () => { const b = pick(state.settlement.buildings); return city.setPaused(b.id, !b.paused); },
    () => economy.command(state.citizens.filter(() => rng() < 0.3).map(({ id }) => id), target()),
    () => economy.command([pick(state.citizens).id], target()),
    () => { economy.setConversion(pick([0, 50, 100])); return economy.convertNow(); },
    () => rng() < 0.2 && sim.setNation(pick(['azurier', 'sylvaris', 'khitari'])),
  ];
  const quietSince = new Map<number, number>();
  let stock = { ...state.storage.stock };
  for (let tick = 0; tick < minutes * 60 / STEP; tick += 1) {
    if (tick % 50 === 0) {
      state.finance.gold = Math.max(state.finance.gold, 300);
      pick(actions)();
      expect(economyOf(sim).claims.owners().every((id) => workerOf(sim, must(state.citizens.find((c) => c.id === id), 'Bürger')).job)).toBe(true);
    }
    sim.step(STEP);
    const broken = brokenRule(sim, stock);
    if (broken) throw new Error(`Seed ${seed}, Schritt ${tick}: ${broken}`);
    stock = { ...state.storage.stock };
    for (const { id, moving, activity, task, name } of state.citizens) {
      if (moving || activity === 'work' || PATIENT.has(task)) quietSince.delete(id);
      else if (!quietSince.has(id)) quietSince.set(id, state.clock.seconds);
      const quiet = state.clock.seconds - (quietSince.get(id) ?? state.clock.seconds);
      if (quiet > STUCK_SECONDS) throw new Error(`Seed ${seed}, Schritt ${tick}: ${name} hängt bei ${task}`);
    }
  }
  return sim;
}

describe('Lange Spiele mit zufälligen Eingaben', () => {
  it.each([31, 32, 33, 34, 35, 36, 37, 38])('Seed %i: zwölf Minuten ohne Hänger, Lecks oder Fehlbestände', (seed) => {
    const sim = playWild(seed, 12);
    const { citizens, claims } = economyOf(sim);
    expect(sim.state.animals.length).toBeGreaterThan(5);
    for (const worker of citizens.workers) citizens.interrupt(worker);
    expect(claims.owners()).toHaveLength(0);
  }, 60_000);

  it('verlaufen bei gleichem Seed und gleicher Eingabe gleich', () => {
    expect(snapshotOf(playWild(39, 4).state)).toEqual(snapshotOf(playWild(39, 4).state));
  }, 60_000);

  it.each([41, 42, 43, 44])('Seed %i: das Startdorf hält sich zehn Minuten ohne jede Eingabe', (seed) => {
    const sim = new Simulation(seed, 'azurier');
    run(sim, 600);
    const { storage, finance, map, citizens, settlement } = sim.state;
    expect(finance.gold).toBeGreaterThan(300);
    expect(storage.stock.wood).toBeGreaterThan(20);
    expect(storage.stock.food).toBeGreaterThan(5);
    expect(citizens.length).toBe(sim.state.population.limit);
    for (const citizen of byProfession(sim, 'carrier')) {
      expect(torusDistance(map, citizen, settlement.center)).toBeLessThan(35);
    }
  });
});
