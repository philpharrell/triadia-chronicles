import type { SimState } from '../core/contracts';
import { DECOR_KINDS } from '../assets/nature/decor';
import { NODE_VARIANTS } from '../assets/nature/nodes';
import type { SpriteKey } from '../assets/spriteRegistry';
import { STATUS_KINDS } from '../assets/symbols';
import { citizenKey } from './layers/CreatureLayer';
import { buildingKey, isResting, outlineKey } from './layers/buildingArt';
import { nodeKey } from './layers/NatureLayer';

/** Grafiken, die schon im ersten Bild da sein sollen. Alles andere entsteht nebenbei. */
export function essentialSprites({ settlement, citizens }: SimState): Set<SpriteKey> {
  const keys = new Set<SpriteKey>(['marker/tile', 'marker/door']);
  for (const kind of ['broadleaf', 'conifer', 'birch', 'rock', 'berries'] as const) {
    for (let i = 0; i < NODE_VARIANTS; i += 1) keys.add(nodeKey(kind, i / NODE_VARIANTS));
  }
  for (const kind of DECOR_KINDS) keys.add(`decor/${kind}`);
  for (const kind of ['deer', 'boar', 'rabbit'] as const) keys.add(`animal/${kind}`);
  for (const kind of STATUS_KINDS) keys.add(`status/${kind}`);
  for (const good of ['wood', 'stone'] as const) keys.add(`goods/${settlement.nation}/${good}`);
  for (const building of settlement.buildings) {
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
