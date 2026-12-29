import type { AnimalKind, NationId, PointTarget, SimState, TilePos } from '../core/contracts';
import { STATURE } from '../assets/figures/bodies';
import { unitSize } from '../assets/figures/unitSizes';
import { tileToWorld, worldToTile } from '../core/iso';
import { wrap, wrapDelta } from '../core/torus';
import { foreignRealm } from '../core/orders';
import { outpostSlots } from '../military/stats';
import { buildingById } from '../core/realm';
import type { FogField } from './ground/FogField';
import { outlineKey } from './layers/buildingArt';
import { nodeKey } from './layers/NatureLayer';
import { rubbleKey } from './layers/RubbleLayer';
import { entityAt } from './layers/scene';
import type { TextureStore } from './TextureStore';
import { newPlace, placeOf } from './unitPlace';

/** Halbe Breite und Höhe der Trefferfläche in Weltpixeln. */
const ANIMAL_BOX: Record<AnimalKind, readonly [number, number]> = { deer: [13, 28], boar: [13, 17], rabbit: [7, 11] };
/** Kleine bewegliche Ziele gewinnen knapp gegen gleich tiefe große. */
const CREATURE_BONUS = 7;

export interface Scene {
  state: SimState;
  store: TextureStore;
  fog: FogField;
  alpha: number;
}

interface Hit { target: PointTarget; depth: number }
interface Creature extends Hit { outside: number; aside: number }

const NOBODY: ReadonlySet<number> = new Set();

/** Was ein Befehl an Truppen hier meint: Weder sie selbst noch Bürger verdecken Feinde oder einen Außenposten. */
export function pickCommand(scene: Scene, world: { x: number; y: number }, pad: number, chosen: ReadonlySet<number>): PointTarget {
  const front = pick(scene, world, pad);
  if (chosen.size === 0 || (front.kind !== 'citizen' && !(front.kind === 'unit' && chosen.has(front.id)))) return front;
  const behind = pick(scene, world, pad, new Set([...chosen, ...scene.state.citizens.map(({ id }) => id)]));
  const fort = behind.kind === 'building' ? buildingById(scene.state, behind.id) : null;
  return foreignRealm(scene.state, behind) !== null || (fort && outpostSlots(fort) > 0) ? behind : front;
}

/** Oberstes Ziel am Weltpunkt, sonst die Kachel selbst. `pad` ist der zusätzliche Trefferrand in Weltpixeln. */
export function pick({ state, store, fog, alpha }: Scene, world: { x: number; y: number }, pad: number, ignored = NOBODY): PointTarget {
  const { map, animals, citizens, criminals, units, cities, rubble } = state;
  const at = worldToTile(world.x, world.y);
  const tile = { kind: 'tile', x: Math.floor(wrap(at.x, map.width)), y: Math.floor(wrap(at.y, map.height)) } as const;

  let best: Hit = { target: tile, depth: -Infinity };
  const offer = (target: PointTarget, depth: number): void => {
    if (depth > best.depth) best = { target, depth };
  };
  /** Lage des Fußpunkts relativ zum Zeiger, über den kürzesten Torusweg. */
  const footOf = (pos: TilePos): { x: number; y: number } =>
    tileToWorld(wrapDelta(at.x, pos.x, map.width), wrapDelta(at.y, pos.y, map.height));

  // Unter Lebewesen gewinnt das am genauesten getroffene, sonst verdeckt der Trefferrand des vorderen den Nachbarn.
  let creature: Creature | null = null;
  const consider = (target: PointTarget, pos: TilePos, halfWidth: number, height: number, dx = 0, dy = 0): void => {
    const foot = footOf(pos);
    const aside = Math.abs(foot.x + dx);
    const footY = foot.y + dy;
    const outside = Math.hypot(Math.max(0, aside - halfWidth), Math.max(0, -4 - footY, footY - height));
    if (outside > pad) return;
    if (creature && (outside > creature.outside || (outside === creature.outside && aside >= creature.aside))) return;
    creature = { target, depth: foot.y + CREATURE_BONUS, outside, aside };
  };
  const bodyOf = ({ nation }: { nation: NationId }): readonly [number, number] => [STATURE[nation].half - 1, STATURE[nation].top - 2];
  const spot = { x: 0, y: 0 };
  for (const citizen of citizens) {
    if (citizen.inside === null && !ignored.has(citizen.id) && fog.isVisible(citizen.x, citizen.y)) consider({ kind: 'citizen', id: citizen.id }, entityAt(state, citizen, alpha, spot), ...bodyOf(citizen));
  }
  for (const criminal of criminals) {
    if (fog.isVisible(criminal.x, criminal.y)) consider({ kind: 'criminal', id: criminal.id }, entityAt(state, criminal, alpha, spot), ...bodyOf(criminal));
  }
  const place = newPlace();
  for (const unit of units) {
    if (ignored.has(unit.id) || !fog.isVisible(unit.x, unit.y)) continue;
    const { half, top } = unitSize(unit.unitId, unit.nation);
    placeOf(state, unit, alpha, place);
    consider({ kind: 'unit', id: unit.id }, place, half - 1, top - 2, place.dx, place.dy);
  }
  for (const animal of animals) {
    if (fog.isVisible(animal.x, animal.y)) consider({ kind: 'animal', id: animal.id }, entityAt(state, animal, alpha, spot), ...ANIMAL_BOX[animal.kind]);
  }
  // TypeScript sieht Zuweisungen in Rückruffunktionen nicht.
  const nearest = creature as Creature | null;
  if (nearest) offer(nearest.target, nearest.depth);

  // Dächer ragen über Boden, den noch niemand kennt. Es zählt deshalb, ob das Gebäude selbst zu sehen ist.
  for (const building of cities.flatMap(({ buildings }) => buildings)) {
    const half = building.size / 2;
    if (fog.isHidden(building.x + half, building.y + half) && fog.isHidden(building.door.x, building.door.y)) continue;
    const foot = footOf({ x: building.x + half, y: building.y + half });
    const inside = map.buildingAt[tile.y * map.width + tile.x] === building.id;
    if (inside || store.get(outlineKey(building))?.hit(-foot.x, -foot.y)) offer({ kind: 'building', id: building.id }, foot.y);
  }

  for (const heap of rubble) {
    if (fog.isHidden(heap.x, heap.y)) continue;
    const foot = footOf({ x: heap.x + 0.5, y: heap.y + 0.5 });
    const own = heap.x === tile.x && heap.y === tile.y;
    if (own || store.get(rubbleKey(heap))?.hit(-foot.x, -foot.y)) offer({ kind: 'rubble', id: heap.id }, foot.y);
  }

  // Kriminelle sind selten und eilig: Ein Baum davor hält den Klick nicht ab.
  if (nearest?.target.kind === 'criminal' && nearest.outside === 0 && best.target === nearest.target) return nearest.target;

  // Nur Kacheln, deren Baum oder Fels bis zum Zeiger reichen kann: sum läuft nach unten, across nach rechts.
  const reach = Math.min(8, pad * 0.6);
  for (let sum = -3; sum <= 11; sum += 1) {
    for (let across = -4 + ((sum + 4) & 1); across <= 4; across += 2) {
      const x = wrap(tile.x + (sum + across) / 2, map.width);
      const y = wrap(tile.y + (sum - across) / 2, map.height);
      const node = map.nodes.get(map.nodeAt[y * map.width + x] ?? -1);
      if (!node || fog.isHidden(x, y)) continue;
      const foot = footOf(node);
      const art = store.get(nodeKey(node.kind, node.variant));
      const px = -foot.x / node.scale;
      const py = -foot.y / node.scale;
      const touched = art && (art.hit(px, py) || (reach > 3
        && (art.hit(px + reach, py) || art.hit(px - reach, py) || art.hit(px, py + reach) || art.hit(px, py - reach))));
      if (touched) offer({ kind: 'node', id: node.id }, foot.y);
    }
  }
  return best.target;
}
