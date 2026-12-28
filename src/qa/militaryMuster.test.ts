/** Ausbildung: Kosten, Voraussetzungen, Fortschritt und Erstattung. */
import { describe, expect, it } from 'vitest';
import type { BuildingState, MusterOrder, RealmState, SettlementState } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { TECHNOLOGIES } from '../data/technologies';
import { unitDef } from '../data/units';
import { erect, must, realmAt, village, warWorld } from './militaryHelpers';
import type { WarWorld } from './militaryHelpers';

interface Camp { world: WarWorld; realm: RealmState; city: SettlementState; barracks: BuildingState }

function camp(): Camp {
  const world = warWorld({
    stance: 'peace',
    setup: (context) => { erect(context, village(context, realmAt(context.state, 0), 20, 20), 'barracks', 26, 20); },
  });
  const city = must(world.state.cities[0], 'Stadt');
  return { world, realm: realmAt(world.state, 0), city, barracks: must(city.buildings[1], 'Kaserne') };
}

const HAMMER = 'azurierHammerer';
const enter = (order: MusterOrder | undefined, recruitId = 500): void => {
  Object.assign(must(order, 'Auftrag'), { recruitId, arrived: true });
};

describe('Ausbildung', () => {
  it('zieht Gold und Waffen ab und stellt die Einheit vor die Tür', () => {
    const { world, realm, city, barracks } = camp();
    const { cost, trainingSeconds } = unitDef(HAMMER);
    const [gold, weapons] = [realm.finance.gold, city.storage.stock.weapons];
    expect(world.military.recruit(barracks.id, HAMMER)).toEqual({ ok: true });
    expect(realm.finance.gold).toBe(gold - cost.gold);
    expect(city.storage.stock.weapons).toBe(weapons - cost.weapons);
    const order = must(barracks.muster[0], 'Auftrag');
    world.run(5);
    expect(order.progress).toBe(0);
    enter(order);
    world.run(trainingSeconds + 1, () => world.state.units.length > 0);
    const unit = must(world.state.units[0], 'Einheit');
    expect(unit).toMatchObject({ unitId: HAMMER, realmId: realm.id, inside: null });
    expect(torusDistance(world.state.map, unit, barracks.door)).toBeLessThan(2);
    expect(barracks.muster).toEqual([]);
    expect(world.events.filter(({ kind }) => kind === 'unitTrained')).toHaveLength(1);
    // Der Rekrut ist jetzt Soldat, er kommt nicht als Bürger zurück.
    expect(world.released).toEqual([]);
  });

  it('die Elite-Ausbildung macht genau um ihren Faktor schneller', () => {
    const durations = [false, true].map((isElite) => {
      const { world, realm, barracks } = camp();
      if (!isElite) realm.research.known = realm.research.known.filter((id) => id !== 'eliteTraining');
      expect(world.military.recruit(barracks.id, 'azurierSwordsman').ok).toBe(true);
      enter(barracks.muster[0]);
      return world.run(60, () => world.state.units.length > 0);
    });
    const { trainingSeconds } = unitDef('azurierSwordsman');
    const factor = must(TECHNOLOGIES.eliteTraining.effects?.drill, 'Wirkung');
    expect(factor).toBeGreaterThan(1);
    expect(Math.abs(must(durations[0], 'Dauer') - trainingSeconds)).toBeLessThan(0.25);
    expect(Math.abs(must(durations[1], 'Dauer') - trainingSeconds / factor)).toBeLessThan(0.25);
  });

  it('nur der vorderste Angekommene übt, und nur solange das Gebäude läuft', () => {
    const { world, barracks } = camp();
    for (let i = 0; i < 3; i += 1) world.military.recruit(barracks.id, 'azurierSwordsman');
    const [first, second, third] = barracks.muster;
    enter(second, 501);
    enter(third, 502);
    world.run(5);
    expect([first?.progress, third?.progress]).toEqual([0, 0]);
    const { progress } = must(second, 'Zweiter');
    expect(progress).toBeGreaterThan(0.15);
    barracks.paused = true;
    world.run(5);
    expect(barracks.status).not.toBe('active');
    expect(must(second, 'Zweiter').progress).toBeLessThan(progress + 0.02);
  });

  it('nennt für jede Absage den Grund und nimmt dann nichts', () => {
    const { world, realm, city, barracks } = camp();
    const reasonFor = (buildingId: number, unitId: string): unknown => {
      const result = world.military.recruit(buildingId, unitId);
      return result.ok ? null : result.reason;
    };
    const wealth = (): unknown[] => [realm.finance.gold, city.storage.stock.weapons];
    const before = wealth();
    expect(reasonFor(99_999, HAMMER)).toBe('notFound');
    expect(reasonFor(barracks.id, 'sylvarisCrossbow')).toBe('notAllowed');
    expect(reasonFor(barracks.id, 'azurierMage')).toBe('notAllowed');
    expect(reasonFor(must(city.buildings[0], 'Rathaus').id, HAMMER)).toBe('notAllowed');
    const { known } = realm.research;
    realm.research.known = [];
    expect(reasonFor(barracks.id, HAMMER)).toBe('unknownTech');
    realm.research.known = known;
    expect(wealth()).toEqual(before);
    city.storage.stock.weapons = 0;
    expect(reasonFor(barracks.id, HAMMER)).toBe('weapons');
    realm.finance.gold = 10;
    expect(reasonFor(barracks.id, HAMMER)).toBe('gold');
    expect(barracks.muster).toEqual([]);
  });

  it('Abbrechen erstattet alles und lässt den Rekruten frei', () => {
    const { world, realm, city, barracks } = camp();
    const wealth = (): unknown[] => [realm.finance.gold, city.storage.stock.weapons];
    const before = wealth();
    world.military.recruit(barracks.id, HAMMER);
    world.military.recruit(barracks.id, HAMMER);
    const [arrived, waiting] = barracks.muster.map(({ id }) => id);
    enter(barracks.muster[0]);
    expect(world.military.cancelRecruit(barracks.id, must(waiting, 'Wartender'))).toEqual({ ok: true });
    // Wer noch unterwegs ist, wurde nie aus der Stadt genommen.
    expect(world.released).toEqual([]);
    expect(world.military.cancelRecruit(barracks.id, must(arrived, 'Angekommener'))).toEqual({ ok: true });
    expect(world.released).toHaveLength(1);
    expect(world.military.cancelRecruit(barracks.id, must(arrived, 'Angekommener'))).toEqual({ ok: false, reason: 'notFound' });
    expect(wealth()).toEqual(before);
  });

  it('stürzt die Kaserne ein, gehen weder Gold noch Rekruten verloren', () => {
    const { world, realm, city, barracks } = camp();
    const before = [realm.finance.gold, city.storage.stock.weapons];
    world.military.recruit(barracks.id, HAMMER);
    enter(barracks.muster[0]);
    world.city.damage(barracks, 1e6, 'war');
    world.run(1);
    expect([realm.finance.gold, city.storage.stock.weapons]).toEqual(before);
    expect(world.released).toHaveLength(1);
    expect(world.state.units).toEqual([]);
  });

  it('Waffen, die nicht mehr ins Lager passen, werden in Gold vergütet', () => {
    const { world, realm, city, barracks } = camp();
    const { gold } = realm.finance;
    world.military.recruit(barracks.id, HAMMER);
    city.storage.stock.weapons = city.storage.capacityPerGood;
    world.military.cancelRecruit(barracks.id, must(barracks.muster[0], 'Auftrag').id);
    expect(city.storage.stock.weapons).toBe(city.storage.capacityPerGood);
    expect(realm.finance.gold).toBeGreaterThan(gold);
  });
});
