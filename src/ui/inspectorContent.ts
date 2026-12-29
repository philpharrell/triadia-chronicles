import {
  Fog, Terrain,
  type AnimalState, type BuildingState, type CitizenState, type CriminalState, type PointTarget, type ResourceNode, type RubbleState,
  type SimState, type TerrainCode, type TilePos,
} from '../core/contracts';
import { isMarked } from '../core/clearing';
import { buildingById, citiesOf, cityById, cityOfBuilding, playerRealm } from '../core/realm';
import { tileIndex } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import { buildingRows, describeStatus, type Row } from './buildingContent';
import { playerNation } from './cityView';
import { markedNote } from './clearingContent';
import { fogAt } from './fogView';
import { describeForeignBuilding, describeForeignCitizen, foreignCity } from './foreignContent';
import { formatPercent, formatTile } from './format';
import { ANIMAL_ACTIVITY, ANIMAL_LABELS, CRIMINAL_ACTIVITY, NODE_LABELS, TASK_LABELS, TERRAIN_LABELS } from './labels';
import { describeTraining } from './trainingContent';
import { describeUnit } from './unitContent';

export interface InspectorModel {
  title: string;
  subtitle: string;
  description: string;
  rows: readonly Row[];
  /** Balken mit Anteil 0..1. */
  meter: { label: string; value: number } | null;
  /** Ziel für „Kamera zentrieren“, null wenn der Ort gerade nicht bekannt ist. */
  place: TilePos | null;
}

function coordinates({ x, y }: TilePos): Row {
  return { label: 'Koordinaten', value: formatTile(x, y) };
}

function unexplored(place: TilePos): InspectorModel {
  return {
    title: 'Unerforschtes Gebiet',
    subtitle: 'Nebel',
    description: 'Hier war noch niemand aus deinem Dorf.',
    rows: [coordinates(place)],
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
  if (terrain === Terrain.Water) {
    return {
      title: TERRAIN_LABELS[terrain], subtitle: 'Gelände', description: 'Zu Fuß kommt hier niemand durch.',
      rows: [coordinates(place)], meter: null, place,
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
    rows: [{ label: 'Lauftempo', value: `+${formatPercent(bonus)}` }, coordinates(place)],
    meter: { label: 'Trampelpfad', value: strength },
    place,
  };
}

function describeNode(state: SimState, node: ResourceNode): InspectorModel {
  if (fogAt(state, node) === Fog.Hidden) return unexplored(node);
  const good = NATIONS[playerNation(state)].goods[node.good];
  return {
    title: NODE_LABELS[node.kind],
    subtitle: 'Rohstoff',
    description: isMarked(state, playerRealm(state), node.id) ? markedNote(node) : '',
    rows: [
      { label: 'Liefert', value: good },
      { label: 'Vorrat', value: `${Math.ceil(node.amount)} von ${Math.ceil(node.maxAmount)}` },
      coordinates(node),
    ],
    meter: { label: 'Übrig', value: node.maxAmount > 0 ? node.amount / node.maxAmount : 0 },
    place: node,
  };
}

function describeBuilding(building: BuildingState): InspectorModel {
  const { names, description } = BUILDINGS[building.type];
  return {
    title: names[building.nation],
    subtitle: describeStatus(building),
    description,
    rows: buildingRows(building),
    meter: building.status === 'site'
      ? { label: 'Baufortschritt', value: building.construction }
      : { label: 'Zustand', value: building.maxHp > 0 ? building.hp / building.maxHp : 0 },
    place: { x: building.x + building.size / 2, y: building.y + building.size / 2 },
  };
}

function describeRubble(rubble: RubbleState): InspectorModel {
  const place = { x: rubble.x + 0.5, y: rubble.y + 0.5 };
  return {
    title: 'Bauschutt',
    subtitle: 'Rest eines Gebäudes',
    description: 'Steinmetze und freie Träger bringen den Stein ins Lager. Bis dahin kannst du hier nicht bauen.',
    rows: [{ label: 'Stein', value: `${Math.ceil(rubble.stone)} von ${Math.ceil(rubble.maxStone)}` }, coordinates(place)],
    meter: { label: 'Übrig', value: rubble.maxStone > 0 ? rubble.stone / rubble.maxStone : 0 },
    place,
  };
}

function describeAnimal(state: SimState, animal: AnimalState): InspectorModel {
  const visible = fogAt(state, animal) === Fog.Visible;
  return {
    title: ANIMAL_LABELS[animal.kind],
    subtitle: 'Wildtier',
    description: visible ? '' : 'Das Tier ist im Nebel verschwunden.',
    rows: visible
      ? [{ label: 'Verhalten', value: ANIMAL_ACTIVITY[animal.activity] }, coordinates(animal)]
      : [{ label: 'Verhalten', value: 'außer Sicht' }],
    meter: null,
    place: visible ? animal : null,
  };
}

function describeCitizen(state: SimState, citizen: CitizenState): InspectorModel {
  const nation = NATIONS[citizen.nation];
  const training = describeTraining(state, citizen.id);
  const rows: Row[] = [
    { label: 'Tätigkeit', value: TASK_LABELS[citizen.task] },
    { label: 'Trägt', value: citizen.carrying ? nation.goods[citizen.carrying] : 'nichts' },
  ];
  const home = cityById(state, citizen.cityId);
  if (home && citiesOf(state, home.realmId).length > 1) rows.push({ label: 'Wohnt in', value: home.name });
  const workplace = home?.buildings.find(({ operatorId }) => operatorId === citizen.id);
  if (workplace) {
    rows.push({ label: 'Betreibt', value: BUILDINGS[workplace.type].names[workplace.nation], target: { kind: 'building', id: workplace.id } });
  }
  if (citizen.order) rows.push({ label: 'Befehl', value: `zu ${formatTile(citizen.order.x, citizen.order.y)}` });
  if (training) rows.push({ label: 'Neuer Beruf', value: training.target });
  const post = buildingById(state, training?.postId ?? null);
  if (post) rows.push({ label: 'Übernimmt dann', value: BUILDINGS[post.type].names[post.nation], target: { kind: 'building', id: post.id } });
  return {
    title: citizen.name,
    subtitle: training ? `${PROFESSIONS[citizen.profession].name}, ${training.becomes}` : PROFESSIONS[citizen.profession].name,
    description: training ? `${training.state[0]?.toUpperCase() ?? ''}${training.state.slice(1)}. ${training.duty}` : PROFESSIONS[citizen.profession].task,
    rows,
    meter: training ? { label: training.label, value: training.progress } : null,
    place: citizen,
  };
}

/** Was er bei sich hat, null ohne Beute. */
export function lootOf({ loot, nation }: CriminalState): string | null {
  return loot === null ? null : loot === 'gold' ? 'Gold' : NATIONS[nation].goods[loot];
}

function describeCriminal(state: SimState, criminal: CriminalState): InspectorModel {
  const visible = fogAt(state, criminal) === Fog.Visible;
  return {
    title: 'Krimineller',
    subtitle: 'Gehört nicht zu deinen Bürgern',
    description: visible
      ? 'Er stiehlt oder beschädigt Gebäude. Wähle einen Polizisten und klicke ihn mit rechts an, um ihn zu fangen.'
      : 'Er ist im Nebel verschwunden.',
    rows: visible
      ? [{ label: 'Verhalten', value: CRIMINAL_ACTIVITY[criminal.activity] }, { label: 'Beute', value: lootOf(criminal) ?? 'keine' }]
      : [{ label: 'Verhalten', value: 'außer Sicht' }],
    meter: null,
    place: visible ? criminal : null,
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
      const building = buildingById(state, selection.id);
      const city = foreignCity(state, cityOfBuilding(state, selection.id)?.id ?? null);
      return building ? city ? describeForeignBuilding(state, building, city) : describeBuilding(building) : null;
    }
    case 'animal': {
      const animal = state.animals.find((a) => a.id === selection.id);
      return animal ? describeAnimal(state, animal) : null;
    }
    case 'citizen': {
      const citizen = state.citizens.find((c) => c.id === selection.id);
      const city = foreignCity(state, citizen?.cityId ?? null);
      return citizen ? city ? describeForeignCitizen(state, citizen, city) : describeCitizen(state, citizen) : null;
    }
    case 'unit': {
      const unit = state.units.find((u) => u.id === selection.id);
      return unit ? describeUnit(state, unit) : null;
    }
    case 'criminal': {
      const criminal = state.criminals.find((c) => c.id === selection.id);
      return criminal ? describeCriminal(state, criminal) : null;
    }
    case 'rubble': {
      const rubble = state.rubble.find((r) => r.id === selection.id);
      return rubble ? describeRubble(rubble) : null;
    }
  }
}
