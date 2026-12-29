/** Genussmittel fremder Völker im Lager. */
import { NATION_IDS } from '../core/contracts';
import { NATIONS } from '../data/nations';
import type { CityView } from './cityView';
import { withNation } from './labels';

export interface Delicacy { name: string; amount: number; origin: string }

export const DELICACY_HINT = 'Deine Bürger verbrauchen es langsam. Solange etwas davon da ist, steigt die Stimmung stark. Weiterverkaufen geht nicht.';

/** Nur, was wirklich im Lager liegt. Angebrochenes zählt als Stück. */
export const describeDelicacies = ({ city: { storage: { delicacies } } }: CityView): Delicacy[] => (
  NATION_IDS.filter((id) => delicacies[id] > 0).map((id) => ({
    name: NATIONS[id].goods.luxury, amount: Math.ceil(delicacies[id]), origin: `Aus dem Handel ${withNation(id)}`,
  }))
);
