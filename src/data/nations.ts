import type { NationBonus, NationDef, NationId } from '../core/contracts';

const NO_BONUS: NationBonus = { research: 1, restoreCost: 1, ranged: 1, crops: 1, carrierSpeed: 1 };

/** Die drei spielbaren Völker mit Farben und eigenen Warennamen. */
export const NATIONS: Record<NationId, NationDef> = {
  azurier: {
    id: 'azurier',
    name: 'Azurier',
    tagline: 'Gemütliche Tüftler',
    description:
      'Die blauhäutigen Azurier leben in warmen Rundhäusern mit schiefen Schornsteinen. Sie tüfteln gern, lachen viel und lösen fast jedes Problem mit einem Hammer oder einem Glas Pilzschnaps.',
    colors: { primary: '#2f7fc4', secondary: '#f0b35a', accent: '#d9573b', skin: '#5fa8e0' },
    goods: {
      wood: 'Holz',
      stone: 'Stein',
      food: 'Nahrung',
      iron: 'Eisen',
      weapons: 'Waffen',
      special: 'Pilze',
      luxury: 'Pilzschnaps',
    },
    bonus: { ...NO_BONUS, research: 1.1, restoreCost: 0.8 },
    bonusText: 'Forscht 10 % schneller und restauriert 20 % günstiger.',
  },
  sylvaris: {
    id: 'sylvaris',
    name: 'Sylvaris',
    tagline: 'Stolze Waldkriegerinnen',
    description:
      'Die Sylvaris bauen elegante Tempel aus Holz und hellem Stein, geschmückt mit grünen und goldenen Bannern. Sie sind diszipliniert, treffsicher und haben eine heimliche Schwäche für Schokotörtchen.',
    colors: { primary: '#2f8a4e', secondary: '#e2b93b', accent: '#f3ead2', skin: '#d9a77c' },
    goods: {
      wood: 'Holz',
      stone: 'Stein',
      food: 'Nahrung',
      iron: 'Eisen',
      weapons: 'Waffen',
      special: 'Kakao',
      luxury: 'Schokotörtchen',
    },
    bonus: { ...NO_BONUS, ranged: 1.15, crops: 1.15 },
    bonusText: 'Jägerinnen treffen 15 % weiter und stärker, Plantagen wachsen 15 % schneller.',
  },
  khitari: {
    id: 'khitari',
    name: 'Khitari',
    tagline: 'Geflügelte Waben-Insektoide',
    description:
      'Die Khitari wohnen in organischen Kuppeln aus Chitin und bernsteingelben Waben. Sie hüten goldenen Honig, arbeiten im Schwarm und feiern ihre Erfolge bei einem Krug Honigmet.',
    colors: { primary: '#d98e1f', secondary: '#5b3a1e', accent: '#ffd36b', skin: '#a8743a' },
    goods: {
      wood: 'Holz',
      stone: 'Stein',
      food: 'Nahrung',
      iron: 'Eisen',
      weapons: 'Waffen',
      special: 'Goldhonig',
      luxury: 'Honigmet',
    },
    bonus: { ...NO_BONUS, carrierSpeed: 1.15 },
    bonusText: 'Träger laufen und tragen dank ihrer Flügel 15 % schneller.',
  },
};
