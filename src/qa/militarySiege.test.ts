/** Angriffe auf Dörfer in der vollständigen Simulation, und was nach dem Fall übrig bleibt. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../core/Config';
import type { NationId, SimContext, UnitState } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { createRng } from '../core/random';
import { createUnit } from '../military/soldier';
import { Simulation } from '../sim/Simulation';
import { STEP } from './helpers';
import { idsOf, must, neighborVillage, realmAt, troop, village, waitFor, warWorld } from './militaryHelpers';

const ARMY: Record<NationId, readonly string[]> = {
  azurier: ['azurierSwordsman', 'azurierSwordsman', 'azurierSwordsman', 'azurierArcher', 'azurierArcher', 'azurierArcher', 'azurierHammerer', 'azurierHammerer', 'azurierBlastBeetle'],
  sylvaris: ['sylvarisLongsword', 'sylvarisLongsword', 'sylvarisLongsword', 'sylvarisCrossbow', 'sylvarisCrossbow', 'sylvarisCrossbow', 'sylvarisCrossbow', 'sylvarisCrossbow', 'sylvarisCatapult'],
  khitari: ['khitariClawWarrior', 'khitariClawWarrior', 'khitariClawWarrior', 'khitariFireSpitter', 'khitariFireSpitter', 'khitariFireSpitter', 'khitariBerserker', 'khitariBerserker', 'khitariSpitter'],
};
const SABOTEUR: Record<NationId, string> = { azurier: 'azurierSaboteur', sylvaris: 'sylvarisSaboteur', khitari: 'khitariSaboteurBeetle' };

/** Die Truppe startet am eigenen Rathaus und greift das fremde an. */
function assault(nation: NationId, foe: NationId, seed: number, unitIds: readonly string[], seconds: number): { sim: Simulation; own: UnitState[]; elapsed: number } {
  const sim = new Simulation(seed, nation, { neighbors: [foe], size: CONFIG.sharedMap });
  const [me, them] = [realmAt(sim.state, 0), realmAt(sim.state, 1)];
  const [home, village] = sim.state.cities;
  me.finance.gold = 5000;
  let id = 900_000;
  const context: SimContext = { state: sim.state, rng: createRng(seed), nextId: () => id++, emit: () => undefined };
  const { door } = must(home?.buildings[0], 'Rathaus');
  const own = unitIds.map((unitId) => createUnit(context, { unitId, realmId: me.id, at: { x: door.x + 0.5, y: door.y + 0.5 } }));
  sim.step(STEP);
  sim.diplomacy.propose(me.id, them.id, 'war');
  expect(sim.military.command(idsOf(own), { kind: 'building', id: must(village?.buildings[0], 'Ziel').id })).toBe(own.length);
  let steps = 0;
  while (steps < seconds / STEP && !them.defeated && own.some(({ hp }) => hp > 0)) { sim.step(STEP); steps += 1; }
  return { sim, own, elapsed: steps * STEP };
}
const matches = NATION_IDS.flatMap((nation) => NATION_IDS.filter((foe) => foe !== nation).map((foe) => [nation, foe] as const));

describe('Angriff auf ein Gebäude', () => {
  it('alle Truppen am Ziel stellen einen Feind in der Nähe, auch wenn er nur einen von ihnen trifft', () => {
    const world = warWorld({ setup: (context) => { village(context, realmAt(context.state, 1), 30, 30); } });
    const hall = must(world.state.cities[0]?.buildings[0], 'Rathaus');
    const archers = troop(world, realmAt(world.state, 0), Array.from({ length: 4 }, () => 'azurierArcher'), 28, 36);
    world.military.command(idsOf(archers), { kind: 'building', id: hall.id });
    waitFor(world, 20, 'Beschuss', () => hall.hp < hall.maxHp);
    const [guard] = troop(world, realmAt(world.state, 1), ['sylvarisLongsword'], 24, 36);
    waitFor(world, 12, 'Sieg über die Wache', () => must(guard, 'Wache').hp <= 0);
    expect(archers.every(({ hp }) => hp > 0)).toBe(true);
    const before = hall.hp;
    world.run(10);
    expect(hall.hp).toBeLessThan(before);
  });
});

describe('Belagerung', () => {
  it.each(matches)('neun gemischte %s erobern ein Dorf der %s in wenigen Minuten', (nation, foe) => {
    for (const seed of [2, 6]) {
      const { sim, own, elapsed } = assault(nation, foe, seed, ARMY[nation], 360);
      const them = realmAt(sim.state, 1);
      expect(them.defeated, `Seed ${seed}`).toBe(true);
      expect(elapsed).toBeGreaterThan(30);
      expect(own.some(({ hp }) => hp > 0)).toBe(true);
      expect(sim.state.units.every(({ realmId }) => realmId !== them.id)).toBe(true);
      expect(sim.state.cities.every(({ realmId }) => realmId !== them.id)).toBe(true);
      const events = sim.takeEvents().map(({ kind }) => kind);
      expect(events).toEqual(expect.arrayContaining(['realmDefeated']));
    }
  }, 30_000);

  it.each(matches)('ein einzelner Saboteur der %s scheitert am Rathaus der %s', (nation, foe) => {
    const { sim, own } = assault(nation, foe, 1, [SABOTEUR[nation]], 360);
    expect(must(own[0], 'Saboteur').hp).toBeLessThanOrEqual(0);
    const hall = must(sim.state.cities[1]?.buildings[0], 'Rathaus');
    expect(hall.hp).toBeGreaterThan(hall.maxHp * 0.8);
  });

  it('Sieger ohne Ziel stehen danach still und unversehrt da', () => {
    const { sim, own } = assault('azurier', 'khitari', 2, ARMY.azurier, 360);
    for (let i = 0; i < 100; i += 1) sim.step(STEP);
    const alive = own.filter(({ hp }) => hp > 0);
    expect(alive.length).toBeGreaterThan(0);
    for (const { order, activity, inside } of alive) expect([order, activity, inside]).toEqual([null, 'idle', null]);
  });
});

describe('Leistung', () => {
  it('sechzig Einheiten im Dorfkampf kosten je Schritt nur wenig Zeit', () => {
    const world = warWorld({
      setup: (context) => {
        village(context, realmAt(context.state, 0), 14, 14);
        neighborVillage(context, realmAt(context.state, 1), 44, 44);
      },
    });
    const kinds = (list: readonly string[]): string[] => Array.from({ length: 30 }, (_, i) => must(list[i % list.length], 'Art'));
    for (const { finance } of world.state.realms) finance.gold = 1e6;
    const own = troop(world, realmAt(world.state, 0), kinds(ARMY.azurier), 28, 30);
    const foes = troop(world, realmAt(world.state, 1), kinds(ARMY.sylvaris), 38, 37);
    // Alle halten durch, damit bis zuletzt sechzig Einheiten kämpfen.
    for (const figure of [...own, ...foes, ...must(world.state.cities[1], 'Dorf').buildings]) { figure.hp *= 50; figure.maxHp *= 50; }
    world.military.command(idsOf(own), { kind: 'building', id: must(world.state.cities[1]?.buildings[0], 'Ziel').id });
    waitFor(world, 40, 'Kampf', () => world.state.strikes.length > 5);
    const times: number[] = [];
    for (let i = 0; i < 300; i += 1) {
      const before = performance.now();
      world.military.tick(STEP);
      times.push(performance.now() - before);
      world.state.clock.seconds += STEP;
    }
    expect(world.state.units.length).toBeGreaterThan(50);
    times.sort((a, b) => a - b);
    const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
    console.info(`Militärschritt mit 60 Einheiten: Mittel ${mean.toFixed(2)} ms, 95 % unter ${must(times[284], 'Zeit').toFixed(2)} ms, höchstens ${must(times.at(-1), 'Zeit').toFixed(2)} ms`);
    // Bei vierfachem Tempo laufen 40 Schritte je Sekunde, also 25 ms je Schritt für alles zusammen.
    expect(mean).toBeLessThan(4);
  });
});
