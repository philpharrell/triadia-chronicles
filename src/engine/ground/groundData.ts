import type { MapData } from '../../core/contracts';
import { Terrain } from '../../core/contracts';
import { wrap } from '../../core/torus';
import { createPeriodicNoise } from '../../world/periodicNoise';

/** Stützpunkte je Kachel in den Übergangskarten. */
export const SPLAT_DETAIL = 4;
export const NOISE_SIZE = 256;

export interface GroundData {
  width: number;
  height: number;
  /** Wasser, Sand, Wiese, Wald. */
  cover: Uint8Array;
  /** Fels, Farbton, Wassertiefe, frei. */
  extra: Uint8Array;
}

const byte = (value: number): number => Math.round(Math.min(1, Math.max(0, value)) * 255);

/** Rechnet harte Kacheln in weiche, unregelmäßige Anteile um, nahtlos über den Kartenrand. */
export function buildGroundData(map: MapData): GroundData {
  const { width: tilesX, height: tilesY, terrain, tint, seed } = map;
  const width = tilesX * SPLAT_DETAIL;
  const height = tilesY * SPLAT_DETAIL;
  const cover = new Uint8Array(width * height * 4);
  const extra = new Uint8Array(width * height * 4);
  const warpX = createPeriodicNoise(seed ^ 0x51f1, tilesX, tilesY, 2.4, 2);
  const warpY = createPeriodicNoise(seed ^ 0x9d2b, tilesX, tilesY, 2.4, 2);
  const weights = new Float32Array(6);
  for (let py = 0; py < height; py += 1) {
    for (let px = 0; px < width; px += 1) {
      const x = (px + 0.5) / SPLAT_DETAIL;
      const y = (py + 0.5) / SPLAT_DETAIL;
      const sx = x + (warpX(x, y) - 0.5) * 0.95;
      const sy = y + (warpY(x, y) - 0.5) * 0.95;
      const cx = Math.floor(sx);
      const cy = Math.floor(sy);
      weights.fill(0);
      let sum = 0;
      let deep = 0;
      let deepSum = 0;
      let tone = 0;
      for (let oy = -2; oy <= 2; oy += 1) {
        for (let ox = -2; ox <= 2; ox += 1) {
          const distance = Math.hypot(cx + ox + 0.5 - sx, cy + oy + 0.5 - sy);
          const wide = Math.max(0, 1 - distance / 2.5) ** 2;
          const near = Math.max(0, 1 - distance / 1.2) ** 2;
          if (wide === 0) continue;
          const i = wrap(cy + oy, tilesY) * tilesX + wrap(cx + ox, tilesX);
          const code = terrain[i] ?? Terrain.Grass;
          weights[code] = (weights[code] ?? 0) + near;
          sum += near;
          deepSum += wide;
          if (code === Terrain.Water) deep += wide;
          tone += (tint[i] ?? 128) * wide;
        }
      }
      const share = (code: number): number => byte((weights[code] ?? 0) / sum);
      const o = (py * width + px) * 4;
      cover[o] = share(Terrain.Water);
      cover[o + 1] = share(Terrain.Sand);
      cover[o + 2] = share(Terrain.Meadow);
      cover[o + 3] = share(Terrain.ForestFloor);
      extra[o] = share(Terrain.Rocky);
      extra[o + 1] = Math.round(tone / deepSum);
      extra[o + 2] = byte(deep / deepSum);
      extra[o + 3] = 255;
    }
  }
  return { width, height, cover, extra };
}

/** Vier verschiedene kachelbare Rauschmuster für Kanten, Wellen, Wolken und Nebel. */
export function buildNoise(): Uint8Array {
  const out = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  const layers = [[64, 4], [22, 3], [30, 2], [90, 5]] as const;
  layers.forEach(([feature, octaves], channel) => {
    const noise = createPeriodicNoise(channel * 7919 + 17, NOISE_SIZE, NOISE_SIZE, feature, octaves);
    for (let y = 0; y < NOISE_SIZE; y += 1) {
      for (let x = 0; x < NOISE_SIZE; x += 1) {
        // Spreizen, damit das Muster den vollen Wertebereich nutzt.
        out[(y * NOISE_SIZE + x) * 4 + channel] = byte((noise(x, y) - 0.5) * 1.5 + 0.5);
      }
    }
  });
  return out;
}
