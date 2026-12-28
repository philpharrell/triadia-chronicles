/** Spielt ganze Partien mit zufälligen Eingaben und prüft dabei jeden Schritt. */
import type { BuildingId, BuildingState, CitizenTask, PointTarget, ProfessionId, SettlementState } from '../core/contracts';
import { createRng } from '../core/random';
import { TECHNOLOGIES } from '../data/technologies';
import { Simulation } from '../sim/Simulation';
import { appoint, brokenRule, economyOf, findCitySite, must, STEP, unlock } from './economyHelpers';

const PROFESSIONS: readonly ProfessionId[] = [
  'carrier', 'builder', 'woodcutter', 'stonemason', 'hunter', 'planter', 'scout', 'policeman', 'cityFounder',
  'innkeeper', 'scholar',
];
const TYPES: readonly BuildingId[] = ['smallHouse', 'school', 'warehouse', 'watchtower', 'plantation', 'police', 'luxuryFactory', 'laboratory'];
/** Aufgaben, bei denen Stillstand erlaubt ist. */
const PATIENT = new Set<CitizenTask>(['free', 'learn', 'operate', 'plant', 'build', 'order']);
/** Länger wartet niemand, auch nicht vor einem vollen Lager. */
const STUCK_SECONDS = 45;

/** Spielt mit zufälligen Eingaben in allen Städten, mit Forschung, Gründung und Kriminalität, und prüft jeden Schritt. */
export function playWild(seed: number, minutes: number): Simulation {
  const sim = new Simulation(seed, (['azurier', 'sylvaris', 'khitari'] as const)[seed % 3] ?? 'azurier');
  const { economy, city, tech, state } = sim;
  const realm = must(state.realms[0], 'Reich');
  const rng = createRng(seed * 7919);
  const pick = <T>(items: readonly T[]): T => must(items[Math.floor(rng() * items.length)], 'Auswahl');
  const town = (): SettlementState => pick(state.cities);
  const building = (): BuildingState => pick(town().buildings);
  const someone = (): number => pick(state.citizens).id;
  const near = (): { x: number; y: number } => {
    const { center } = town();
    return { x: center.x + (rng() * 2 - 1) * 14, y: center.y + (rng() * 2 - 1) * 14 };
  };
  const target = (): PointTarget => pick<() => PointTarget>([
    () => ({ kind: 'tile', ...near() }),
    () => ({ kind: 'node', id: pick([...state.map.nodes.values()]).id }),
    () => ({ kind: 'building', id: building().id }),
    () => ({ kind: 'building', id: must(town().buildings.find(({ type }) => type === 'townHall'), 'Rathaus').id }),
    () => ({ kind: 'animal', id: pick(state.animals).id }),
    () => ({ kind: 'rubble', id: state.rubble[0]?.id ?? -1 }),
    () => ({ kind: 'criminal', id: state.criminals[0]?.id ?? -1 }),
  ])();
  const found = (): unknown => {
    const founder = state.citizens.find(({ profession }) => profession === 'cityFounder')
      ?? appoint(sim, pick(economyOf(sim).citizens.workers.filter(({ training }) => !training)).citizen, 'cityFounder');
    const home = state.cities.find(({ id }) => id === founder.cityId);
    if (!home || state.cities.length > 3) return null;
    for (const good of ['wood', 'stone', 'food'] as const) home.storage.stock[good] = Math.max(home.storage.stock[good], 20);
    const at = findCitySite(sim, founder);
    return at && economy.sendFounder(founder.id, at.x, at.y);
  };
  const actions: readonly (() => unknown)[] = [
    () => { const { x, y } = near(); return city.place(pick(TYPES), x, y); },
    () => { const { x, y } = near(); return city.place(pick(TYPES), x, y); },
    () => economy.train(town().id, { from: pick(PROFESSIONS) }, pick(PROFESSIONS)),
    () => economy.train(town().id, { ids: [someone(), someone()] }, pick(PROFESSIONS)),
    () => economy.assignOperator(building().id, { ids: [someone(), someone()] }),
    () => economy.assignOperator(building().id, { from: pick(PROFESSIONS) }),
    () => rng() < 0.5 && economy.assignOperator(building().id, null),
    () => economy.setAutoOperators(rng() < 0.5),
    () => economy.cancelTraining(someone()),
    () => rng() < 0.4 && city.demolish(building().id),
    () => { const b = building(); return city.setPaused(b.id, !b.paused); },
    () => economy.command(state.citizens.filter(() => rng() < 0.3).map(({ id }) => id), target()),
    () => economy.command([someone()], target()),
    () => { economy.setConversion(town().id, pick([0, 50, 100])); return economy.convertNow(town().id); },
    () => rng() < 0.2 && sim.setNation(pick(['azurier', 'sylvaris', 'khitari'])),
    () => { tech.setResearchBudget(realm.id, pick([0, 40, 200])); return tech.research(realm.id, pick(Object.values(TECHNOLOGIES)).id); },
    found, found, found,
    () => { town().morale.crime = 100; return null; },
    () => rng() < 0.3 && city.damage(building(), 200),
  ];
  unlock(sim, 'hunting', 'farming', 'law', 'luxury');
  state.fog.enabled = seed % 2 === 0;
  if (state.fog.enabled) state.fog.values.fill(1);
  const quietSince = new Map<number, number>();
  let stock = { ...must(state.cities[0], 'Stadt').storage.stock };
  for (let tick = 0; tick < minutes * 60 / STEP; tick += 1) {
    if (tick % 50 === 0) {
      realm.finance.gold = Math.max(realm.finance.gold, 400);
      pick(actions)();
      const orphan = economyOf(sim).claims.owners().find((id) => !economyOf(sim).citizens.workerOf(id)?.job);
      if (orphan !== undefined) throw new Error(`Seed ${seed}, Schritt ${tick}: Bürger ${orphan} reserviert ohne Aufgabe`);
      // Von außen aufgefüllte Vorräte sind kein Fehler des Lagers.
      stock = { ...must(state.cities[0], 'Stadt').storage.stock };
    }
    sim.step(STEP);
    const broken = brokenRule(sim, stock);
    if (broken) throw new Error(`Seed ${seed}, Schritt ${tick}: ${broken}`);
    stock = { ...must(state.cities[0], 'Stadt').storage.stock };
    for (const { id, moving, activity, task, name } of state.citizens) {
      if (moving || activity === 'work' || PATIENT.has(task)) quietSince.delete(id);
      else if (!quietSince.has(id)) quietSince.set(id, state.clock.seconds);
      const quiet = state.clock.seconds - (quietSince.get(id) ?? state.clock.seconds);
      if (quiet > STUCK_SECONDS) throw new Error(`Seed ${seed}, Schritt ${tick}: ${name} hängt bei ${task}`);
    }
  }
  return sim;
}
