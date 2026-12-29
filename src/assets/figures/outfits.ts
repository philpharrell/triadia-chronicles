import type { NationId, ProfessionId } from '../../core/contracts';
import type { Motion } from './poses';

export type Tool = 'none' | 'axe' | 'pick' | 'hammer' | 'spear' | 'hoe' | 'staff' | 'book' | 'club' | 'mug' | 'paper' | 'flag' | 'spyglass' | 'purse' | 'crowbar' | 'bow' | 'dipper'
  | 'sword' | 'longsword' | 'maul' | 'crossbow' | 'torch' | 'bomb' | 'claws' | 'axes' | 'rod' | 'orb' | 'potion' | 'flame';
export type Hat = 'cap' | 'pointed' | 'straw' | 'hood' | 'helmet' | 'top' | 'band' | 'mitre' | 'kettle' | 'crested' | 'wizard' | 'spikes' | 'blossom';
/** Was zusätzlich am Körper getragen wird. */
export type Gear = 'none' | 'frame' | 'apron' | 'quiver' | 'basket' | 'cloak' | 'pack' | 'satchel' | 'shield' | 'honey' | 'powder' | 'still' | 'ember';

export interface Outfit {
  cloth: string; trim: string; hat: Hat; hatColor: string; tool: Tool; gear: Gear; motion: Motion; mask?: string;
  /** Farbe von Brustpanzer und Schulterplatten. */
  armor?: string;
  /** Langes Gewand auch ohne einen der gelehrten Berufe. */
  robe?: boolean;
  /** Leuchtfarbe von Stab, Kugel oder Flasche. */
  glow?: string;
  hair?: string;
  /** Fläche und Zeichen des Schilds. */
  crest?: readonly [string, string];
}

/** Kleidung, Werkzeug und Arbeitsbewegung machen den Beruf auf einen Blick erkennbar. */
export const OUTFITS: Record<ProfessionId, Outfit> = {
  carrier: { cloth: '#c98a4b', trim: '#7a4c33', hat: 'cap', hatColor: '#d8573f', tool: 'none', gear: 'frame', motion: 'gather' },
  builder: { cloth: '#e0a93c', trim: '#7a5230', hat: 'helmet', hatColor: '#f2c94e', tool: 'hammer', gear: 'apron', motion: 'hammer' },
  woodcutter: { cloth: '#b8453a', trim: '#4f3428', hat: 'band', hatColor: '#4f7a3f', tool: 'axe', gear: 'none', motion: 'chop' },
  stonemason: { cloth: '#7d8798', trim: '#4a4552', hat: 'cap', hatColor: '#a9a3b2', tool: 'pick', gear: 'none', motion: 'mine' },
  hunter: { cloth: '#5c7a3c', trim: '#6b4630', hat: 'pointed', hatColor: '#46642f', tool: 'spear', gear: 'quiver', motion: 'thrust' },
  scholar: { cloth: '#6a4c9c', trim: '#e2b93b', hat: 'top', hatColor: '#4b3478', tool: 'book', gear: 'none', motion: 'tend' },
  planter: { cloth: '#8fae4c', trim: '#7a5230', hat: 'straw', hatColor: '#ecc766', tool: 'hoe', gear: 'basket', motion: 'plant' },
  scout: { cloth: '#3f8a86', trim: '#e6d3a2', hat: 'hood', hatColor: '#2d6c70', tool: 'spyglass', gear: 'cloak', motion: 'look' },
  trader: { cloth: '#b2568a', trim: '#f0c452', hat: 'top', hatColor: '#8a3c6c', tool: 'none', gear: 'none', motion: 'gather' },
  diplomat: { cloth: '#f0e6d2', trim: '#c9a13b', hat: 'mitre', hatColor: '#c9a13b', tool: 'paper', gear: 'cloak', motion: 'tend' },
  policeman: { cloth: '#38588f', trim: '#f0c452', hat: 'helmet', hatColor: '#2b4675', tool: 'club', gear: 'none', motion: 'hammer' },
  innkeeper: { cloth: '#f3e4c8', trim: '#a85a34', hat: 'band', hatColor: '#c9503c', tool: 'mug', gear: 'apron', motion: 'tend' },
  newsboy: { cloth: '#8a6a4c', trim: '#e8dcc0', hat: 'cap', hatColor: '#6d5a4c', tool: 'paper', gear: 'satchel', motion: 'raise' },
  banker: { cloth: '#3b3f52', trim: '#f0c452', hat: 'top', hatColor: '#262a3c', tool: 'purse', gear: 'none', motion: 'tend' },
  priest: { cloth: '#fff3dc', trim: '#e2b93b', hat: 'mitre', hatColor: '#fff0cc', tool: 'staff', gear: 'cloak', motion: 'tend' },
  weaponsmith: { cloth: '#6b4a3a', trim: '#2f2a34', hat: 'band', hatColor: '#a8402f', tool: 'hammer', gear: 'apron', motion: 'hammer' },
  cityFounder: { cloth: '#d86f35', trim: '#fff0cc', hat: 'top', hatColor: '#a84a28', tool: 'flag', gear: 'pack', motion: 'raise' },
};

/** Wo ein Volk seinen Beruf mit eigenem Gerät ausübt. */
const NATIVE: Record<NationId, Partial<Record<ProfessionId, Partial<Outfit>>>> = {
  azurier: { carrier: { gear: 'basket' } },
  sylvaris: { hunter: { tool: 'bow', motion: 'shoot' }, policeman: { tool: 'spear', gear: 'shield', motion: 'thrust' }, scout: { gear: 'quiver' } },
  khitari: { planter: { tool: 'dipper', gear: 'honey' } },
};
const DRESSED = new Map<string, Outfit>();

/** Ausrüstung eines Berufs in einem Volk. */
export function outfitOf(nation: NationId, profession: ProfessionId): Outfit {
  const key = `${nation}/${profession}`;
  const known = DRESSED.get(key);
  if (known) return known;
  const outfit = { ...OUTFITS[profession], ...NATIVE[nation][profession] };
  DRESSED.set(key, outfit);
  return outfit;
}

const ROBED = new Set<ProfessionId>(['scholar', 'priest', 'diplomat', 'banker', 'trader']);
/** Trägt der Beruf ein langes Gewand? */
export const isRobed = ({ cloth, robe }: Outfit): boolean => robe ?? [...ROBED].some((id) => OUTFITS[id].cloth === cloth);

/** Kriminelle tragen Kapuze, Augenbinde und Brecheisen. */
export const CRIMINAL: Outfit = { cloth: '#4d4a5e', trim: '#8a3b34', hat: 'hood', hatColor: '#34313f', tool: 'crowbar', gear: 'none', motion: 'pry', mask: '#221c2a' };
