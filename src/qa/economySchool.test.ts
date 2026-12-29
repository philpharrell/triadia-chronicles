import { describe, expect, it } from 'vitest';
import { Terrain, type CitizenState, type ProfessionId } from '../core/contracts';
import { PROFESSIONS } from '../data/professions';
import { FORAGE_SHARE } from '../citizens/jobs/gather';
import { Simulation } from '../sim/Simulation';
import {
  capital, brokenRule, buildingOf, byProfession, economyOf, indexOf, must, placeFinished, run, runUntil, STEP, unlockProfessions, workerOf,
} from './economyHelpers';

const start = (seed: number, seconds = 5): Simulation => {
  const sim = new Simulation(seed, 'sylvaris');
  capital(sim.state).finance.gold = 1000;
  unlockProfessions(sim, 'hunter', 'planter', 'scout');
  run(sim, seconds);
  return sim;
};
const first = (sim: Simulation, profession: ProfessionId): CitizenState => must(byProfession(sim, profession)[0], profession);
const refusal = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

describe('Schule', () => {
  it.each([1, 2, 3])('Seed %i: aus einem Träger wird eine Fachkraft, die sofort arbeitet', (seed) => {
    const sim = start(seed);
    const { finance, storage } = capital(sim.state);
    const school = buildingOf(sim, 'school');
    const { gold } = finance;
    storage.stock.stone = 0;
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'stonemason')).toEqual({ ok: true });
    expect(finance.gold).toBe(gold - PROFESSIONS.stonemason.cost);
    const pupil = must(sim.state.citizens.find((c) => c.id === school.queue[0]?.citizenId), 'Schüler');
    sim.step(STEP);
    expect(pupil).toMatchObject({ profession: 'carrier', inside: null });
    runUntil(sim, 60, 'Ankunft', () => pupil.inside === school.id);
    expect(pupil).toMatchObject({ task: 'learn', activity: 'work' });
    const learning = runUntil(sim, 120, 'Abschluss', () => pupil.profession === 'stonemason');
    expect(learning).toBeCloseTo(PROFESSIONS.stonemason.trainingSeconds, 0);
    expect(pupil.inside).toBeNull();
    expect(school.queue).toHaveLength(0);
    expect(sim.takeEvents()).toContainEqual({
      kind: 'trainingFinished', profession: 'stonemason', name: pupil.name, at: school.door,
    });
    runUntil(sim, 60, 'Arbeit', () => pupil.task === 'mine');
  });

  it('lehrt nur einen Schüler zugleich, die anderen warten drinnen', () => {
    const sim = start(4);
    const school = buildingOf(sim, 'school');
    const pupils = byProfession(sim, 'carrier').slice(0, 3);
    expect(sim.economy.train(capital(sim.state).settlement.id, { ids: pupils.map((c) => c.id) }, 'hunter').ok).toBe(true);
    runUntil(sim, 60, 'alle da', () => school.queue.every((order) => order.arrived));
    const before = school.queue.map((order) => order.progress);
    run(sim, 2);
    const moved = school.queue.filter((order, i) => order.progress > (before[i] ?? 0));
    expect(moved).toHaveLength(1);
    expect(moved[0]).toBe(school.queue[0]);
    runUntil(sim, 200, 'alle fertig', () => byProfession(sim, 'hunter').length === 3);
  });

  it('schult auch den letzten Baumeister um und wieder zurück', () => {
    const sim = start(5);
    const builder = first(sim, 'builder');
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'builder' }, 'planter').ok).toBe(true);
    runUntil(sim, 120, 'Plantagenbauer', () => builder.profession === 'planter');
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'builder' }, 'carrier')).toEqual(refusal('noCandidate'));
    expect(sim.economy.train(capital(sim.state).settlement.id, { ids: [builder.id] }, 'builder').ok).toBe(true);
    runUntil(sim, 120, 'Baumeister', () => builder.profession === 'builder');
  });

  it('nennt den Grund, wenn es nicht geht, und nimmt dann kein Gold', () => {
    const sim = start(6);
    const { finance } = capital(sim.state);
    const carrier = first(sim, 'carrier');
    const { gold } = finance;
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'carrier')).toEqual(refusal('sameProfession'));
    expect(sim.economy.train(capital(sim.state).settlement.id, { ids: [carrier.id] }, 'carrier')).toEqual(refusal('sameProfession'));
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'hunter' }, 'carrier')).toEqual(refusal('noCandidate'));
    expect(sim.economy.train(capital(sim.state).settlement.id, { ids: [] }, 'hunter')).toEqual(refusal('noCandidate'));
    expect(sim.economy.train(capital(sim.state).settlement.id, { ids: [-1] }, 'hunter')).toEqual(refusal('notFound'));
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'weaponsmith')).toEqual(refusal('unknownTech'));
    expect(sim.economy.cancelTraining(carrier.id)).toEqual(refusal('notFound'));
    finance.gold = 1;
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'hunter')).toEqual(refusal('gold'));
    finance.gold = gold;
    expect(sim.economy.train(capital(sim.state).settlement.id, { ids: [carrier.id] }, 'hunter').ok).toBe(true);
    expect(sim.economy.train(capital(sim.state).settlement.id, { ids: [carrier.id] }, 'scout')).toEqual(refusal('alreadyTraining'));
    expect(finance.gold).toBe(gold - PROFESSIONS.hunter.cost);
    sim.city.setPaused(buildingOf(sim, 'school').id, true);
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'hunter')).toEqual(refusal('noSchool'));
  });

  it('wählt zuerst jemanden, der gerade nichts zu tun hat', () => {
    const sim = start(7);
    const { storage } = capital(sim.state);
    for (const good of ['wood', 'stone', 'food'] as const) storage.stock[good] = storage.capacityPerGood;
    run(sim, 30);
    storage.stock.food = storage.capacityPerGood * FORAGE_SHARE - 1;
    runUntil(sim, 60, 'ein Pflücker', () => byProfession(sim, 'carrier').some((c) => c.task === 'pick'));
    const busy = byProfession(sim, 'carrier').filter((c) => c.task === 'pick').map((c) => c.id);
    for (let i = 0; i < 3; i += 1) expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'hunter').ok).toBe(true);
    const chosen = buildingOf(sim, 'school').queue.map((order) => order.citizenId);
    expect(busy).toHaveLength(1);
    expect(chosen).not.toContain(busy[0]);
  });

  it('erstattet Gold nur vor Beginn der Ausbildung', () => {
    const sim = start(8);
    const { finance } = capital(sim.state);
    const pupil = first(sim, 'carrier');
    const { gold } = finance;
    sim.economy.train(capital(sim.state).settlement.id, { ids: [pupil.id] }, 'hunter');
    run(sim, 0.5);
    expect(sim.economy.cancelTraining(pupil.id)).toEqual({ ok: true });
    expect(finance.gold).toBe(gold);
    sim.economy.train(capital(sim.state).settlement.id, { ids: [pupil.id] }, 'hunter');
    runUntil(sim, 60, 'Beginn', () => (buildingOf(sim, 'school').queue[0]?.progress ?? 0) > 0.1);
    const { gold: paid } = finance;
    expect(sim.economy.cancelTraining(pupil.id)).toEqual({ ok: true });
    expect(finance.gold).toBe(paid);
    expect(pupil).toMatchObject({ profession: 'carrier', inside: null });
    expect(buildingOf(sim, 'school').queue).toHaveLength(0);
  });

  it('entlässt alle Schüler, wenn die Schule abgerissen wird, und erstattet die Wartenden', () => {
    const sim = start(9);
    const { finance } = capital(sim.state);
    const school = buildingOf(sim, 'school');
    // Die letzte Schule darf nicht abgerissen werden, die zweite bleibt geschlossen.
    sim.city.setPaused(placeFinished(sim, 'school').id, true);
    const pupils = byProfession(sim, 'carrier').slice(0, 2);
    sim.economy.train(capital(sim.state).settlement.id, { ids: pupils.map((c) => c.id) }, 'hunter');
    runUntil(sim, 60, 'Beginn', () => (school.queue[0]?.progress ?? 0) > 0.1 && school.queue.every((o) => o.arrived));
    const { gold } = finance;
    // Wer schon gelernt hat, bekommt nichts zurück.
    const waiting = school.queue.filter((order) => order.progress === 0).length;
    expect(sim.city.demolish(school.id).ok).toBe(true);
    sim.step(STEP);
    expect(brokenRule(sim, capital(sim.state).storage.stock)).toBeNull();
    expect(finance.gold).toBe(gold + waiting * PROFESSIONS.hunter.cost);
    for (const pupil of pupils) {
      expect(pupil).toMatchObject({ profession: 'carrier', inside: null });
      expect(workerOf(sim, pupil).training).toBeNull();
    }
    expect(sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'hunter')).toEqual(refusal('noSchool'));
  });

  it('hält den Unterricht während einer Pause an', () => {
    const sim = start(10);
    const school = buildingOf(sim, 'school');
    sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'hunter');
    runUntil(sim, 60, 'Beginn', () => (school.queue[0]?.progress ?? 0) > 0.1);
    sim.city.setPaused(school.id, true);
    const progress = school.queue[0]?.progress;
    run(sim, 20);
    expect(school.queue[0]?.progress).toBe(progress);
    sim.city.setPaused(school.id, false);
    runUntil(sim, 60, 'Abschluss', () => byProfession(sim, 'hunter').length === 1);
  });

  it('verteilt Schüler auf die Schule mit der kürzeren Schlange', () => {
    const sim = start(11);
    const schools = [buildingOf(sim, 'school'), placeFinished(sim, 'school')];
    for (let i = 0; i < 4; i += 1) sim.economy.train(capital(sim.state).settlement.id, { from: 'carrier' }, 'hunter');
    expect(schools.map((school) => school.queue.length)).toEqual([2, 2]);
  });

  it('beendet die Ausbildung mit Erstattung, wenn die Schule unerreichbar wird', () => {
    const sim = start(12);
    const { map, finance } = capital(sim.state);
    const school = buildingOf(sim, 'school');
    const { gold } = finance;
    const pupil = first(sim, 'woodcutter');
    sim.economy.train(capital(sim.state).settlement.id, { ids: [pupil.id] }, 'hunter');
    expect(finance.gold).toBeLessThan(gold);
    for (let dy = -2; dy <= 3; dy += 1) {
      for (let dx = -2; dx <= 3; dx += 1) {
        const tile = indexOf(map, school.x + dx, school.y + dy);
        const occupied = sim.state.citizens.some((c) => indexOf(map, c.x, c.y) === tile);
        if (map.buildingAt[tile] === -1 && !occupied) map.terrain[tile] = Terrain.Water;
      }
    }
    economyOf(sim).citizens.command([pupil.id], { kind: 'tile', x: pupil.x, y: pupil.y });
    runUntil(sim, 90, 'Entlassung', () => workerOf(sim, pupil).training === null);
    expect(finance.gold).toBeGreaterThanOrEqual(gold);
    expect(pupil.profession).toBe('woodcutter');
  });

  it('erlaubt unterwegs Laufbefehle und geht danach weiter zur Schule', () => {
    const sim = start(13);
    const pupil = first(sim, 'carrier');
    sim.economy.train(capital(sim.state).settlement.id, { ids: [pupil.id] }, 'hunter');
    run(sim, 0.5);
    const hall = buildingOf(sim, 'townHall');
    expect(sim.economy.command([pupil.id], { kind: 'building', id: hall.id })).toBe(1);
    run(sim, 1);
    expect(pupil.task).toBe('order');
    runUntil(sim, 90, 'Unterricht', () => pupil.task === 'learn');
    expect(sim.economy.command([pupil.id], { kind: 'building', id: hall.id })).toBe(0);
    expect(pupil.inside).toBe(buildingOf(sim, 'school').id);
  });
});
