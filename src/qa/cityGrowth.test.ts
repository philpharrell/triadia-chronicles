/** Dicht gebaute Städte und die zweite Stadt, gespielt vom gemütlichen Anfänger. */
import { describe, expect, it } from 'vitest';
import { floodFrom, isWalkable, ringTiles } from '../city/ground';
import type { BuildingId, BuildingState, TilePos } from '../core/contracts';
import { playerRealm } from '../core/realm';
import { tileIndex } from '../core/torus';
import { CityPlayer } from './cityPlayer';
import { PLAYER } from './helpers';

describe('Dicht gebaut', () => {
  it.each([4, 15])('Seed %i: Auch Wand an Wand gebaut wächst die Stadt, und niemand wird eingemauert', (seed) => {
    const player = new CityPlayer(seed, 'khitari');
    player.dense = true;
    const { state } = player.sim;
    const { map } = state;
    let walled = 0;
    player.run(60, () => false, () => {
      const [hall] = player.city.buildings;
      if (!hall) return;
      const { tiles } = floodFrom(map, tileIndex(map, hall.door.x, hall.door.y));
      const isCutOff = (at: TilePos): boolean => isWalkable(map, tileIndex(map, at.x, at.y)) && tiles[tileIndex(map, at.x, at.y)] !== 1;
      walled += player.city.buildings.filter(({ door }) => isCutOff(door)).length;
      walled += [...state.citizens, ...player.troops].filter((one) => one.inside === null && isCutOff(one)).length;
    });
    const touching = player.city.buildings.filter((b) => ringTiles(map, b).some((tile) => map.buildingAt[tile] !== -1)).length;
    expect(touching).toBeGreaterThan(8);
    expect(walled).toBe(0);
    expect(player.residents).toBeGreaterThan(38);
    expect(player.reached.troops).toBeLessThan(48);
    expect(player.city.morale.motivation).toBeGreaterThan(40);
  }, 60_000);
});

describe('Zweite Stadt', () => {
  it.each([2, 9])('Seed %i: Aus Gründer und Begleitern wird ein lebensfähiges Dorf', (seed) => {
    const player = new CityPlayer(seed, 'khitari');
    const { sim, city } = player;
    const { state } = sim;
    player.run(35);
    player.learn('trade', 'diplomacy', 'law', 'printing', 'faith', 'banking', 'urbanism', 'founding');
    const { finance } = playerRealm(state);
    finance.gold = 400;
    expect(sim.economy.train(city.id, { from: 'carrier' }, 'cityFounder')).toEqual({ ok: true });
    player.run(3);
    const founder = state.citizens.find(({ profession }) => profession === 'cityFounder');
    if (!founder) throw new Error('Kein Stadtgründer.');
    finance.gold = 400;
    Object.assign(city.storage.stock, { wood: 25, stone: 25, food: 25 });
    let sent = false;
    for (let i = 0; i < 72 * 72 && !sent; i += 1) {
      const [x, y] = [i % 72, Math.floor(i / 72)];
      if (sim.city.checkPlacement('townHall', x, y, { founderId: founder.id }).problems.length === 0) sent = sim.economy.sendFounder(founder.id, x, y).ok;
    }
    expect(sent).toBe(true);
    player.run(5, () => state.cities.length > 1);
    const next = state.cities[1];
    if (!next) throw new Error('Nicht gegründet.');
    const plan: BuildingId[] = ['school', 'smallHouse', 'smallHouse', 'smallHouse'];
    const people = () => state.citizens.filter(({ cityId }) => cityId === next.id);
    const isSite = (b: BuildingState): boolean => b.construction < 1;
    player.run(20, () => false, () => {
      for (const job of ['woodcutter', 'stonemason', 'hunter'] as const) {
        const busy = next.buildings.some((b) => b.queue.length > 0);
        if (!busy && people().length > (job === 'woodcutter' ? 1 : 4) && !people().some((c) => c.profession === job)) {
          sim.economy.train(next.id, { from: 'carrier' }, job);
        }
      }
      const [type] = plan;
      if (!type || next.buildings.some(isSite)) return;
      for (let i = 0; i < 24 * 24; i += 1) {
        if (!sim.city.place(PLAYER, type, Math.floor(next.center.x) + (i % 24) - 12, Math.floor(next.center.y) + Math.floor(i / 24) - 12).ok) continue;
        plan.shift();
        return;
      }
    });
    expect(next.buildings.filter((b) => !isSite(b))).toHaveLength(5);
    expect(people().length).toBeGreaterThanOrEqual(9);
    expect(next.population.hunger).toBe('none');
  }, 60_000);
});
