import type { SimState, TilePos } from '../core/contracts';
import { Fog } from '../core/contracts';
import { BUILDING_IDS } from '../core/contracts';
import { citiesOf, knows, playerRealm } from '../core/realm';
import { tileIndex } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { CURRENT_PHASE } from '../data/professions';
import { UNITS } from '../data/units';
import { DECOR_KINDS } from '../assets/nature/decor';
import { NODE_VARIANTS } from '../assets/nature/nodes';
import type { SpriteKey } from '../assets/spriteRegistry';
import { STATUS_KINDS } from '../assets/symbols';
import { citizenKey } from './layers/CreatureLayer';
import { buildingKey, isResting, outlineKey, plantationKey, unlitKey } from './layers/buildingArt';
import { nodeKey } from './layers/NatureLayer';
import { unitKey } from './layers/UnitLayer';

/** Grafiken, die schon im ersten Bild da sein sollen. Alles andere entsteht nebenbei. */
export function essentialSprites({ cities, citizens, units, fog, map }: SimState): Set<SpriteKey> {
  const keys = new Set<SpriteKey>(['marker/tile', 'marker/door']);
  for (const kind of ['broadleaf', 'conifer', 'birch', 'rock', 'berries'] as const) {
    for (let i = 0; i < NODE_VARIANTS; i += 1) keys.add(nodeKey(kind, i / NODE_VARIANTS));
  }
  for (const kind of DECOR_KINDS) keys.add(`decor/${kind}`);
  for (const kind of ['deer', 'boar', 'rabbit'] as const) keys.add(`animal/${kind}`);
  for (const kind of STATUS_KINDS) keys.add(`status/${kind}`);
  // Was noch im Nebel liegt, hat Zeit bis zur Entdeckung.
  const known = cities.filter(({ center }) => !fog.enabled || fog.values[tileIndex(map, center.x, center.y)] !== Fog.Hidden);
  for (const { nation } of known) for (const good of ['wood', 'stone'] as const) keys.add(`goods/${nation}/${good}`);
  for (const building of known.flatMap(({ buildings }) => buildings)) {
    keys.add(outlineKey(building));
    if (building.construction < 1) continue;
    keys.add(buildingKey(building));
    if (isResting(building) && building.type !== 'plantation') keys.add(unlitKey(building));
    if (building.type !== 'plantation') continue;
    keys.add(plantationKey(building, isResting(building) ? 'unlit' : 'base'));
    keys.add(plantationKey(building, 'front'));
  }
  const inSight = ({ x, y }: TilePos): boolean => !fog.enabled || fog.values[tileIndex(map, x, y)] === Fog.Visible;
  for (const citizen of citizens) if (inSight(citizen)) keys.add(citizenKey(citizen));
  for (const unit of units) if (inSight(unit)) keys.add(unitKey(unit));
  return keys;
}

/** Was im eigenen Reich als Nächstes zu sehen sein könnte: baubare Gebäude, ihre Betreiber, Polizei und Diebe. */
export function foreseenSprites(state: SimState): SpriteKey[] {
  const realm = playerRealm(state);
  const { nation } = realm;
  const open = BUILDING_IDS.filter((id) => BUILDINGS[id].phase <= CURRENT_PHASE && knows(realm, BUILDINGS[id].requiresTech));
  const buildings = citiesOf(state, realm.id).flatMap((city) => city.buildings);
  const keys: SpriteKey[] = [];
  // Wer gerade ausgebildet wird, tritt bald vor die Tür.
  for (const { unitId } of buildings.flatMap(({ muster }) => muster)) keys.push(unitKey({ nation, unitId }));
  // Zuerst, was schon im Bau ist, dann was man jetzt bauen könnte.
  for (const building of buildings) if (building.construction < 1) keys.push(buildingKey(building));
  if (buildings.some(({ type }) => type === 'police')) keys.push(`chase/${nation}`);
  if (citiesOf(state, realm.id).some(({ morale }) => morale.crime > 4)) keys.push(`criminal/${nation}`, 'status/theft', `goods/${nation}/gold`);
  for (const { type } of buildings) {
    const { operator } = BUILDINGS[type];
    if (operator) keys.push(`citizen/${nation}/${operator}`);
  }
  const camps = new Set(buildings.filter(({ construction }) => construction >= 1).map(({ type }) => type));
  for (const { id, nation: people, trainedAt, requiresTech } of UNITS) {
    if (people === nation && camps.has(trainedAt) && knows(realm, requiresTech)) keys.push(unitKey({ nation, unitId: id }));
  }
  for (const id of open) keys.push(`site/${nation}/${id}-0`, `building/${nation}/${id}`);
  return [...new Set(keys)];
}
