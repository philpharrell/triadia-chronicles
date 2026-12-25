/** Eigene Namen je Volk. Ist die Liste einmal durch, tragen die nächsten Bürger denselben Namen als „der Zweite“. */
import type { NationId } from '../core/contracts';

const NAMES: Record<NationId, readonly string[]> = {
  azurier: [
    'Tüftel Blaubart', 'Pilka Rundhut', 'Morbel Zahnrad', 'Fienchen Kessel', 'Bodo Schraubstock',
    'Lunte Moosbach', 'Knolle Warmherd', 'Trudel Kupferknopf', 'Humpel Dampfnas', 'Wilma Pfifferling',
    'Grummel Tonkrug', 'Nieta Federwerk', 'Oskar Stopfpfeife', 'Bimba Hutkrempe', 'Rollo Morchel',
    'Selma Laternchen', 'Quirl Hebelarm', 'Duda Suppenkelle',
  ],
  sylvaris: [
    'Aelwyn Dornlicht', 'Maerith Laubklinge', 'Sioria Goldfarn', 'Tavenna Eibenschild', 'Ysolei Mondrinde',
    'Caelis Windruf', 'Neridra Efeuhand', 'Thessara Hirschblut', 'Oriane Silberbirke', 'Velisse Morgentau',
    'Ravenya Speerlied', 'Ilmara Quellgrund', 'Jorinde Falkenaug', 'Elowen Steinrose', 'Fayra Wurzelwacht',
    'Lioba Sommerlaub', 'Zerina Pfeilfeder', 'Meliora Harzkrone',
  ],
  khitari: [
    "Zk'rit", 'Tchakka', 'Ixxil Wabenwart', 'Krrzo', 'Vexikit',
    'Szirra Bernstein', 'Chitok', 'Qirrix', 'Nakz Sechsbein', 'Tzilli',
    'Orrkhit', 'Zazzik Fühlerlang', 'Rikkti', 'Mxirra', 'Khessik Panzerglanz',
    'Drrix', 'Yikkza', 'Skarrit',
  ],
};

const ORDINALS = ['', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'] as const;

export function citizenName(nation: NationId, index: number): string {
  const names = NAMES[nation];
  const base = names[index % names.length] ?? nation;
  const round = Math.floor(index / names.length);
  return round === 0 ? base : `${base} ${ORDINALS[round] ?? round + 1}`;
}
