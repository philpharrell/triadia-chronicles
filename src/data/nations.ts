import type { NationDef, NationId } from '../core/contracts';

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
  },
  khitari: {
    id: 'khitari',
    name: 'Khitari',
    tagline: 'Clevere Insektoide',
    description:
      'Die Khitari wohnen in organischen Kuppeln aus Chitin und bernsteingelben Waben. Sie denken schnell, arbeiten im Schwarm und feiern ihre Erfolge bei einer guten Rauchstange.',
    colors: { primary: '#d98e1f', secondary: '#5b3a1e', accent: '#ffd36b', skin: '#a8743a' },
    goods: {
      wood: 'Holz',
      stone: 'Stein',
      food: 'Nahrung',
      iron: 'Eisen',
      weapons: 'Waffen',
      special: 'Rauchmaden',
      luxury: 'Rauchstangen',
    },
  },
};
