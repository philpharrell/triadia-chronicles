import { Container } from 'pixi.js';
import type { MovingEntity, PointTarget, SimState } from '../../core/contracts';
import { wrapDelta } from '../../core/torus';
import type { FogField } from '../ground/FogField';
import type { TextureStore } from '../TextureStore';
import type { View } from '../view';

/** Reihenfolge der Weltebenen von unten nach oben. */
export interface Layers {
  world: Container;
  /** Flacher Boden von Bauplätzen, Schatten fallen darauf. */
  ground: Container;
  shadows: Container;
  markers: Container;
  /** Nach Fußpunkt sortiert. */
  objects: Container;
  effects: Container;
  /** Bauvorschau, über allem in der Welt. */
  plan: Container;
  /** Zustandssymbole. */
  overlay: Container;
}

export function createLayers(): Layers {
  const world = new Container();
  const ground = new Container();
  const shadows = new Container();
  const markers = new Container();
  const objects = new Container({ sortableChildren: true });
  const effects = new Container();
  const plan = new Container();
  const overlay = new Container();
  world.addChild(ground, shadows, markers, objects, effects, plan, overlay);
  return { world, ground, shadows, markers, objects, effects, plan, overlay };
}

/** Alles, was eine Ebene zum Zeichnen eines Bilds braucht. */
export interface Frame {
  state: SimState;
  store: TextureStore;
  fog: FogField;
  view: View;
  alpha: number;
  dt: number;
  time: number;
  /** Nebel hat sich in diesem Bild verändert. */
  fogChanged: boolean;
  /** Ziel unter dem Mauszeiger, wird leicht aufgehellt. */
  hover: PointTarget | null;
}

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const TINT_STEPS = 24;
/** Kühl gedämpfte Einfärbung im erkundeten Gebiet, passend zum Bodenshader. */
const TINTS = Array.from({ length: TINT_STEPS + 1 }, (_, i) => {
  const t = smooth(0.52, 0.94, i / TINT_STEPS);
  const channel = (dark: number): number => Math.round(dark + (255 - dark) * t);
  return (channel(118) << 16) | (channel(132) << 8) | channel(158);
});

export const fogTint = (level: number): number => TINTS[Math.round(level * TINT_STEPS)] ?? 0xffffff;
export const fogAlpha = (level: number): number => smooth(0.1, 0.46, level);
/** Lebewesen verschwinden schon, wenn das Gebiet nur noch erkundet ist. */
export const creatureAlpha = (level: number): number => smooth(0.62, 0.95, level);

/** Interpolierte Position zwischen zwei Simulationsschritten, richtig über den Kartenrand. */
export function entityAt({ map }: SimState, entity: MovingEntity, alpha: number, out: { x: number; y: number }): { x: number; y: number } {
  out.x = entity.prevX + wrapDelta(entity.prevX, entity.x, map.width) * alpha;
  out.y = entity.prevY + wrapDelta(entity.prevY, entity.y, map.height) * alpha;
  return out;
}

export { smooth };
