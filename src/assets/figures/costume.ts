import type { NationId, ProfessionId } from '../../core/contracts';
import { NATIONS } from '../../data/nations';
import type { Rgb } from '../kit/color';
import { mix } from '../kit/color';
import type { Outfit } from './outfits';
import { isRobed, OUTFITS } from './outfits';

/** Aussehen innerhalb eines Berufs: Haut, Haar und Frisur. */
export type Look = 0 | 1 | 2;
/** Häufige Berufe kommen in mehreren gemalten Varianten vor, seltene nur in einer. */
const LOOKS: Partial<Record<ProfessionId, number>> = { carrier: 3, builder: 2, woodcutter: 2, stonemason: 2, hunter: 2, planter: 2 };

/** Gleichbleibendes Aussehen eines Bürgers. */
export const lookOf = (profession: ProfessionId, id: number): Look => ((id * 7 + (id >> 2)) % (LOOKS[profession] ?? 1)) as Look;

/** Farben und Schnitt der Kleidung, abgeleitet aus Volk und Beruf. */
export interface Costume {
  skin: string;
  hair: string;
  /** Hemd, Tunika oder Weste und die kräftige Erkennungsfarbe des Berufs. */
  body: string | Rgb;
  accent: string;
  /** Hemd unter Weste und Schürze. */
  shirt: string;
  thigh: string;
  shin: string;
  shoe: string;
  upperArm: string;
  forearm: string;
  /** Langes Gewand für Gelehrte, Priester und Kaufleute. */
  robe: boolean;
}

const ORDER = Object.values(OUTFITS).map(({ cloth }) => cloth);

const BLUE = ['#5fa8e0', '#74b8ea', '#4f97d2'] as const;
const WHITE_TO_BROWN = ['#dfe4ea', '#c8743a', '#6b4030'] as const;
const LINEN = ['#ece0c6', '#e2d2b2', '#dfe2dc'] as const;
const NATURAL = ['#eab48a', '#a8714c', '#f6d0ac', '#875638', '#d59c6e'] as const;
const TRESSES = ['#a8481f', '#2a1c1c', '#c9702c', '#33211e', '#e6b455'] as const;
const AMBER = ['#ea9434', '#d9802a', '#f0a848'] as const;

/** Kleidung samt Rüstung: Armschienen tragen die Farbe des Panzers. */
export function costumeOf(nation: NationId, outfit: Outfit, look: Look): Costume {
  const costume = clothesOf(nation, outfit, look);
  return { ...costume, hair: outfit.hair ?? costume.hair, forearm: outfit.armor ?? costume.forearm };
}

function clothesOf(nation: NationId, outfit: Outfit, look: Look): Costume {
  const { cloth } = outfit;
  const robe = isRobed(outfit);
  if (nation === 'azurier') {
    const skin = BLUE[look];
    return {
      skin, hair: WHITE_TO_BROWN[look], body: cloth, accent: cloth, robe, shirt: outfit.mask ? cloth : LINEN[look],
      thigh: robe ? cloth : '#4b5c70', shin: robe ? cloth : '#4b5c70', shoe: '#7c4a2c', upperArm: robe || outfit.mask ? cloth : outfit.armor ? cloth : LINEN[look], forearm: robe ? cloth : skin,
    };
  }
  if (nation === 'sylvaris') {
    const tone = (Math.max(0, ORDER.indexOf(cloth)) * 2 + look) % NATURAL.length;
    const skin = NATURAL[tone] ?? NATURAL[0];
    const { primary } = NATIONS.sylvaris.colors;
    return {
      skin, hair: TRESSES[tone] ?? TRESSES[0], body: robe ? cloth : mix(primary, cloth, outfit.mask ? 0.9 : 0.12), accent: cloth, robe, shirt: '#efe2c4',
      thigh: outfit.mask ? '#3f3c4e' : robe ? cloth : '#4f7a3e', shin: outfit.mask ? '#3f3c4e' : robe ? cloth : '#4f7a3e', shoe: '#6d4228', upperArm: robe ? cloth : skin, forearm: '#80502f',
    };
  }
  const skin = AMBER[look];
  return {
    skin, hair: '#5b3a1e', body: robe ? cloth : mix('#75513a', cloth, outfit.mask ? 0.9 : 0.25), accent: cloth, robe, shirt: '#efe2c4',
    thigh: robe ? cloth : '#c9702a', shin: '#bd6526', shoe: '#8a4a20', upperArm: robe ? cloth : '#cf762c', forearm: '#c9702a',
  };
}
