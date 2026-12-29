/** Was unter dem Zeiger liegt: Kriminelle lassen sich auch hinter einem Baum anklicken. */
import { describe, expect, it } from 'vitest';
import type { BuildingState, CriminalState, UnitState } from '../core/contracts';
import { tileToWorld } from '../core/iso';
import { crowdIn, crowdLike } from '../engine/crowd';
import { pick, pickCommand, type Scene } from '../engine/pick';
import { newPlace, placeOf } from '../engine/unitPlace';
import { Simulation } from '../sim/Simulation';
import { must } from './economyHelpers';

describe('Ziel unter dem Zeiger', () => {
  const { state } = new Simulation(12, 'azurier');
  const node = must([...state.map.nodes.values()][0], 'Baum');
  // Jedes Bild deckt den Zeiger, der Baum steht also immer davor.
  const scene = {
    state, alpha: 1, store: { get: () => ({ hit: () => true }) }, fog: { isHidden: () => false, isVisible: () => true },
  } as unknown as Scene;
  const behind = { x: node.x - 0.4, y: node.y - 0.4 };
  const foot = tileToWorld(behind.x, behind.y);
  const body = { x: foot.x, y: foot.y - 14 };

  it('trifft den Baum, solange niemand dahinter steht', () => {
    state.citizens.length = 0;
    state.animals.length = 0;
    state.cities.length = 0;
    expect(pick(scene, body, 3).kind).toBe('node');
  });

  it('trifft den Kriminellen hinter dem Baum', () => {
    const criminal: CriminalState = {
      id: 9001, cityId: 0, nation: 'azurier', ...behind, prevX: behind.x, prevY: behind.y,
      dirX: 1, dirY: 0, moving: false, activity: 'sneak', loot: null,
    };
    state.criminals.push(criminal);
    expect(pick(scene, body, 3)).toEqual({ kind: 'criminal', id: 9001 });
    expect(pick(scene, { x: body.x + 40, y: body.y }, 3).kind).not.toBe('criminal');
  });
});

describe('Einheiten auswählen', () => {
  const { state } = new Simulation(12, 'azurier', { neighbors: ['sylvaris'] });
  const [home, away] = state.realms;
  const mine = must(home, 'eigenes Reich').id;
  const theirs = must(away, 'fremdes Reich').id;
  const city = must(state.cities[0], 'Stadt');
  const hidden = new Set<number>();
  const scene = {
    state, alpha: 1, store: { get: () => null }, fog: { isHidden: () => false, isVisible: (x: number) => !hidden.has(x) },
  } as unknown as Scene;
  const at = { x: Math.round(city.center.x) + 6.5, y: Math.round(city.center.y) + 6.5 };
  let nextId = 5000;
  const place = (unitId: string, realmId: number, dx = 0, over: Partial<UnitState> = {}): UnitState => {
    const x = at.x + dx;
    const unit: UnitState = {
      id: nextId += 1, unitId, nation: unitId.startsWith('azurier') ? 'azurier' : 'sylvaris', realmId, name: 'Prüfling', hp: 50, maxHp: 50, experience: 0,
      star: 'none', order: null, activity: 'idle', inside: null, x, y: at.y, prevX: x, prevY: at.y, dirX: 1, dirY: 0, moving: false, ...over,
    };
    state.units.push(unit);
    return unit;
  };
  const chest = (unit: UnitState): { x: number; y: number } => {
    const spot = placeOf(state, unit, 1, newPlace());
    const foot = tileToWorld(spot.x, spot.y);
    return { x: foot.x + spot.dx, y: foot.y + spot.dy - 14 };
  };
  const around = (radius: number) => {
    const { x, y } = tileToWorld(at.x, at.y);
    return { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius, zoom: 1, density: 1 };
  };
  const clear = (): void => {
    state.units.length = 0;
    state.animals.length = 0;
    state.citizens.splice(1);
    hidden.clear();
  };

  it('trifft eine Einheit am Körper, einen Flugdrachen in der Luft statt am Boden', () => {
    clear();
    const drake = place('azurierSkyDrake', mine);
    expect(pick(scene, chest(drake), 2)).toEqual({ kind: 'unit', id: drake.id });
    expect(pick(scene, tileToWorld(drake.x, drake.y), 2).kind).not.toBe('unit');
  });

  it('trifft fremde Einheiten nur bei Sicht', () => {
    clear();
    const foe = place('sylvarisLongsword', theirs);
    expect(pick(scene, chest(foe), 2)).toEqual({ kind: 'unit', id: foe.id });
    hidden.add(foe.x);
    expect(pick(scene, chest(foe), 2).kind).not.toBe('unit');
  });

  it('trifft Schützen oben auf ihrem Außenposten und verträgt einen eben eingestürzten', () => {
    clear();
    const fort: BuildingState = { ...must(city.buildings[0], 'Gebäude'), id: 7001, type: 'largeOutpost', size: 2, x: at.x - 1.5, y: at.y - 1.5, construction: 1 };
    city.buildings.push(fort);
    const crew = [0, 1].map(() => place('azurierArcher', mine, 0, { inside: fort.id }));
    const [first, second] = crew.map(chest);
    expect(must(first, 'Platz').y).toBeLessThan(tileToWorld(at.x, at.y).y - 50);
    expect(first).not.toEqual(second);
    for (const unit of crew) expect(pick(scene, chest(unit), 1)).toEqual({ kind: 'unit', id: unit.id });
    city.buildings.pop();
    expect(pick(scene, chest(must(crew[0], 'Schütze')), 2).kind).toBe('unit');
  });

  it('ein Befehl trifft den Feind hinter der gewählten eigenen Einheit, sonst die Einheit selbst', () => {
    clear();
    const own = place('azurierSwordsman', mine);
    const spot = chest(own);
    const chosen = new Set([own.id]);
    expect(pickCommand(scene, spot, 2, chosen)).toEqual({ kind: 'unit', id: own.id });
    const foe = place('sylvarisLongsword', theirs, 0.05);
    expect(pickCommand(scene, spot, 2, chosen)).toEqual({ kind: 'unit', id: foe.id });
    expect(pickCommand(scene, spot, 2, new Set())).toEqual(pick(scene, spot, 2));
    clear();
    place('azurierSwordsman', mine);
    const mate = place('azurierArcher', mine, 0.05);
    expect(pickCommand(scene, chest(mate), 1, new Set([mate.id])).kind).toBe('unit');
    clear();
    const target = place('sylvarisLongsword', theirs, 0.05);
    const citizen = must(state.citizens[0], 'Bürger');
    const before = { ...citizen };
    Object.assign(citizen, { inside: null, x: at.x, y: at.y, prevX: at.x, prevY: at.y });
    const foot = tileToWorld(at.x, at.y);
    expect(pick(scene, { x: foot.x, y: foot.y - 14 }, 2).kind).toBe('citizen');
    expect(pickCommand(scene, { x: foot.x, y: foot.y - 14 }, 2, new Set([1]))).toEqual({ kind: 'unit', id: target.id });
    Object.assign(citizen, before);
  });

  it('trifft ein entdecktes Gebäude auch dort, wo sein Dach über unbekanntem Boden steht', () => {
    clear();
    const people = state.citizens.splice(0);
    const hall = must(city.buildings[0], 'Rathaus');
    const half = hall.size / 2;
    const roof = tileToWorld(hall.x - 2, hall.y - 2);
    const known = new Set([hall.x + half]);
    const edge = { ...scene, store: { get: () => ({ hit: () => true }) }, fog: { isHidden: (x: number) => !known.has(x), isVisible: () => false } } as unknown as Scene;
    expect(pick(edge, roof, 2)).toEqual({ kind: 'building', id: hall.id });
    known.clear();
    expect(pick(edge, roof, 2).kind).toBe('tile');
    expect(pick(edge, tileToWorld(hall.x + half, hall.y + half), 2).kind).toBe('tile');
    state.citizens.push(...people);
  });

  it('gibt eigenen Einheiten im Rahmen Vorrang vor Bürgern und lässt fremde und Besatzungen aus', () => {
    clear();
    const citizen = must(state.citizens[0], 'Bürger');
    Object.assign(citizen, { x: at.x, y: at.y, prevX: at.x, prevY: at.y, inside: null });
    place('sylvarisLongsword', theirs, 0.5);
    place('azurierArcher', mine, -0.5, { inside: 7001 });
    expect(crowdIn(scene, around(90))).toEqual({ kind: 'citizen', ids: [citizen.id] });
    const own = [place('azurierArcher', mine, 0.4), place('azurierMage', mine, -0.4)];
    expect(crowdIn(scene, around(90))).toEqual({ kind: 'unit', ids: own.map(({ id }) => id) });
  });

  it('nimmt beim Doppelklick nur eigene Einheiten gleicher Art', () => {
    clear();
    const archers = [place('azurierArcher', mine), place('azurierArcher', mine, 1)];
    place('azurierMage', mine, 0.5);
    place('azurierArcher', theirs, 0.6);
    const foe = place('sylvarisCrossbow', theirs, -0.5);
    expect(crowdLike(scene, around(200), { kind: 'unit', id: must(archers[0], 'Schütze').id })).toEqual({ kind: 'unit', ids: archers.map(({ id }) => id) });
    expect(crowdLike(scene, around(200), { kind: 'unit', id: foe.id })).toBeNull();
  });
});
