import {
  Fog, Terrain,
  type AnimalState, type BuildingState, type CitizenState, type PointTarget, type ResourceNode, type SimState,
  type TerrainCode, type TilePos,
} from '../core/contracts';
import { tileIndex } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { formatPercent, formatTile } from './format';
import {
  ANIMAL_ACTIVITY, ANIMAL_LABELS, CATEGORY_LABELS, CITIZEN_ACTIVITY, NODE_LABELS, PROFESSION_LABELS, TERRAIN_LABELS,
} from './labels';

export interface InspectorModel {
  title: string;
  subtitle: string;
  description: string;
  rows: readonly (readonly [label: string, value: string])[];
  /** Balken mit Anteil 0..1. */
  meter: { label: string; value: number } | null;
  /** Ziel für „Kamera zentrieren“, null wenn der Ort gerade nicht bekannt ist. */
  place: TilePos | null;
}

export function fogAt({ fog, map }: SimState, pos: TilePos): number {
  return fog.enabled ? fog.values[tileIndex(map, pos.x, pos.y)] ?? Fog.Hidden : Fog.Visible;
}

function unexplored(place: TilePos): InspectorModel {
  return {
    title: 'Unerforschtes Gebiet',
    subtitle: 'Nebel',
    description: 'Hier war noch niemand aus deinem Dorf.',
    rows: [['Koordinaten', formatTile(place.x, place.y)]],
    meter: null,
    place,
  };
}

function describeTile(state: SimState, x: number, y: number): InspectorModel {
  const { map, wear } = state;
  const place = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
  if (fogAt(state, place) === Fog.Hidden) return unexplored(place);
  const index = tileIndex(map, x, y);
  const terrain = (map.terrain[index] ?? Terrain.Grass) as TerrainCode;
  const coordinates = ['Koordinaten', formatTile(place.x, place.y)] as const;
  if (terrain === Terrain.Water) {
    return {
      title: TERRAIN_LABELS[terrain], subtitle: 'Gelände', description: 'Zu Fuß kommt hier niemand durch.',
      rows: [coordinates], meter: null, place,
    };
  }
  const strength = wear.values[index] ?? 0;
  const bonus = wear.speedFactor(place.x, place.y) - 1;
  return {
    title: TERRAIN_LABELS[terrain],
    subtitle: 'Gelände',
    description: strength > 0.02
      ? 'Viele Schritte haben hier einen Trampelpfad entstehen lassen.'
      : 'Noch unberührt. Wo oft gelaufen wird, entsteht ein Pfad.',
    rows: [['Lauftempo', `+${formatPercent(bonus)}`], coordinates],
    meter: { label: 'Trampelpfad', value: strength },
    place,
  };
}

function describeNode(state: SimState, node: ResourceNode): InspectorModel {
  if (fogAt(state, node) === Fog.Hidden) return unexplored(node);
  const good = NATIONS[state.settlement.nation].goods[node.good];
  return {
    title: NODE_LABELS[node.kind],
    subtitle: 'Rohstoff',
    description: '',
    rows: [
      ['Liefert', good],
      ['Vorrat', `${Math.ceil(node.amount)} von ${Math.ceil(node.maxAmount)}`],
      ['Koordinaten', formatTile(node.x, node.y)],
    ],
    meter: { label: 'Übrig', value: node.maxAmount > 0 ? node.amount / node.maxAmount : 0 },
    place: node,
  };
}

function describeBuilding(building: BuildingState): InspectorModel {
  const def = BUILDINGS[building.type];
  const rows: [string, string][] = [
    ['Volk', NATIONS[building.nation].name],
    ['Grundfläche', `${building.size} × ${building.size}`],
  ];
  if (building.construction < 1) rows.push(['Baufortschritt', formatPercent(building.construction)]);
  return {
    title: def.names[building.nation],
    subtitle: CATEGORY_LABELS[def.category],
    description: def.description,
    rows,
    meter: { label: 'Zustand', value: building.maxHp > 0 ? building.hp / building.maxHp : 0 },
    place: { x: building.x + building.size / 2, y: building.y + building.size / 2 },
  };
}

function describeAnimal(state: SimState, animal: AnimalState): InspectorModel {
  const visible = fogAt(state, animal) === Fog.Visible;
  return {
    title: ANIMAL_LABELS[animal.kind],
    subtitle: 'Wildtier',
    description: visible ? '' : 'Das Tier ist im Nebel verschwunden.',
    rows: visible
      ? [['Verhalten', ANIMAL_ACTIVITY[animal.activity]], ['Koordinaten', formatTile(animal.x, animal.y)]]
      : [['Verhalten', 'außer Sicht']],
    meter: null,
    place: visible ? animal : null,
  };
}

function describeCitizen(citizen: CitizenState): InspectorModel {
  const nation = NATIONS[citizen.nation];
  return {
    title: citizen.name,
    subtitle: PROFESSION_LABELS[citizen.profession],
    description: '',
    rows: [
      ['Volk', nation.name],
      ['Tätigkeit', CITIZEN_ACTIVITY[citizen.activity]],
      ['Trägt', citizen.carrying ? nation.goods[citizen.carrying] : 'nichts'],
      ['Befehl', citizen.order ? `zu ${formatTile(citizen.order.x, citizen.order.y)}` : 'keiner'],
    ],
    meter: null,
    place: citizen,
  };
}

/** Beschreibt ein einzelnes Ziel mit aktuellen Werten, null wenn es das Ziel nicht mehr gibt. */
export function describeSelection(state: SimState, selection: PointTarget): InspectorModel | null {
  switch (selection.kind) {
    case 'tile': return describeTile(state, selection.x, selection.y);
    case 'node': {
      const node = state.map.nodes.get(selection.id);
      return node ? describeNode(state, node) : null;
    }
    case 'building': {
      const building = state.settlement.buildings.find((b) => b.id === selection.id);
      return building ? describeBuilding(building) : null;
    }
    case 'animal': {
      const animal = state.animals.find((a) => a.id === selection.id);
      return animal ? describeAnimal(state, animal) : null;
    }
    case 'citizen': {
      const citizen = state.citizens.find((c) => c.id === selection.id);
      return citizen ? describeCitizen(citizen) : null;
    }
  }
}
