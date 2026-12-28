import type { StrikeState } from '../core/contracts';
import type { EffectKey } from '../assets/effects';

export type Impact = 'spark' | 'burst' | 'fire' | 'magic' | 'splash' | 'heal';
/** Aussehen eines Schlags. */
export interface StrikeStyle {
  /** Geschoss oder null für einen Hieb. */
  missile: EffectKey | null;
  impact: Impact;
  tint: number;
  size: number;
  /** Höhe der Flugbahn in Weltpixeln je Kachel Weg. */
  arc: number;
  spins: boolean;
  /** Farbe der Leuchtspur. */
  trail: number | null;
}

const style = (missile: EffectKey | null, impact: Impact, rest: Partial<StrikeStyle> = {}): StrikeStyle =>
  ({ missile, impact, tint: 0xffffff, size: 1, arc: 0, spins: false, trail: null, ...rest });
const magic = (tint: number, size: number): StrikeStyle => style('orb', 'magic', { tint, size, arc: 1.5, trail: tint });
const potion = (tint: number, size: number): StrikeStyle => style('flask', 'magic', { tint, size, arc: 8, spins: true, trail: tint });

const ARROW = style('arrow', 'spark', { arc: 3.4 });
const BLADE = style(null, 'spark', { tint: 0xfff2cf });
const STONE = style('stone', 'burst', { arc: 11, size: 1.15, spins: true });
const BREATH = style('orb', 'magic', { tint: 0x8fe0ff, size: 0.8, trail: 0x6fcdf2 });

const BY_UNIT: Record<string, StrikeStyle> = {
  sylvarisCrossbow: style('bolt', 'spark', { arc: 1.6 }),
  khitariFireSpitter: style('orb', 'fire', { tint: 0xff8a2e, size: 0.8, arc: 1.2, trail: 0xff6a20 }),
  azurierBlastBeetle: style('bomb', 'burst', { arc: 12, spins: true }),
  sylvarisCannon: style('ball', 'burst', { arc: 3, size: 1.1, trail: 0xe8e0d8 }),
  khitariSpitter: style('glob', 'splash', { arc: 8, trail: 0xc8e04a }),
  azurierMasterMage: magic(0xffa0f0, 1),
  sylvarisMasterAlchemist: potion(0xff9ed0, 1),
  khitariSummoner: magic(0xffa52e, 1),
};
const MAGES: Record<StrikeState['nation'], StrikeStyle> = { azurier: magic(0x7fe3ff, 0.75), sylvaris: potion(0x7ee08a, 0.85), khitari: magic(0xffc34a, 0.75) };
/** Auf mehr Kacheln Abstand schießen Bürger, sonst schlagen sie zu. */
const BLADE_REACH = 1.6;

/** Zuerst nach Einheit, sonst nach Rolle und Volk. */
export function styleOf({ role, nation }: Pick<StrikeState, 'role' | 'nation'>, unitId: string | null, distance: number): StrikeStyle {
  const known = unitId === null ? undefined : BY_UNIT[unitId];
  if (known) return known;
  switch (role) {
    case 'ranged': return ARROW;
    case 'melee': return BLADE;
    case 'saboteur': return style(null, 'fire', { tint: 0xffc078 });
    case 'siege': return STONE;
    case 'healer': return style('petal', 'heal', { arc: 5, spins: true, trail: 0xffc4de });
    case 'mage': return MAGES[nation];
    case 'flyer': return BREATH;
    case 'citizen': return distance > BLADE_REACH ? ARROW : BLADE;
  }
}
