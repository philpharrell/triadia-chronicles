import { describe, expect, it } from 'vitest';
import { ClaimKind } from '../citizens/claims';
import { Terrain, type PointTarget } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { torusDistance } from '../core/torus';
import { Simulation } from '../sim/Simulation';
import {
  capital, appoint, asTile, brokenRule, buildingOf, byProfession, economyOf, eventsOf, goodsTotal, indexOf, must, onlyWorking,
  placeFinished, placeSite, reachableFrom, run, runUntil, STEP, workerOf,
} from './economyHelpers';

const start = (seed: number): Simulation => new Simulation(seed, 'azurier');

/** Läuft und prüft nach jedem Schritt alle Regeln. */
function runChecked(sim: Simulation, seconds: number, done: () => boolean = () => false): void {
  let stock = { ...capital(sim.state).storage.stock };
  run(sim, seconds, () => {
    const broken = brokenRule(sim, stock);
    if (broken) throw new Error(`${sim.state.clock.seconds.toFixed(1)} s: ${broken}`);
    stock = { ...capital(sim.state).storage.stock };
    return done();
  });
}

describe('Baustellen', () => {
  it.each([1, 2, 3, 4, 5, 6])('Seed %i: das Startdorf baut ein Haus aus eigenen Kräften', (seed) => {
    const sim = start(seed);
    const site = placeSite(sim, 'smallHouse');
    runChecked(sim, 150, () => site.construction >= 1);
    expect(site.construction).toBe(1);
    expect(site.delivered).toEqual({ wood: BUILDINGS.smallHouse.cost.wood, stone: BUILDINGS.smallHouse.cost.stone });
    expect(capital(sim.state).population.limit).toBe(9);
  });

  it('liefert nie mehr an, als fehlt, auch mit vielen Trägern und zwei Baustellen', () => {
    const sim = start(7);
    capital(sim.state).storage.capacityPerGood = 25;
    for (let i = 0; i < 10; i += 1) {
      const { home, stampedTile } = must(economyOf(sim).citizens.workers[0], 'Bürger');
      economyOf(sim).citizens.spawn(home, 'carrier', stampedTile);
    }
    const sites = [placeSite(sim, 'smallHouse'), placeSite(sim, 'smallHouse')];
    const { workers } = economyOf(sim).citizens;
    runChecked(sim, 200, () => {
      for (const site of sites) {
        const onTheWay = workers.filter((w) => w.citizen.task === 'deliver' && w.citizen.carrying === 'wood')
          .reduce((sum, w) => sum + w.load, 0);
        expect(site.delivered.wood).toBeLessThanOrEqual(BUILDINGS.smallHouse.cost.wood);
        expect(onTheWay).toBeLessThanOrEqual(sites.reduce((sum, s) => sum + sim.city.missing(s, 'wood'), 0));
      }
      return sites.every((site) => site.construction >= 1);
    });
    expect(sites.map((site) => site.construction)).toEqual([1, 1]);
  });

  it('verklemmt nicht, wenn das Material mitten im Bau ausgeht und später nachkommt', () => {
    const sim = start(3);
    const { stock } = capital(sim.state).storage;
    const [builder] = byProfession(sim, 'builder');
    onlyWorking(sim, [must(builder, 'Baumeister'), ...byProfession(sim, 'carrier')]);
    stock.wood = 4;
    const site = placeSite(sim, 'smallHouse');
    runChecked(sim, 120);
    expect(site.delivered.wood).toBe(4);
    expect(site.construction).toBeGreaterThan(0.5);
    expect(site.construction).toBeLessThan(1);
    expect(byProfession(sim, 'carrier').every((c) => c.task !== 'deliver')).toBe(true);
    stock.wood = 10;
    runChecked(sim, 90, () => site.construction >= 1);
    expect(site.construction).toBe(1);
  });

  it('wechselt von der wartenden zur belieferten Baustelle', () => {
    const sim = start(4);
    onlyWorking(sim, byProfession(sim, 'builder'));
    const [empty, supplied] = [placeSite(sim, 'smallHouse'), placeSite(sim, 'smallHouse')];
    runChecked(sim, 25);
    expect(byProfession(sim, 'builder')[0]).toMatchObject({ task: 'build', activity: 'idle' });
    sim.city.deliver(supplied, 'wood', 8);
    sim.city.deliver(supplied, 'stone', 4);
    runChecked(sim, 90, () => supplied.construction >= 1);
    expect(supplied.construction).toBe(1);
    expect(empty.construction).toBe(0);
  });

  it('baut mit zwei Baumeistern schneller und auf verschiedenen Plätzen', () => {
    const secondsFor = (builders: number): number => {
      const sim = start(5);
      const crew = byProfession(sim, 'builder');
      for (const extra of byProfession(sim, 'carrier').slice(0, builders - 1)) crew.push(appoint(sim, extra, 'builder'));
      onlyWorking(sim, crew);
      const site = placeSite(sim, 'school');
      sim.city.deliver(site, 'wood', 100);
      sim.city.deliver(site, 'stone', 100);
      return runUntil(sim, 120, 'Schule', () => site.construction >= 1);
    };
    expect(secondsFor(2)).toBeLessThan(secondsFor(1) * 0.75);
  });
});

describe('Warenfluss', () => {
  it.each([11, 12, 13])('Seed %i: Holz und Stein entstehen nur aus Bäumen, Felsen und Schutt', (seed) => {
    const sim = start(seed);
    const state = capital(sim.state);
    const { workers } = economyOf(sim).citizens;
    appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'stonemason');
    const inNodes = (good: 'wood' | 'stone'): number => [...state.map.nodes.values()]
      .reduce((sum, node) => sum + (node.good === good ? node.amount : 0), 0);
    placeSite(sim, 'plantation');
    placeSite(sim, 'smallHouse');
    for (const good of ['wood', 'stone'] as const) state.storage.stock[good] = 12;
    let before = { wood: goodsTotal(state, workers, 'wood') + inNodes('wood'), stone: goodsTotal(state, workers, 'stone') + inNodes('stone') };
    let grown = 0;
    for (let i = 0; i < 300 / STEP; i += 1) {
      sim.step(STEP);
      const now = { wood: goodsTotal(state, workers, 'wood') + inNodes('wood'), stone: goodsTotal(state, workers, 'stone') + inNodes('stone') };
      expect(now.stone).toBe(before.stone);
      // Nur nachwachsende Bäume dürfen Holz hinzufügen, verschwinden darf nichts.
      expect(now.wood).toBeGreaterThanOrEqual(before.wood);
      grown += now.wood - before.wood;
      before = now;
    }
    // Höchstens 7 neue Bäume in 300 Sekunden, keiner hat mehr als 7 Holz.
    expect(grown).toBeLessThanOrEqual(49);
  });

  it('nimmt Ware beim Abholen aus dem Lager und bucht sie erst bei der Ankunft ein', () => {
    const sim = start(2);
    const { stock } = capital(sim.state).storage;
    onlyWorking(sim, byProfession(sim, 'carrier').slice(0, 1));
    const carrier = must(byProfession(sim, 'carrier')[0], 'Träger');
    const site = placeSite(sim, 'smallHouse');
    const { wood, stone } = stock;
    runUntil(sim, 60, 'Abholung', () => carrier.carrying !== null);
    expect(stock.wood + stock.stone).toBe(wood + stone - 2);
    expect(site.delivered).toEqual({ wood: 0, stone: 0 });
    runUntil(sim, 60, 'Lieferung', () => carrier.carrying === null);
    expect(site.delivered.wood + site.delivered.stone).toBe(2);
  });

  it('baut nichts ab, was nicht mehr ins Lager passt, und meldet es höchstens alle 45 Sekunden', () => {
    const sim = start(6);
    const { storage } = capital(sim.state);
    onlyWorking(sim, byProfession(sim, 'woodcutter'));
    storage.stock.wood = storage.capacityPerGood - 1;
    let last = -Infinity;
    let count = 0;
    runChecked(sim, 200, () => {
      if (eventsOf(sim).includes('storageFull')) {
        expect(sim.state.clock.seconds - last).toBeGreaterThanOrEqual(45 - STEP);
        last = sim.state.clock.seconds;
        count += 1;
      }
      return false;
    });
    expect(storage.stock.wood).toBe(storage.capacityPerGood);
    expect(count).toBeGreaterThanOrEqual(3);
    expect(byProfession(sim, 'woodcutter')[0]).toMatchObject({ task: 'free', carrying: null });
  });

  it('behält getragene Ware, wenn die Baustelle verschwindet, und bringt sie zurück', () => {
    const sim = start(8);
    const { stock } = capital(sim.state).storage;
    onlyWorking(sim, byProfession(sim, 'carrier').slice(0, 1));
    const carrier = must(byProfession(sim, 'carrier')[0], 'Träger');
    const site = placeSite(sim, 'smallHouse', 8);
    const total = stock.wood + stock.stone;
    runUntil(sim, 60, 'Abholung', () => carrier.carrying !== null);
    run(sim, 1.5);
    expect(sim.city.demolish(site.id).ok).toBe(true);
    runChecked(sim, 0.5);
    expect(carrier).toMatchObject({ task: 'haul' });
    expect(carrier.carrying).not.toBeNull();
    runChecked(sim, 60, () => carrier.carrying === null);
    expect(stock.wood + stock.stone).toBe(total);
  });

  it('lässt die Ware erst fallen, wenn das Lager lange voll bleibt', () => {
    const sim = start(8);
    const { storage } = capital(sim.state);
    onlyWorking(sim, byProfession(sim, 'woodcutter'));
    const woodcutter = must(byProfession(sim, 'woodcutter')[0], 'Holzfäller');
    storage.stock.wood = 0;
    runUntil(sim, 120, 'Holz in der Hand', () => woodcutter.task === 'haul');
    storage.stock.wood = storage.capacityPerGood;
    runUntil(sim, 60, 'Ankunft am Lager', () => !woodcutter.moving);
    run(sim, 30);
    expect(woodcutter.carrying).toBe('wood');
    runUntil(sim, 15, 'leere Hände', () => woodcutter.carrying === null);
    expect(storage.stock.wood).toBe(storage.capacityPerGood);
  });

  it('räumt Bauschutt ab, ein Bürger je Haufen', () => {
    const sim = start(9);
    const state = capital(sim.state);
    const house = placeFinished(sim, 'warehouse');
    const mason = appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'stonemason');
    onlyWorking(sim, [mason, ...byProfession(sim, 'carrier')]);
    sim.city.demolish(house.id);
    expect(state.rubble.length).toBeGreaterThan(0);
    const buried = state.rubble.reduce((sum, { stone }) => sum + stone, 0);
    const before = goodsTotal(state, economyOf(sim).citizens.workers, 'stone');
    state.storage.stock.food = state.storage.capacityPerGood;
    runChecked(sim, 120, () => {
      for (const { id } of state.rubble) expect(economyOf(sim).claims.total(ClaimKind.Rubble, id)).toBeLessThanOrEqual(1);
      return state.rubble.length === 0 && state.citizens.every(({ carrying }) => carrying === null);
    });
    expect(state.rubble).toHaveLength(0);
    expect(goodsTotal(state, economyOf(sim).citizens.workers, 'stone')).toBeGreaterThanOrEqual(before + buried);
  });

  it('nutzt ein Lagerhaus als nähere Ablage und verliert nichts, wenn es pausiert', () => {
    const sim = start(10);
    const state = capital(sim.state);
    const warehouse = placeFinished(sim, 'warehouse', 7);
    const woodcutter = must(byProfession(sim, 'woodcutter')[0], 'Holzfäller');
    onlyWorking(sim, [woodcutter]);
    sim.step(STEP);
    expect(state.storage.capacityPerGood).toBe(50);
    state.storage.stock.wood = 40;
    runUntil(sim, 120, 'Holz in der Hand', () => woodcutter.carrying === 'wood');
    sim.city.setPaused(warehouse.id, true);
    runChecked(sim, 60);
    expect(state.storage.capacityPerGood).toBe(25);
    expect(state.storage.stock.wood).toBe(40);
  });
});

describe('Befehl mit Ware in der Hand', () => {
  const cases = [
    ['Baum', 'woodcutter'], ['Boden', 'woodcutter'], ['Baustelle', 'builder'], ['Plantage', 'planter'],
  ] as const;
  it.each(cases)('%s (%s): die Zielmarke bleibt über den Umweg zum Lager bis zur Ankunft', (kind, profession) => {
    for (const seed of [1, 4, 5, 6]) {
      const sim = start(seed);
      const { map, settlement, storage } = capital(sim.state);
      const citizen = must(byProfession(sim, 'woodcutter')[0], 'Holzfäller');
      const door = buildingOf(sim, 'townHall').door;
      const reachable = [...reachableFrom(map, door)];
      const site = kind === 'Baustelle' ? placeSite(sim, 'smallHouse', 8) : null;
      const farm = kind === 'Plantage' ? placeFinished(sim, 'plantation', 8) : null;
      const isFar = (pos: { x: number; y: number }): boolean => {
        const distance = torusDistance(map, pos, settlement.center);
        return distance > 9 && distance < 14;
      };
      const tree = [...map.nodes.values()].find((n) => n.good === 'wood' && isFar(n) && reachable.includes(indexOf(map, n.x, n.y)));
      const building = site ?? farm;
      const target: PointTarget = building ? { kind: 'building', id: building.id }
        : kind === 'Baum' ? { kind: 'node', id: must(tree, 'Baum').id }
          : must(reachable.map((tile) => asTile(map, tile)).find(isFar), 'Boden');
      storage.stock.wood = 0;
      runUntil(sim, 120, 'Holz in der Hand', () => citizen.carrying === 'wood');
      citizen.profession = profession;
      expect(sim.economy.command([citizen.id], target)).toBe(1);
      const order = { ...must(citizen.order, 'Zielmarke') };
      runUntil(sim, 180, 'Ankunft', () => {
        if (citizen.order) expect(citizen.order).toEqual(order);
        return citizen.order === null;
      });
      expect(torusDistance(map, citizen, order)).toBeLessThan(0.3);
      // Nur ein reiner Laufbefehl führt mit der Ware direkt ans Ziel.
      expect(citizen.carrying).toBe(kind === 'Boden' ? 'wood' : null);
    }
  });
});

describe('Warten und Türen', () => {
  it('Beschäftigungslose stehen sichtbar beim Rathaus, jeder auf eigener Kachel, nie vor einer Tür', () => {
    const sim = start(12);
    const { storage, map, citizens, settlement } = capital(sim.state);
    for (const good of ['wood', 'stone', 'food'] as const) storage.stock[good] = storage.capacityPerGood;
    run(sim, 40);
    const hall = buildingOf(sim, 'townHall');
    const center = { x: hall.x + 1.5, y: hall.y + 1.5 };
    const tiles = new Set(citizens.map(({ x, y }) => `${Math.floor(x)},${Math.floor(y)}`));
    expect(tiles.size).toBe(citizens.length);
    for (const citizen of citizens.filter(({ task }) => task === 'free')) {
      expect(citizen).toMatchObject({ moving: false, activity: 'idle', inside: null });
      expect(torusDistance(map, center, citizen)).toBeLessThan(9);
      for (const { door } of settlement.buildings) expect(tiles.has(`${door.x},${door.y}`)).toBe(false);
    }
    expect(citizens.some(({ task }) => task === 'free')).toBe(true);
  });

  it('holt Bürger zurück, die vom Rathaus abgeschnitten sind', () => {
    const sim = start(15);
    const { map, citizens, settlement } = capital(sim.state);
    const castaway = must(citizens[1], 'Bürger');
    const door = buildingOf(sim, 'townHall').door;
    const spot = must([...reachableFrom(map, door)].map((tile) => asTile(map, tile))
      .find((tile) => torusDistance(map, tile, settlement.center) > 14), 'Ziel');
    expect(sim.economy.command([castaway.id], spot)).toBe(1);
    runUntil(sim, 120, 'Ankunft', () => castaway.order === null);
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx !== 0 || dy !== 0) map.terrain[indexOf(map, spot.x + dx, spot.y + dy)] = Terrain.Water;
      }
    }
    for (let i = 0; i < 60 / STEP; i += 1) sim.step(STEP);
    expect(torusDistance(map, castaway, settlement.center)).toBeLessThan(12);
  });

  it('gibt nach dem Abbruch jeder Aufgabe alle Reservierungen frei', () => {
    const sim = start(14);
    placeSite(sim, 'smallHouse');
    const { claims, citizens } = economyOf(sim);
    for (let i = 0; i < 40; i += 1) {
      run(sim, 3);
      for (const citizen of sim.state.citizens) {
        citizens.interrupt(workerOf(sim, citizen));
        expect(claims.owners()).not.toContain(citizen.id);
      }
      for (const { id } of sim.state.map.nodes.values()) expect(claims.total(ClaimKind.Node, id)).toBe(0);
      for (let good = 0; good < 7; good += 1) {
        expect(claims.total(ClaimKind.StockIn, good) + claims.total(ClaimKind.StockOut, good)).toBe(0);
      }
    }
  });
});
