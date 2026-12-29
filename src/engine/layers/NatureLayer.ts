import type { MapData, NodeKind } from '../../core/contracts';
import { Terrain } from '../../core/contracts';
import { wrap } from '../../core/torus';
import type { DecorKind } from '../../assets/nature/decor';
import { NODE_VARIANTS } from '../../assets/nature/nodes';
import type { NodeVariant, SpriteKey } from '../../assets/spriteRegistry';
import { SpritePool } from '../SpritePool';
import type { View } from '../view';
import type { Frame, Layers } from './scene';
import { fogAlpha, fogTint } from './scene';

/** Zusätzlicher Rand, damit die Auswahl nicht bei jeder Bewegung neu entsteht. */
const MARGIN = 180;
const DECOR_ZOOM = 0.72;
const SWAY_ZOOM = 0.58;
/** Regelmäßige Auffrischung, falls die Simulation Rohstoffe entfernt oder Pfade entstehen. */
const REFRESH_SECONDS = 0.6;
/** Gefällte oder gewachsene Bäume erscheinen spätestens nach dieser Zeit. */
const CHANGE_SECONDS = 0.12;
/** Windwellen je Kartenbreite und Kartenhöhe. */
const WAVES_X = 8;
const WAVES_Y = 2;

const SWAY: Record<NodeKind, number> = { broadleaf: 0.021, conifer: 0.015, birch: 0.032, rock: 0, berries: 0.012 };
const DECOR: Record<number, { chance: number; kinds: readonly DecorKind[] }> = {
  [Terrain.Grass]: { chance: 0.2, kinds: ['tuft', 'tuft', 'tallGrass', 'daisies', 'shrub', 'pebbles'] },
  [Terrain.Meadow]: { chance: 0.52, kinds: ['daisies', 'poppies', 'bluebells', 'tallGrass', 'daisies', 'tuft'] },
  [Terrain.ForestFloor]: { chance: 0.42, kinds: ['fern', 'fern', 'mushrooms', 'stump', 'tuft', 'shrub'] },
  [Terrain.Sand]: { chance: 0.12, kinds: ['pebbles', 'tallGrass'] },
  [Terrain.Rocky]: { chance: 0.34, kinds: ['pebbles', 'tuft', 'pebbles'] },
};

export const nodeKey = (kind: NodeKind, variant: number): SpriteKey =>
  `node/${kind}/${Math.min(NODE_VARIANTS - 1, Math.floor(variant * NODE_VARIANTS)) as NodeVariant}`;

const hash = (i: number, salt: number): number => {
  let h = Math.imul(i ^ (salt * 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function waterPlant(map: MapData, i: number): DecorKind | null {
  const x = i % map.width;
  const y = Math.floor(i / map.width);
  const land = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx = 0, dy = 0]) =>
    map.terrain[wrap(y + dy, map.height) * map.width + wrap(x + dx, map.width)] !== Terrain.Water);
  if (land) return hash(i, 7) < 0.3 ? 'reeds' : null;
  return hash(i, 7) < 0.09 ? 'lily' : null;
}

interface Placed { tile: number; sway: number; phase: number; shadow: number }

/** Bäume, Felsen, Büsche und Bodenschmuck. */
export class NatureLayer {
  private readonly pool: SpritePool;
  private readonly shadows: SpritePool;
  private readonly glow: SpritePool;
  private readonly placed: Placed[] = [];
  private readonly covered: View = { left: 0, top: 0, right: 0, bottom: 0, zoom: 0, density: 1 };
  private detailed = false;
  private incomplete = true;
  private age = 0;
  private revision = -1;

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.objects);
    this.glow = new SpritePool(layers.objects);
    this.shadows = new SpritePool(layers.shadows);
  }

  /** Erzwingt den Neuaufbau, etwa in einer neuen Welt. */
  invalidate(): void { this.incomplete = true; }

  update(frame: Frame): void {
    const { view, dt, time } = frame;
    this.age += dt;
    const { covered } = this;
    const outside = view.left < covered.left || view.right > covered.right || view.top < covered.top || view.bottom > covered.bottom;
    const detailed = view.zoom >= DECOR_ZOOM;
    const changed = frame.state.map.nodesRevision !== this.revision && this.age > CHANGE_SECONDS;
    const wasteful = view.right - view.left < (covered.right - covered.left - MARGIN * 2) * 0.6;
    if (outside || wasteful || detailed !== this.detailed || this.age > REFRESH_SECONDS || changed || this.incomplete) {
      this.detailed = detailed;
      this.rebuild(frame);
      this.applyFog(frame);
    } else if (frame.fogChanged) this.applyFog(frame);
    if (view.zoom >= SWAY_ZOOM) this.sway(time);
    this.highlight(frame);
  }

  private highlight({ hover, state: { map } }: Frame): void {
    this.glow.begin();
    const node = hover?.kind === 'node' ? map.nodes.get(hover.id) : undefined;
    if (node) {
      const tile = Math.floor(node.y) * map.width + Math.floor(node.x);
      this.placed.forEach((entry, i) => {
        const sprite = entry.tile === tile ? this.pool.at(i) : undefined;
        if (sprite?.visible) this.glow.highlight(sprite);
      });
    }
    this.glow.end();
  }

  private rebuild(frame: Frame): void {
    const { view, state: { map, wear, rubble } } = frame;
    const littered = new Set(rubble.map(({ x, y }) => y * map.width + x));
    this.age = 0;
    this.revision = map.nodesRevision;
    this.incomplete = false;
    this.covered.left = view.left - MARGIN;
    this.covered.right = view.right + MARGIN;
    this.covered.top = view.top - MARGIN;
    this.covered.bottom = view.bottom + MARGIN;
    this.pool.begin();
    this.shadows.begin();
    this.placed.length = 0;
    // Rautenraster zeilenweise von hinten nach vorn: sum = x + y, difference = x - y.
    const firstSum = Math.floor(this.covered.top / 16) - 1;
    const lastSum = Math.ceil((this.covered.bottom + 130) / 16);
    const firstDifference = Math.floor((this.covered.left - 70) / 32);
    const lastDifference = Math.ceil((this.covered.right + 40) / 32);
    for (let sum = firstSum; sum <= lastSum; sum += 1) {
      const parity = (firstDifference + sum) & 1;
      for (let difference = firstDifference + parity; difference <= lastDifference; difference += 2) {
        const x = (sum + difference) / 2;
        const y = (sum - difference) / 2;
        const tileX = wrap(x, map.width);
        const tileY = wrap(y, map.height);
        const tile = tileY * map.width + tileX;
        const node = map.nodes.get(map.nodeAt[tile] ?? -1);
        if (node) {
          this.place(frame, nodeKey(node.kind, node.variant), tile, x + node.x - tileX, y + node.y - tileY, node.scale, SWAY[node.kind]);
        } else if (this.detailed && map.buildingAt[tile] === -1 && !littered.has(tile) && (wear.values[tile] ?? 0) < 0.1) {
          const kind = decorAt(map, tile);
          if (!kind) continue;
          const ox = 0.2 + hash(tile, 3) * 0.6;
          const oy = 0.2 + hash(tile, 4) * 0.6;
          this.place(frame, `decor/${kind}`, tile, x + ox, y + oy, 0.8 + hash(tile, 5) * 0.45, kind === 'pebbles' || kind === 'stump' || kind === 'lily' ? 0 : 0.05);
        }
      }
    }
    this.pool.end();
    this.shadows.end();
  }

  private place({ store, state: { map } }: Frame, key: SpriteKey, tile: number, tileX: number, tileY: number, scale: number, sway: number): void {
    const art = store.get(key);
    if (!art) {
      this.incomplete = true;
      return;
    }
    const x = (tileX - tileY) * 32;
    const y = (tileX + tileY) * 16;
    const sprite = this.pool.frame(art, 0, x, y, scale, y);
    if (!sprite) return;
    let shadowIndex = -1;
    const shadow = store.shadow(key);
    if (shadow) {
      shadowIndex = this.shadows.active;
      this.shadows.effect(shadow, x, y, scale);
    }
    // Ganze, gerade Wellenzahlen je Karte: So schwingt derselbe Baum an jeder Torusnaht unverändert weiter.
    const phase = Math.PI * 2 * ((WAVES_X * tileX) / map.width - (WAVES_Y * tileY) / map.height);
    this.placed.push({ tile, sway, phase, shadow: shadowIndex });
  }

  private applyFog({ fog, state: { map } }: Frame): void {
    this.placed.forEach(({ tile, shadow }, i) => {
      const sprite = this.pool.at(i);
      if (!sprite) return;
      const level = fog.level(tile % map.width, Math.floor(tile / map.width));
      const alpha = fogAlpha(level);
      sprite.visible = alpha > 0.01;
      sprite.alpha = alpha;
      sprite.tint = fogTint(level);
      const cast = shadow >= 0 ? this.shadows.at(shadow) : undefined;
      if (!cast) return;
      cast.visible = sprite.visible;
      cast.alpha = alpha * 0.44;
    });
  }

  /** Böen laufen als Welle über das Land, jeder Baum schwingt zusätzlich für sich. */
  private sway(time: number): void {
    for (let i = 0; i < this.placed.length; i += 1) {
      const entry = this.placed[i];
      const sprite = this.pool.at(i);
      if (!entry || entry.sway === 0 || !sprite?.visible) continue;
      const gust = 0.55 + 0.45 * Math.sin(time * 0.5 - entry.phase * 0.5);
      sprite.skew.x = entry.sway * (Math.sin(time * 1.5 - entry.phase) * gust + 0.3 * Math.sin(time * 3.1 + entry.phase * 5));
    }
  }
}

function decorAt(map: MapData, tile: number): DecorKind | null {
  const terrain = map.terrain[tile] ?? Terrain.Grass;
  if (terrain === Terrain.Water) return waterPlant(map, tile);
  const rule = DECOR[terrain];
  if (!rule || hash(tile, 1) > rule.chance) return null;
  return rule.kinds[Math.floor(hash(tile, 2) * rule.kinds.length)] ?? null;
}
