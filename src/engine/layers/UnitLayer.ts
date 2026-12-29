import type { SimState, UnitState } from '../../core/contracts';
import { atWar, playerRealm } from '../../core/realm';
import { NATIONS } from '../../data/nations';
import { BAR_WIDTH } from '../../assets/effectsWar';
import { rgb } from '../../assets/kit/color';
import { citizenFrame, restFrame, walkFrame } from '../../assets/figures/poses';
import { unitSize } from '../../assets/figures/unitSizes';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { SpritePool } from '../SpritePool';
import type { StrikeBook } from '../strikeBook';
import type { UnitPlace } from '../unitPlace';
import { newPlace, placeOf } from '../unitPlace';
import { forEachImage } from '../view';
import { closeUp } from './closeup';
import { drawFigure, Gaits } from './gait';
import type { Frame, Layers } from './scene';
import { creatureAlpha } from './scene';

const MARGIN = 120;
const FADE_SECONDS = 1.3;
/** Ablauf eines Schlags ab dem Moment, in dem er losgeht: bis zu welcher Sekunde welches Arbeitsbild gilt. */
const BLOW: readonly (readonly [number, number])[] = [[0.16, 4], [0.42, 5], [0.8, 0], [1.02, 1], [1.26, 2], [1.6, 3]];
/** Flügelbilder je Sekunde. */
const FLAP = 11;
const STAR_TINT = { bronze: 0xd98a4e, silver: 0xdfe6f0, gold: 0xffcf3f } as const;
const FULL = 0x86cf4e;
const HALF = 0xf2b83a;
const LOW = 0xe8603a;

export const unitKey = ({ nation, unitId }: Pick<UnitState, 'nation' | 'unitId'>): SpriteKey => `unit/${nation}/${unitId}`;

interface Memory extends UnitPlace { unitId: string; nation: UnitState['nation']; facing: number; tick: number }
interface Fallen extends Memory { age: number }
/** Farbe und Verhältnis eines Reichs aus Sicht des Spielers. */
interface Side { tint: number; own: boolean; foe: boolean }

const STRANGER: Side = { tint: 0xffffff, own: false, foe: false };

/** Soldaten, Kreaturen und Maschinen samt Bodenmarke, Lebensbalken und Stern. */
export class UnitLayer {
  /** Ausgewählte zeigen ihren Lebensbalken immer. */
  selected: ReadonlySet<number> = new Set();
  private readonly pool: SpritePool;
  private readonly shadows: SpritePool;
  private readonly marks: SpritePool;
  private readonly above: SpritePool;
  private readonly gaits = new Gaits();
  /** Zuletzt gesehener Stand, damit Verschwundene noch verblassen können. */
  private readonly memory = new Map<number, Memory>();
  private fallen: Fallen[] = [];
  private tick = 0;

  constructor(layers: Layers, private readonly book: StrikeBook) {
    this.pool = new SpritePool(layers.objects);
    this.shadows = new SpritePool(layers.shadows);
    this.marks = new SpritePool(layers.markers);
    this.above = new SpritePool(layers.effects);
  }

  reset(): void {
    this.gaits.reset();
    this.memory.clear();
    this.fallen = [];
    this.selected = new Set();
  }

  update(frame: Frame): void {
    const { state } = frame;
    this.tick += 1;
    this.gaits.begin();
    const pools = [this.pool, this.shadows, this.marks, this.above];
    for (const pool of pools) pool.begin();
    const sides = sidesOf(state);
    for (const unit of state.units) this.unit(frame, unit, sides.get(unit.realmId) ?? STRANGER);
    this.farewell(frame);
    for (const pool of pools) pool.end();
  }

  private unit(frame: Frame, unit: UnitState, side: Side): void {
    const { state, store, fog, view, hover, time } = frame;
    if (!fog.isVisible(unit.x, unit.y)) {
      this.memory.delete(unit.id);
      return;
    }
    const { shadow, ring, strides, top, lift } = unitSize(unit.unitId, unit.nation);
    const gait = this.gaits.of(frame, unit, strides);
    const place = placeOf(state, unit, frame.alpha, this.memory.get(unit.id) ?? newPlace());
    this.memory.set(unit.id, Object.assign(place, { unitId: unit.unitId, nation: unit.nation, facing: gait.facing, tick: this.tick }));
    const alpha = creatureAlpha(fog.level(unit.x, unit.y));
    if (alpha < 0.02) return;
    const art = store.get(unitKey(unit));
    const hovered = hover?.kind === 'unit' && hover.id === unit.id;
    const column = art ? this.column(frame, unit, gait.phase, art.columns, lift > 0) : 0;
    const bob = lift > 0 ? Math.sin(time * 2.2 + unit.id) * 2.4 : 0;
    const bar = hovered || unit.hp < unit.maxHp - 0.5 || this.selected.has(unit.id);
    forEachImage(state.map, place.x, place.y, view, MARGIN, (x, y) => {
      const footX = x + place.dx;
      const footY = y + place.dy + bob;
      if (unit.inside === null) {
        this.shadows.effect(store.effect('blob'), x, y, shadow).alpha = alpha * (lift > 0 ? 0.6 : 0.9);
        if (side.foe) this.marks.effect(store.effect('mark/foe'), x, y, ring * 0.92).alpha = alpha;
        const mark = this.marks.effect(store.effect(side.own ? 'mark/own' : 'mark/foreign'), x, y, ring * 0.92);
        mark.tint = side.tint;
        mark.alpha = alpha * 0.94;
      }
      if (art) drawFigure(this.pool, art, column, gait.facing, { x: footX, y: footY, depth: y + place.over, alpha, hovered }, closeUp(frame, unitKey(unit), art, column, gait.facing));
      this.badge(frame, unit, footX, footY - top - 5, alpha, bar);
    });
  }

  private column({ state, time }: Frame, { id, moving, activity }: UnitState, phase: number, columns: number, flies: boolean): number {
    const beat = time * (state.clock.speed > 0 ? 1 : 0) + id * 0.37;
    const since = this.book.since(id);
    const busy = activity === 'fight' || activity === 'heal';
    if (busy && !moving && since !== null) {
      const step = BLOW.find(([until]) => since < until);
      if (step) return citizenFrame(columns, 'work', step[1]);
    }
    if (flies) return citizenFrame(columns, 'walk', beat * FLAP);
    if (moving) return walkFrame(columns, phase);
    return busy ? citizenFrame(columns, 'work', 0) : restFrame(columns, beat * 3);
  }

  /** Lebensbalken und Stern. Der Stern bleibt auch ohne Balken stehen. */
  private badge({ store, view }: Frame, { hp, maxHp, star }: UnitState, x: number, y: number, alpha: number, bar: boolean): void {
    const size = Math.max(1, 0.8 / view.zoom);
    if (bar) {
      const share = Math.min(1, Math.max(0.03, hp / maxHp));
      this.above.effect(store.effect('bar'), x, y, size).alpha = alpha;
      const fill = this.above.effect(store.effect('barFill'), x - (BAR_WIDTH / 2) * size, y, size);
      fill.scale.x *= share;
      fill.tint = share > 0.6 ? FULL : share > 0.3 ? HALF : LOW;
      fill.alpha = alpha;
    }
    if (star === 'none') return;
    const badge = this.above.effect(store.effect('rank'), bar ? x - (BAR_WIDTH / 2 + 5) * size : x, y, size * 0.86);
    badge.tint = STAR_TINT[star];
    badge.alpha = alpha;
  }

  /** Wer verschwindet, wird langsam durchsichtig, dazu steigt ein wenig Staub mit Lichtpunkten auf. */
  private farewell({ state, store, fog, view, dt }: Frame): void {
    for (const [id, known] of this.memory) {
      if (known.tick === this.tick) continue;
      this.memory.delete(id);
      this.fallen.push({ ...known, age: 0 });
    }
    for (const fallen of this.fallen) {
      fallen.age += dt / FADE_SECONDS;
      const { age, x: tileX, y: tileY, dx, dy, over, facing } = fallen;
      if (age >= 1 || !fog.isVisible(tileX, tileY)) continue;
      const art = store.peek(unitKey(fallen));
      forEachImage(state.map, tileX, tileY, view, MARGIN, (x, y) => {
        const footX = x + dx;
        const footY = y + dy;
        if (art) drawFigure(this.pool, art, restFrame(art.columns, 0), facing, { x: footX, y: footY + age * 3, depth: y + over, alpha: (1 - age) ** 1.4 });
        for (let i = 0; i < 4; i += 1) {
          const angle = i * 1.7 + 0.4;
          const cloud = this.above.effect(store.effect('puff'), footX + Math.cos(angle) * (6 + age * 13), footY - 5 - age * 11 + Math.sin(angle) * 5, 0.42 + age * 0.4);
          cloud.alpha = Math.min(1, age * 7) * (1 - age) * 0.85;
          const light = this.above.effect(store.effect('twinkle'), footX + Math.sin(angle * 2) * 11, footY - 12 - age * (18 + i * 6), 0.42 * (1 - age));
          light.tint = 0xffe2a0;
          light.alpha = Math.min(1, age * 5) * (1 - age);
        }
      });
    }
    this.fallen = this.fallen.filter(({ age }) => age < 1);
  }
}

function sidesOf(state: SimState): Map<number, Side> {
  const player = playerRealm(state).id;
  return new Map(state.realms.map(({ id, nation }): [number, Side] => {
    const [r, g, b] = rgb(NATIONS[nation].colors.primary);
    return [id, { tint: (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b), own: id === player, foe: atWar(state, player, id) }];
  }));
}
