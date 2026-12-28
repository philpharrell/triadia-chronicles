import { Terrain } from '../core/contracts';
import type { Facing, MapData, TilePos } from '../core/contracts';
import { tileIndex, wrap, wrapDelta } from '../core/torus';

/** Zusammenhängend begehbares Gebiet: 1 je erreichbarer Kachel. */
export interface Region { tiles: Uint8Array; count: number }

export interface Footprint extends TilePos { size: number }

/** Alle Kacheln der Grundfläche samt `margin` Kacheln Rand, Zeile für Zeile als Kachelindizes. */
export function footprintTiles(map: MapData, x: number, y: number, size: number, margin: number): number[] {
  const tiles: number[] = [];
  for (let dy = -margin; dy < size + margin; dy++) {
    for (let dx = -margin; dx < size + margin; dx++) tiles.push(tileIndex(map, x + dx, y + dy));
  }
  return tiles;
}

/** Der Rand um die Grundfläche im Uhrzeigersinn. Aufeinanderfolgende Kacheln teilen eine Kante. */
export function ringTiles(map: MapData, { x, y, size }: Footprint): number[] {
  const tiles: number[] = [];
  for (let i = -1; i < size; i++) tiles.push(tileIndex(map, x + i, y - 1));
  for (let i = -1; i < size; i++) tiles.push(tileIndex(map, x + size, y + i));
  for (let i = size; i > -1; i--) tiles.push(tileIndex(map, x + i, y + size));
  for (let i = size; i > -1; i--) tiles.push(tileIndex(map, x - 1, y + i));
  return tiles;
}

export function tilePos(map: MapData, tile: number): TilePos {
  return { x: tile % map.width, y: Math.floor(tile / map.width) };
}

export function centerOf(map: MapData, { x, y, size }: Footprint): TilePos {
  return { x: wrap(x + size / 2, map.width), y: wrap(y + size / 2, map.height) };
}

/** Nur Wasser und Gebäude sperren den Weg. */
export function isWalkable(map: MapData, tile: number): boolean {
  return map.terrain[tile] !== Terrain.Water && map.buildingAt[tile] === -1;
}

export interface DoorOption extends TilePos { facing: Facing }

/**
 * Beide möglichen Türen auf den Seiten zur Kamera (größeres x oder y).
 * Zuerst die Seite, die dem Punkt `toward` näher liegt.
 */
export function doorOptions(map: MapData, { x, y, size }: Footprint, toward: TilePos): [DoorOption, DoorOption] {
  const { width, height } = map;
  const middle = Math.floor(size / 2);
  const right: DoorOption = { facing: 'right', x: wrap(x + size, width), y: wrap(y + middle, height) };
  const left: DoorOption = { facing: 'left', x: wrap(x + middle, width), y: wrap(y + size, height) };
  const towardX = wrapDelta(x + size / 2, toward.x, width);
  const towardY = wrapDelta(y + size / 2, toward.y, height);
  return towardX >= towardY ? [right, left] : [left, right];
}

/**
 * Flutet zu Fuß ab `start`, `blocked` gilt zusätzlich als gesperrt.
 * Vier Nachbarn genügen: Schräge Schritte sind nur erlaubt, wenn beide geraden Nachbarn frei sind.
 */
export function floodFrom(map: MapData, start: number, blocked: readonly number[] = []): Region {
  const { width, height } = map;
  const total = width * height;
  const tiles = new Uint8Array(total);
  const queue = new Int32Array(total);
  let tail = 0;
  for (const tile of blocked) tiles[tile] = 2;
  const visit = (tile: number): void => {
    if (tiles[tile] !== 0 || !isWalkable(map, tile)) return;
    tiles[tile] = 1;
    queue[tail] = tile;
    tail += 1;
  };
  visit(start);
  for (let head = 0; head < tail; head += 1) {
    const tile = queue[head] ?? 0;
    const x = tile % width;
    visit(x + 1 === width ? tile - x : tile + 1);
    visit(x === 0 ? tile + width - 1 : tile - 1);
    visit(tile < width ? tile + total - width : tile - width);
    visit(tile + width >= total ? x : tile + width);
  }
  for (const tile of blocked) tiles[tile] = 0;
  return { tiles, count: tail };
}

/** Bilden die begehbaren Kacheln des Rands ein einziges Stück? Dann trennt eine Bebauung der Mitte nichts ab. */
export function isUnbrokenRing(map: MapData, ring: readonly number[]): boolean {
  let pieces = 0;
  for (let i = 0; i < ring.length; i++) {
    const here = ring[i] ?? 0;
    const before = ring[(i + ring.length - 1) % ring.length] ?? 0;
    if (isWalkable(map, here) && !isWalkable(map, before)) pieces += 1;
  }
  return pieces <= 1;
}
