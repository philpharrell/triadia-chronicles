/** Zufällige Befehle über viele Seeds: Regeln gelten immer, Gold und Waffen gehen nie verloren. */
import { describe, expect, it } from 'vitest';
import type { NationId, PointTarget } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { createRng } from '../core/random';
import { UNITS, unitDef } from '../data/units';
import { BASE_PRICE } from '../data/trade';
import { flatMap } from './cityHelpers';
import { brokenRule, erect, idsOf, must, realmAt, troop, village, warWorld } from './militaryHelpers';
import type { WarWorld } from './militaryHelpers';

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const STANCES = ['war', 'war', 'truce', 'peace'] as const;

const TOWNS = [[14, 14], [46, 16], [30, 46]] as const;

/** Seenlandschaft, je Reich ein Dorf mit Kaserne und Außenposten. */
function battleground(seed: number): WarWorld {
  const random = createRng(seed * 77);
  const nations = [0, 1, 2].map((i): NationId => must(NATION_IDS[(seed + i) % 3], 'Volk'));
  const isNearTown = (x: number, y: number): boolean => TOWNS.some(([a, b]) => Math.max(Math.abs(x - a), Math.abs(y - b)) < 12);
  const lakes = Array.from({ length: 14 }, () => [random() * 64, random() * 64, 1 + random() * 3] as const);
  const map = flatMap(64, 64, (x, y) => !isNearTown(x, y) && lakes.some(([a, b, r]) => Math.hypot(x - a, y - b) < r));
  return warWorld({
    map, seed, nations,
    setup: (context) => TOWNS.forEach(([x, y], i) => {
      const city = village(context, realmAt(context.state, i), x, y);
      erect(context, city, 'barracks', x + 5, y);
      erect(context, city, 'smallOutpost', x - 7, y + 4);
    }),
  });
}

/** Gold und Waffen eines Reichs samt allem, was in Aufträgen und fertigen Einheiten steckt, in Gold gerechnet. */
function wealth({ state }: WarWorld, realmId: number, trained: readonly string[]): number {
  const value = (unitId: string): number => unitDef(unitId).cost.gold + unitDef(unitId).cost.weapons * BASE_PRICE.weapons;
  const own = state.cities.filter((city) => city.realmId === realmId);
  const pending = own.flatMap(({ buildings }) => buildings).flatMap(({ muster }) => muster).map(({ unitId }) => unitId);
  const stored = own.reduce((sum, { storage: { stock } }) => sum + stock.weapons * BASE_PRICE.weapons, 0);
  return must(state.realms.find(({ id }) => id === realmId), 'Reich').finance.gold + stored
    + [...pending, ...trained].reduce((sum, unitId) => sum + value(unitId), 0);
}

describe('Zufällige Gefechte', () => {
  it.each(SEEDS)('bleiben fehlerfrei (Seed %i)', (seed) => {
    const world = battleground(seed);
    const random = createRng(seed);
    const pick = <T,>(list: readonly T[]): T | undefined => list[Math.floor(random() * list.length)];
    const { state, military } = world;
    for (const [i, [x, y]] of TOWNS.entries()) {
      const realm = realmAt(state, i);
      const kinds = UNITS.filter(({ nation }) => nation === realm.nation).map(({ id }) => id);
      troop(world, realm, Array.from({ length: 10 }, () => must(pick(kinds), 'Art')), x - 2, y + 7);
    }
    const anyTarget = (): PointTarget => {
      const roll = random();
      const unit = pick(state.units);
      const building = pick(state.cities.flatMap(({ buildings }) => buildings));
      if (roll < 0.35 && unit) return { kind: 'unit', id: unit.id };
      if (roll < 0.7 && building) return { kind: 'building', id: building.id };
      return { kind: 'tile', x: random() * 64, y: random() * 64 };
    };
    for (let i = 0; i < 2400; i += 1) {
      if (random() < 0.04) {
        const { id, nation } = must(pick(state.realms), 'Reich');
        const own = state.units.filter(({ realmId }) => realmId === id);
        const group = idsOf(own.filter(() => random() < 0.5));
        const accepted = military.command(group, anyTarget(), random() < 0.2);
        expect(accepted).toBeLessThanOrEqual(group.length);
        if (random() < 0.15) military.stop(group);
        const site = pick(state.cities.filter(({ realmId }) => realmId === id).flatMap(({ buildings }) => buildings));
        if (site) {
          military.vacate(site.id);
          const unitId = pick(UNITS.filter((def) => def.nation === nation));
          if (unitId) military.recruit(site.id, unitId.id);
          const order = pick(site.muster);
          if (order && random() < 0.5) order.arrived = true;
          if (order && random() < 0.2) military.cancelRecruit(site.id, order.id);
        }
      }
      if (random() < 0.003) must(pick(state.relations), 'Verhältnis').stance = must(pick(STANCES), 'Art');
      world.step();
      if (i % 5 === 0) expect(brokenRule(world), `Schritt ${i}`).toBeNull();
    }
  }, 60_000);

  it.each(SEEDS)('Gold und Waffen gehen bei der Ausbildung nie verloren (Seed %i)', (seed) => {
    const world = battleground(seed);
    const random = createRng(seed + 500);
    for (const relation of world.state.relations) relation.stance = 'peace';
    const realm = realmAt(world.state, 0);
    const city = must(world.state.cities[0], 'Stadt');
    const kinds = UNITS.filter(({ nation, trainedAt }) => nation === realm.nation && trainedAt === 'barracks').map(({ id }) => id);
    const before = wealth(world, realm.id, []);
    for (let i = 0; i < 1500; i += 1) {
      const barracks = city.buildings.find(({ type }) => type === 'barracks');
      if (barracks) {
        if (random() < 0.05) world.military.recruit(barracks.id, must(kinds[Math.floor(random() * kinds.length)], 'Art'));
        const order = barracks.muster[Math.floor(random() * barracks.muster.length)];
        if (order && random() < 0.05) order.arrived = true;
        if (order && random() < 0.02) world.military.cancelRecruit(barracks.id, order.id);
        // Gegen Ende stürzt die Kaserne mit allen Aufträgen ein.
        if (i === 1300) world.city.damage(barracks, 1e6, 'war');
      }
      // Die Stadt selbst nimmt Steuern ein und zahlt Unterhalt, das zählt hier nicht.
      const { gold } = realm.finance;
      world.city.tick(0.1);
      realm.finance.gold = gold;
      world.military.tick(0.1);
      world.state.clock.seconds += 0.1;
      expect(wealth(world, realm.id, world.state.units.map(({ unitId }) => unitId)), `Schritt ${i}`).toBeCloseTo(before, 6);
    }
    expect(world.state.units.length).toBeGreaterThan(0);
  });
});
