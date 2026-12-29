import {
  Fog, Terrain,
  type BuildingState, type CitizenState, type GoodId, type PointTarget, type Selection, type SettlementState, type SimState, type TerrainCode,
} from '../core/contracts';
import { isMarked } from '../core/clearing';
import { foreignRealm } from '../core/orders';
import { buildingById, cityById, cityOfBuilding, playerRealm } from '../core/realm';
import { isOwnCitizen, selectedCitizens, selectedUnits } from '../core/selection';
import { tileIndex } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import { MEAT, SNAP_RADIUS } from '../data/rules';
import { buildingRows, describeStatus } from './buildingContent';
import { playerNation } from './cityView';
import { markedNote } from './clearingContent';
import { trainingOrders } from './economyContent';
import { fogAt, isBuildingKnown } from './fogView';
import { foreignCity, foreignFacts } from './foreignContent';
import { formatPercent } from './format';
import { lootOf } from './inspectorContent';
import { ANIMAL_ACTIVITY, ANIMAL_LABELS, CRIMINAL_ACTIVITY, NODE_LABELS, TASK_LABELS, TERRAIN_LABELS } from './labels';
import { postOf } from './operatorContent';
import { describeTraining } from './trainingContent';
import { describeStar, describeUnitCommand } from './unitContent';
import { unitDef } from '../data/units';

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

function describeHouse(state: SimState, building: BuildingState, city: SettlementState): Omit<HoverText, 'action'> {
  const name = BUILDINGS[building.type].names[building.nation];
  const title = building.type === 'townHall' ? `${name} von ${city.name}` : name;
  if (foreignCity(state, city.id)) return isBuildingKnown(state, building) ? { title, facts: foreignFacts(state, city.realmId) } : UNKNOWN;
  const facts = [describeStatus(building)];
  if (building.status === 'site') facts.push(...buildingRows(building).map(({ label, value }) => `${label}: ${value}`));
  if (postOf(building) && building.operatorId === null) facts.push('Anklicken und jemanden zuweisen.');
  if (building.queue.length + building.muster.length > 0) facts.push(`In Ausbildung: ${building.queue.length + building.muster.length}`);
  return { title, facts };
}

function describe(state: SimState, target: PointTarget): Omit<HoverText, 'action'> | null {
  switch (target.kind) {
    case 'tile': return describeGround(state, target.x, target.y);
    case 'node': {
      const node = state.map.nodes.get(target.id);
      if (!node) return null;
      if (fogAt(state, node) === Fog.Hidden) return UNKNOWN;
      const good = NATIONS[playerNation(state)].goods[node.good];
      const facts = [`${good}: ${Math.ceil(node.amount)} von ${Math.ceil(node.maxAmount)}`];
      if (isMarked(state, playerRealm(state), node.id)) facts.push(markedNote(node));
      return { title: NODE_LABELS[node.kind], facts };
    }
    case 'building': {
      const building = buildingById(state, target.id);
      const city = cityOfBuilding(state, target.id);
      return building && city ? describeHouse(state, building, city) : null;
    }
    case 'rubble': {
      const rubble = state.rubble.find(({ id }) => id === target.id);
      return rubble ? { title: 'Bauschutt', facts: [`Stein: ${Math.ceil(rubble.stone)} von ${Math.ceil(rubble.maxStone)}`] } : null;
    }
    case 'animal': {
      const animal = state.animals.find(({ id }) => id === target.id);
      if (!animal || fogAt(state, animal) !== Fog.Visible) return null;
      return { title: ANIMAL_LABELS[animal.kind], facts: [`Wildtier, ${ANIMAL_ACTIVITY[animal.activity]}`] };
    }
    case 'criminal': {
      const criminal = state.criminals.find(({ id }) => id === target.id);
      if (!criminal || fogAt(state, criminal) !== Fog.Visible) return null;
      const loot = lootOf(criminal);
      const facts = [`Er ${CRIMINAL_ACTIVITY[criminal.activity]}`];
      if (loot) facts.push(`Beute: ${loot}`);
      return { title: 'Krimineller', facts: [...facts, 'Ein Polizist kann ihn fangen.'] };
    }
    case 'citizen': {
      const citizen = state.citizens.find(({ id }) => id === target.id);
      if (!citizen) return null;
      const foreign = foreignCity(state, citizen.cityId);
      if (foreign && fogAt(state, citizen) !== Fog.Visible) return null;
      if (foreign) return { title: citizen.name, facts: [PROFESSIONS[citizen.profession].name, `Wohnt in ${foreign.name}`] };
      const training = describeTraining(state, citizen.id);
      const facts = [`${PROFESSIONS[citizen.profession].name}, ${training ? `${training.becomes}, ${training.state}` : TASK_LABELS[citizen.task]}`];
      if (citizen.carrying) facts.push(`Trägt ${NATIONS[citizen.nation].goods[citizen.carrying]}`);
      return { title: citizen.name, facts };
    }
    case 'unit': {
      const unit = state.units.find(({ id }) => id === target.id);
      if (!unit) return null;
      const foreign = foreignRealm(state, target);
      if (foreign !== null && fogAt(state, unit) !== Fog.Visible) return null;
      const facts = [`Leben: ${formatPercent(unit.maxHp > 0 ? unit.hp / unit.maxHp : 0)}`];
      if (unit.star !== 'none') facts.push(describeStar(unit));
      return { title: unitDef(unit.unitId).name, facts: foreign === null ? facts : [...facts, ...foreignFacts(state, foreign)] };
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

/** Ohne Platz im Lager nimmt niemand die Arbeit auf, der Befehl führt dann nur hin. */
function gathering(state: SimState, { cityId }: Commanded, good: GoodId, units: number, work: string): string {
  const storage = cityById(state, cityId)?.storage;
  return storage && Math.floor(storage.capacityPerGood - storage.stock[good]) >= units ? work : 'nur hingehen, das Lager ist voll';
}

/** Ein Bürger, der einen Befehl bekommen soll. */
export type Commanded = Pick<CitizenState, 'id' | 'profession' | 'cityId'>;

/** Wer mit passendem Beruf auf ein Gebäude geschickt wird, übernimmt es, auch von jemand anderem. */
function takeOver(state: SimState, { operatorId, type }: BuildingState, { id, profession }: Commanded): string | null {
  if (id === operatorId) return 'zurück an die Arbeit gehen';
  if (BUILDINGS[type].operator !== profession || trainingOrders(state).has(id)) return null;
  const holder = state.citizens.find((citizen) => citizen.id === operatorId);
  return holder ? `Betrieb übernehmen und ${holder.name} ablösen` : 'Betrieb übernehmen';
}

/** Arbeit, die ein Bürger am Ziel aufnimmt, null wenn er nur hingeht. */
function workFor(state: SimState, citizen: Commanded, target: PointTarget): string | null {
  const { profession } = citizen;
  switch (target.kind) {
    case 'node': {
      const node = state.map.nodes.get(target.id);
      if (!node) return null;
      if (profession === 'woodcutter' && node.good === 'wood') return 'diesen Baum fällen';
      return profession === 'stonemason' && node.good === 'stone' ? gathering(state, citizen, 'stone', 1, 'Stein brechen') : null;
    }
    case 'rubble': return profession === 'stonemason' ? gathering(state, citizen, 'stone', 1, 'Bauschutt verwerten') : null;
    case 'animal': {
      const animal = state.animals.find(({ id }) => id === target.id);
      return animal && profession === 'hunter' ? gathering(state, citizen, 'food', MEAT[animal.kind], 'jagen') : null;
    }
    case 'building': {
      const building = buildingById(state, target.id);
      const city = cityOfBuilding(state, target.id);
      if (!building || !city) return null;
      if (city.id !== citizen.cityId) {
        const isOwn = city.realmId === cityById(state, citizen.cityId)?.realmId;
        return building.type === 'townHall' && isOwn ? `nach ${city.name} umziehen` : null;
      }
      if (building.status === 'site') return profession === 'builder' ? 'hier bauen' : null;
      return takeOver(state, building, citizen);
    }
    case 'criminal': return profession === 'policeman' ? 'fangen' : null;
    case 'tile': case 'citizen': case 'unit': return null;
  }
}

/**
 * Was ein Befehl dort bewirkt, null wenn nichts. In einer Gruppe zählt die erste passende Arbeit.
 * Unerforschtes bekommt immer denselben Text, sonst verriete er Wasser.
 */
export function describeCommand(state: SimState, target: PointTarget, citizens: readonly Commanded[]): string | null {
  const node = target.kind === 'node' ? state.map.nodes.get(target.id) : undefined;
  if (node && fogAt(state, node) === Fog.Hidden) return 'hierher gehen';
  // Gehört der Betreiber zur Gruppe, bleibt er es.
  const building = target.kind === 'building' ? buildingById(state, target.id) : null;
  const operator = citizens.find(({ id }) => id === building?.operatorId);
  for (const citizen of operator ? [operator] : citizens) {
    const work = workFor(state, citizen, target);
    if (work) return work;
  }
  switch (target.kind) {
    case 'tile':
      if (fogAt(state, target) === Fog.Hidden || !isWater(state, target.x, target.y)) return 'hierher gehen';
      return shoreNearby(state, target.x, target.y) ? 'ans Ufer gehen' : null;
    case 'node': case 'rubble': return 'hierher gehen';
    case 'building': return 'zum Eingang gehen';
    case 'animal': return 'zum Tier gehen';
    case 'citizen': case 'criminal': case 'unit': return 'dorthin gehen';
  }
}

/** Wer in der Schule sitzt, lernt weiter und nimmt keine Befehle an. */
export function isTaught(state: SimState, citizenId: number): boolean {
  return trainingOrders(state).get(citizenId)?.arrived ?? false;
}

/** `patrolling`: Der nächste Linksklick setzt das Ziel einer Patrouille. */
export function describeHover(state: SimState, selection: Selection | null, target: PointTarget, patrolling = false): HoverText | null {
  const text = describe(state, target);
  if (!text) return null;
  if (patrolling) return { ...text, action: 'Linksklick: Patrouille bis hierher' };
  const troops = selectedUnits(selection);
  const player = playerRealm(state).id;
  const units = state.units.filter(({ id, realmId }) => realmId === player && troops.includes(id));
  if (units.length > 0) {
    if (target.kind === 'unit' && units.length === 1 && units[0]?.id === target.id) return { ...text, action: null };
    const { effect, reason } = describeUnitCommand(state, target, units, foreignRealm(state, target));
    return { ...text, facts: reason ? [...text.facts, reason] : text.facts, action: effect ? `Rechtsklick: ${effect}` : null };
  }
  const chosen = selectedCitizens(selection).filter((id) => isOwnCitizen(state, id));
  const onItself = target.kind === 'citizen' && chosen.length === 1 && chosen[0] === target.id;
  const citizens = state.citizens.filter(({ id }) => chosen.includes(id) && !isTaught(state, id));
  const effect = citizens.length > 0 && !onItself ? describeCommand(state, target, citizens) : null;
  return { ...text, action: effect ? `Rechtsklick: ${effect}` : null };
}
