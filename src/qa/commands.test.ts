import { describe, expect, it } from 'vitest';
import { Terrain, type CitizenState, type MapData, type PointTarget, type TilePos } from '../core/contracts';
import { createRng } from '../core/random';
import { targetPosition } from '../core/selection';
import { torusDistance, wrapDelta } from '../core/torus';
import { Simulation } from '../sim/Simulation';
import {
  capital, appoint, asTile, indexOf, isWalkable, must, placeFinished, placeSite, reachableFrom, run, runUntil, snapshotOf, STEP,
} from './economyHelpers';

/** Seitlicher Versatz zur Kachelmitte, schräg gemessen. */
const LANE = 0.3;
const HOLD_SECONDS = 20;

function start(seed: number, seconds = 10): Simulation {
  const sim = new Simulation(seed, 'azurier');
  run(sim, seconds);
  return sim;
}

const citizenAt = (sim: Simulation, index = 0): CitizenState => must(sim.state.citizens[index], 'Bürger');
const allIds = (sim: Simulation): number[] => sim.state.citizens.map((citizen) => citizen.id);
const idle = (sim: Simulation) => (): boolean => sim.state.citizens.every((citizen) => citizen.order === null);
const tileOf = (map: MapData, pos: TilePos): number => indexOf(map, pos.x, pos.y);

/** Freie, erreichbare Bodenkachel im gewünschten Abstand vom Dorf. */
function openTile(sim: Simulation, min: number, max: number): PointTarget & TilePos {
  const { map, settlement } = capital(sim.state);
  const reachable = reachableFrom(map, must(settlement.buildings[0], 'Gebäude').door);
  const found = [...reachable].find((index) => {
    const distance = torusDistance(map, settlement.center, asTile(map, index));
    return distance >= min && distance <= max && map.nodeAt[index] === -1;
  });
  return asTile(map, must(found, 'freie Kachel'));
}

/** See rund um eine Kachel, `island` lässt in der Mitte Land stehen. */
function flood(map: MapData, center: TilePos, radius: number, island: number): void {
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const land = Math.max(Math.abs(dx), Math.abs(dy)) <= island;
      map.terrain[indexOf(map, center.x + dx, center.y + dy)] = land ? Terrain.Grass : Terrain.Water;
    }
  }
}

/** Stelle, an der ein See niemanden trifft. */
function emptySpot(sim: Simulation, clearance: number): PointTarget & TilePos {
  const { map, citizens, settlement } = capital(sim.state);
  const taken = [...citizens, ...settlement.buildings];
  const index = map.terrain.findIndex((_, i) => taken.every((e) => torusDistance(map, e, asTile(map, i)) > clearance));
  expect(index).toBeGreaterThanOrEqual(0);
  return asTile(map, index);
}

describe('Laufbefehl: Ankunft', () => {
  it.each([4, 5, 6])('Seed %i: Boden, Gebäude, Tier und Bürger', (seed) => {
    const sim = start(seed);
    const { map, settlement, animals } = capital(sim.state);
    const targets: PointTarget[] = [
      openTile(sim, 9, 14),
      { kind: 'building', id: must(settlement.buildings[2], 'Gebäude').id },
      { kind: 'animal', id: must(animals[0], 'Tier').id },
      { kind: 'citizen', id: citizenAt(sim, 5).id },
    ];
    for (const target of targets) {
      const citizen = citizenAt(sim);
      const at = { ...must(targetPosition(sim.state, target), 'Ziel') };
      expect(sim.economy.command([citizen.id], target), target.kind).toBe(1);
      const order = { ...must(citizen.order, 'Laufziel') };
      // Die Kachel eines wartenden Bürgers ist belegt, dann geht es direkt daneben.
      if (target.kind === 'citizen') expect(torusDistance(map, order, at)).toBeLessThan(2);
      else expect(tileOf(map, order), target.kind).toBe(tileOf(map, at));
      run(sim, 90, () => citizen.order === null);
      expect(citizen.order).toBeNull();
      expect(torusDistance(map, citizen, order)).toBeLessThan(LANE);
      expect(citizen.moving).toBe(false);
    }
  });

  it.each([4, 5, 6])('Seed %i: die passende Fachkraft arbeitet am Rohstoff und trägt die Ware heim', (seed) => {
    const sim = start(seed);
    const { map, storage, settlement } = capital(sim.state);
    const reachable = reachableFrom(map, must(settlement.buildings[0], 'Gebäude').door);
    const workers = { wood: citizenAt(sim, 1), stone: appoint(sim, citizenAt(sim, 2), 'stonemason') };
    for (const good of ['wood', 'stone'] as const) {
      const citizen = workers[good];
      storage.stock[good] = 0;
      const node = must([...map.nodes.values()].find((n) => n.good === good && reachable.has(tileOf(map, n))), good);
      const { amount } = node;
      expect(sim.economy.command([citizen.id], { kind: 'node', id: node.id })).toBe(1);
      runUntil(sim, 90, 'Ankunft', () => citizen.order === null);
      expect(citizen.activity).toBe('work');
      expect(Math.abs(wrapDelta(Math.floor(citizen.x), Math.floor(node.x), map.width))).toBeLessThanOrEqual(1);
      expect(Math.abs(wrapDelta(Math.floor(citizen.y), Math.floor(node.y), map.height))).toBeLessThanOrEqual(1);
      runUntil(sim, 12, 'Heimweg', () => citizen.moving);
      expect(citizen).toMatchObject({ carrying: good, task: 'haul' });
      expect(node.amount).toBe(amount - 2);
      runUntil(sim, 120, 'Abgabe', () => citizen.carrying === null);
    }
  });

  it('schickt Bürger ohne passenden Beruf nur zum Rohstoff hin', () => {
    const sim = start(4);
    const { map } = sim.state;
    const reachable = reachableFrom(map, must(capital(sim.state).settlement.buildings[0], 'Gebäude').door);
    const node = must([...map.nodes.values()].find((n) => n.good === 'wood' && reachable.has(tileOf(map, n))), 'Baum');
    const { amount } = node;
    const carrier = citizenAt(sim, 4);
    expect(sim.economy.command([carrier.id], { kind: 'node', id: node.id })).toBe(1);
    runUntil(sim, 90, 'Ankunft', () => carrier.order === null);
    run(sim, 5);
    expect(carrier).toMatchObject({ task: 'order', activity: 'idle', moving: false });
    expect(node.amount).toBe(amount);
  });

  it('läuft auf kürzestem Weg über den Kartenrand', () => {
    const sim = start(1);
    const { map, settlement } = capital(sim.state);
    const reachable = reachableFrom(map, must(settlement.buildings[0], 'Gebäude').door);
    const rows = Array.from({ length: map.height }, (_, y) => y);
    const y = must(rows.find((row) => [-3, -2, -1, 0, 1, 2].every((x) => reachable.has(indexOf(map, x, row)))), 'Randzeile');
    const citizen = citizenAt(sim);
    sim.economy.command([citizen.id], { kind: 'tile', x: 2, y });
    run(sim, 120, () => citizen.order === null);
    expect(Math.floor(citizen.x)).toBe(2);
    expect(sim.economy.command([citizen.id], { kind: 'tile', x: map.width - 3, y })).toBe(1);
    const seconds = run(sim, 120, () => citizen.order === null);
    expect(Math.floor(citizen.x)).toBe(map.width - 3);
    expect(seconds).toBeLessThan(12);
  });
});

describe('Laufbefehl: Gruppen', () => {
  it.each([7, 8, 9])('Seed %i: alle stehen auf verschiedenen Kacheln beim Ziel', (seed) => {
    const sim = start(seed);
    const { map, citizens } = sim.state;
    const target = openTile(sim, 8, 14);
    expect(sim.economy.command(allIds(sim), target)).toBe(citizens.length);
    const tiles = citizens.map((citizen) => tileOf(map, must(citizen.order, 'Laufziel')));
    expect(new Set(tiles).size).toBe(citizens.length);
    expect(tiles).toContain(tileOf(map, target));
    for (const tile of tiles) {
      expect(isWalkable(map, tile)).toBe(true);
      expect(torusDistance(map, asTile(map, tile), target)).toBeLessThan(6);
    }
    run(sim, 90, idle(sim));
    expect(idle(sim)()).toBe(true);
  });

  it('hält belegte Kacheln für spätere Befehle frei', () => {
    const sim = start(7);
    const { map } = sim.state;
    const target = openTile(sim, 8, 14);
    const tiles = sim.state.citizens.slice(0, 3).map((citizen) => {
      expect(sim.economy.command([citizen.id], target)).toBe(1);
      return tileOf(map, must(citizen.order, 'Laufziel'));
    });
    expect(new Set(tiles).size).toBe(3);
  });
});

describe('Laufbefehl: unerreichbare Ziele', () => {
  it('lehnt eine Insel, tiefes Wasser und Unbekanntes ab, ohne etwas zu ändern', () => {
    const sim = start(2);
    const { map } = sim.state;
    const spot = emptySpot(sim, 13);
    const citizen = citizenAt(sim);
    const lone = must([...map.nodes.values()][0], 'Rohstoff');
    for (const island of [1, -1]) {
      flood(map, spot, 7, island);
      const before = snapshotOf(sim.state);
      expect(sim.economy.command(allIds(sim), spot)).toBe(0);
      expect(snapshotOf(sim.state)).toEqual(before);
    }
    const before = snapshotOf(sim.state);
    expect(sim.economy.command([], spot)).toBe(0);
    expect(sim.economy.command([-1, 99_999], { kind: 'node', id: lone.id })).toBe(0);
    for (const kind of ['node', 'building', 'animal', 'citizen'] as const) {
      expect(sim.economy.command([citizen.id], { kind, id: -5 })).toBe(0);
    }
    expect(snapshotOf(sim.state)).toEqual(before);
    run(sim, 30);
  });

  it('weicht bei Wasser am Ufer und bei Gebäuden auf die nächste freie Kachel aus', () => {
    const sim = start(2);
    const { map, settlement } = capital(sim.state);
    const spot = openTile(sim, 9, 14);
    flood(map, spot, 1, -1);
    const hall = must(settlement.buildings.find((b) => b.type === 'townHall'), 'Rathaus');
    const inside: PointTarget = { kind: 'tile', x: hall.x + 1, y: hall.y + 1 };
    for (const target of [spot, inside]) {
      const citizen = citizenAt(sim, 3);
      expect(sim.economy.command([citizen.id, citizen.id, -7], target)).toBe(1);
      const order = { ...must(citizen.order, 'Laufziel') };
      expect(isWalkable(map, tileOf(map, order))).toBe(true);
      expect(torusDistance(map, order, must(targetPosition(sim.state, target), 'Ziel'))).toBeLessThanOrEqual(3);
      run(sim, 90, () => citizen.order === null);
      expect(tileOf(map, citizen)).toBe(tileOf(map, order));
    }
  });

  it('zählt nur Bürger mit, die wirklich hinkommen', () => {
    const sim = start(3);
    const { map, citizens, settlement } = capital(sim.state);
    const spot = openTile(sim, 9, 14);
    const castaway = citizenAt(sim, 0);
    sim.economy.command([castaway.id], spot);
    run(sim, 90, () => castaway.order === null);
    expect([...citizens.slice(1), ...settlement.buildings].every((e) => torusDistance(map, e, spot) > 3)).toBe(true);
    flood(map, spot, 1, 0);
    const home: PointTarget = { kind: 'building', id: must(settlement.buildings[0], 'Gebäude').id };
    expect(sim.economy.command(allIds(sim), home)).toBe(citizens.length - 1);
    expect(castaway.order).toBeNull();
    expect(citizens.filter((citizen) => citizen.order !== null)).toHaveLength(citizens.length - 1);
  });

  it('gibt auf, wenn das Ziel unterwegs verschwindet', () => {
    const sim = start(3);
    const citizen = citizenAt(sim, 0);
    const spot = openTile(sim, 12, 16);
    sim.economy.command([citizen.id], spot);
    run(sim, 1);
    flood(sim.state.map, spot, 0, -1);
    run(sim, 90, () => citizen.order === null);
    expect(citizen.order).toBeNull();
    let walked = 0;
    run(sim, 60, () => { walked += torusDistance(sim.state.map, { x: citizen.prevX, y: citizen.prevY }, citizen); return false; });
    expect(walked).toBeGreaterThan(2);
  });
});

describe('Laufbefehl: Ablauf', () => {
  it('ersetzt den alten Befehl sofort und ohne Sprung', () => {
    const sim = start(4);
    const { map } = sim.state;
    const citizen = citizenAt(sim, 2);
    sim.economy.command([citizen.id], openTile(sim, 9, 14));
    run(sim, 2.3);
    expect(citizen.moving).toBe(true);
    const { x, y, prevX, prevY } = citizen;
    const target: PointTarget = { kind: 'building', id: must(capital(sim.state).settlement.buildings[2], 'Gebäude').id };
    expect(sim.economy.command([citizen.id], target)).toBe(1);
    expect(citizen).toMatchObject({ x, y, prevX, prevY, moving: true, activity: 'walk' });
    const at = must(targetPosition(sim.state, target), 'Ziel');
    expect(citizen.order).toEqual(at);
    run(sim, 90, () => citizen.order === null);
    expect(tileOf(map, citizen)).toBe(tileOf(map, at));
  });

  it('nimmt Befehle in der Pause an und läuft beim nächsten Schritt los', () => {
    const sim = new Simulation(4, 'khitari');
    const citizen = citizenAt(sim);
    const place = { x: citizen.x, y: citizen.y };
    expect(sim.economy.command([citizen.id], openTile(sim, 9, 14))).toBe(1);
    expect(citizen).toMatchObject({ ...place, moving: false });
    expect(citizen.order).not.toBeNull();
    expect(sim.state.clock.tick).toBe(0);
    sim.step(STEP);
    expect(citizen.moving).toBe(true);
    expect(torusDistance(sim.state.map, place, citizen)).toBeGreaterThan(0);
  });

  it('wartet am Ziel an Ort und Stelle und nimmt dann die normale Arbeit wieder auf', () => {
    const sim = start(5);
    const { map, storage } = capital(sim.state);
    const woodcutter = citizenAt(sim, 1);
    runUntil(sim, 90, 'leere Hände', () => woodcutter.carrying === null);
    sim.economy.command([woodcutter.id], openTile(sim, 8, 12));
    runUntil(sim, 90, 'Ankunft', () => woodcutter.order === null);
    const place = { x: woodcutter.x, y: woodcutter.y };
    storage.stock.wood = 0;
    run(sim, HOLD_SECONDS - 1);
    expect(woodcutter).toMatchObject({ ...place, moving: false, activity: 'idle', task: 'order' });
    runUntil(sim, 5, 'neue Arbeit', () => woodcutter.task === 'chop');
    runUntil(sim, 120, 'Holz im Lager', () => storage.stock.wood > 0);
    expect(torusDistance(map, woodcutter, place)).toBeGreaterThan(1);
  });

  it('bringt getragene Ware zuerst weg und führt den Befehl danach aus', () => {
    const sim = start(5);
    const { storage } = capital(sim.state);
    storage.stock.wood = 0;
    const woodcutter = citizenAt(sim, 1);
    runUntil(sim, 120, 'Holz in der Hand', () => woodcutter.carrying === 'wood' && woodcutter.task === 'haul');
    const tree = must([...sim.state.map.nodes.values()].find((n) => n.good === 'wood'
      && torusDistance(sim.state.map, n, woodcutter) < 12), 'Baum');
    expect(sim.economy.command([woodcutter.id], { kind: 'node', id: tree.id })).toBe(1);
    expect(woodcutter.carrying).toBe('wood');
    runUntil(sim, 90, 'Abgabe', () => woodcutter.carrying === null);
    expect(storage.stock.wood).toBeGreaterThan(0);
    runUntil(sim, 60, 'Arbeit am Baum', () => woodcutter.order === null && woodcutter.activity === 'work');
  });

  it('setzt Baumeister auf die gewünschte Baustelle und Betreiber in ihr Gebäude', () => {
    const sim = start(6, 1);
    const [first, second] = [placeSite(sim, 'smallHouse'), placeSite(sim, 'smallHouse')];
    const builder = citizenAt(sim, 0);
    for (const site of [first, second]) sim.city.deliver(site, 'wood', 8);
    expect(sim.economy.command([builder.id], { kind: 'building', id: second.id })).toBe(1);
    runUntil(sim, 60, 'Bau', () => second.construction > 0.1);
    expect(first.construction).toBe(0);
    const towers = [placeFinished(sim, 'watchtower'), placeFinished(sim, 'watchtower')];
    const far = must(towers[1], 'Turm');
    const scout = appoint(sim, citizenAt(sim, 3), 'scout');
    expect(sim.economy.command([scout.id], { kind: 'building', id: far.id })).toBe(1);
    runUntil(sim, 60, 'Turm besetzt', () => far.operatorPresent);
    expect(scout).toMatchObject({ inside: far.id, task: 'operate', order: null });
  });

  it('ist bei gleichem Schritt und gleicher Eingabe wiederholbar', () => {
    const play = (): unknown => {
      const sim = start(6);
      sim.economy.command(allIds(sim).slice(0, 9), openTile(sim, 8, 14));
      run(sim, 3);
      sim.economy.command(allIds(sim).slice(4), { kind: 'building', id: must(capital(sim.state).settlement.buildings[1], 'Gebäude').id });
      run(sim, 45);
      return snapshotOf(sim.state);
    };
    expect(play()).toEqual(play());
  });

  it.each([1, 2, 3, 42])('Seed %i: ein Befehlsgewitter lässt niemanden ins Wasser oder hängen', (seed) => {
    const sim = start(seed);
    const { map, citizens, animals, settlement } = capital(sim.state);
    const rng = createRng(seed);
    const pick = <T>(items: readonly T[]): T => must(items[Math.floor(rng() * items.length)], 'Eintrag');
    const nodes = [...map.nodes.values()];
    for (let round = 0; round < 60; round += 1) {
      const ids = allIds(sim).filter(() => rng() < 0.5);
      const old = new Map(citizens.map((citizen) => [citizen.id, citizen.order]));
      const target = pick<() => PointTarget>([
        () => asTile(map, Math.floor(rng() * map.terrain.length)),
        () => ({ kind: 'node', id: pick(nodes).id }),
        () => ({ kind: 'building', id: pick(settlement.buildings).id }),
        () => ({ kind: 'animal', id: pick(animals).id }),
        () => ({ kind: 'citizen', id: pick(citizens).id }),
      ])();
      const accepted = sim.economy.command(ids, target);
      const sent = citizens.filter((citizen) => citizen.order !== null && citizen.order !== old.get(citizen.id));
      expect(sent).toHaveLength(accepted);
      const tiles = sent.map((citizen) => tileOf(map, must(citizen.order, 'Laufziel')));
      expect(new Set(tiles).size).toBe(accepted);
      run(sim, rng() * 6);
    }
    run(sim, 120, idle(sim));
    expect(idle(sim)()).toBe(true);
  }, 30_000);
});
