/** Kampf nach festen Regeln: Schlagabstand, Reichweite, Splash, Sterne, Heilung, Sold und Alarm. */
import { describe, expect, it } from 'vitest';
import type { BuildingId, SettlementState, UnitState } from '../core/contracts';
import { STAR_BONUS } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { NATIONS } from '../data/nations';
import { unitDef } from '../data/units';
import { ATTACK_NOTICE_SECONDS } from '../military/Alarm';
import { isUnpaid, nextStar, STRIKE_SECONDS, unitPower, UNPAID_FACTOR } from '../military/stats';
import { defender, erect, idsOf, must, realmAt, troop, village, waitFor, warWorld } from './militaryHelpers';
import type { WarOptions, WarWorld } from './militaryHelpers';

const one = (world: WarWorld, realm: number, unitId: string, x: number, y: number): UnitState => (
  must(troop(world, realmAt(world.state, realm), [unitId], x, y)[0], unitId)
);
const heard = ({ events }: WarWorld, kind: string): number => events.filter((event) => event.kind === kind).length;

/** Stadt des Spielers bei 20/20, die des Gegners bei 44/44. */
function twoTowns(options: WarOptions = {}, extra: readonly [BuildingId, number, number][] = []): WarWorld & { home: SettlementState; other: SettlementState } {
  const world = warWorld({
    ...options,
    setup: (context) => {
      const home = village(context, realmAt(context.state, 0), 20, 20);
      village(context, realmAt(context.state, 1), 44, 44);
      for (const [type, x, y] of extra) erect(context, home, type, x, y);
    },
  });
  const [home, other] = world.state.cities;
  return { ...world, home: must(home, 'Stadt'), other: must(other, 'Gegner') };
}

describe('Werte einer Einheit', () => {
  it('Sterne, Volksbonus und fehlender Sold wirken auf den Schaden', () => {
    const sword = unitDef('azurierSwordsman');
    expect(unitPower(sword).damage).toBe(sword.damage);
    expect(unitPower(sword, 'gold').damage).toBeCloseTo(sword.damage * (1 + STAR_BONUS.gold));
    expect(unitPower(sword, 'none', false).damage).toBeCloseTo(sword.damage * UNPAID_FACTOR);
    expect(unitPower(sword).healing).toBe(0);
    const bow = unitDef('sylvarisCrossbow');
    const { ranged } = NATIONS.sylvaris.bonus;
    expect(unitPower(bow).range).toBeCloseTo(bow.range * ranged);
    expect(unitPower(bow).damage).toBeCloseTo(bow.damage * ranged);
  });

  it('Sold fehlt erst, wenn Gold und Steuern zusammen nicht reichen', () => {
    const { finance } = realmAt(warWorld().state, 0);
    expect(isUnpaid({ ...finance, gold: 0, unitUpkeep: 0 })).toBe(false);
    expect(isUnpaid({ ...finance, gold: 3, unitUpkeep: 5 })).toBe(true);
    expect(isUnpaid({ ...finance, gold: 3, taxIncome: 4, unitUpkeep: 5 })).toBe(false);
  });
});

describe('Schlagabtausch', () => {
  it('trifft im festen Abstand mit genau dem Schaden aus dem Katalog', () => {
    const world = warWorld();
    one(world, 0, 'azurierHammerer', 20, 20);
    const victim = one(world, 1, 'sylvarisLongsword', 21, 20);
    const hits: { at: number; damage: number }[] = [];
    let { hp } = victim;
    world.run(8, () => {
      if (victim.hp < hp) hits.push({ at: world.state.clock.seconds, damage: hp - victim.hp });
      hp = victim.hp;
      return hits.length === 4;
    });
    expect(hits).toHaveLength(4);
    for (const { damage } of hits) expect(damage).toBeCloseTo(unitDef('azurierHammerer').damage);
    const gaps = hits.slice(1).map(({ at }, i) => at - must(hits[i], 'Treffer').at);
    for (const gap of gaps) expect(Math.abs(gap - STRIKE_SECONDS)).toBeLessThan(0.15);
  });

  it('Fernkämpfer treffen aus ihrer Reichweite, Nahkämpfer müssen heran', () => {
    const duel = (unitId: string): { walked: number; apart: number } => {
      const world = warWorld();
      const attacker = one(world, 0, unitId, 20, 20);
      const target = one(world, 1, 'sylvarisSaboteur', 25, 20);
      world.step();
      world.military.stop([target.id]);
      world.military.command([attacker.id], { kind: 'unit', id: target.id });
      waitFor(world, 15, 'erster Treffer', () => target.hp < target.maxHp);
      return { walked: attacker.x - 20.5, apart: torusDistance(world.state.map, attacker, target) };
    };
    expect(duel('azurierArcher').walked).toBeLessThan(0.5);
    expect(duel('azurierSwordsman').apart).toBeLessThanOrEqual(unitDef('azurierSwordsman').range + 1);
  });

  it('Splash trifft Umstehende zur Hälfte und schont die eigenen Leute', () => {
    const world = warWorld({ nations: ['sylvaris', 'azurier'] });
    const catapult = one(world, 0, 'sylvarisCatapult', 20, 20);
    const own = one(world, 0, 'sylvarisSaboteur', 27, 21);
    const [target, beside] = [one(world, 1, 'azurierNectarHealer', 27, 20), one(world, 1, 'azurierNectarHealer', 28, 20)];
    world.step();
    world.military.stop(idsOf([own, target, beside]));
    world.military.command([catapult.id], { kind: 'unit', id: target.id });
    waitFor(world, 10, 'Einschlag', () => beside.hp < beside.maxHp);
    const { damage } = unitDef('sylvarisCatapult');
    const byCatapult = beside.maxHp - beside.hp;
    expect(byCatapult).toBeCloseTo(damage / 2);
    expect(own.hp).toBeGreaterThan(own.maxHp - damage / 2);
  });

  it('ein befohlenes Ziel hat Vorrang vor näheren Feinden', () => {
    const world = warWorld();
    const archers = troop(world, realmAt(world.state, 0), ['azurierArcher', 'azurierArcher', 'azurierArcher'], 20, 20);
    const [near, far] = [one(world, 1, 'sylvarisSaboteur', 24, 22), one(world, 1, 'sylvarisSaboteur', 26, 20)];
    world.step();
    world.military.stop(idsOf([near, far]));
    world.military.command(idsOf(archers), { kind: 'unit', id: far.id });
    waitFor(world, 30, 'Ziel gefallen', () => far.hp <= 0);
    expect(near.hp).toBe(near.maxHp);
  });

  it('wer nichts zu tun hat, wehrt sich und kehrt dann zurück', () => {
    const world = warWorld();
    const guards = troop(world, realmAt(world.state, 0), ['azurierHammerer', 'azurierHammerer'], 20, 20);
    const intruder = one(world, 1, 'sylvarisCrossbow', 25, 20);
    waitFor(world, 40, 'Eindringling gefallen', () => intruder.hp <= 0);
    waitFor(world, 20, 'zurück am Platz', () => guards.every(({ x, y, moving }) => !moving && Math.abs(x - 21) < 2 && Math.abs(y - 20.5) < 1.5));
    expect(guards.every(({ hp }) => hp > 0)).toBe(true);
  });

  it('meldet nur eigene Gefallene und räumt die Geschosse wieder weg', () => {
    const world = warWorld();
    const weak = one(world, 0, 'azurierArcher', 20, 20);
    weak.hp = 5;
    one(world, 1, 'sylvarisLongsword', 21, 20);
    waitFor(world, 20, 'gefallen', () => weak.hp <= 0);
    expect(heard(world, 'unitLost')).toBe(1);
    world.run(4);
    expect(world.state.strikes).toEqual([]);
    const other = warWorld();
    one(other, 0, 'azurierHammerer', 20, 20);
    const foe = one(other, 1, 'sylvarisCrossbow', 21, 20);
    waitFor(other, 30, 'gefallen', () => foe.hp <= 0);
    expect(heard(other, 'unitLost')).toBe(0);
  });

  it('Erfahrung bringt Sterne samt Meldung', () => {
    const world = warWorld();
    const hero = one(world, 0, 'azurierHammerer', 20, 20);
    hero.experience = 2 * hero.maxHp - 5;
    expect(nextStar(hero)).toMatchObject({ star: 'bronze' });
    one(world, 1, 'sylvarisLongsword', 21, 20);
    waitFor(world, 10, 'Bronze', () => hero.star === 'bronze');
    expect(heard(world, 'unitPromoted')).toBe(1);
  });
});

describe('Heilung und Erholung', () => {
  it('ein Heiler versorgt Verwundete in der Nähe', () => {
    const world = warWorld({ stance: 'peace' });
    const hurt = one(world, 0, 'azurierSwordsman', 22, 20);
    hurt.hp = 40;
    one(world, 0, 'azurierNectarHealer', 19, 20);
    waitFor(world, 40, 'geheilt', () => hurt.hp > hurt.maxHp * 0.95);
  });

  it('daheim erholt man sich, in der Fremde nicht, und ein Tempel hilft', () => {
    const livesAfter = (x: number, y: number, extra: readonly [BuildingId, number, number][] = []): number => {
      const world = twoTowns({ stance: 'peace' }, extra);
      const unit = one(world, 0, 'azurierSwordsman', x, y);
      unit.hp = 40;
      world.run(30);
      return unit.hp;
    };
    const home = livesAfter(25, 20);
    expect(home).toBeGreaterThan(50);
    expect(livesAfter(20, 48)).toBe(40);
    expect(livesAfter(25, 20, [['temple', 24, 24]])).toBeGreaterThan(home + 20);
  });
});

describe('Stadt unter Beschuss', () => {
  it('Schaden löst Alarm aus, die Meldung kommt nicht ständig', () => {
    const world = twoTowns();
    const { home } = world;
    const hall = must(home.buildings[0], 'Rathaus');
    const raider = one(world, 1, 'sylvarisLongsword', 24, 24);
    world.military.command([raider.id], { kind: 'building', id: hall.id });
    waitFor(world, 15, 'Schaden', () => hall.hp < hall.maxHp);
    expect(home.alarmUntil).toBeGreaterThan(world.state.clock.seconds + 15);
    expect(world.military.threats(home.id)).toEqual([raider]);
    world.run(ATTACK_NOTICE_SECONDS - 5);
    expect(heard(world, 'underAttack')).toBe(1);
    world.run(15);
    expect(heard(world, 'underAttack')).toBe(2);
  });

  it('Bürger verwunden Soldaten und können selbst verwundet werden', () => {
    const world = twoTowns();
    const hunter = defender(world, world.home, 25.5, 24.5);
    const raider = one(world, 1, 'sylvarisLongsword', 26, 24);
    world.step();
    world.military.strike(raider.id, 7, hunter);
    expect(raider.hp).toBe(raider.maxHp - 7);
    expect(world.state.strikes.some(({ role }) => role === 'citizen')).toBe(true);
    waitFor(world, 20, 'verwundet', () => world.wounded.length > 0);
    expect(world.wounded).toEqual([hunter.id]);
  });

  it('eine Garnison schießt und ist drinnen unverwundbar', () => {
    const world = twoTowns({}, [['smallOutpost', 28, 20]]);
    const fort = must(world.home.buildings[1], 'Außenposten');
    const archer = one(world, 0, 'azurierArcher', 28, 24);
    world.military.command([archer.id], { kind: 'building', id: fort.id });
    waitFor(world, 20, 'drinnen', () => archer.inside === fort.id);
    const foe = one(world, 1, 'sylvarisLongsword', 33, 21);
    waitFor(world, 10, 'Treffer', () => foe.hp < foe.maxHp);
    world.military.strike(archer.id, 20, foe);
    world.run(5);
    expect(archer.hp).toBe(archer.maxHp);
  });
});
