import { Fog, Terrain, type NodeKind, type SimState } from '../core/contracts';
import type { Rgb } from './colors';

const TERRAIN_COLORS: Record<number, Rgb> = {
  [Terrain.Water]: [74, 142, 160],
  [Terrain.Sand]: [222, 200, 146],
  [Terrain.Grass]: [138, 172, 92],
  [Terrain.Meadow]: [164, 188, 100],
  [Terrain.ForestFloor]: [104, 138, 78],
  [Terrain.Rocky]: [158, 150, 134],
};
const NODE_COLORS: Record<NodeKind, Rgb> = {
  broadleaf: [70, 112, 58],
  conifer: [50, 92, 66],
  birch: [104, 140, 70],
  rock: [120, 114, 108],
  berries: [168, 72, 84],
};
const FALLBACK: Rgb = [138, 172, 92];
const TRAIL: Rgb = [196, 154, 98];
const UNKNOWN: Rgb = [38, 52, 56];
const EXPLORED_LIGHT = 0.62;
/** Trampelpfade ändern sich langsam, darum reicht ein Abgleich pro Sekunde. */
const WEAR_REFRESH_SECONDS = 1;

export interface GroundLayer {
  readonly canvas: HTMLCanvasElement;
  setState(state: SimState): void;
  /** Zeichnet nur neu, wenn sich Nebel, Knoten oder Pfade geändert haben können. */
  refresh(state: SimState, dt: number): void;
}

/** Ein Pixel je Kachel: Gelände und Rohstoffe zwischengespeichert, Pfade und Nebel darüber. */
export function createGroundLayer(): GroundLayer {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D wird für die Minimap benötigt.');
  let base = new Uint8ClampedArray(0);
  let image: ImageData | null = null;
  let nodesRevision = -1;
  let fogKey = '';
  let sinceWear = 0;

  const paint = (target: Uint8ClampedArray, index: number, [r, g, b]: Rgb, light = 1): void => {
    const p = index * 4;
    target[p] = r * light;
    target[p + 1] = g * light;
    target[p + 2] = b * light;
    target[p + 3] = 255;
  };

  const buildBase = ({ map }: SimState): void => {
    for (let i = 0; i < map.terrain.length; i += 1) {
      const light = 0.92 + ((map.tint[i] ?? 128) / 255) * 0.16;
      paint(base, i, TERRAIN_COLORS[map.terrain[i] ?? Terrain.Grass] ?? FALLBACK, light);
    }
    for (const node of map.nodes.values()) {
      paint(base, Math.floor(node.y) * map.width + Math.floor(node.x), NODE_COLORS[node.kind]);
    }
    nodesRevision = map.nodesRevision;
  };

  const compose = ({ fog, wear }: SimState): void => {
    if (!image) return;
    const out = image.data;
    for (let i = 0; i < fog.values.length; i += 1) {
      const seen = fog.enabled ? fog.values[i] : Fog.Visible;
      if (seen === Fog.Hidden) {
        paint(out, i, UNKNOWN);
        continue;
      }
      const light = seen === Fog.Visible ? 1 : EXPLORED_LIGHT;
      const trail = Math.min(1, (wear.values[i] ?? 0) * 1.3);
      const p = i * 4;
      const mix = (from: number, to: number): number => (from + (to - from) * trail) * light;
      out[p] = mix(base[p] ?? 0, TRAIL[0]);
      out[p + 1] = mix(base[p + 1] ?? 0, TRAIL[1]);
      out[p + 2] = mix(base[p + 2] ?? 0, TRAIL[2]);
      out[p + 3] = 255;
    }
    context.putImageData(image, 0, 0);
  };

  return {
    canvas,
    setState({ map }) {
      canvas.width = map.width;
      canvas.height = map.height;
      base = new Uint8ClampedArray(map.width * map.height * 4);
      image = context.createImageData(map.width, map.height);
      nodesRevision = -1;
      fogKey = '';
    },
    refresh(state, dt) {
      sinceWear += dt;
      const key = `${state.fog.enabled}:${state.fog.revision}`;
      const nodesChanged = nodesRevision !== state.map.nodesRevision;
      if (!nodesChanged && key === fogKey && sinceWear < WEAR_REFRESH_SECONDS) return;
      if (nodesChanged) buildBase(state);
      fogKey = key;
      sinceWear = 0;
      compose(state);
    },
  };
}
