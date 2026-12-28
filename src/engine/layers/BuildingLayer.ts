import type { Sprite } from 'pixi.js';
import type { BuildingState, NationId } from '../../core/contracts';
import { SITE_STEPS, siteStep } from '../../assets/buildings/site';
import type { PileCount } from '../../assets/buildings/debris';
import type { PlotPart, PlotSize } from '../../assets/buildings/site';
import { pileSpot } from '../../assets/buildings/siteLayout';
import type { CropVariant } from '../../assets/buildings/crops';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { backEdge, Curtain, frontEdge } from '../Curtain';
import { SpritePool } from '../SpritePool';
import type { Sprite2D } from '../TextureStore';
import { forEachImage } from '../view';
import type { Spot } from './Atmosphere';
import { Atmosphere } from './Atmosphere';
import { bedsOf, buildingKey, cropLook, isResting, pileCount, wearKeys } from './buildingArt';
import { Collapse } from './Collapse';
import type { Frame, Layers } from './scene';
import { fogAlpha, fogTint } from './scene';

const MARGIN = 300;
/** So weit hinter der Mitte steht das Haus einer Plantage. Pflanzen und Vorbeigehende sortieren sich daran. */
const HUT_BEHIND = 28;

/** Eine Torus-Kopie eines Gebäudes. */
interface Placed extends Spot { building: BuildingState; hovered: boolean }
interface Chosen { art: Sprite2D; nation: NationId }

/** Gebäude, Baustellen und Plantagen samt Schatten und allem, was daran lebt. */
export class BuildingLayer {
  private readonly pool: SpritePool;
  private readonly shadows: SpritePool;
  private readonly ground: SpritePool;
  private readonly curtain = new Curtain();
  private readonly air: Atmosphere;
  private readonly collapse: Collapse;
  /** Volk, dessen Grafik ein Gebäude gerade zeigt. Nach einem Volkswechsel bleibt es stehen, bis die neue fertig ist. */
  private readonly shown = new Map<number, NationId>();
  /** Beet jeder Pflanze, einmal je Grafik berechnet. */
  private readonly beds = new WeakMap<Sprite2D, number[]>();

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.objects);
    this.shadows = new SpritePool(layers.shadows);
    this.ground = new SpritePool(layers.ground);
    this.air = new Atmosphere(layers, this.pool);
    this.collapse = new Collapse(layers);
  }

  /** Bei einer neuen Welt sind alle Gebäude-Ids neu vergeben. */
  reset(): void {
    this.shown.clear();
    this.collapse.reset();
  }

  update(frame: Frame): void {
    const { state: { cities, map }, view, fog, hover } = frame;
    this.pool.begin();
    this.shadows.begin();
    this.ground.begin();
    this.air.begin();
    for (const { buildings } of cities) for (const building of buildings) {
      if (building.construction >= 1) this.collapse.stands(building);
      const centerX = building.x + building.size / 2;
      const centerY = building.y + building.size / 2;
      const level = Math.max(fog.level(centerX, centerY), fog.level(building.door.x, building.door.y));
      const alpha = fogAlpha(level);
      if (alpha < 0.01) continue;
      const tint = fogTint(level);
      const hovered = hover?.kind === 'building' && hover.id === building.id;
      const busy = building.type === 'school' && building.status === 'active' && building.queue[0]?.arrived === true;
      forEachImage(map, centerX, centerY, view, MARGIN, (x, y) => {
        const placed: Placed = { building, x, y, seed: building.id, tint, alpha, nation: building.nation, busy, hovered };
        if (building.construction < 1) this.site(frame, placed);
        else if (building.type === 'plantation') this.plantation(frame, placed);
        else this.house(frame, placed);
      });
    }
    this.pool.end();
    this.shadows.end();
    this.ground.end();
    this.air.end();
    this.collapse.update(frame);
  }

  /** Erste fertige Grafik der Liste. Die erste wird angefordert, die übrigen überbrücken nur die Wartezeit. */
  private choose({ store }: Frame, building: BuildingState, keys: (nation: NationId) => readonly SpriteKey[]): Chosen | null {
    const before = this.shown.get(building.id);
    for (const nation of before === undefined || before === building.nation ? [building.nation] : [building.nation, before]) {
      for (const [i, key] of keys(nation).entries()) {
        const art = i === 0 ? store.get(key) : store.peek(key);
        if (!art) continue;
        this.shown.set(building.id, nation);
        return { art, nation };
      }
    }
    return null;
  }

  private body(art: Sprite2D, placed: Placed, depth: number): void {
    this.dress(this.pool.frame(art, 0, placed.x, placed.y, 1, depth), placed);
  }

  /** Risse, Löcher und Moos liegen als durchsichtige Auflage knapp vor dem Haus. */
  private wear({ store }: Frame, placed: Placed, nation: NationId, depth: number): void {
    const { now, soon } = wearKeys(placed.building, nation);
    if (soon) store.get(soon);
    const art = now ? store.get(now) : null;
    if (art) this.dress(this.pool.frame(art, 0, placed.x, placed.y, 1, depth + 0.004), { ...placed, hovered: false });
  }

  /** Zaun oder Leine entlang der Kanten, jeder Streifen auf der Tiefe seines eigenen Bodenpunkts. */
  private edges(art: Sprite2D, placed: Placed, depthAt: (across: number) => number): void {
    for (const { texture, left, center } of this.curtain.strips(art)) {
      const sprite = this.pool.take(texture, 0, art.anchorY, art.unit, placed.x + left, placed.y, placed.y + depthAt(center));
      this.dress(sprite, placed);
    }
  }

  private dress(sprite: Sprite | null, { tint, alpha, hovered }: Placed): void {
    if (!sprite) return;
    sprite.alpha = alpha;
    sprite.tint = tint;
    if (hovered) this.pool.highlight(sprite);
  }

  private shadow({ store }: Frame, key: SpriteKey, { x, y, alpha }: Placed): void {
    const shadow = store.shadow(key);
    if (shadow) this.shadows.effect(shadow, x, y).alpha = alpha * 0.5;
  }

  private house(frame: Frame, placed: Placed): void {
    const { building, x, y } = placed;
    const { type } = building;
    const chosen = this.choose(frame, building, (nation) =>
      isResting(building) ? [`unlit/${nation}/${type}`, buildingKey({ nation, type })] : [buildingKey({ nation, type }), `unlit/${nation}/${type}`]);
    if (!chosen) return;
    const { art, nation } = chosen;
    placed.nation = nation;
    // Der Schatten gehört zum normalen Bild, auch wenn gerade das ruhende zu sehen ist.
    frame.store.get(buildingKey({ nation, type }));
    this.shadow(frame, buildingKey({ nation, type }), placed);
    this.body(art, placed, y);
    this.wear(frame, placed, nation, y);
    for (const emitter of art.emitters) if (!isResting(building) || emitter.kind === 'banner') this.air.emit(frame, emitter, placed);
    if (placed.busy) this.air.sparks(frame, { ...placed, x }, art.top, building.size * 13);
  }

  /** Von hinten nach vorn: Boden, hintere Leine, Rohbau mit Gerüst, Baustoffe an ihrem Platz, vordere Leine. */
  private site(frame: Frame, placed: Placed): void {
    const { store } = frame;
    const { building, x, y, tint, alpha } = placed;
    const { type } = building;
    const step = siteStep(building.construction);
    const steps = (nation: NationId): SpriteKey[] => {
      const keys: SpriteKey[] = [];
      for (let i = step; i >= 0; i -= 1) keys.push(`site/${nation}/${type}-${i as typeof step}`);
      return keys;
    };
    const chosen = this.choose(frame, building, steps);
    if (!chosen) return;
    const { art, nation } = chosen;
    this.plot(frame, placed, art, nation);
    const [key] = steps(nation);
    if (key && step > 0) this.shadow(frame, key, placed);
    this.body(art, placed, y);
    // Der nächste Abschnitt soll fertig gemalt sein, bevor er gebraucht wird.
    store.get(step + 1 < SITE_STEPS ? `site/${nation}/${type}-${(step + 1) as typeof step}` : buildingKey({ nation, type }));
    for (const good of ['wood', 'stone'] as const) {
      const count = pileCount(building, good);
      const pile = count > 0 ? store.get(`pile/${good}/${count as PileCount}`) : null;
      if (!pile) continue;
      const spot = pileSpot(nation, type, good);
      const pileX = x + (spot.x - spot.y) * 32;
      const pileY = y + (spot.x + spot.y) * 16;
      const cast = store.shadow(`pile/${good}/${count as PileCount}`);
      if (cast) this.shadows.effect(cast, pileX, pileY, spot.scale).alpha = alpha * 0.5;
      const sprite = this.pool.frame(pile, 0, pileX, pileY, spot.scale, pileY);
      if (!sprite) continue;
      sprite.alpha = alpha;
      sprite.tint = tint;
    }
  }

  /** Ein eigenes Baustellenbild zeigt Boden und Leine selbst. Dazu passen nur ebenfalls eigene Teile. */
  private plot({ store }: Frame, placed: Placed, site: Sprite2D, nation: NationId): void {
    const { x, y, building } = placed;
    const size = building.size as PlotSize;
    const edge = size * 16;
    const part = (name: PlotPart): Sprite2D | null => {
      const art = store.get(`plot/${nation}/${size}-${name}`);
      return art && (art.own || !site.own) ? art : null;
    };
    const ground = part('ground');
    if (ground) {
      const sprite = this.ground.frame(ground, 0, x, y, 1, 0);
      if (sprite) {
        sprite.alpha = placed.alpha;
        sprite.tint = placed.tint;
      }
    }
    const back = part('back');
    if (back) this.edges(back, placed, backEdge(edge));
    const front = part('front');
    if (front) this.edges(front, placed, frontEdge(edge));
  }

  /** Boden mit Haus, darauf jede Pflanze einzeln nach Wachstum ihres Beets, davor der vordere Zaun. */
  private plantation(frame: Frame, placed: Placed): void {
    const { store } = frame;
    const { building, x, y, tint, alpha } = placed;
    const resting = isResting(building);
    const chosen = this.choose(frame, building, (nation) =>
      resting ? [`plantation/${nation}/unlit`, `plantation/${nation}/base`] : [`plantation/${nation}/base`, `plantation/${nation}/unlit`]);
    if (!chosen) return;
    const { art, nation } = chosen;
    placed.nation = nation;
    const key = buildingKey({ nation, type: building.type });
    store.get(key);
    this.shadow(frame, key, placed);
    // Jede Pflanze steht auf ihrer eigenen Tiefe, damit auch Bürger zwischen den Reihen richtig verdeckt werden.
    const edge = building.size * 16;
    const behind = backEdge(edge);
    this.edges(art, placed, (across) => Math.max(-HUT_BEHIND, behind(across)));
    this.wear(frame, placed, nation, y - HUT_BEHIND);
    const front = store.get(`plantation/${nation}/front`);
    if (front) this.edges(front, placed, frontEdge(edge));
    let beds = this.beds.get(art);
    if (!beds) {
      beds = bedsOf(art.crops);
      this.beds.set(art, beds);
    }
    art.crops.forEach((spot, i) => {
      const look = cropLook(building.beds[beds[i] ?? 0] ?? 0);
      if (!look) return;
      const crop = store.get(`crop/${nation}/${look.stage}-${spot.variant as CropVariant}`);
      if (!crop) return;
      const cropY = y + (spot.x + spot.y) * 16;
      const sprite = this.pool.frame(crop, 0, x + (spot.x - spot.y) * 32, cropY, spot.s * look.size, cropY);
      if (!sprite) return;
      sprite.alpha = alpha;
      sprite.tint = tint;
    });
    for (const emitter of art.emitters) if (!resting || emitter.kind === 'banner') this.air.emit(frame, emitter, placed);
  }
}
