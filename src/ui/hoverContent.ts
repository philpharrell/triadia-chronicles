import { Fog, Terrain, type PointTarget, type Selection, type SimState, type TerrainCode } from '../core/contracts';
import { selectedCitizens } from '../core/selection';
import { SNAP_RADIUS } from '../citizens/orders';
import { tileIndex } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { formatPercent } from './format';
import { fogAt } from './inspectorContent';
import {
  ANIMAL_ACTIVITY, ANIMAL_LABELS, CATEGORY_LABELS, CITIZEN_ACTIVITY, NODE_LABELS, NODE_WORK, PROFESSION_LABELS, TERRAIN_LABELS,
} from './labels';

export interface HoverText {
  title: string;
  facts: readonly string[];
  /** Wirkung eines Rechtsklicks mit der aktuellen Auswahl. */
  action: string | null;
}

const UNKNOWN: Omit<HoverText, 'action'> = { title: 'Unerforschtes Gebiet', facts: [] };

function describeGround(state: SimState, x: number, y: number): Omit<HoverText, 'action'> {
  const { map, wear } = state;
  if (fogAt(state, { x, y }) === Fog.Hidden) return UNKNOWN;
  const terrain = (map.terrain[tileIndex(map, x, y)] ?? Terrain.Grass) as TerrainCode;
  const bonus = wear.speedFactor(x, y) - 1;
  return { title: TERRAIN_LABELS[terrain], facts: bonus >= 0.01 ? [`Trampelpfad: ${formatPercent(bonus)} schneller`] : [] };
}

function describe(state: SimState, target: PointTarget): Omit<HoverText, 'action'> | null {
  switch (target.kind) {
    case 'tile': return describeGround(state, target.x, target.y);
    case 'node': {
      const node = state.map.nodes.get(target.id);
      if (!node) return null;
      if (fogAt(state, node) === Fog.Hidden) return UNKNOWN;
      const good = NATIONS[state.settlement.nation].goods[node.good];
      return { title: NODE_LABELS[node.kind], facts: [`${good}: ${Math.ceil(node.amount)} von ${Math.ceil(node.maxAmount)}`] };
    }
    case 'building': {
      const building = state.settlement.buildings.find(({ id }) => id === target.id);
      if (!building) return null;
      const { names, category } = BUILDINGS[building.type];
      const status = building.construction < 1
        ? `Im Bau: ${formatPercent(building.construction)}`
        : `Zustand: ${formatPercent(building.maxHp > 0 ? building.hp / building.maxHp : 0)}`;
      return { title: names[building.nation], facts: [CATEGORY_LABELS[category], status] };
    }
    case 'animal': {
      const animal = state.animals.find(({ id }) => id === target.id);
      if (!animal || fogAt(state, animal) !== Fog.Visible) return null;
      return { title: ANIMAL_LABELS[animal.kind], facts: [`Wildtier, ${ANIMAL_ACTIVITY[animal.activity]}`] };
    }
    case 'citizen': {
      const citizen = state.citizens.find(({ id }) => id === target.id);
      if (!citizen) return null;
      const facts = [`${PROFESSION_LABELS[citizen.profession]}, ${CITIZEN_ACTIVITY[citizen.activity]}`];
      if (citizen.carrying) facts.push(`Trägt ${NATIONS[citizen.nation].goods[citizen.carrying]}`);
      return { title: citizen.name, facts };
    }
  }
}

const isWater = ({ map }: SimState, x: number, y: number): boolean => map.terrain[tileIndex(map, x, y)] === Terrain.Water;

/** Befehle auf Wasser enden am Ufer, sofern Land nah genug liegt. */
function shoreNearby(state: SimState, x: number, y: number): boolean {
  for (let dy = -SNAP_RADIUS; dy <= SNAP_RADIUS; dy += 1) {
    for (let dx = -SNAP_RADIUS; dx <= SNAP_RADIUS; dx += 1) {
      if (Math.hypot(dx, dy) <= SNAP_RADIUS && !isWater(state, x + dx, y + dy)) return true;
    }
  }
  return false;
}

/** Was ein Laufbefehl dort bewirkt, null wenn nichts. Unerforschtes bekommt immer denselben Text, sonst verriete er Wasser. */
export function describeCommand(state: SimState, target: PointTarget): string | null {
  switch (target.kind) {
    case 'tile':
      if (fogAt(state, target) === Fog.Hidden || !isWater(state, target.x, target.y)) return 'hierher gehen';
      return shoreNearby(state, target.x, target.y) ? 'ans Ufer gehen' : null;
    case 'node': {
      const node = state.map.nodes.get(target.id);
      return node && fogAt(state, node) !== Fog.Hidden ? NODE_WORK[node.kind] : 'hierher gehen';
    }
    case 'building': return 'zum Eingang gehen';
    case 'animal': return 'zum Tier gehen';
    case 'citizen': return 'dorthin gehen';
  }
}

export function describeHover(state: SimState, selection: Selection | null, target: PointTarget): HoverText | null {
  const text = describe(state, target);
  if (!text) return null;
  const chosen = selectedCitizens(selection);
  const onItself = target.kind === 'citizen' && chosen.length === 1 && chosen[0] === target.id;
  const effect = chosen.length > 0 && !onItself ? describeCommand(state, target) : null;
  return { ...text, action: effect ? `Rechtsklick: ${effect}` : null };
}
