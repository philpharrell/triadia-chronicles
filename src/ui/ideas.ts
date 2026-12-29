/** Vorschläge, wenn nichts drängt, damit ein Neuling neue Möglichkeiten auch findet. */
import type { BuildingId } from '../core/contracts';
import { citiesOf, knows } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { PROFESSIONS } from '../data/professions';
import { FOUNDING_SUPPLIES } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import { unitsOf } from '../data/units';
import { describeBuildOption } from './buildContent';
import type { CityView } from './cityView';
import { trainingOrders } from './economyContent';
import { aBuilding, asObject } from './labels';
import type { Lead } from './leads';
import { raisedBudget } from './moneyContent';
import { buildOrSave, missingTechFor, missingTechForJob } from './unlockContent';

export interface Idea { text: string; lead: Lead }

/** Was sich in jeder Stadt einmal lohnt, das Nützlichste zuerst. */
const WORTHWHILE: readonly BuildingId[] = [
  'warehouse', 'watchtower', 'market', 'embassy', 'mine', 'weaponsmith', 'barracks', 'bank', 'smallOutpost',
];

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

/** Fertige Gebäude, die ohne eine erste Entscheidung nichts tun. */
function firstUseIdeas({ state, city, realm }: CityView): Idea[] {
  const ready = (type: BuildingId): number | null => (
    city.buildings.find((building) => building.type === type && building.status === 'active')?.id ?? null
  );
  const ideas: Idea[] = [];
  const market = ready('market');
  if (market !== null && !Object.values(city.trade).some(({ buy, sell }) => buy || sell)) {
    ideas.push({
      text: `${BUILDINGS.market.names[city.nation]}: Noch wird nichts gehandelt. Wähle dort eine Ware und drücke auf „Verkaufen“ oder „Einkaufen“.`,
      lead: { to: 'building', id: market },
    });
  }
  const barracks = ready('barracks');
  const isArmed = unitsOf(realm.nation, 'barracks').some(({ cost, requiresTech }) => knows(realm, requiresTech) && cost.weapons <= city.storage.stock.weapons);
  const hasTroops = state.units.some(({ realmId }) => realmId === realm.id) || city.buildings.some(({ muster }) => muster.length > 0);
  if (barracks !== null && isArmed && !hasTroops) {
    ideas.push({ text: `${BUILDINGS.barracks.names[city.nation]}: Bilde hier deine erste Einheit aus.`, lead: { to: 'building', id: barracks } });
  }
  return ideas;
}

/** Welche Forschung als Nächstes ein nützliches Gebäude bringt, wenn nichts eingeplant ist. */
export function suggestResearch({ city, realm }: CityView): Idea | null {
  for (const type of WORTHWHILE) {
    const tech = missingTechFor(realm, type);
    if (tech) return { text: `Tipp: „${TECHNOLOGIES[tech].name}“ bringt dir ${aBuilding(type, city.nation)}.`, lead: { to: 'research', tech } };
  }
  return null;
}

export function describeIdeas(view: CityView): Idea[] {
  const { city, realm } = view;
  const founding = foundingIdea(view);
  const type = WORTHWHILE.find((id) => !missingTechFor(realm, id) && !city.buildings.some((building) => building.type === id));
  const building: Idea[] = type
    ? [{ text: `${BUILDINGS[type].names[city.nation]}: ${describeBuildOption(view, type).purpose}. ${buildOrSave(realm, type)}`, lead: { to: 'build', type } }]
    : [];
  const raised = raisedBudget(realm);
  const budget: Idea[] = raised === null ? []
    : [{ text: `Du hast viel Gold übrig. Mit ${raised} Gold je Minute kommt die Forschung schneller voran.`, lead: { to: 'research' } }];
  return [...budget, ...(founding ? [founding] : []), ...firstUseIdeas(view), ...building];
}
