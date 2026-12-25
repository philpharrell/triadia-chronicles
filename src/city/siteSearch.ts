import { Terrain } from '../core/contracts';
import type { MapData, TilePos } from '../core/contracts';
import { tileIndex } from '../core/torus';

export interface Site extends TilePos { score: number }

const MAX_CANDIDATES = 1300;
/** Bauzone, Umland und der Ring, in dem Wasser erwünscht ist. */
const BUILD_RADIUS = 8;
const VIEW_RADIUS = 13;

const Mark = { None: 0, Tree: 1, Rock: 2, Berries: 3 } as const;

function markNodes(map: MapData): Uint8Array {
  const marks = new Uint8Array(map.width * map.height);
  for (const node of map.nodes.values()) {
    const mark = node.kind === 'rock' ? Mark.Rock : node.kind === 'berries' ? Mark.Berries : Mark.Tree;
    marks[tileIndex(map, node.x, node.y)] = mark;
  }
  return marks;
}

function scoreSite(map: MapData, marks: Uint8Array, cx: number, cy: number): number {
  let near = 0;
  let nearLand = 0;
  let nearTrees = 0;
  let trees = 0;
  let water = 0;
  let rocks = 0;
  let berries = 0;
  for (let dy = -VIEW_RADIUS; dy <= VIEW_RADIUS; dy++) {
    for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
      const distance = Math.hypot(dx, dy);
      if (distance > VIEW_RADIUS) continue;
      const index = tileIndex(map, cx + dx, cy + dy);
      const isWater = map.terrain[index] === Terrain.Water;
      const mark = marks[index];
      if (distance <= BUILD_RADIUS) {
        near++;
        if (!isWater) nearLand++;
        if (mark === Mark.Tree) nearTrees++;
      } else {
        if (isWater) water++;
        if (mark === Mark.Tree) trees++;
      }
      if (mark === Mark.Rock) rocks++;
      if (mark === Mark.Berries) berries++;
    }
  }
  return (
    (nearLand / near) * 3 +
    Math.min(trees / 60, 1) * 1.2 +
    Math.min(water / 40, 1) +
    Math.min(rocks / 8, 1) * 0.8 +
    Math.min(berries / 5, 1) * 0.4 -
    (nearTrees / near) * 0.6
  );
}

/** Bauplätze auf Land, beste zuerst: viel Land im Kern, ringsum Bäume, etwas Wasser und Fels. */
export function rankSites(map: MapData, rng: () => number): Site[] {
  const marks = markNodes(map);
  const step = Math.max(1, Math.ceil(Math.sqrt((map.width * map.height) / MAX_CANDIDATES)));
  const offsetX = Math.floor(rng() * step);
  const offsetY = Math.floor(rng() * step);
  const sites: Site[] = [];
  for (let y = offsetY; y < map.height; y += step) {
    for (let x = offsetX; x < map.width; x += step) {
      const jitter = rng() * 0.25;
      if (map.terrain[tileIndex(map, x, y)] === Terrain.Water) continue;
      sites.push({ x, y, score: scoreSite(map, marks, x, y) + jitter });
    }
  }
  return sites.sort((a, b) => b.score - a.score);
}
