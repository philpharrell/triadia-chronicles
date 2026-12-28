/** Maße der Einheiten auf der Karte. Ohne Malcode, damit Treffer und Lebensbalken sie ohne Grafik kennen. */
import type { NationId } from '../../core/contracts';
import type { Stature } from './bodies';
import { STATURE } from './bodies';

/** Soldaten stehen um diesen Faktor größer da als Bürger. */
export const UNIT_GROW = 1.17;

export type UnitSize = Pick<Stature, 'top' | 'half' | 'shadow' | 'ring' | 'strides'> & {
  /** Flughöhe über dem Boden in Weltpixeln. */
  lift: number;
};

/** Kreaturen und Maschinen mit eigenen Maßen. */
const BEASTS: Record<string, UnitSize> = {
  azurierBlastBeetle: { top: 38, half: 17, shadow: 1.24, ring: 1.6, strides: 0.75, lift: 0 },
  azurierSkyDrake: { top: 40, half: 20, shadow: 1.1, ring: 1.5, strides: 0.62, lift: 44 },
  azurierNectarHealer: { top: 54, half: 15, shadow: 1.12, ring: 1.5, strides: 0.72, lift: 0 },
  sylvarisCatapult: { top: 48, half: 25, shadow: 1.6, ring: 2, strides: 0.9, lift: 0 },
  sylvarisCannon: { top: 40, half: 22, shadow: 1.4, ring: 1.8, strides: 0.9, lift: 0 },
  khitariSaboteurBeetle: { top: 27, half: 17, shadow: 1.16, ring: 1.55, strides: 0.72, lift: 0 },
  khitariSpitter: { top: 50, half: 18, shadow: 1.24, ring: 1.6, strides: 0.6, lift: 0 },
  khitariBroodGuard: { top: 60, half: 20, shadow: 1.4, ring: 1.75, strides: 0.56, lift: 0 },
};
/** Besonders kräftige oder ehrwürdige Gestalten. */
export const BULK: Record<string, number> = { azurierHammerer: 1.1, azurierMasterMage: 1.06, sylvarisMasterAlchemist: 1.04, khitariBerserker: 1.1, khitariSummoner: 1.06 };

export function unitSize(unitId: string, nation: NationId): UnitSize {
  const beast = BEASTS[unitId];
  if (beast) return beast;
  const { top, half, shadow, ring, strides } = STATURE[nation];
  const grow = UNIT_GROW * (BULK[unitId] ?? 1);
  return { top: top * grow, half: half * grow, shadow: shadow * grow, ring: ring * grow, strides: strides / grow, lift: 0 };
}
