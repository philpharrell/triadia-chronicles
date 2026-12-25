import { describe, expect, it } from 'vitest';
import type { BuildingId, ProfessionId } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import type { CityWorld } from './cityHelpers';
import { addCitizen, finish, flatMap, placeSite, worldOn } from './cityHelpers';

const BUILD_MENU: readonly BuildingId[] = ['smallHouse', 'school', 'warehouse', 'plantation', 'watchtower'];
const CITIZENS_AT_START = 6;
const FOOD_SECONDS = 90;
const FOOD_PER_BIRTH = 2;

interface Minute { build?: readonly BuildingId[]; train?: readonly ProfessionId[]; births?: number }

/**
 * Zügiger, aber machbarer Aufbau. Ein Haus steht nach gut einer Minute, dann entstehen drei Bürger in je 40 Sekunden.
 * Gebäude kosten Gold beim Setzen und Unterhalt ab der nächsten Minute.
 */
const TEN_MINUTES: readonly Minute[] = [
  { build: ['smallHouse', 'plantation'], train: ['hunter', 'planter', 'stonemason'] },
  {},
  { births: 1 },
  { births: 2, build: ['warehouse'] },
  { build: ['smallHouse'] },
  {},
  { births: 2, build: ['watchtower'], train: ['scout'] },
  { births: 1, build: ['smallHouse'] },
  { train: ['builder'] },
  { births: 2 },
];

function start(): CityWorld {
  const world = worldOn(flatMap(72, 72));
  for (let i = 0; i < CITIZENS_AT_START; i += 1) addCitizen(world, 'carrier');
  return world;
}

describe('Gleichgewicht der ersten zehn Minuten', () => {
  it('trägt einen zügigen Aufbau, ohne dass das Gold knapp wird', () => {
    const world = start();
    const { state } = world;
    const lines: string[] = [];
    let eaten = 0;
    let lowest = Infinity;
    TEN_MINUTES.forEach(({ build = [], train = [], births = 0 }, minute) => {
      const sites = build.map((type) => placeSite(world, type));
      for (const profession of train) state.finance.gold -= PROFESSIONS[profession].cost;
      lowest = Math.min(lowest, state.finance.gold);
      for (let i = 0; i < births; i += 1) addCitizen(world, 'carrier');
      eaten += (state.citizens.length * 60) / FOOD_SECONDS + births * FOOD_PER_BIRTH;
      expect(state.citizens.length).toBeLessThanOrEqual(state.population.limit);
      world.run(60);
      const { gold, taxIncome, upkeep } = state.finance;
      lines.push(`Minute ${minute + 1}: ${state.citizens.length} Bürger, +${taxIncome} −${upkeep}, ${gold} Gold`);
      for (const site of sites) finish(world, site);
    });
    console.info([...lines, `Tiefststand ${lowest} Gold, ${eaten.toFixed(0)} Nahrung verbraucht`].join('\n'));
    expect(lowest).toBeGreaterThanOrEqual(60);
    expect(state.finance.taxIncome - state.finance.upkeep).toBeGreaterThan(15);
    expect(world.events.some((e) => e.kind === 'goldGone')).toBe(false);
  });

  it('ein Wohnhaus bezahlt sich selbst', () => {
    const { population, upkeep, cost } = BUILDINGS.smallHouse;
    const surplus = population * 3 - upkeep;
    expect(surplus).toBeGreaterThan(0);
    expect(cost.gold / surplus).toBeLessThan(5);
  });

  it('jedes Gebäude im Baumenü passt in ein Lager ohne Lagerhaus', () => {
    for (const type of BUILD_MENU) {
      expect(BUILDINGS[type].cost.wood).toBeLessThanOrEqual(25);
      expect(BUILDINGS[type].cost.stone).toBeLessThanOrEqual(25);
    }
  });

  it('aus einer Pleite führt Pausieren immer heraus, bis zur teuersten Ausbildung', () => {
    const world = start();
    const { state, city } = world;
    state.finance.gold = 10_000;
    for (let i = 0; i < 8; i += 1) finish(world, placeSite(world, 'watchtower'));
    state.finance.gold = 0;
    world.run(120);
    expect(state.finance.gold).toBe(0);
    for (const { id, type } of state.settlement.buildings) if (type !== 'townHall') city.setPaused(id, true);
    const school = state.settlement.buildings.find((b) => b.type === 'school');
    if (school) city.setPaused(school.id, false);
    world.run(180);
    const dearest = Math.max(...Object.values(PROFESSIONS).filter((p) => p.phase <= CURRENT_PHASE).map((p) => p.cost));
    expect(state.finance.gold).toBeGreaterThanOrEqual(dearest);
  });
});
