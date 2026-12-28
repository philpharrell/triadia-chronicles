import type { CitizenState, PointTarget, Selection } from '../../core/contracts';
import { buildingById } from '../../core/realm';
import { STATURE } from '../../assets/figures/bodies';
import { selectedCitizens } from '../../core/selection';
import { SpritePool } from '../SpritePool';
import { forEachImage } from '../view';
import { topOf } from './buildingArt';
import { nodeKey } from './NatureLayer';
import type { Frame, Layers } from './scene';
import { entityAt } from './scene';
import { rubbleKey } from './RubbleLayer';
import { statusOf } from './StatusLayer';

interface Marked { x: number; y: number; marker: 'ring' | 'footRing' | 'diamond'; size: number; top: number }

/** Pulsierende Markierung am Boden, ein Pfeil über einer Einzelauswahl und die Ziele laufender Befehle. */
export class SelectionLayer {
  selection: Selection | null = null;
  private readonly ground: SpritePool;
  private readonly above: SpritePool;
  private readonly spot = { x: 0, y: 0 };

  constructor(layers: Layers) {
    this.ground = new SpritePool(layers.markers);
    this.above = new SpritePool(layers.effects);
  }

  update(frame: Frame): void {
    this.ground.begin();
    this.above.begin();
    const { selection } = this;
    const chosen = selectedCitizens(selection);
    if (chosen.length > 0) this.citizens(frame, chosen);
    else if (selection && selection.kind !== 'citizens') {
      const marked = this.locate(frame, selection);
      if (marked) this.draw(frame, marked);
    }
    this.ground.end();
    this.above.end();
  }

  private citizens(frame: Frame, ids: readonly number[]): void {
    for (const citizen of frame.state.citizens) {
      if (!ids.includes(citizen.id) || citizen.inside !== null) continue;
      this.goal(frame, citizen);
      const { x, y } = entityAt(frame.state, citizen, frame.alpha, this.spot);
      this.draw(frame, { x, y, marker: 'footRing', size: STATURE[citizen.nation].ring, top: ids.length === 1 ? STATURE[citizen.nation].top + 2 : 0 });
    }
  }

  /** Dezentes Ziel eines Bürgers, der gerade einem Befehl folgt. */
  private goal({ store, state, view, time }: Frame, { order }: CitizenState): void {
    if (!order) return;
    forEachImage(state.map, order.x, order.y, view, 40, (x, y) => {
      this.ground.effect(store.effect('goal'), x, y, Math.max(1, 0.7 / view.zoom)).alpha = 0.62 + 0.14 * Math.sin(time * 3);
    });
  }

  private draw({ store, state, view, time }: Frame, { x: tileX, y: tileY, marker, size, top }: Marked): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    const footprint = Math.min(3, Math.max(1, Math.round(size))) as 1 | 2 | 3;
    const flat = marker === 'diamond';
    const art = store.effect(flat ? `diamond/${footprint}` : marker);
    const scale = flat ? 1 + pulse * 0.025 : size * (1 + pulse * 0.07);
    forEachImage(state.map, tileX, tileY, view, 240, (x, y) => {
      this.ground.effect(art, x, y, scale).alpha = 0.78 + pulse * 0.22;
      if (top > 0) this.above.effect(store.effect('chevron'), x, y - top - 6 - pulse * 4, Math.max(0.8, 1 / view.zoom));
    });
  }

  private locate({ state, store, alpha, fog }: Frame, target: PointTarget): Marked | null {
    switch (target.kind) {
      case 'tile': return { x: Math.floor(target.x) + 0.5, y: Math.floor(target.y) + 0.5, marker: 'diamond', size: 1, top: 0 };
      case 'node': {
        const node = state.map.nodes.get(target.id);
        if (!node) return null;
        const art = store.get(nodeKey(node.kind, node.variant));
        return { x: node.x, y: node.y, marker: 'ring', size: node.scale * 0.95, top: art ? art.top * node.scale : 60 };
      }
      case 'building': {
        const building = buildingById(state, target.id);
        if (!building) return null;
        // Über Gebäuden mit Hinweisschild wäre der Pfeil im Weg, die Raute genügt.
        const top = statusOf(building) ? 0 : topOf(store, building) ?? 110;
        const half = building.size / 2;
        return { x: building.x + half, y: building.y + half, marker: 'diamond', size: building.size, top };
      }
      case 'rubble': {
        const heap = state.rubble.find(({ id }) => id === target.id);
        return heap ? { x: heap.x + 0.5, y: heap.y + 0.5, marker: 'diamond', size: 1, top: store.get(rubbleKey(heap))?.top ?? 20 } : null;
      }
      case 'animal': {
        const animal = state.animals.find(({ id }) => id === target.id);
        if (!animal || !fog.isVisible(animal.x, animal.y)) return null;
        const { x, y } = entityAt(state, animal, alpha, this.spot);
        return { x, y, marker: 'ring', size: animal.kind === 'rabbit' ? 0.46 : 0.8, top: animal.kind === 'rabbit' ? 14 : 30 };
      }
      case 'criminal': {
        const criminal = state.criminals.find(({ id }) => id === target.id);
        if (!criminal || !fog.isVisible(criminal.x, criminal.y)) return null;
        const { x, y } = entityAt(state, criminal, alpha, this.spot);
        return { x, y, marker: 'footRing', size: STATURE[criminal.nation].ring, top: STATURE[criminal.nation].top + 2 };
      }
      case 'citizen': return null;
    }
  }
}
