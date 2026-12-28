import { describe, expect, it } from 'vitest';
import { Fog, type AnimalState, type BuildingState } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { BERRY_BATCH, BERRY_SECONDS } from '../economy/BerryPatch';
import { SAPLING_SCALE, treeAtStage, TREE_STAGES } from '../economy/NodeSystem';
import { isTempting, tastiestBed } from '../economy/plantations';
import { hungerOf } from '../economy/PopulationSystem';
import { isProtected, PROTECTION_RADIUS } from '../economy/protection';
import { HERDS } from '../economy/wildlife/species';
import { nextBed } from '../citizens/jobs/operate';
import { Simulation } from '../sim/Simulation';
import {
  capital, appoint, brokenRule, byProfession, economyOf, eventsOf, indexOf, must, onlyWorking, placeFinished, removeAnimals, run, runUntil,
  STEP,
} from './economyHelpers';

const start = (seed: number): Simulation => new Simulation(seed, 'khitari');
const herdTotal = HERDS.reduce((sum, { size }) => sum + size, 0);
const centerOf = (b: BuildingState): { x: number; y: number } => ({ x: b.x + b.size / 2, y: b.y + b.size / 2 });

/** Fertige Plantage voller reifer Beete, dazu Bürger ohne passende Arbeit. */
function ripePlantation(sim: Simulation): BuildingState {
  onlyWorking(sim, []);
  const plantation = placeFinished(sim, 'plantation', 6);
  plantation.beds.fill(1);
  return plantation;
}

describe('Plantage', () => {
  it('sucht zuerst leere Beete, dann das am wenigsten gewachsene', () => {
    expect(nextBed([1, 0.5, 0, 0.2])).toBe(2);
    expect(nextBed([1, 0.5, 0.7])).toBe(1);
    expect(nextBed([1, 1])).toBe(-1);
    expect(tastiestBed([0.2, 0.9, 0])).toBe(1);
    expect(tastiestBed([0, 0])).toBe(-1);
    expect(isTempting([0.4, 0.4])).toBe(false);
  });

  it.each([1, 2, 3])('Seed %i: Pflanzen, Reifen, Ernten und Einlagern greifen ineinander', (seed) => {
    const sim = start(seed);
    removeAnimals(sim);
    const plantation = placeFinished(sim, 'plantation');
    const planter = appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'planter');
    sim.economy.setConversion(capital(sim.state).settlement.id, 0);
    runUntil(sim, 60, 'Betrieb', () => plantation.operatorPresent && plantation.beds.some((growth) => growth > 0));
    expect(plantation.operatorId).toBe(planter.id);
    expect(planter.inside).toBeNull();
    const { stock } = capital(sim.state).storage;
    runUntil(sim, 400, 'neun Ernten im Lager', () => {
      removeAnimals(sim);
      return stock.special >= 9;
    });
    expect(capital(sim.state).settlement.buildings).toContain(plantation);
  });

  it('wächst nicht ohne Betreiber und nicht in der Pause', () => {
    const sim = start(4);
    removeAnimals(sim);
    const plantation = ripePlantation(sim);
    plantation.beds.fill(0.3);
    run(sim, 20);
    expect(plantation.beds.every((growth) => growth === 0.3)).toBe(true);
    const planter = appoint(sim, must(sim.state.citizens[0], 'Bürger'), 'planter');
    runUntil(sim, 60, 'Betrieb', () => plantation.operatorPresent);
    sim.city.setPaused(plantation.id, true);
    run(sim, 0.5);
    expect(plantation).toMatchObject({ operatorId: planter.id, operatorPresent: false });
    expect(planter.task).not.toBe('plant');
    const beds = [...plantation.beds];
    run(sim, 20);
    expect(plantation.beds).toEqual(beds);
  });
});

describe('Überfälle', () => {
  it.each([1, 2, 3, 4])('Seed %i: ohne Jäger fressen Tiere die Beete leer', (seed) => {
    const sim = start(seed);
    const plantation = ripePlantation(sim);
    runUntil(sim, 1200, 'Fraß', () => plantation.beds.some((growth) => growth === 0));
    expect(sim.state.animals.some(({ activity }) => activity === 'raid')).toBe(true);
    expect(plantation.raidedUntil).toBeGreaterThan(sim.state.clock.seconds);
    expect(eventsOf(sim)).toContain('animalsEating');
    sim.step(STEP);
    expect(plantation.issue).toBe('raided');
  });

  it.each([1, 2, 3, 4])('Seed %i: ein Jäger in der Nähe schützt alle Beete', (seed) => {
    const sim = start(seed);
    const plantation = ripePlantation(sim);
    const hunter = appoint(sim, must(sim.state.citizens[0], 'Bürger'), 'hunter');
    // Volles Lager: Der Jäger hat keinen Grund, die Plantage zu verlassen.
    const { storage } = capital(sim.state);
    storage.stock.food = storage.capacityPerGood;
    runUntil(sim, 60, 'Wache', () => isProtected(sim.state, plantation));
    run(sim, 300, () => {
      storage.stock.food = storage.capacityPerGood;
      expect(torusDistance(sim.state.map, hunter, centerOf(plantation))).toBeLessThanOrEqual(PROTECTION_RADIUS);
      return false;
    });
    expect(plantation.beds.every((growth) => growth === 1)).toBe(true);
    expect(eventsOf(sim)).not.toContain('animalsEating');
  });

  it('brechen ab, sobald ein Jäger kommt', () => {
    const sim = start(2);
    const plantation = ripePlantation(sim);
    const { animals, citizens, storage } = capital(sim.state);
    runUntil(sim, 300, 'Überfall', () => animals.some(({ activity }) => activity === 'raid'));
    const raiders = animals.filter(({ activity }) => activity === 'raid');
    storage.stock.food = storage.capacityPerGood;
    const hunter = appoint(sim, must(citizens[0], 'Bürger'), 'hunter');
    sim.economy.command([hunter.id], { kind: 'building', id: plantation.id });
    runUntil(sim, 60, 'Abbruch', () => raiders.every(({ activity }) => activity !== 'raid'));
  });
});

describe('Wildtiere und Jagd', () => {
  const MEAT = { rabbit: 2, deer: 5, boar: 6 } as const;

  it.each(['rabbit', 'deer', 'boar'] as const)('%s: drei Treffer, dann trägt der Jäger das Fleisch heim', (kind) => {
    const sim = start(5);
    const state = capital(sim.state);
    onlyWorking(sim, []);
    const hunter = appoint(sim, must(state.citizens[0], 'Bürger'), 'hunter');
    const prey = must(state.animals.find((animal) => animal.kind === kind), kind);
    expect(sim.economy.command([hunter.id], { kind: 'animal', id: prey.id })).toBe(1);
    const seen = new Set<number>();
    runUntil(sim, 240, 'Beute', () => {
      seen.add(prey.hits);
      return !state.animals.includes(prey);
    });
    expect([...seen]).toEqual([0, 1, 2, 3]);
    expect(hunter).toMatchObject({ carrying: 'food', task: 'haul' });
    let food = state.storage.stock.food;
    runUntil(sim, 120, 'Fleisch im Lager', () => {
      if (hunter.carrying === null) return true;
      food = state.storage.stock.food;
      return false;
    });
    // Im selben Schritt kann jemand gegessen haben.
    expect(state.storage.stock.food - food).toBeGreaterThanOrEqual(MEAT[kind] - 1);
  });

  it('sterben auch bei fünf Jägern nicht aus und kehren außer Sicht zurück', () => {
    const sim = start(6);
    const state = capital(sim.state);
    onlyWorking(sim, []);
    for (const citizen of state.citizens.slice(0, 5)) appoint(sim, citizen, 'hunter');
    const known = new Set(state.animals.map(({ id }) => id));
    let fewest = Infinity;
    let born = 0;
    run(sim, 1200, () => {
      state.storage.stock.food = 10;
      fewest = Math.min(fewest, state.animals.length);
      for (const animal of state.animals) {
        if (known.has(animal.id)) continue;
        known.add(animal.id);
        born += 1;
        expect(state.fog.values[indexOf(state.map, animal.x, animal.y)]).not.toBe(Fog.Visible);
        expect(torusDistance(state.map, animal, state.settlement.center)).toBeGreaterThan(state.settlement.territory);
      }
      return false;
    });
    expect(fewest).toBeGreaterThan(3);
    expect(born).toBeGreaterThan(10);
    onlyWorking(sim, []);
    run(sim, 1200);
    expect(state.animals).toHaveLength(herdTotal);
  });

  it('erholen sich selbst dann, wenn kein Tier übrig ist', () => {
    const sim = start(7);
    onlyWorking(sim, []);
    removeAnimals(sim);
    expect(sim.state.animals).toHaveLength(0);
    run(sim, 200);
    expect(sim.state.animals.length).toBeGreaterThanOrEqual(3);
  });

  it('fliehen vor Bürgern', () => {
    const sim = start(8);
    const { map, animals, citizens } = sim.state;
    onlyWorking(sim, []);
    const animal: AnimalState = must(animals.find(({ kind }) => kind === 'deer'), 'Hirsch');
    sim.economy.command([must(citizens[0], 'Bürger').id], { kind: 'animal', id: animal.id });
    let fled = false;
    run(sim, 90, () => {
      fled ||= animals.some((a) => a.activity === 'flee' && torusDistance(map, a, must(citizens[0], 'Bürger')) < 8);
      return fled;
    });
    expect(fled).toBe(true);
  });
});

describe('Rohstoffe wachsen nach', () => {
  it('junge Bäume werden stufenweise größer', () => {
    expect(treeAtStage(1, 6, 0)).toEqual({ scale: SAPLING_SCALE, amount: 1 });
    expect(treeAtStage(1.2, 6, TREE_STAGES).scale).toBeCloseTo(1.2);
    expect(treeAtStage(1.2, 6, TREE_STAGES).amount).toBe(6);
  });

  it('leere Bäume verschwinden, neue sprießen, und die Karte meldet nur sichtbare Änderungen', () => {
    const sim = start(9);
    const state = capital(sim.state);
    const { map, storage } = capital(state);
    const count = (): number => [...map.nodes.values()].filter(({ good }) => good === 'wood').length;
    const goal = count();
    onlyWorking(sim, byProfession(sim, 'woodcutter'));
    let revision = map.nodesRevision;
    let smallest = 1;
    let fewest = goal;
    const picture = (): string => [...map.nodes.values()].map((n) => `${n.id}:${n.scale}:${n.amount < 1}`).join();
    let shown = picture();
    run(sim, 420, () => {
      storage.stock.wood = 5;
      fewest = Math.min(fewest, count());
      for (const { good, scale } of map.nodes.values()) if (good === 'wood') smallest = Math.min(smallest, scale);
      if (map.nodesRevision === revision) return false;
      revision = map.nodesRevision;
      const now = picture();
      expect(now).not.toBe(shown);
      shown = now;
      return false;
    });
    expect(picture()).toBe(shown);
    expect(fewest).toBeLessThan(goal);
    expect(smallest).toBeCloseTo(SAPLING_SCALE);
    for (const node of map.nodes.values()) expect(map.nodeAt[indexOf(map, node.x, node.y)]).toBe(node.id);
  });

  it('Beeren reifen auf jeder Karte gleich schnell nach', () => {
    for (const seed of [10, 11, 12]) {
      const sim = start(seed);
      const berries = (): number => [...sim.state.map.nodes.values()]
        .reduce((sum, { kind, amount }) => sum + (kind === 'berries' ? amount : 0), 0);
      onlyWorking(sim, []);
      const before = berries();
      run(sim, 210);
      expect(berries() - before).toBe((200 / BERRY_SECONDS) * BERRY_BATCH);
    }
  });
});

describe('Nahrung und Bevölkerung', () => {
  it('teilt den Hunger in drei Stufen', () => {
    expect([0, 1, 4, 5].map(hungerOf)).toEqual(['famine', 'scarce', 'scarce', 'none']);
  });

  it('jeder Bürger isst in 90 Sekunden 1 Nahrung', () => {
    const sim = start(11);
    const { storage, citizens } = capital(sim.state);
    onlyWorking(sim, []);
    run(sim, 180.5);
    expect(citizens).toHaveLength(6);
    expect(storage.stock.food).toBe(15 - 12);
  });

  it('wächst bis zum Limit, ein Träger je 40 Sekunden für 2 Nahrung', () => {
    const sim = start(12);
    const state = capital(sim.state);
    onlyWorking(sim, []);
    placeFinished(sim, 'smallHouse');
    const births: number[] = [];
    run(sim, 200, () => {
      state.storage.stock.food = 20;
      if (eventsOf(sim).includes('citizenBorn')) births.push(state.clock.seconds);
      return false;
    });
    expect(births).toHaveLength(3);
    expect((births[1] ?? 0) - (births[0] ?? 0)).toBeCloseTo(40, 0);
    expect(state.citizens).toHaveLength(state.population.limit);
    expect(byProfession(sim, 'carrier')).toHaveLength(3);
    expect(state.population.growth).toBe(0);
  });

  it('hungert ohne Nahrung, wächst nicht, meldet es selten und erholt sich', () => {
    const sim = start(13);
    const state = capital(sim.state);
    onlyWorking(sim, []);
    placeFinished(sim, 'smallHouse');
    state.storage.stock.food = 0;
    run(sim, 100);
    expect(state.population.hunger).toBe('famine');
    expect(state.citizens).toHaveLength(6);
    expect(eventsOf(sim).filter((kind) => kind === 'foodGone')).toHaveLength(3);
    expect(brokenRule(sim, state.storage.stock)).toBeNull();
    state.storage.stock.food = 20;
    run(sim, 45);
    expect(state.population.hunger).toBe('none');
    expect(state.citizens).toHaveLength(7);
  });

  it('wandelt Spezialrohstoff im eingestellten Verhältnis und auf Wunsch sofort um', () => {
    const sim = start(14);
    const { storage } = capital(sim.state);
    expect(sim.economy.convertNow(capital(sim.state).settlement.id)).toEqual({ ok: false, reason: 'nothingToConvert' });
    storage.stock.special = 10;
    storage.stock.food = 19;
    expect(sim.economy.convertNow(capital(sim.state).settlement.id)).toEqual({ ok: true });
    expect(storage.stock).toMatchObject({ special: 7, food: 25 });
    expect(sim.economy.convertNow(capital(sim.state).settlement.id)).toEqual({ ok: false, reason: 'storageFull' });
    sim.economy.setConversion(capital(sim.state).settlement.id, 250);
    expect(storage.specialToFoodPercent).toBe(100);
    sim.economy.setConversion(capital(sim.state).settlement.id, -3);
    expect(storage.specialToFoodPercent).toBe(0);
    expect(economyOf(sim).claims.owners()).toHaveLength(0);
  });
});
