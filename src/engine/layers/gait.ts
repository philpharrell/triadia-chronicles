import type { Sprite } from 'pixi.js';
import type { MovingEntity } from '../../core/contracts';
import { CONFIG } from '../../core/Config';
import { torusDistance } from '../../core/torus';
import type { SpritePool } from '../SpritePool';
import type { Sprite2D } from '../TextureStore';
import type { Sharp } from './closeup';
import type { Frame } from './scene';

/** Laufende Phase, stabile Blickrichtung und die letzte Verletzung je Lebewesen. */
export interface Gait { phase: number; facing: number; seen: number; hits: number; hurt: number }

const FORGET_FRAMES = 600;

/** Schrittphasen aller Lebewesen einer Ebene. */
export class Gaits {
  private readonly known = new Map<number, Gait>();
  private tick = 0;

  reset(): void { this.known.clear(); }

  /** Einmal je Bild. */
  begin(): void {
    this.tick += 1;
    if (this.tick % FORGET_FRAMES !== 0) return;
    for (const [id, gait] of this.known) if (this.tick - gait.seen > FORGET_FRAMES) this.known.delete(id);
  }

  /** Schrittphase aus der wirklich gelaufenen Strecke, damit Füße nicht über den Boden gleiten. */
  of({ state, dt }: Frame, entity: MovingEntity, strides: number): Gait {
    let gait = this.known.get(entity.id);
    if (!gait) {
      gait = { phase: (entity.id * 0.618) % 1, facing: facingOf(entity), seen: 0, hits: Infinity, hurt: 0 };
      this.known.set(entity.id, gait);
    }
    gait.seen = this.tick;
    if (entity.moving) {
      const speed = torusDistance(state.map, { x: entity.prevX, y: entity.prevY }, entity) * CONFIG.tickRate * state.clock.speed;
      gait.phase = (gait.phase + speed * strides * dt) % 1;
    }
    gait.facing = facingOf(entity, gait.facing);
    return gait;
  }
}

/** Blickrichtung -4..4: 0 zum Betrachter, 2 rechts, 4 weg, negative Werte gespiegelt nach links. */
export function facingOf({ dirX, dirY }: Pick<MovingEntity, 'dirX' | 'dirY'>, previous?: number): number {
  if (dirX === 0 && dirY === 0) return previous ?? 0;
  const turn = Math.atan2(dirX - dirY, dirX + dirY) / (Math.PI / 4);
  const next = Math.round(turn);
  // Kleine Schwankungen an der Grenze zweier Richtungen sollen die Figur nicht zittern lassen.
  if (previous !== undefined && next !== previous && Math.abs(turn - previous) < 0.62) return previous;
  return next;
}

export interface Stand { x: number; y: number; depth: number; alpha: number; hovered?: boolean; size?: number }

/** Eine Figur aus ihrem Bogen oder, wenn vorhanden, aus der scharfen Fassung. Nach links wird gespiegelt. */
export function drawFigure(pool: SpritePool, art: Sprite2D, column: number, facing: number, { x, y, depth, alpha, hovered = false, size = 1 }: Stand, sharp: Sharp | null = null): Sprite | null {
  const row = Math.min(art.rows - 1, Math.abs(facing));
  const sprite = sharp ? pool.frame(sharp.art, sharp.index, x, y, size, depth) : pool.frame(art, row * art.columns + (column % art.columns), x, y, size, depth);
  if (!sprite) return null;
  if (facing < 0) sprite.scale.x = -sprite.scale.x;
  sprite.alpha = alpha;
  if (hovered) pool.highlight(sprite);
  return sprite;
}
