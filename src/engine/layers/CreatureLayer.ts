import type { AnimalState, CitizenState, MovingEntity } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import { CONFIG } from '../../core/Config';
import { ANIMAL_CLIPS } from '../../assets/figures/animals';
import { CITIZEN_CLIPS } from '../../assets/figures/citizens';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { SpritePool } from '../SpritePool';
import type { Sprite2D } from '../TextureStore';
import { forEachImage } from '../view';
import type { Frame, Layers } from './scene';
import { creatureAlpha, entityAt } from './scene';

const MARGIN = 60;
/** Schrittzyklen je gelaufener Kachel. */
const STRIDES: Record<string, number> = { citizen: 1.15, deer: 0.85, boar: 1.2, rabbit: 1.3 };
const SHADOW_SIZE: Record<string, number> = { citizen: 0.56, deer: 0.86, boar: 0.84, rabbit: 0.44 };

/** Laufende Phase und stabile Blickrichtung je Lebewesen. */
interface Gait { phase: number; facing: number; seen: number }

export const citizenKey = ({ nation, profession }: CitizenState): SpriteKey => `citizen/${nation}/${profession}`;

export class CreatureLayer {
  private readonly pool: SpritePool;
  private readonly shadows: SpritePool;
  private readonly gaits = new Map<number, Gait>();
  private readonly spot = { x: 0, y: 0 };
  private tick = 0;

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.objects);
    this.shadows = new SpritePool(layers.shadows);
  }

  reset(): void { this.gaits.clear(); }

  update(frame: Frame): void {
    const { state } = frame;
    this.tick += 1;
    this.pool.begin();
    this.shadows.begin();
    for (const animal of state.animals) this.animal(frame, animal);
    for (const citizen of state.citizens) this.citizen(frame, citizen);
    this.pool.end();
    this.shadows.end();
    if (this.tick % 600 === 0) {
      for (const [id, gait] of this.gaits) if (this.tick - gait.seen > 600) this.gaits.delete(id);
    }
  }

  private animal(frame: Frame, animal: AnimalState): void {
    const { state, store, fog, view, time } = frame;
    if (!fog.isVisible(animal.x, animal.y)) return;
    const alpha = creatureAlpha(fog.level(animal.x, animal.y));
    if (alpha < 0.02) return;
    const art = store.get(`animal/${animal.kind}`);
    if (!art) return;
    const gait = this.gait(frame, animal, animal.kind);
    const { idle, walk } = ANIMAL_CLIPS;
    const slow = Math.floor(time * 0.5 + animal.id * 0.77) % 6;
    // Beim Grasen senkt sich der Kopf, zwischendurch schaut das Tier auf.
    const grazing = animal.activity === 'graze' ? [0, 1, 2, 3, 2, 1][slow] ?? 0 : 0;
    const column = animal.moving ? walk.from + Math.floor(gait.phase * walk.count) % walk.count : idle.from + grazing;
    const position = entityAt(state, animal, frame.alpha, this.spot);
    const hovered = frame.hover?.kind === 'animal' && frame.hover.id === animal.id;
    forEachImage(state.map, position.x, position.y, view, MARGIN, (x, y) => {
      this.shadow(frame, animal.kind, x, y, alpha);
      this.figure(art, column, gait.facing, x, y, alpha, hovered);
    });
  }

  private citizen(frame: Frame, citizen: CitizenState): void {
    const { state, store, fog, view, time } = frame;
    const alpha = creatureAlpha(fog.level(citizen.x, citizen.y));
    if (alpha < 0.02) return;
    const art = store.get(citizenKey(citizen));
    if (!art) return;
    const gait = this.gait(frame, citizen, 'citizen');
    const { idle, walk, work } = CITIZEN_CLIPS;
    const beat = time * (state.clock.speed > 0 ? 1 : 0) + citizen.id * 0.37;
    const column = citizen.moving
      ? walk.from + Math.floor(gait.phase * walk.count) % walk.count
      : citizen.activity === 'work'
        ? work.from + Math.floor(beat * 5) % work.count
        : idle.from + Math.floor(beat * 1.4) % idle.count;
    const position = entityAt(state, citizen, frame.alpha, this.spot);
    const hovered = frame.hover?.kind === 'citizen' && frame.hover.id === citizen.id;
    const load = citizen.carrying ? store.get(`goods/${citizen.nation}/${citizen.carrying}`) : null;
    const angle = (gait.facing * Math.PI) / 4;
    const hop = citizen.moving ? Math.abs(Math.cos(gait.phase * Math.PI * 2)) : 0;
    forEachImage(state.map, position.x, position.y, view, MARGIN, (x, y) => {
      this.shadow(frame, 'citizen', x, y, alpha);
      this.figure(art, column, gait.facing, x, y, alpha, hovered);
      if (!load) return;
      // Dem Betrachter zugewandt trägt der Bürger vor der Brust, sonst sichtbar auf dem Rücken.
      const front = Math.cos(angle) > 0.4;
      const reach = front ? 5 : -5.4;
      const goods = this.pool.frame(load, 0, x + Math.sin(angle) * reach, y + Math.cos(angle) * reach * 0.5 - (front ? 6.4 : 9.4) - hop, 0.86, y + 0.03);
      if (goods) goods.alpha = alpha;
    });
  }

  private figure(art: Sprite2D, column: number, facing: number, x: number, y: number, alpha: number, hovered: boolean): void {
    const row = Math.min(art.rows - 1, Math.abs(facing));
    const sprite = this.pool.frame(art, row * art.columns + (column % art.columns), x, y, 1, y);
    if (!sprite) return;
    if (facing < 0) sprite.scale.x = -sprite.scale.x;
    sprite.alpha = alpha;
    if (hovered) this.pool.highlight(sprite);
  }

  private shadow({ store }: Frame, kind: string, x: number, y: number, alpha: number): void {
    this.shadows.effect(store.effect('blob'), x, y, SHADOW_SIZE[kind] ?? 0.6).alpha = alpha * 0.9;
  }

  /** Schrittphase aus der wirklich gelaufenen Strecke, damit Füße nicht über den Boden gleiten. */
  private gait({ state, dt }: Frame, entity: MovingEntity, kind: string): Gait {
    let gait = this.gaits.get(entity.id);
    if (!gait) {
      gait = { phase: (entity.id * 0.618) % 1, facing: 0, seen: 0 };
      this.gaits.set(entity.id, gait);
      gait.facing = facingOf(entity);
    }
    gait.seen = this.tick;
    if (entity.moving) {
      const speed = torusDistance(state.map, { x: entity.prevX, y: entity.prevY }, entity) * CONFIG.tickRate * state.clock.speed;
      gait.phase = (gait.phase + speed * (STRIDES[kind] ?? 1) * dt) % 1;
    }
    gait.facing = facingOf(entity, gait.facing);
    return gait;
  }
}

/** Blickrichtung -4..4: 0 zum Betrachter, 2 rechts, 4 weg, negative Werte gespiegelt nach links. */
function facingOf({ dirX, dirY }: MovingEntity, previous?: number): number {
  if (dirX === 0 && dirY === 0) return previous ?? 0;
  const turn = Math.atan2(dirX - dirY, dirX + dirY) / (Math.PI / 4);
  const next = Math.round(turn);
  // Kleine Schwankungen an der Grenze zweier Richtungen sollen die Figur nicht zittern lassen.
  if (previous !== undefined && next !== previous && Math.abs(turn - previous) < 0.62) return previous;
  return next;
}
