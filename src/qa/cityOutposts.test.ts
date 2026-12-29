import { describe, expect, it } from 'vitest';
import { ownerOf } from '../city/territory';
import type { BuildingState, TilePos } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import type { CityWorld } from './cityHelpers';
import { addCitizen, addNeighbor, finish, flatMap, worldOn } from './cityHelpers';
import { PLAYER } from './helpers';

/** Setzt einen großen Außenposten möglichst weit rechts ins eigene Gebiet. */
function placeOutpost(world: CityWorld): BuildingState {
  const { city, home } = world;
  world.realm.finance.gold = 100_000;
  for (let dx = 14; dx > 4; dx -= 1) {
    if (!city.place(PLAYER, 'largeOutpost', Math.floor(home.center.x) + dx, Math.floor(home.center.y)).ok) continue;
    const post = home.buildings.at(-1);
    if (post) return post;
  }
  throw new Error('Kein Platz für den Außenposten.');
}

const beyond = ({ home }: CityWorld, distance: number): TilePos => ({ x: home.center.x + distance, y: home.center.y });

describe('Außenposten', () => {
  it('erweitert das Gebiet erst fertig und nur, solange er läuft', () => {
    const world = worldOn(flatMap(96, 96));
    const { city, home, state } = world;
    const far = beyond(world, 19);
    const owner = () => ownerOf(state.map, state.cities, far);
    const post = placeOutpost(world);
    expect([home.outposts, owner()]).toEqual([[], null]);
    finish(world, post);
    expect(home.outposts).toEqual([{ x: (post.x + 1) % 96, y: (post.y + 1) % 96, radius: BUILDINGS.largeOutpost.territory }]);
    expect(owner()).toBe(home);
    // Die Liste bleibt dieselbe, damit das Bild nicht in jedem Schritt neu gezeichnet wird.
    const { outposts } = home;
    world.run(5);
    expect(home.outposts).toBe(outposts);

    const [x, y] = [Math.floor(far.x), Math.floor(far.y)];
    expect(city.checkPlacement('smallHouse', x, y).problems).toEqual([]);
    expect(city.place(PLAYER, 'smallHouse', x, y)).toEqual({ ok: true });
    const house = home.buildings.at(-1);
    if (!house) throw new Error('Kein Haus.');
    finish(world, house);

    city.setPaused(post.id, true);
    expect([home.outposts, owner()]).toEqual([[], null]);
    city.setPaused(post.id, false);
    expect(owner()).toBe(home);
    expect(city.damage(post, 1e9, 'war')).toBe(true);
    expect(owner()).toBeNull();
    // Was schon steht, bleibt stehen und arbeitet weiter.
    world.run(60);
    expect(home.buildings).toContain(house);
    expect(house.status).toBe('active');
    expect(city.checkPlacement('smallHouse', x, y + 4).problems).toEqual(['outsideTerritory']);
  });

  it('muss selbst im eigenen Gebiet stehen', () => {
    const world = worldOn(flatMap(96, 96));
    world.realm.finance.gold = 100_000;
    const { x, y } = beyond(world, 20);
    expect(world.city.checkPlacement('smallOutpost', x, y).problems).toEqual(['outsideTerritory']);
    expect(world.city.place(PLAYER, 'smallOutpost', x, y)).toEqual({ ok: false, reason: 'outsideTerritory' });
  });

  it('nimmt einer anderen Stadt nichts weg und schafft neuen Bauplatz', () => {
    const world = worldOn(flatMap(96, 96));
    const { city, state, home } = world;
    const { village } = addNeighbor(world);
    const post = placeOutpost(world);
    finish(world, post);
    // Der Außenposten steht jetzt zum Schein mitten beim Nachbarn.
    const [outpost] = home.outposts;
    if (!outpost) throw new Error('Kein Außenposten.');
    home.outposts = [{ ...outpost, x: village.center.x, y: village.center.y }];
    expect(ownerOf(state.map, state.cities, village.center)).toBe(village);
    for (const { x, y } of village.buildings) expect(ownerOf(state.map, state.cities, { x, y })).toBe(village);
    world.run(0.1);

    // Das Kernland ist voll, nur beim Außenposten ist noch etwas frei.
    for (let i = 0; i < 96 * 96; i += 1) {
      const pos = { x: i % 96, y: Math.floor(i / 96) };
      const isCore = torusDistance(state.map, pos, home.center) <= home.territory + 1;
      const isBuilt = state.map.buildingAt[i] !== -1;
      const isPath = torusDistance(state.map, pos, { x: pos.x, y: home.center.y }) <= 4;
      if (isCore && !isBuilt && !isPath) state.map.nodeAt[i] = 1;
      if (isCore && isPath && i % 2 === 0) state.map.nodeAt[i] = 1;
    }
    world.run(11);
    expect(city.hasRoom(home.id, 'temple')).toBe(true);
    city.setPaused(post.id, true);
    world.run(11);
    expect(city.hasRoom(home.id, 'temple')).toBe(false);
  });

  it('in seinem Umkreis entsteht keine neue Stadt', () => {
    const world = worldOn(flatMap(96, 96));
    const { city, home } = world;
    const post = placeOutpost(world);
    finish(world, post);
    addCitizen(world, 'cityFounder', home.buildings[0]?.door);
    // Auf der Außenseite, schon weit genug vom Rathaus: Nur der Außenposten steht im Weg.
    home.outposts = [{ ...beyond(world, 26), radius: 10 }];
    const site = beyond(world, 30);
    const problems = () => city.checkPlacement('townHall', site.x, site.y, { founderId: 10_000 }).problems;
    expect(problems()).toEqual(['nearCity']);
    home.outposts = [];
    expect(problems()).toEqual([]);
  });
});
