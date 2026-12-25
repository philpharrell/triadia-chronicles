import { createRng } from '../core/random';

/** Rauschen in [0,1], das sich in x nach `width` und in y nach `height` exakt wiederholt. */
export type Noise2D = (x: number, y: number) => number;

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

function valueLayer(rng: () => number, width: number, height: number, cellsX: number, cellsY: number): Noise2D {
  const grid = new Float32Array(cellsX * cellsY);
  for (let i = 0; i < grid.length; i += 1) grid[i] = rng();
  const at = (cx: number, cy: number): number =>
    grid[(((cy % cellsY) + cellsY) % cellsY) * cellsX + (((cx % cellsX) + cellsX) % cellsX)] ?? 0;
  return (x, y) => {
    const u = (x / width) * cellsX;
    const v = (y / height) * cellsY;
    const cx = Math.floor(u);
    const cy = Math.floor(v);
    const fx = fade(u - cx);
    const fy = fade(v - cy);
    const top = at(cx, cy) * (1 - fx) + at(cx + 1, cy) * fx;
    const bottom = at(cx, cy + 1) * (1 - fx) + at(cx + 1, cy + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

/** Fraktales Rauschen: `featureSize` ist die Größe der gröbsten Struktur in Kacheln. */
export function createPeriodicNoise(
  seed: number, width: number, height: number, featureSize: number, octaves: number,
): Noise2D {
  const rng = createRng(seed);
  const layers: { sample: Noise2D; gain: number }[] = [];
  let total = 0;
  let gain = 1;
  let size = featureSize;
  for (let i = 0; i < octaves; i += 1) {
    const cellsX = Math.max(2, Math.round(width / size));
    const cellsY = Math.max(2, Math.round(height / size));
    layers.push({ sample: valueLayer(rng, width, height, cellsX, cellsY), gain });
    total += gain;
    gain *= 0.5;
    size /= 2;
  }
  return (x, y) => {
    let sum = 0;
    for (const layer of layers) sum += layer.sample(x, y) * layer.gain;
    return sum / total;
  };
}

/** Wert, unter dem der Anteil `fraction` aller Einträge liegt. */
export function quantile(values: ArrayLike<number>, fraction: number): number {
  const sorted = Float64Array.from(values).sort();
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(sorted.length * fraction)));
  return sorted[index] ?? 0;
}
