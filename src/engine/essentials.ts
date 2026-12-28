import type { SimState } from '../core/contracts';
import { Fog } from '../core/contracts';
import { BUILDING_IDS } from '../core/contracts';
import { citiesOf, knows, playerRealm } from '../core/realm';
import { tileIndex } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { CURRENT_PHASE } from '../data/professions';
import { DECOR_KINDS } from '../assets/nature/decor';
import { NODE_VARIANTS } from '../assets/nature/nodes';
import type { SpriteKey } from '../assets/spriteRegistry';
import { STATUS_KINDS } from '../assets/symbols';
import { citizenKey } from './layers/CreatureLayer';
import { buildingKey, isResting, outlineKey } from './layers/buildingArt';
import { nodeKey } from './layers/NatureLayer';

/** Grafiken, die schon im ersten Bild da sein sollen. Alles andere entsteht nebenbei. */
export function essentialSprites({ cities, citizens, fog, map }: SimState): Set<SpriteKey> {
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
    if (isResting(building) && building.type !== 'plantation') keys.add(`unlit/${building.nation}/${building.type}`);
    if (building.type !== 'plantation') continue;
    keys.add(`plantation/${building.nation}/${isResting(building) ? 'unlit' : 'base'}`);
    keys.add(`plantation/${building.nation}/front`);
  }
  for (const citizen of citizens) keys.add(citizenKey(citizen));
  return keys;
}

/** Was im eigenen Reich als Nächstes zu sehen sein könnte: baubare Gebäude, ihre Betreiber, Polizei und Diebe. */
export function foreseenSprites(state: SimState): SpriteKey[] {
  const realm = playerRealm(state);
  const { nation } = realm;
  const open = BUILDING_IDS.filter((id) => BUILDINGS[id].phase <= CURRENT_PHASE && knows(realm, BUILDINGS[id].requiresTech));
  const buildings = citiesOf(state, realm.id).flatMap((city) => city.buildings);
  const keys: SpriteKey[] = [];
  // Zuerst, was schon im Bau ist, dann was man jetzt bauen könnte.
  for (const { type, construction } of buildings) if (construction < 1) keys.push(`building/${nation}/${type}`);
  if (buildings.some(({ type }) => type === 'police')) keys.push(`chase/${nation}`);
  if (citiesOf(state, realm.id).some(({ morale }) => morale.crime > 4)) keys.push(`criminal/${nation}`, 'status/theft', `goods/${nation}/gold`);
  for (const { type } of buildings) {
    const { operator } = BUILDINGS[type];
    if (operator) keys.push(`citizen/${nation}/${operator}`);
  }
  for (const id of open) keys.push(`site/${nation}/${id}-0`, `building/${nation}/${id}`);
  return [...new Set(keys)];
}
