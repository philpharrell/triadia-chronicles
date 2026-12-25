import type { GoodId, MapData, MapOptions, NodeKind, ResourceNode, TerrainCode } from '../core/contracts';
import { Terrain } from '../core/contracts';
import { createRng } from '../core/random';
import { wrap } from '../core/torus';
import type { Noise2D } from './periodicNoise';
import { createPeriodicNoise, quantile } from './periodicNoise';
import { carveWater } from './waterways';

const GOOD_OF: Record<NodeKind, GoodId> = {
  broadleaf: 'wood', conifer: 'wood', birch: 'wood', rock: 'stone', berries: 'food',
};
const AMOUNT_OF: Record<NodeKind, [number, number]> = {
  broadleaf: [4, 7], conifer: [5, 8], birch: [3, 5], rock: [14, 28], berries: [6, 12],
};

function sampleGrid(width: number, height: number, noise: Noise2D): Float32Array {
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) out[y * width + x] = noise(x + 0.5, y + 0.5);
  }
  return out;
}

/** Erzeugt eine nahtlose Welt. Gleicher Seed ergibt exakt dieselbe Karte. */
export function generateMap(options: MapOptions): MapData {
  const { width, height, seed } = options;
  const rng = createRng(seed);
  const size = width * height;
  const layer = (salt: number, feature: number, octaves: number): Float32Array =>
    sampleGrid(width, height, createPeriodicNoise((seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0, width, height, feature, octaves));

  const elevation = layer(1, 17, 4);
  const forest = layer(2, 13, 3);
  const clearing = layer(3, 7, 2);
  const lush = layer(4, 11, 3);
  const crags = layer(5, 9, 3);
  const species = layer(6, 15, 2);
  const tintNoise = layer(7, 12, 4);

  const { water, stream } = carveWater(width, height, elevation, rng);
  const near = (mask: Uint8Array, i: number, radius: number): boolean => {
    const x = i % width;
    const y = Math.floor(i / width);
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (mask[wrap(y + dy, height) * width + wrap(x + dx, width)]) return true;
      }
    }
    return false;
  };

  const lake = Uint8Array.from(water, (w, i) => (w && !stream[i] ? 1 : 0));
  const forestLevel = quantile(forest, 0.6);
  const clearingLevel = quantile(clearing, 0.17);
  const lushLevel = quantile(lush, 0.66);
  const cragLevel = quantile(crags, 0.935);
  const terrain = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) {
    let code: TerrainCode = Terrain.Grass;
    if (water[i]) code = Terrain.Water;
    else if (near(lake, i, 1) || (near(lake, i, 2) && (lush[i] ?? 0) > lushLevel)) code = Terrain.Sand;
    else if (near(stream, i, 1) && (clearing[i] ?? 0) > 0.56) code = Terrain.Sand;
    else if ((crags[i] ?? 0) > cragLevel) code = Terrain.Rocky;
    else if ((forest[i] ?? 0) > forestLevel && (clearing[i] ?? 0) > clearingLevel) code = Terrain.ForestFloor;
    else if ((lush[i] ?? 0) > lushLevel) code = Terrain.Meadow;
    terrain[i] = code;
  }

  const nodes = new Map<number, ResourceNode>();
  const nodeAt = new Int32Array(size).fill(-1);
  const place = (i: number, kind: NodeKind): void => {
    const [min, max] = AMOUNT_OF[kind];
    const amount = min + Math.floor(rng() * (max - min + 1));
    const id = nodes.size + 1;
    nodes.set(id, {
      id,
      kind,
      x: (i % width) + 0.5 + (rng() - 0.5) * 0.56,
      y: Math.floor(i / width) + 0.5 + (rng() - 0.5) * 0.56,
      variant: rng(),
      scale: 0.75 + rng() * 0.5,
      good: GOOD_OF[kind],
      amount,
      maxAmount: amount,
    });
    nodeAt[i] = id;
  };
  const treeKind = (i: number): NodeKind => {
    const mix = (species[i] ?? 0.5) + (rng() - 0.5) * 0.16;
    if (mix > 0.56) return 'conifer';
    return mix < 0.4 ? 'birch' : 'broadleaf';
  };
  const woods = Uint8Array.from(terrain, (code) => (code === Terrain.ForestFloor ? 1 : 0));

  for (let i = 0; i < size; i += 1) {
    const roll = rng();
    switch (terrain[i]) {
      case Terrain.ForestFloor: {
        const depth = Math.min(1, ((forest[i] ?? 0) - forestLevel) * 9);
        if (roll < 0.5 + depth * 0.3) place(i, treeKind(i));
        break;
      }
      case Terrain.Rocky:
        if (roll < 0.42) place(i, 'rock');
        break;
      case Terrain.Grass:
      case Terrain.Meadow:
        if (near(woods, i, 1) && roll < 0.13) place(i, 'berries');
        else if (roll > 0.972) place(i, treeKind(i));
        else if (roll > 0.967) place(i, 'rock');
        break;
      default:
        break;
    }
  }

  const low = quantile(tintNoise, 0.01);
  const span = Math.max(1e-6, quantile(tintNoise, 0.99) - low);
  const tint = Uint8Array.from(tintNoise, (v) => Math.round(Math.min(1, Math.max(0, (v - low) / span)) * 255));
  return { width, height, seed, terrain, tint, nodes, nodeAt, nodesRevision: 0, buildingAt: new Int32Array(size).fill(-1) };
}
