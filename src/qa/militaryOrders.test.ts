/** Befehle, Bewegung und Garnisonen. */
import { describe, expect, it } from 'vitest';
import { torusDistance } from '../core/torus';
import { flatMap } from './cityHelpers';
import { brokenRule, closestPair, erect, idsOf, must, realmAt, troop, village, waitFor, warWorld } from './militaryHelpers';
import type { WarOptions, WarWorld } from './militaryHelpers';

const calm = (options: WarOptions = {}): WarWorld => warWorld({ stance: 'peace', ...options });
const isStill = ({ state }: WarWorld) => (): boolean => state.units.every(({ order, moving }) => order === null && !moving);
const many = (unitId: string, count: number): string[] => Array<string>(count).fill(unitId);

describe('Bewegung', () => {
  it('eine Gruppe kommt an und verteilt sich auf eigene Kacheln', () => {
    const world = calm();
    const group = troop(world, realmAt(world.state, 0), many('azurierSwordsman', 12), 10, 10);
    expect(world.military.command(idsOf(group), { kind: 'tile', x: 30, y: 30 })).toBe(12);
    waitFor(world, 60, 'alle angekommen', isStill(world));
    for (const unit of group) expect(torusDistance(world.state.map, unit, { x: 30.5, y: 30.5 })).toBeLessThan(5);
    expect(closestPair(world)).toBeGreaterThan(0.6);
  });

  it('nimmt den kurzen Weg über den Rand der Welt', () => {
    const world = calm();
    const unit = must(troop(world, realmAt(world.state, 0), ['azurierSwordsman'], 3, 30)[0], 'Einheit');
    world.military.command([unit.id], { kind: 'tile', x: 61, y: 30 });
    expect(waitFor(world, 20, 'angekommen', isStill(world))).toBeLessThan(8);
  });

  it('geht um Wasser herum, Flieger fliegen geradeaus', () => {
    const map = flatMap(64, 64, (x, y) => x >= 28 && x <= 31 && y >= 6 && y <= 58);
    const world = calm({ map });
    const group = troop(world, realmAt(world.state, 0), ['azurierSwordsman', 'azurierSkyDrake'], 20, 30);
    const drake = must(group[1], 'Flieger');
    for (const { id } of group) world.military.command([id], { kind: 'tile', x: 38, y: 30 });
    let overWater = false;
    let broken: string | null = null;
    waitFor(world, 90, 'beide angekommen', () => {
      broken ??= brokenRule(world);
      overWater ||= drake.x >= 28 && drake.x < 32 && drake.y >= 6 && drake.y < 59;
      return isStill(world)();
    });
    expect(broken).toBeNull();
    expect(overWater).toBe(true);
    for (const unit of group) expect(torusDistance(map, unit, { x: 38.5, y: 30.5 })).toBeLessThan(2.5);
  });

  it('eine unerreichbare Insel bringt niemanden ins Wasser', () => {
    const ring = (x: number, y: number): boolean => {
      const distance = Math.max(Math.abs(x - 40), Math.abs(y - 40));
      return distance <= 12 && distance >= 2;
    };
    const world = calm({ map: flatMap(64, 64, ring) });
    const unit = must(troop(world, realmAt(world.state, 0), ['azurierSwordsman'], 10, 10)[0], 'Einheit');
    world.military.command([unit.id], { kind: 'tile', x: 40, y: 40 });
    let broken: string | null = null;
    world.run(40, () => { broken ??= brokenRule(world); return false; });
    expect(broken).toBeNull();
    expect(torusDistance(world.state.map, unit, { x: 40.5, y: 40.5 })).toBeGreaterThan(5);
  });

  it('zwei Gruppen kommen in einer engen Gasse aneinander vorbei', () => {
    // Zwei Wände aus Wasser, nur in Reihe 30 ist eine Lücke. Über den Rand der Welt führt kein Weg.
    const world = calm({ map: flatMap(64, 64, (x, y) => (x >= 30 && x <= 32 && y !== 30) || x === 0) });
    const left = troop(world, realmAt(world.state, 0), many('azurierSwordsman', 6), 22, 29);
    const right = troop(world, realmAt(world.state, 0), many('azurierArcher', 6), 38, 29);
    world.military.command(idsOf(left), { kind: 'tile', x: 42, y: 30 });
    world.military.command(idsOf(right), { kind: 'tile', x: 20, y: 30 });
    waitFor(world, 90, 'beide Gruppen drüben', () => (
      isStill(world)() && left.every(({ x }) => x > 33) && right.every(({ x }) => x < 30)
    ));
    expect(brokenRule(world)).toBeNull();
  });

  it('verlässt eine Kachel, auf der plötzlich ein Haus steht', () => {
    const world = calm({ setup: (context) => { village(context, realmAt(context.state, 0), 10, 10); } });
    const unit = must(troop(world, realmAt(world.state, 0), ['azurierSwordsman'], 21, 21)[0], 'Einheit');
    world.step();
    erect(world.context, must(world.state.cities[0], 'Stadt'), 'largeHouse', 20, 20);
    world.run(10);
    expect(world.state.map.buildingAt[Math.floor(unit.y) * 64 + Math.floor(unit.x)]).toBe(-1);
  });

  it('eine Gruppe geht gemeinsam im Tempo der Langsamsten', () => {
    const world = calm({ nations: ['sylvaris', 'azurier'] });
    const group = troop(world, realmAt(world.state, 0), ['sylvarisLongsword', 'sylvarisCatapult'], 10, 10);
    world.military.command(idsOf(group), { kind: 'tile', x: 34, y: 10 });
    world.run(15);
    expect(torusDistance(world.state.map, must(group[0], 'Schwert'), must(group[1], 'Katapult'))).toBeLessThan(4);
  });
});

describe('Befehle', () => {
  it('Anhalten beendet den Weg, Doppelte und Unbekannte zählen nicht', () => {
    const world = calm();
    const unit = must(troop(world, realmAt(world.state, 0), ['azurierSwordsman'], 10, 10)[0], 'Einheit');
    expect(world.military.command([unit.id, unit.id, 99_999], { kind: 'tile', x: 40, y: 10 })).toBe(1);
    world.run(3);
    world.military.stop([unit.id]);
    world.run(2);
    const { x } = unit;
    world.run(3);
    expect(unit.x).toBeCloseTo(x, 1);
    expect(unit.x).toBeLessThan(20);
    expect(unit.order).toBeNull();
  });

  it('eine Patrouille pendelt, bis ein anderer Befehl kommt', () => {
    const world = calm();
    const unit = must(troop(world, realmAt(world.state, 0), ['azurierSwordsman'], 10, 10)[0], 'Einheit');
    world.military.command([unit.id], { kind: 'tile', x: 18, y: 10 }, true);
    const isNear = (x: number) => (): boolean => Math.abs(unit.x - x - 0.5) < 0.6;
    waitFor(world, 15, 'am Ziel', isNear(18));
    waitFor(world, 15, 'zurück', isNear(10));
    waitFor(world, 15, 'wieder am Ziel', isNear(18));
    expect(unit.order?.kind).toBe('patrol');
  });

  it('im Frieden und beim Waffenstillstand greift niemand an', () => {
    for (const stance of ['peace', 'truce'] as const) {
      const world = warWorld({ stance });
      const own = troop(world, realmAt(world.state, 0), ['azurierSwordsman'], 20, 20);
      const other = must(troop(world, realmAt(world.state, 1), ['sylvarisCrossbow'], 22, 20)[0], 'Nachbar');
      expect(world.military.command(idsOf(own), { kind: 'unit', id: other.id })).toBe(0);
      world.run(10);
      expect(world.state.strikes).toEqual([]);
      expect(other.hp).toBe(other.maxHp);
    }
  });

  it('endet der Krieg, endet auch der Angriff', () => {
    const world = warWorld();
    const own = troop(world, realmAt(world.state, 0), many('azurierSwordsman', 2), 20, 20);
    const foe = must(troop(world, realmAt(world.state, 1), ['sylvarisLongsword'], 22, 20)[0], 'Feind');
    expect(world.military.command(idsOf(own), { kind: 'unit', id: foe.id })).toBe(2);
    world.run(3);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    must(world.state.relations[0], 'Verhältnis').stance = 'truce';
    world.run(1);
    const { hp } = foe;
    world.run(5);
    expect(foe.hp).toBe(hp);
    expect(own.every(({ order, activity }) => order === null && activity === 'idle')).toBe(true);
  });
});

describe('Außenposten', () => {
  function fortress(): { world: WarWorld; fortId: number } {
    let fortId = 0;
    const world = calm({
      setup: (context) => { fortId = erect(context, village(context, realmAt(context.state, 0), 20, 20), 'smallOutpost', 28, 20).id; },
    });
    return { world, fortId };
  }

  it('nur Fernkämpfer finden Platz, höchstens zwei', () => {
    const { world, fortId } = fortress();
    const group = troop(world, realmAt(world.state, 0), ['azurierSwordsman', ...many('azurierArcher', 3)], 24, 26);
    expect(world.military.command(idsOf(group), { kind: 'building', id: fortId })).toBe(2);
    waitFor(world, 20, 'besetzt', () => group.filter(({ inside }) => inside === fortId).length === 2);
    expect(must(group[0], 'Schwert').inside).toBeNull();
  });

  it('Räumen, neuer Befehl und Einsturz holen die Besatzung heraus', () => {
    const { world, fortId } = fortress();
    const group = troop(world, realmAt(world.state, 0), many('azurierArcher', 2), 24, 26);
    const enter = (): void => {
      world.military.command(idsOf(group), { kind: 'building', id: fortId });
      waitFor(world, 30, 'besetzt', () => group.every(({ inside }) => inside === fortId));
    };
    enter();
    expect(world.military.vacate(fortId)).toEqual({ ok: true });
    expect(group.every(({ inside }) => inside === null)).toBe(true);
    expect(world.military.vacate(fortId)).toEqual({ ok: false, reason: 'notAllowed' });
    enter();
    world.military.command([must(group[0], 'Schütze').id], { kind: 'tile', x: 24, y: 30 });
    expect(group.map(({ inside }) => inside)).toEqual([null, fortId]);
    enter();
    const { buildings } = must(world.state.cities[0], 'Stadt');
    world.city.damage(must(buildings.find(({ id }) => id === fortId), 'Außenposten'), 1e6, 'war');
    world.run(5);
    expect(group.every(({ inside }) => inside === null)).toBe(true);
    expect(brokenRule(world)).toBeNull();
  });
});
