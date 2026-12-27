/** Rohstoffe der Karte: Abbau, nachwachsende Bäume und Beeren, die sich wieder füllen. */
import type { MapData, NodeKind, ResourceNode, SimContext, SimSystem, TilePos } from '../core/contracts';
import { Terrain } from '../core/contracts';
import { tileIndex, torusDistance } from '../core/torus';

/** Bis ein junger Baum ausgewachsen ist. */
export const TREE_GROW_SECONDS = 240;
/** Größenstufen eines wachsenden Baums, jede ändert das Bild. */
export const TREE_STAGES = 6;
export const SAPLING_SCALE = 0.3;
/** Höchstens so oft sprießt ein neuer Baum, solange Bäume fehlen. */
export const SAPLING_SECONDS = 40;
/**
 * So oft trägt einer der Sträucher rund ums Dorf neue Beeren. Das Tempo gilt für alle zusammen, damit jede Karte
 * gleich viel hergibt, egal wie viele Sträucher dort stehen.
 */
export const BERRY_SECONDS = 20;
/** Beeren je Mal, genau eine Traglast. */
export const BERRY_BATCH = 2;
/** So weit vom Rathaus pflücken Träger, mindestens aber an den nächsten Sträuchern. */
export const FORAGE_RADIUS = 30;
export const FORAGE_MIN_BUSHES = 8;
/** So viele Sträucher am Dorf tragen zum Start schon. */
export const RIPE_BUSHES_AT_START = 2;
/** Nachwachsen wird gesammelt gerechnet, damit sich das Bild selten ändert. */
export const REGROW_INTERVAL = 5;

const SAPLING_ATTEMPTS = 16;
/** Unter so vielen zufälligen Sträuchern trägt der nächste, deshalb liegen die meisten Beeren nah am Dorf. */
const BUSH_CHOICES = 3;
const MAX_TRAIL = 0.1;
const TREE_KINDS: readonly NodeKind[] = ['broadleaf', 'conifer', 'birch'];

interface Sapling { readonly node: ResourceNode; readonly fullScale: number; age: number; stage: number }

export const isTree = (node: ResourceNode): boolean => node.good === 'wood';

/** Größe und Vorrat eines Baums auf einer Wachstumsstufe. */
export function treeAtStage(fullScale: number, maxAmount: number, stage: number): { scale: number; amount: number } {
  const share = Math.min(1, stage / TREE_STAGES);
  return {
    scale: SAPLING_SCALE + (fullScale - SAPLING_SCALE) * share,
    amount: Math.max(1, Math.round(maxAmount * share)),
  };
}

export class NodeSystem implements SimSystem {
  private readonly saplings = new Map<number, Sapling>();
  /** Sträucher rund ums Dorf, der nächste zuerst. Weiter entfernte rührt niemand an. */
  readonly foraged: readonly ResourceNode[];
  private readonly treeGoal: number;
  private treeCount: number;
  private nextNodeId: number;
  private sinceRegrow = 0;
  private sinceSapling = 0;
  private sinceBerries = 0;

  constructor(
    private readonly context: SimContext,
    private readonly isTileTaken: (tile: number) => boolean,
    isReachable: (pos: TilePos) => boolean,
  ) {
    let trees = 0;
    let highest = 0;
    for (const node of this.map.nodes.values()) {
      if (isTree(node)) trees += 1;
      highest = Math.max(highest, node.id);
    }
    this.treeGoal = trees;
    this.treeCount = trees;
    this.nextNodeId = highest + 1;
    this.foraged = this.bushesAround(isReachable);
    this.foraged.forEach((bush, i) => { bush.amount = i < RIPE_BUSHES_AT_START ? BERRY_BATCH : 0; });
  }

  has(node: ResourceNode): boolean { return this.map.nodes.get(node.id) === node; }

  isYoung(node: ResourceNode): boolean { return this.saplings.has(node.id); }

  /** Baut ab. Leere Bäume und Felsen verschwinden, Sträucher füllen sich wieder. */
  take(node: ResourceNode, amount: number): number {
    if (!this.has(node)) return 0;
    const taken = Math.max(0, Math.min(amount, Math.floor(node.amount)));
    node.amount -= taken;
    if (node.kind === 'berries') {
      if (taken > 0 && node.amount < 1) this.map.nodesRevision += 1;
    } else if (node.amount < 1) {
      this.remove(node);
    }
    return taken;
  }

  tick(dt: number): void {
    this.sinceRegrow += dt;
    if (this.sinceRegrow < REGROW_INTERVAL) return;
    const elapsed = this.sinceRegrow;
    this.sinceRegrow = 0;
    const bushesChanged = this.ripenBerries(elapsed);
    const treesChanged = this.growTrees(elapsed);
    const sprouted = this.sprout(elapsed);
    if (bushesChanged || treesChanged || sprouted) this.map.nodesRevision += 1;
  }

  private get map(): MapData { return this.context.state.map; }

  private remove(node: ResourceNode): void {
    const tile = tileIndex(this.map, node.x, node.y);
    this.map.nodes.delete(node.id);
    if (this.map.nodeAt[tile] === node.id) this.map.nodeAt[tile] = -1;
    this.map.nodesRevision += 1;
    this.saplings.delete(node.id);
    if (isTree(node)) this.treeCount -= 1;
  }

  private bushesAround(isReachable: (pos: TilePos) => boolean): ResourceNode[] {
    const { map, settlement: { center } } = this.context.state;
    const bushes = [...map.nodes.values()]
      .filter((node) => node.kind === 'berries' && isReachable(node))
      .map((node) => ({ node, distance: torusDistance(map, node, center) }))
      .sort((a, b) => a.distance - b.distance);
    return bushes.filter(({ distance }, i) => distance <= FORAGE_RADIUS || i < FORAGE_MIN_BUSHES).map(({ node }) => node);
  }

  /** Liefert true, wenn ein leerer Strauch wieder trägt. */
  private ripenBerries(elapsed: number): boolean {
    this.sinceBerries += elapsed;
    let visible = false;
    while (this.sinceBerries >= BERRY_SECONDS) {
      this.sinceBerries -= BERRY_SECONDS;
      const open = this.foraged.filter(({ amount, maxAmount }) => amount + BERRY_BATCH <= maxAmount);
      let index = open.length;
      for (let i = 0; i < BUSH_CHOICES; i += 1) index = Math.min(index, Math.floor(this.context.rng() * open.length));
      const bush = open[index];
      if (!bush) continue;
      if (bush.amount < 1) visible = true;
      bush.amount += BERRY_BATCH;
    }
    return visible;
  }

  private growTrees(elapsed: number): boolean {
    let visible = false;
    for (const sapling of this.saplings.values()) {
      const { node, fullScale } = sapling;
      if (!this.has(node)) {
        this.saplings.delete(node.id);
        continue;
      }
      sapling.age += elapsed;
      const stage = Math.min(TREE_STAGES, Math.floor((sapling.age / TREE_GROW_SECONDS) * TREE_STAGES));
      if (stage === sapling.stage) continue;
      const before = treeAtStage(fullScale, node.maxAmount, sapling.stage);
      const after = treeAtStage(fullScale, node.maxAmount, stage);
      node.scale = after.scale;
      node.amount = Math.min(node.maxAmount, node.amount + after.amount - before.amount);
      sapling.stage = stage;
      visible = true;
      if (stage === TREE_STAGES) this.saplings.delete(node.id);
    }
    return visible;
  }

  private sprout(elapsed: number): boolean {
    this.sinceSapling += elapsed;
    if (this.sinceSapling < SAPLING_SECONDS || this.treeCount >= this.treeGoal) return false;
    const { rng } = this.context;
    for (let attempt = 0; attempt < SAPLING_ATTEMPTS; attempt += 1) {
      const tile = Math.floor(rng() * this.map.terrain.length);
      if (!this.canSprout(tile)) continue;
      this.sinceSapling = 0;
      this.plant(tile);
      return true;
    }
    return false;
  }

  /** Nur auf Waldboden, nicht auf Wegen, Schutt oder direkt an Gebäuden. */
  private canSprout(tile: number): boolean {
    const { map, wear, rubble } = this.context.state;
    if (map.terrain[tile] !== Terrain.ForestFloor || map.nodeAt[tile] !== -1) return false;
    if ((wear.values[tile] ?? 0) > MAX_TRAIL || this.isTileTaken(tile)) return false;
    const x = tile % map.width;
    const y = Math.floor(tile / map.width);
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) if (map.buildingAt[tileIndex(map, x + dx, y + dy)] !== -1) return false;
    }
    return !rubble.some((entry) => tileIndex(map, entry.x, entry.y) === tile);
  }

  private plant(tile: number): void {
    const { rng } = this.context;
    const { map } = this;
    const maxAmount = 4 + Math.floor(rng() * 4);
    const { scale, amount } = treeAtStage(1, maxAmount, 0);
    const node: ResourceNode = {
      id: this.nextNodeId,
      kind: TREE_KINDS[Math.floor(rng() * TREE_KINDS.length)] ?? 'broadleaf',
      x: (tile % map.width) + 0.5 + (rng() - 0.5) * 0.5,
      y: Math.floor(tile / map.width) + 0.5 + (rng() - 0.5) * 0.5,
      variant: rng(),
      scale,
      good: 'wood',
      amount,
      maxAmount,
    };
    this.nextNodeId += 1;
    this.treeCount += 1;
    map.nodes.set(node.id, node);
    map.nodeAt[tile] = node.id;
    this.saplings.set(node.id, { node, fullScale: 0.8 + rng() * 0.45, age: 0, stage: 0 });
  }
}
