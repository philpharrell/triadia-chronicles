import type { PointTarget, Selection, TilePos, UnitOrder } from '../../core/contracts';
import { buildingById, playerRealm } from '../../core/realm';
import { STATURE } from '../../assets/figures/bodies';
import { unitSize } from '../../assets/figures/unitSizes';
import { selectedCitizens, selectedUnits, targetPosition } from '../../core/selection';
import { wrapDelta } from '../../core/torus';
import { SpritePool } from '../SpritePool';
import { newPlace, placeOf } from '../unitPlace';
import { forEachImage } from '../view';
import { topOf } from './buildingArt';
import { nodeKey } from './NatureLayer';
import type { Frame, Layers } from './scene';
import { entityAt } from './scene';
import { rubbleKey } from './RubbleLayer';
import { statusOf } from './StatusLayer';

interface Marked { x: number; y: number; marker: 'ring' | 'footRing' | 'diamond'; size: number; top: number; dx?: number; dy?: number }

/** Abstand der Punkte eines Patrouillenwegs in Kacheln. */
const STEP = 0.75;

/** Pulsierende Markierung am Boden, ein Pfeil über einer Einzelauswahl und die Ziele laufender Befehle. */
export class SelectionLayer {
  selection: Selection | null = null;
  private readonly ground: SpritePool;
  private readonly above: SpritePool;
  private readonly spot = { x: 0, y: 0 };
  private readonly place = newPlace();
  /** Schon gezeichnete Ziele dieses Bilds, eine Gruppe hat oft dasselbe. */
  private readonly goals = new Set<string>();

  constructor(layers: Layers) {
    this.ground = new SpritePool(layers.markers);
    this.above = new SpritePool(layers.effects);
  }

  update(frame: Frame): void {
    this.ground.begin();
    this.above.begin();
    const { selection } = this;
    const chosen = selectedCitizens(selection);
    const troops = selectedUnits(selection);
    this.goals.clear();
    if (chosen.length > 0) this.citizens(frame, chosen);
    else if (troops.length > 0) this.units(frame, troops);
    else if (selection && selection.kind !== 'citizens' && selection.kind !== 'units') {
      const marked = this.locate(frame, selection);
      if (marked) this.draw(frame, marked);
    }
    this.ground.end();
    this.above.end();
  }

  private citizens(frame: Frame, ids: readonly number[]): void {
    for (const citizen of frame.state.citizens) {
      if (!ids.includes(citizen.id) || citizen.inside !== null) continue;
      if (citizen.order) this.goal(frame, citizen.order);
      const { x, y } = entityAt(frame.state, citizen, frame.alpha, this.spot);
      this.draw(frame, { x, y, marker: 'footRing', size: STATURE[citizen.nation].ring, top: ids.length === 1 ? STATURE[citizen.nation].top + 2 : 0 });
    }
  }

  /** Fremde Einheiten bekommen nur einen Ring, ihre Befehle bleiben geheim. */
  private units(frame: Frame, ids: readonly number[]): void {
    const { state, fog, alpha } = frame;
    const chosen = new Set(ids);
    const player = playerRealm(state).id;
    for (const unit of state.units) {
      if (!chosen.has(unit.id) || !fog.isVisible(unit.x, unit.y)) continue;
      if (unit.order && unit.realmId === player) this.order(frame, unit.order);
      const { ring, top } = unitSize(unit.unitId, unit.nation);
      const { x, y, dx, dy } = placeOf(state, unit, alpha, this.place);
      this.draw(frame, { x, y, marker: 'footRing', size: ring * 1.16, top: ids.length === 1 ? top + 12 - dy : 0, dx, dy: unit.inside === null ? 0 : dy });
    }
  }

  private order(frame: Frame, order: UnitOrder): void {
    if (order.kind === 'move') this.goal(frame, order);
    else if (order.kind === 'patrol') this.route(frame, order.route);
    else if (order.kind === 'garrison') {
      const door = targetPosition(frame.state, { kind: 'building', id: order.buildingId });
      if (door) this.goal(frame, door);
    } else {
      const building = order.target.kind === 'building' ? buildingById(frame.state, order.target.id) : null;
      const at = building ? { x: building.x + building.size / 2, y: building.y + building.size / 2 } : targetPosition(frame.state, order.target);
      if (at && (building || frame.fog.isVisible(at.x, at.y))) this.goal(frame, at, 'aim', building ? 0.9 + building.size * 0.8 : 1.35);
    }
  }

  /** Rundweg mit wandernden Punkten zwischen den Wegmarken. */
  private route(frame: Frame, route: readonly TilePos[]): void {
    const { store, state: { map }, view, time } = frame;
    route.forEach((from, i) => {
      if (!this.goal(frame, from)) return;
      const to = route[(i + 1) % route.length];
      // Hin und zurück ist derselbe Weg.
      if (!to || to === from || (route.length === 2 && i === 1)) return;
      const wayX = wrapDelta(from.x, to.x, map.width);
      const wayY = wrapDelta(from.y, to.y, map.height);
      const count = Math.floor(Math.hypot(wayX, wayY) / STEP);
      for (let k = 0; k < count; k += 1) {
        const share = (k + ((time * 0.8) % 1)) / count;
        forEachImage(map, from.x + wayX * share, from.y + wayY * share, view, 40, (x, y) => {
          this.ground.effect(store.effect('step'), x, y, Math.max(0.8, 0.6 / view.zoom)).alpha = 0.7 * Math.min(1, share * 6, (1 - share) * 6);
        });
      }
    });
  }

  /** Dezentes Ziel eines laufenden Befehls. False, wenn dort schon eins liegt. */
  private goal({ store, state, view, time }: Frame, at: TilePos, art: 'goal' | 'aim' = 'goal', size = 1): boolean {
    const key = `${art}${Math.round(at.x * 2)}/${Math.round(at.y * 2)}`;
    if (this.goals.has(key)) return false;
    this.goals.add(key);
    forEachImage(state.map, at.x, at.y, view, 40, (x, y) => {
      this.ground.effect(store.effect(art), x, y, size * Math.max(1, 0.7 / view.zoom)).alpha = 0.76 + 0.16 * Math.sin(time * 3);
    });
    return true;
  }

  private draw({ store, state, view, time }: Frame, { x: tileX, y: tileY, marker, size, top, dx = 0, dy = 0 }: Marked): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    const footprint = Math.min(3, Math.max(1, Math.round(size))) as 1 | 2 | 3;
    const flat = marker === 'diamond';
    const art = store.effect(flat ? `diamond/${footprint}` : marker);
    const scale = flat ? 1 + pulse * 0.025 : size * (1 + pulse * 0.07);
    forEachImage(state.map, tileX, tileY, view, 240, (x, y) => {
      this.ground.effect(art, x + dx, y + dy, scale).alpha = 0.78 + pulse * 0.22;
      if (top > 0) this.above.effect(store.effect('chevron'), x + dx, y - top - 6 - pulse * 4, Math.max(0.8, 1 / view.zoom));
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
      case 'citizen': case 'unit': return null;
    }
  }
}
