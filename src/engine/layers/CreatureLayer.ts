import type { Sprite } from 'pixi.js';
import type { AnimalState, CitizenState, GoodId, MovingEntity } from '../../core/contracts';
import { torusDistance } from '../../core/torus';
import { CONFIG } from '../../core/Config';
import { ANIMAL_CLIPS } from '../../assets/figures/animals';
import { citizenFrame } from '../../assets/figures/poses';
import type { CarriedGood } from '../../assets/figures/goods';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { SpritePool } from '../SpritePool';
import type { Sprite2D } from '../TextureStore';
import { forEachImage } from '../view';
import type { Frame, Layers } from './scene';
import { creatureAlpha, entityAt } from './scene';

const MARGIN = 60;
/** Schrittzyklen je gelaufener Kachel. */
const STRIDES: Record<string, number> = { citizen: 1.15, deer: 0.85, boar: 1.2, rabbit: 1.3 };
const SHADOW_SIZE: Record<string, number> = { citizen: 0.64, deer: 0.86, boar: 0.84, rabbit: 0.44 };

/** So lange zuckt ein getroffenes Tier. */
const HIT_SECONDS = 0.5;
const HIT_TINT = 0xffa894;
/** Kopf beim Fressen am Beet: schnelles Kauen, ab und zu ein Blick nach oben. */
const MUNCH = [2, 3, 2, 3, 2, 3, 2, 1, 3, 2, 3, 1] as const;
/** Abstand des Mauls vom Fußpunkt in Weltpixeln. */
const MOUTH: Record<string, number> = { deer: 14, boar: 13, rabbit: 6 };
/** Bilder je Sekunde beim Arbeiten. */
const WORK_BEAT = 6.4;

/** Laufende Phase, stabile Blickrichtung und die letzte Verletzung je Lebewesen. */
interface Gait { phase: number; facing: number; seen: number; hits: number; hurt: number }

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
    const raiding = animal.activity === 'raid' && !animal.moving;
    const head = raiding ? MUNCH[Math.floor(time * 7 + animal.id) % MUNCH.length] ?? 2 : grazing;
    const column = animal.moving ? walk.from + Math.floor(gait.phase * walk.count) % walk.count : idle.from + head;
    const position = entityAt(state, animal, frame.alpha, this.spot);
    const hovered = frame.hover?.kind === 'animal' && frame.hover.id === animal.id;
    if (animal.hits > gait.hits) gait.hurt = HIT_SECONDS;
    gait.hits = animal.hits;
    gait.hurt = Math.max(0, gait.hurt - frame.dt);
    // Getroffen: kurzer Satz nach oben, seitliches Zucken und rötlicher Schimmer.
    const pain = gait.hurt / HIT_SECONDS;
    const jump = Math.sin(pain * Math.PI) * 5;
    const shake = Math.sin(pain * 22) * 1.5 * pain;
    forEachImage(state.map, position.x, position.y, view, MARGIN, (x, y) => {
      this.shadow(frame, animal.kind, x, y, alpha);
      const sprite = this.figure(art, column, gait.facing, x + shake, y, alpha, hovered, jump);
      if (sprite && pain > 0.25) sprite.tint = HIT_TINT;
      if (raiding) this.crumbs(frame, animal, gait.facing, x, y, alpha);
    });
  }

  /** Krümel fliegen vom Maul weg, solange das Tier am Beet frisst. */
  private crumbs({ store, time }: Frame, { id, kind }: AnimalState, facing: number, x: number, y: number, alpha: number): void {
    const art = store.get('particle/crumbs');
    if (!art) return;
    const angle = (facing * Math.PI) / 4;
    const reach = MOUTH[kind] ?? 10;
    const mouthX = x + Math.sin(angle) * reach;
    const mouthY = y + Math.cos(angle) * reach * 0.5 - 2;
    for (let i = 0; i < 3; i += 1) {
      const age = (time * 1.6 + id * 0.31 + i / 3) % 1;
      const side = Math.sin(id + i * 2.1 + Math.floor(time * 1.6 + id * 0.31 + i / 3) * 1.7);
      const crumb = this.pool.frame(art, 0, mouthX + side * 9 * age, mouthY - Math.sin(age * Math.PI) * 9 + age * 3, 0.62, y + 9);
      if (crumb) crumb.alpha = alpha * Math.min(1, (1 - age) * 2.5);
    }
  }

  private citizen(frame: Frame, citizen: CitizenState): void {
    if (citizen.inside !== null) return;
    const { state, store, fog, view, time } = frame;
    const alpha = creatureAlpha(fog.level(citizen.x, citizen.y));
    if (alpha < 0.02) return;
    const art = store.get(citizenKey(citizen));
    if (!art) return;
    const gait = this.gait(frame, citizen, 'citizen');
    const beat = time * (state.clock.speed > 0 ? 1 : 0) + citizen.id * 0.37;
    const column = citizen.moving
      ? citizenFrame(art.columns, 'walk', gait.phase * 8)
      : citizen.activity === 'work' ? citizenFrame(art.columns, 'work', beat * WORK_BEAT) : citizenFrame(art.columns, 'idle', beat * 1.4);
    const position = entityAt(state, citizen, frame.alpha, this.spot);
    const hovered = frame.hover?.kind === 'citizen' && frame.hover.id === citizen.id;
    const load = citizen.carrying ? store.get(`goods/${citizen.nation}/${carriedGood(citizen, citizen.carrying)}`) : null;
    const angle = (gait.facing * Math.PI) / 4;
    const hop = citizen.moving ? Math.abs(Math.cos(gait.phase * Math.PI * 2)) : 0;
    forEachImage(state.map, position.x, position.y, view, MARGIN, (x, y) => {
      this.shadow(frame, 'citizen', x, y, alpha);
      this.figure(art, column, gait.facing, x, y, alpha, hovered);
      if (!load) return;
      // Dem Betrachter zugewandt trägt der Bürger vor der Brust, sonst sichtbar auf dem Rücken.
      const front = Math.cos(angle) > 0.4;
      const reach = front ? 6 : -7;
      // Von der Seite gesehen steckt die Last hinter der Schulter, sonst liegt sie vor dem Körper.
      const depth = Math.abs(gait.facing) === 2 ? y - 0.03 : y + 0.03;
      const goods = this.pool.frame(load, 0, x + Math.sin(angle) * reach, y + Math.cos(angle) * reach * 0.5 - (front ? 7.4 : 12) - hop, 1.12, depth);
      if (goods) goods.alpha = alpha;
    });
  }

  private figure(art: Sprite2D, column: number, facing: number, x: number, y: number, alpha: number, hovered: boolean, lift = 0): Sprite | null {
    const row = Math.min(art.rows - 1, Math.abs(facing));
    const sprite = this.pool.frame(art, row * art.columns + (column % art.columns), x, y - lift, 1, y);
    if (!sprite) return null;
    if (facing < 0) sprite.scale.x = -sprite.scale.x;
    sprite.alpha = alpha;
    if (hovered) this.pool.highlight(sprite);
    return sprite;
  }

  private shadow({ store }: Frame, kind: string, x: number, y: number, alpha: number): void {
    this.shadows.effect(store.effect('blob'), x, y, SHADOW_SIZE[kind] ?? 0.6).alpha = alpha * 0.9;
  }

  /** Schrittphase aus der wirklich gelaufenen Strecke, damit Füße nicht über den Boden gleiten. */
  private gait({ state, dt }: Frame, entity: MovingEntity, kind: string): Gait {
    let gait = this.gaits.get(entity.id);
    if (!gait) {
      gait = { phase: (entity.id * 0.618) % 1, facing: 0, seen: 0, hits: Infinity, hurt: 0 };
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

/** Jäger tragen Wildbret statt eines Beerenkorbs. */
const carriedGood = ({ profession }: CitizenState, good: GoodId): CarriedGood =>
  profession === 'hunter' && good === 'food' ? 'meat' : good;

/** Blickrichtung -4..4: 0 zum Betrachter, 2 rechts, 4 weg, negative Werte gespiegelt nach links. */
function facingOf({ dirX, dirY }: MovingEntity, previous?: number): number {
  if (dirX === 0 && dirY === 0) return previous ?? 0;
  const turn = Math.atan2(dirX - dirY, dirX + dirY) / (Math.PI / 4);
  const next = Math.round(turn);
  // Kleine Schwankungen an der Grenze zweier Richtungen sollen die Figur nicht zittern lassen.
  if (previous !== undefined && next !== previous && Math.abs(turn - previous) < 0.62) return previous;
  return next;
}
