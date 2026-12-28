/** Vorschläge, wenn nichts drängt, damit ein Neuling neue Möglichkeiten auch findet. */
import type { BuildingId } from '../core/contracts';
import { citiesOf } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { PROFESSIONS } from '../data/professions';
import { FOUNDING_SUPPLIES } from '../data/rules';
import { describeBuildOption } from './buildContent';
import type { CityView } from './cityView';
import { trainingOrders } from './economyContent';
import { asObject } from './labels';
import type { Lead } from './leads';
import { buildOrSave, missingTechFor, missingTechForJob } from './unlockContent';

export interface Idea { text: string; lead: Lead }

/** Was sich in jeder Stadt einmal lohnt, das Nützlichste zuerst. */
const WORTHWHILE: readonly BuildingId[] = ['warehouse', 'bank', 'watchtower'];

/** Eine zweite Stadt, sobald sie erforscht ist und solange es nur eine gibt. */
function foundingIdea({ state, realm }: CityView): Idea | null {
  const cities = citiesOf(state, realm.id);
  if (missingTechForJob(realm, 'cityFounder') || cities.length > 1) return null;
  const homes = new Set(cities.map(({ id }) => id));
  const founder = state.citizens.find(({ profession, cityId }) => profession === 'cityFounder' && homes.has(cityId));
  if (founder) {
    return { text: 'Dein Stadtgründer ist bereit. Klicke hier und drücke dann unten auf „Stadt gründen“.', lead: { to: 'citizen', id: founder.id } };
  }
  if ([...trainingOrders(state).values()].some(({ target }) => target === 'cityFounder')) return null;
  const missing = PROFESSIONS.cityFounder.cost + FOUNDING_SUPPLIES.gold - Math.floor(realm.finance.gold);
  return missing > 0
    ? { text: `Du kannst bald eine zweite Stadt gründen. Spare dafür noch ${missing} Gold.`, lead: { to: 'research' } }
    : { text: `Du kannst eine zweite Stadt gründen. Bilde in der Schule einen ${asObject('cityFounder')} aus.`, lead: { to: 'school' } };
}

export function describeIdeas(view: CityView): Idea[] {
  const { city, realm } = view;
  const founding = foundingIdea(view);
  const type = WORTHWHILE.find((id) => !missingTechFor(realm, id) && !city.buildings.some((building) => building.type === id));
  const building: Idea[] = type
    ? [{ text: `${BUILDINGS[type].names[city.nation]}: ${describeBuildOption(view, type).purpose}. ${buildOrSave(realm, type)}`, lead: { to: 'build', type } }]
    : [];
  return founding ? [founding, ...building] : building;
}
