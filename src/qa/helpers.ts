import { CONFIG } from '../core/Config';
import { Terrain, type MapData, type SettlementState, type SimState, type TilePos } from '../core/contracts';
import { createRng } from '../core/random';
import { wrap } from '../core/torus';
import { createStartSettlement } from '../city/StartSettlement';
import { generateMap } from '../world/generateMap';

/** Das Reich des Spielers bekommt immer die erste Nummer. */
export const PLAYER = 1;

export const STEP = 1 / CONFIG.tickRate;

/** Unabhängig von tileIndex gerechnet, damit Fehler dort nicht verdeckt werden. */
export function indexOf(map: { width: number; height: number }, x: number, y: number): number {
  return wrap(Math.floor(y), map.height) * map.width + wrap(Math.floor(x), map.width);
}

export function mapFor(seed: number): MapData {
  return generateMap({ ...CONFIG.map, seed });
}

export function villageFor(seed: number, nation: SettlementState['nation'] = 'azurier'): {
  map: MapData; settlement: SettlementState;
} {
  const map = mapFor(seed);
  let id = 1;
  const settlement = createStartSettlement(map, nation, id++, createRng(seed ^ 0x5f3759df), () => id++);
  return { map, settlement };
}

export function isWalkable(map: MapData, index: number): boolean {
  return map.terrain[index] !== Terrain.Water && map.buildingAt[index] === -1;
}

/** Alle zu Fuß erreichbaren Kacheln, vier Nachbarn, über die Kartenränder hinweg. */
export function reachableFrom(map: MapData, start: TilePos): Set<number> {
  const first = indexOf(map, start.x, start.y);
  const seen = new Set([first]);
  const queue = [first];
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head] ?? 0;
    const x = current % map.width;
    const y = Math.floor(current / map.width);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const next = indexOf(map, x + dx, y + dy);
      if (seen.has(next) || !isWalkable(map, next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

/** Vollständiger, vergleichbarer Abzug des Zustands. */
export function snapshot(state: SimState): unknown {
  return structuredClone({
    realms: state.realms,
    cities: state.cities,
    citizens: state.citizens,
    animals: state.animals,
    clock: state.clock,
    rubble: state.rubble,
    criminals: state.criminals,
    nodes: [...state.map.nodes.values()],
    terrain: state.map.terrain,
    wear: state.wear.values,
    fog: state.fog.values,
  });
}
