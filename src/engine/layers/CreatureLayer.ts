import type { Sprite } from 'pixi.js';
import type { AnimalState, CitizenState, CriminalState, GoodId, MovingEntity, NationId } from '../../core/contracts';
import { citiesOf, playerRealm } from '../../core/realm';
import { ANIMAL_CLIPS } from '../../assets/figures/animals';
import { STATURE } from '../../assets/figures/bodies';
import { lookOf } from '../../assets/figures/costume';
import { citizenFrame, restFrame, walkFrame } from '../../assets/figures/poses';
import type { CarriedGood } from '../../assets/figures/goods';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { SpritePool } from '../SpritePool';
import type { Sprite2D } from '../TextureStore';
import { forEachImage } from '../view';
import type { Sharp } from './closeup';
import { closeUp } from './closeup';
import type { Gait } from './gait';
import { drawFigure, Gaits } from './gait';
import type { Frame, Layers } from './scene';
import { creatureAlpha, entityAt } from './scene';

const MARGIN = 60;
/** Schrittzyklen je gelaufener Kachel. */
const STRIDES: Record<string, number> = { deer: 0.85, boar: 1.2, rabbit: 1.3 };
const SHADOW_SIZE: Record<string, number> = { deer: 0.86, boar: 0.84, rabbit: 0.44 };

/** So lange zuckt ein getroffenes Tier. */
const HIT_SECONDS = 0.5;
const HIT_TINT = 0xffa894;
/** Kopf beim Fressen am Beet: schnelles Kauen, ab und zu ein Blick nach oben. */
const MUNCH = [2, 3, 2, 3, 2, 3, 2, 1, 3, 2, 3, 1] as const;
/** Abstand des Mauls vom Fußpunkt in Weltpixeln. */
const MOUTH: Record<string, number> = { deer: 14, boar: 13, rabbit: 6 };
/** Bilder je Sekunde beim Arbeiten. */
const WORK_BEAT = 6.4;

/** Schnelleres Hebeln, wenn etwas zerstört wird. */
const PRY_BEAT = 9;

const plainKey = ({ nation, profession }: CitizenState): SpriteKey => `citizen/${nation}/${profession}`;
/** Bogen eines Bürgers samt seiner Spielart, die sich nie ändert. */
export function citizenKey(citizen: CitizenState): SpriteKey {
  const look = lookOf(citizen.profession, citizen.id);
  return look === 0 ? plainKey(citizen) : `citizen/${citizen.nation}/${citizen.profession}-${look}`;
}

/** Nicht alle sind gleich groß: bis zu vier Prozent mehr oder weniger. */
const sizeOf = (id: number): number => 0.96 + ((id * 37) % 9) * 0.01;

export class CreatureLayer {
  private readonly pool: SpritePool;
  private readonly shadows: SpritePool;
  private readonly gaits = new Gaits();
  /** Eigene Städte. Bürger anderer Reiche sieht man nur im Blickfeld. */
  private home: ReadonlySet<number> = new Set();
  private readonly spot = { x: 0, y: 0 };

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.objects);
    this.shadows = new SpritePool(layers.shadows);
  }

  reset(): void { this.gaits.reset(); }

  update(frame: Frame): void {
    const { state } = frame;
    this.gaits.begin();
    this.home = new Set(citiesOf(state, playerRealm(state).id).map(({ id }) => id));
    this.pool.begin();
    this.shadows.begin();
    for (const animal of state.animals) this.animal(frame, animal);
    for (const citizen of state.citizens) this.citizen(frame, citizen);
    for (const criminal of state.criminals) this.criminal(frame, criminal);
    this.pool.end();
    this.shadows.end();
  }

  private animal(frame: Frame, animal: AnimalState): void {
    const { state, store, fog, view, time } = frame;
    if (!fog.isVisible(animal.x, animal.y)) return;
    const alpha = creatureAlpha(fog.level(animal.x, animal.y));
    if (alpha < 0.02) return;
    const art = store.get(`animal/${animal.kind}`);
    if (!art) return;
    const gait = this.gaits.of(frame, animal, STRIDES[animal.kind] ?? 1);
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
      this.shadow(frame, SHADOW_SIZE[animal.kind] ?? 0.6, x, y, alpha);
      const sprite = this.figure(art, column, gait.facing, x + shake, y, alpha, hovered, closeUp(frame, `animal/${animal.kind}`, art, column, gait.facing), jump);
      if (sprite && pain > 0.25) sprite.tint = HIT_TINT;
      if (raiding) this.crumbs(frame, animal.id, MOUTH[animal.kind] ?? 10, gait.facing, x, y, alpha);
    });
  }

  /** Krümel fliegen nach vorn weg, wo ein Tier frisst oder jemand etwas zerschlägt. */
  private crumbs({ store, time }: Frame, id: number, reach: number, facing: number, x: number, y: number, alpha: number): void {
    const art = store.get('particle/crumbs');
    if (!art) return;
    const angle = (facing * Math.PI) / 4;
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
    if (!this.home.has(citizen.cityId) && !fog.isVisible(citizen.x, citizen.y)) return;
    const alpha = creatureAlpha(fog.level(citizen.x, citizen.y));
    if (alpha < 0.02) return;
    // Bis der Bogen für die Verfolgung gemalt ist, läuft er mit dem gewöhnlichen.
    const chasing = citizen.task === 'chase' && citizen.profession === 'policeman' ? store.get(`chase/${citizen.nation}`) : null;
    // Solange die eigene Spielart noch fehlt, hilft die Hauptfassung des Berufs aus.
    const art = chasing ?? store.get(citizenKey(citizen)) ?? store.peek(plainKey(citizen));
    if (!art) return;
    const { strides, shadow } = STATURE[citizen.nation];
    const gait = this.gaits.of(frame, citizen, strides);
    const size = art.own ? 1 : sizeOf(citizen.id);
    const beat = time * (state.clock.speed > 0 ? 1 : 0) + citizen.id * 0.37;
    const column = citizen.moving
      ? walkFrame(art.columns, gait.phase)
      : citizen.activity === 'work' ? citizenFrame(art.columns, 'work', beat * WORK_BEAT) : restFrame(art.columns, beat * 3);
    const position = entityAt(state, citizen, frame.alpha, this.spot);
    const hovered = frame.hover?.kind === 'citizen' && frame.hover.id === citizen.id;
    const good = goodOf(citizen);
    const load = good ? store.get(`goods/${citizen.nation}/${good}`) : null;
    forEachImage(state.map, position.x, position.y, view, MARGIN, (x, y) => {
      this.shadow(frame, shadow, x, y, alpha);
      this.figure(art, column, gait.facing, x, y, alpha, hovered, closeUp(frame, chasing ? `chase/${citizen.nation}` : citizenKey(citizen), art, column, gait.facing), 0, size);
      if (load) this.load(load, citizen.nation, gait, citizen.moving, x, y, alpha);
    });
  }

  private load(good: Sprite2D, nation: NationId, { facing, phase }: Gait, moving: boolean, x: number, y: number, alpha: number): void {
    const angle = (facing * Math.PI) / 4;
    const hop = moving ? Math.abs(Math.cos(phase * Math.PI * 2)) : 0;
    // Dem Betrachter zugewandt trägt die Figur vor der Brust, sonst sichtbar auf dem Rücken.
    const { front: chest, back, reach: arm } = STATURE[nation];
    const front = Math.cos(angle) > 0.4;
    const reach = front ? arm : -arm - 1;
    // Von der Seite gesehen steckt die Last hinter der Schulter, sonst liegt sie vor dem Körper.
    const depth = Math.abs(facing) === 2 ? y - 0.03 : y + 0.03;
    const sprite = this.pool.frame(good, 0, x + Math.sin(angle) * reach, y + Math.cos(angle) * reach * 0.5 - (front ? chest : back) - hop, 1.12, depth);
    if (sprite) sprite.alpha = alpha;
  }

  /** Schleicht geduckt, hebelt mit dem Brecheisen und flieht mit Beute und Staubfahne. */
  private criminal(frame: Frame, criminal: CriminalState): void {
    const { state, store, fog, view, time } = frame;
    if (!fog.isVisible(criminal.x, criminal.y)) return;
    const alpha = creatureAlpha(fog.level(criminal.x, criminal.y));
    if (alpha < 0.02) return;
    const art = store.get(`criminal/${criminal.nation}`);
    if (!art) return;
    const { strides, shadow } = STATURE[criminal.nation];
    const gait = this.gaits.of(frame, criminal, strides);
    const { activity, loot, moving, id } = criminal;
    const beat = time * (state.clock.speed > 0 ? 1 : 0) + id * 0.37;
    const busy = !moving && (activity === 'steal' || activity === 'vandalize');
    const column = moving
      ? walkFrame(art.columns, gait.phase)
      : busy ? citizenFrame(art.columns, 'work', beat * (activity === 'vandalize' ? PRY_BEAT : WORK_BEAT)) : restFrame(art.columns, beat * 4);
    const position = entityAt(state, criminal, frame.alpha, this.spot);
    const hovered = frame.hover?.kind === 'criminal' && frame.hover.id === id;
    const load = loot ? store.get(`goods/${criminal.nation}/${loot}`) : null;
    forEachImage(state.map, position.x, position.y, view, MARGIN, (x, y) => {
      this.shadow(frame, shadow, x, y, alpha);
      this.figure(art, column, gait.facing, x, y, alpha, hovered, closeUp(frame, `criminal/${criminal.nation}`, art, column, gait.facing));
      if (load) this.load(load, criminal.nation, gait, moving, x, y, alpha);
      if (activity === 'vandalize' && busy) this.crumbs(frame, id, 8, gait.facing, x, y - 12, alpha);
      if (activity === 'flee' && moving) this.trail(frame, criminal, x, y, alpha);
    });
  }

  /** Kleine Staubwolken hinter Rennenden. */
  private trail({ store, time }: Frame, { id, dirX, dirY }: MovingEntity, x: number, y: number, alpha: number): void {
    const length = Math.hypot(dirX, dirY) || 1;
    for (let i = 0; i < 3; i += 1) {
      const age = (time * 1.5 + id * 0.3 + i / 3) % 1;
      const back = 6 + age * 20;
      const puff = this.pool.effect(store.effect('dust'), x - ((dirX - dirY) / length) * back * 0.8, y - ((dirX + dirY) / length) * back * 0.4 - age * 4, 0.1 + age * 0.13, y - 0.05);
      puff.alpha = alpha * (1 - age) * 0.7;
    }
  }

  private figure(art: Sprite2D, column: number, facing: number, x: number, y: number, alpha: number, hovered: boolean, sharp: Sharp | null, lift = 0, size = 1): Sprite | null {
    return drawFigure(this.pool, art, column, facing, { x, y: y - lift, depth: y, alpha, hovered, size }, sharp);
  }

  private shadow({ store }: Frame, size: number, x: number, y: number, alpha: number): void {
    this.shadows.effect(store.effect('blob'), x, y, size).alpha = alpha * 0.9;
  }
}

/** Sichtbare Last. Wer in eine andere Stadt zieht, hat sein Bündel dabei. */
const goodOf = (citizen: CitizenState): CarriedGood | null =>
  citizen.carrying ? carriedGood(citizen, citizen.carrying) : citizen.task === 'move' ? 'bundle' : null;

/** Jäger tragen Wildbret statt eines Beerenkorbs. */
const carriedGood = ({ profession }: CitizenState, good: GoodId): CarriedGood =>
  profession === 'hunter' && good === 'food' ? 'meat' : good;
