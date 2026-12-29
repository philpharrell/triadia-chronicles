import { PLAYER } from './helpers';
import { describe, expect, it } from 'vitest';
import { Fog, type BuildingId, type PlacementProblem } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { CURRENT_PHASE } from '../data/professions';
import type { CityWorld } from './cityHelpers';
import { addCitizen, at, findSpot, flatMap, learnAll, walkFrom, worldFor, worldOn } from './cityHelpers';

const TYPES: readonly BuildingId[] = ['smallHouse', 'school', 'warehouse', 'plantation', 'watchtower'];

/** Dieselben Regeln aus SPEC.md, Kachel für Kachel und ohne Abkürzungen nachgerechnet. */
function expectedProblems({ state, home: settlement, realm: { finance } }: CityWorld, type: BuildingId, x0: number, y0: number): Set<PlacementProblem> {
  const { map, rubble, fog } = state;
  const found = new Set<PlacementProblem>();
  const { size, cost } = BUILDINGS[type];
  for (let y = y0; y < y0 + size; y += 1) {
    for (let x = x0; x < x0 + size; x += 1) {
      const tile = at(map, x, y);
      if (torusDistance(map, { x: x + 0.5, y: y + 0.5 }, settlement.center) > settlement.territory) found.add('outsideTerritory');
      if (fog.values[tile] === Fog.Hidden) {
        found.add('unexplored');
        continue;
      }
      if (map.terrain[tile] === 0) found.add('water');
      if (map.buildingAt[tile] !== -1) found.add('building');
      if (map.nodeAt[tile] !== -1) found.add('nodes');
      if (rubble.some((r) => at(map, r.x, r.y) === tile)) found.add('rubble');
      if (state.cities.some(({ buildings }) => buildings.some((b) => at(map, b.door.x, b.door.y) === tile))) found.add('doorway');
    }
  }
  if (finance.gold < cost.gold) found.add('gold');
  return found;
}

/** Baut zur Probe und prüft, ob alle Türen und Bürger verbunden bleiben. */
function staysConnected({ state, home: settlement }: CityWorld, type: BuildingId, x0: number, y0: number): boolean {
  const { map, citizens } = state;
  const { size } = BUILDINGS[type];
  const hall = settlement.buildings[0];
  if (!hall) return false;
  const before = walkFrom(map, hall.door);
  const buildingAt = map.buildingAt.slice();
  const covered = new Set<number>();
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) covered.add(at(map, x0 + x, y0 + y));
  for (const tile of covered) buildingAt[tile] = 9999;
  const after = walkFrom({ ...map, buildingAt }, hall.door);
  const middle = Math.floor(size / 2);
  const doors = [at(map, x0 + size, y0 + middle), at(map, x0 + middle, y0 + size)];
  return doors.some((door) => after.has(door))
    && settlement.buildings.every((b) => after.has(at(map, b.door.x, b.door.y)))
    && citizens.every((c) => covered.has(at(map, c.x, c.y)) || !before.has(at(map, c.x, c.y)) || after.has(at(map, c.x, c.y)));
}

describe('Bauplatzprüfung', () => {
  it.each(Array.from({ length: 24 }, (_, i) => i + 1))('Seed %i: stimmt mit einer unabhängigen Nachrechnung überein', (seed) => {
    const world = worldFor(seed);
    const { state, home: settlement, city, rng } = world;
    const { map } = state;
    world.realm.finance.gold = 100_000;
    for (let i = 0; i < 8; i += 1) {
      const angle = rng() * 7;
      const spot = { x: settlement.center.x + Math.cos(angle) * 11, y: settlement.center.y + Math.sin(angle) * 11 };
      if (map.terrain[at(map, spot.x, spot.y)] !== 0 && map.buildingAt[at(map, spot.x, spot.y)] === -1) {
        addCitizen(world, 'carrier', { x: (spot.x + map.width) % map.width, y: (spot.y + map.height) % map.height });
      }
    }
    // Ein Streifen rechts vom Dorf bleibt unerforscht.
    for (let y = 0; y < map.height; y += 1) {
      for (let dx = 6; dx < 12; dx += 1) state.fog.values[at(map, settlement.center.x + dx, y)] = Fog.Hidden;
    }
    let placed = 0;
    for (let i = 0; i < 700; i += 1) {
      const type = TYPES[Math.floor(rng() * TYPES.length)] ?? 'school';
      // Bewusst auch außerhalb des Wertebereichs, damit das Umwickeln geprüft wird.
      const x = Math.floor(settlement.center.x + (rng() - 0.5) * 34) + map.width * Math.floor(rng() * 3 - 1);
      const y = Math.floor(settlement.center.y + (rng() - 0.5) * 34) + map.height * Math.floor(rng() * 3 - 1);
      const check = city.checkPlacement(type, x, y);
      const expected = expectedProblems(world, type, x, y);
      if (expected.size === 0 && !staysConnected(world, type, x, y)) expected.add('unreachable');
      expect(new Set(check.problems)).toEqual(expected);
      expect(at(map, check.x, check.y)).toBe(at(map, x, y));
      expect(check.tiles).toHaveLength(check.size ** 2);
      expect(check.tiles.some((tile) => !tile.ok)).toBe(expected.size > 0);
      for (const value of [check.x, check.y, check.door.x, check.door.y]) expect(Number.isInteger(value) && value >= 0 && value < 72).toBe(true);
      if (expected.size > 0 || placed >= 9) continue;

      expect(city.place(PLAYER, type, x, y)).toEqual({ ok: true });
      placed += 1;
      if (placed % 4 === 0) {
        const last = settlement.buildings.at(-1);
        if (last) {
          city.deliver(last, 'stone', 100);
          city.construct(last, 1000);
          city.demolish(last.id);
        }
      }
      const reach = walkFrom(map, settlement.buildings[0]?.door ?? settlement.center);
      for (const b of settlement.buildings) expect(reach.has(at(map, b.door.x, b.door.y))).toBe(true);
    }
    expect(placed).toBeGreaterThan(2);
  }, 30_000);

  it('baut nicht im unerforschten Nebel und verrät nicht, was dort liegt', () => {
    const world = worldOn(flatMap(60, 60));
    const { state, city } = world;
    const { x, y } = findSpot(world, 'smallHouse');
    const corner = at(state.map, x, y);
    state.map.terrain[corner] = 0;
    state.fog.values[corner] = Fog.Hidden;
    expect(city.checkPlacement('smallHouse', x, y).problems).toEqual(['unexplored']);
    expect(city.place(PLAYER, 'smallHouse', x, y)).toEqual({ ok: false, reason: 'unexplored' });
    // Ohne Nebel sieht der Spieler das Wasser selbst.
    state.fog.enabled = false;
    expect(city.checkPlacement('smallHouse', x, y).problems).toEqual(['water']);
  });

  it('riegelt weder Türen noch Bürger ab', () => {
    // Festland ab x = 30, davor eine zwei Kacheln breite Landzunge nach links.
    const map = flatMap(60, 60, (x, y) => x < 30 && !(x >= 20 && (y === 20 || y === 21)));
    const world = worldOn(map);
    const { city } = world;
    world.home.center = { x: 30, y: 21 };
    world.home.territory = 14;
    // Die Zunge ist zwei breit: Ein Turm lässt eine Kachel frei, ein Haus nicht.
    expect(city.checkPlacement('watchtower', 24, 20).problems).toEqual([]);
    expect(city.checkPlacement('smallHouse', 24, 20).problems).toEqual([]);
    const stranded = addCitizen(world, 'carrier', { x: 21.5, y: 20.5 });
    expect(city.checkPlacement('smallHouse', 24, 20).problems).toEqual(['unreachable']);
    expect(city.checkPlacement('smallHouse', 24, 20).tiles.every((tile) => !tile.ok)).toBe(true);
    expect(city.place(PLAYER, 'smallHouse', 24, 20)).toEqual({ ok: false, reason: 'unreachable' });
    stranded.inside = 1;
    expect(city.checkPlacement('smallHouse', 24, 20).problems).toEqual([]);
    stranded.inside = null;
    stranded.x = 25.2;
    expect(city.checkPlacement('smallHouse', 24, 20).problems).toEqual([]);
    expect(city.place(PLAYER, 'smallHouse', 24, 20)).toEqual({ ok: true });
    // Die Spitze der Zunge ist jetzt vom Rathaus aus nicht mehr zu erreichen.
    expect(city.checkPlacement('watchtower', 21, 20).problems).toEqual(['unreachable']);
    const tongue = world.home.buildings.at(-1);
    expect(city.demolish(tongue?.id ?? -1)).toEqual({ ok: true });
    expect(city.checkPlacement('watchtower', 21, 20).problems).toEqual([]);
  });

  it('lässt Häuser Wand an Wand stehen, aber nie vor einer Tür', () => {
    const world = worldOn(flatMap(60, 60));
    const { city, state, home } = world;
    const { size } = BUILDINGS.smallHouse;
    const { x, y } = findSpot(world, 'smallHouse');
    expect(city.place(PLAYER, 'smallHouse', x, y, 'left')).toEqual({ ok: true });
    const first = home.buildings.at(-1);
    // Rechts daneben ist frei, unten liegt die Tür.
    expect(city.checkPlacement('smallHouse', x + size, y, { facing: 'left' }).problems).toEqual([]);
    expect(city.checkPlacement('smallHouse', x, y + size).problems).toContain('doorway');
    expect(city.place(PLAYER, 'smallHouse', x + size, y, 'left')).toEqual({ ok: true });
    const second = home.buildings.at(-1);
    const reach = walkFrom(state.map, home.buildings[0]?.door ?? home.center);
    for (const house of [first, second]) expect(house && reach.has(at(state.map, house.door.x, house.door.y))).toBe(true);
  });

  it('meldet Gold und Stadtlimit und zieht den Preis genau einmal ab', () => {
    const world = worldOn(flatMap(60, 60));
    const { city } = world;
    const { x, y } = findSpot(world, 'smallHouse');
    expect(city.place(PLAYER, 'smallHouse', x, y)).toEqual({ ok: true });
    expect(world.realm.finance.gold).toBe(280);
    expect(city.place(PLAYER, 'smallHouse', x, y)).toEqual({ ok: false, reason: 'building' });
    expect(world.realm.finance.gold).toBe(280);
    expect(city.checkPlacement('townHall', world.home.center.x, world.home.center.y).problems).toContain('cityLimit');
    const next = findSpot(world, 'school');
    world.realm.finance.gold = 59;
    expect(city.place(PLAYER, 'school', next.x, next.y)).toEqual({ ok: false, reason: 'gold' });
    expect(world.realm.finance.gold).toBe(59);
  });

  it('verlangt Technologie und Entwicklungsphase', () => {
    const world = worldOn(flatMap(60, 60));
    const { city, realm } = world;
    const { x, y } = findSpot(world, 'plantation');
    realm.research.known = ['woodcutting'];
    expect(city.place(PLAYER, 'plantation', x, y)).toEqual({ ok: false, reason: 'unknownTech' });
    expect(city.place(PLAYER, 'smallHouse', x, y)).toEqual({ ok: true });
    learnAll(realm);
    // Alle Gebäude des Katalogs gehören zu einer Phase, die es schon gibt.
    for (const { phase } of Object.values(BUILDINGS)) expect(phase).toBeLessThanOrEqual(CURRENT_PHASE);
    const market = findSpot(world, 'market');
    expect(city.place(PLAYER, 'market', market.x, market.y)).toEqual({ ok: true });
  });

  it('ist schnell genug für jede Zeigerbewegung', () => {
    const world = worldFor(11);
    const { city, rng } = world;
    const { center } = world.home;
    for (let i = 0; i < 60; i += 1) addCitizen(world, 'carrier');
    const times: number[] = [];
    for (let i = 0; i < 4000; i += 1) {
      const type = TYPES[i % TYPES.length] ?? 'school';
      const x = Math.floor(center.x + (rng() - 0.5) * 28);
      const y = Math.floor(center.y + (rng() - 0.5) * 28);
      const begin = performance.now();
      city.checkPlacement(type, x, y);
      times.push(performance.now() - begin);
    }
    times.sort((a, b) => a - b);
    const share = (part: number): number => times[Math.floor(times.length * part)] ?? 0;
    console.info(`checkPlacement: Mitte ${share(0.5).toFixed(3)} ms, 99 % ${share(0.99).toFixed(3)} ms, 99,9 % ${share(0.999).toFixed(3)} ms`);
    expect(share(0.5)).toBeLessThan(0.5);
    expect(share(0.99)).toBeLessThan(3);
  });
});
