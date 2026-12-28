import { describe, expect, it } from 'vitest';
import { surveyQuality, surveySite } from '../city/siteSurvey';
import { createStartSettlement } from '../city/StartSettlement';
import { CONFIG } from '../core/Config';
import { NATION_IDS } from '../core/contracts';
import type { MapData, SettlementState } from '../core/contracts';
import { createRng } from '../core/random';
import { BUILDINGS } from '../data/buildings';
import { generateMap } from '../world/generateMap';
import { at, flatMap, walkFrom } from './cityHelpers';

const SEEDS = [...Array.from({ length: 80 }, (_, i) => i + 1), 20261225, 0xffffffff];

function start(map: MapData, seed: number): SettlementState {
  let id = 1;
  return createStartSettlement(map, 'azurier', 99, createRng(seed), () => id++);
}

function expectSound(map: MapData, settlement: SettlementState): void {
  expect(settlement.buildings.map((b) => b.type)).toEqual(['townHall', 'smallHouse', 'school']);
  const [hall] = settlement.buildings;
  if (!hall) throw new Error('Kein Rathaus.');
  const reach = walkFrom(map, hall.door);
  const owner = new Map<number, number>();
  for (const b of settlement.buildings) {
    for (let y = 0; y < b.size; y += 1) for (let x = 0; x < b.size; x += 1) owner.set(at(map, b.x + x, b.y + y), b.id);
  }
  expect(owner.size).toBe(9 + 4 + 4);
  expect(map.buildingAt.filter((id) => id !== -1)).toHaveLength(owner.size);
  for (const b of settlement.buildings) {
    expect(b).toMatchObject({
      construction: 1, status: 'active', issue: null, paused: false, operatorId: null, operatorPresent: false,
      queue: [], beds: [], raidedUntil: 0,
      delivered: { wood: BUILDINGS[b.type].cost.wood, stone: BUILDINGS[b.type].cost.stone },
    });
    expect(reach.has(at(map, b.door.x, b.door.y))).toBe(true);
    for (let y = -1; y <= b.size; y += 1) {
      for (let x = -1; x <= b.size; x += 1) {
        const tile = at(map, b.x + x, b.y + y);
        expect([undefined, b.id]).toContain(owner.get(tile));
        expect(map.nodeAt[tile]).toBe(-1);
      }
    }
  }
  expect([...map.nodeAt].filter((id) => id !== -1)).toHaveLength(map.nodes.size);
}

describe('Startsiedlung', () => {
  it.each(SEEDS)('Seed %i: steht richtig und bietet Bauland, Bäume, Felsen, Beeren und Wasser', (seed) => {
    const map = generateMap({ ...CONFIG.map, seed });
    const settlement = start(map, seed);
    expectSound(map, settlement);
    // Die Gebäude stehen schon auf der Karte, das Umfeld wird mit derselben Messung noch einmal bewertet.
    const buildingAt = new Int32Array(map.buildingAt.length).fill(-1);
    const survey = surveySite({ ...map, buildingAt }, settlement.buildings);
    if (!survey) throw new Error('Das Dorf ist nicht zusammenhängend.');
    expect(survey.spots).toBeGreaterThanOrEqual(5);
    expect(survey.trees).toBeGreaterThanOrEqual(15);
    expect(survey.rocks).toBeGreaterThanOrEqual(3);
    expect(survey.berries).toBeGreaterThanOrEqual(1);
    expect(surveyQuality(survey)).toBeGreaterThan(0.9);
  });

  it('ist deterministisch und passt zu jedem Volk', () => {
    const make = (): SettlementState => start(generateMap({ ...CONFIG.map, seed: 7 }), 7);
    expect(make()).toEqual(make());
    for (const nation of NATION_IDS) {
      let id = 1;
      const map = generateMap({ ...CONFIG.map, seed: 7 });
      const settlement = createStartSettlement(map, nation, 99, createRng(7), () => id++);
      expect(settlement.buildings.every((b) => b.nation === nation)).toBe(true);
      expect(new Set([settlement.id, ...settlement.buildings.map((b) => b.id)]).size).toBe(4);
    }
  });

  it('legt notfalls Wasser trocken', () => {
    for (const [width, height] of [[72, 72], [17, 17], [20, 40]] as const) {
      const map = flatMap(width, height, () => true);
      expectSound(map, start(map, 3));
    }
    const dots = flatMap(72, 72, (x, y) => x % 4 !== 0 || y % 4 !== 0);
    expectSound(dots, start(dots, 3));
  });
});
