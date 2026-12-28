/** Was bei knapper Nahrung als Nächstes hilft, passend zur Größe der Stadt. */
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { TECHNOLOGIES } from '../data/technologies';
import type { CityView } from './cityView';
import { amountOf, countWorkers, foodLasts } from './economyContent';
import { aBuilding, asObject } from './labels';
import type { Lead } from './leads';
import { buildOrSave, missingTechFor, missingTechForJob } from './unlockContent';

/** Faustregeln für den Rat: So viele Bürger ernährt eine Plantage oder ein Jäger ungefähr mit. */
const CITIZENS_PER_PLANTATION = 8;
const CITIZENS_PER_HUNTER = 10;
/** So lange soll der Vorrat ohne Nachschub mindestens reichen. */
export const SHORT_SUPPLY_SECONDS = 60;
/** Ab so viel Spezialrohstoff lohnt das Umwandeln von Hand. */
const WORTH_CONVERTING = 4;

export interface FoodPlan {
  advice: string;
  lead: Lead;
  /** Der Spieler hat schon alles veranlasst und muss nur warten. */
  isUnderway: boolean;
}

/** Es fehlt Nachschub. Ein fast volles Lager heißt nie knapp, auch wenn es für viele Bürger klein ist. */
export function isFoodShort(view: CityView): boolean {
  const { population, storage } = view.city;
  if (population.hunger !== 'none') return true;
  return foodLasts(view) < SHORT_SUPPLY_SECONDS && amountOf(view, 'food') < storage.capacityPerGood / 2;
}

/** Selbst voll reicht das Lager nur für eine Mahlzeit je Bürger. */
export const isStorageSmall = ({ city, citizens }: CityView): boolean => city.storage.capacityPerGood <= citizens.length;

export function planFood(view: CityView): FoodPlan {
  const { realm, city, citizens } = view;
  const { nation, buildings, storage } = city;
  const todo = (advice: string, lead: Lead): FoodPlan => ({ advice, lead, isUnderway: false });
  const wait = (advice: string, lead: Lead): FoodPlan => ({ advice, lead, isUnderway: true });

  const special = amountOf(view, 'special');
  if (special >= WORTH_CONVERTING && amountOf(view, 'food') < storage.capacityPerGood) {
    return todo(`Im Lager: ${special} ${NATIONS[nation].goods.special}. Drücke im Rathaus auf „Sofort umwandeln“, dann wird Nahrung daraus.`, { to: 'hall' });
  }
  const hunters = countWorkers(view, 'hunter');
  const hunting = missingTechForJob(realm, 'hunter');
  if (hunting) {
    return realm.research.queue.includes(hunting)
      ? wait(`${TECHNOLOGIES[hunting].name} wird schon erforscht. Danach kannst du Jäger ausbilden.`, { to: 'research' })
      : todo(`Erforsche ${TECHNOLOGIES[hunting].name}, dann kannst du in der Schule Jäger ausbilden.`, { to: 'research', tech: hunting });
  }
  const farms = buildings.filter(({ type }) => type === 'plantation');
  // Jäger und Plantagen im Wechsel. So hilft der Rat auch, wenn für eine weitere Plantage kein Platz ist.
  if (hunters < Math.ceil(citizens.length / CITIZENS_PER_HUNTER) && hunters < Math.max(1, farms.length)) {
    return todo(`Bilde in der Schule ${hunters === 0 ? 'einen' : 'noch einen'} ${asObject('hunter')} aus.`, { to: 'school' });
  }

  // Eine Plantage ohne Plantagenbauer bringt nichts, eine weitere erst recht nicht.
  const idle = farms.find(({ status, operatorId, paused }) => status === 'waiting' && operatorId === null && !paused);
  if (idle) return todo(`Teile einen ${asObject('planter')} ein: ${BUILDINGS.plantation.names[nation]} steht still.`, { to: 'building', id: idle.id });
  const site = farms.find(({ status }) => status === 'site');
  if (site) return wait(`Bald hilft ${BUILDINGS.plantation.names[nation]}: im Bau.`, { to: 'building', id: site.id });
  const farming = missingTechFor(realm, 'plantation');
  if (farming && !realm.research.queue.includes(farming)) return todo(buildOrSave(realm, 'plantation'), { to: 'research', tech: farming });
  if (!farming && farms.length < Math.ceil(citizens.length / CITIZENS_PER_PLANTATION)) {
    return todo(buildOrSave(realm, 'plantation', farms.length > 0), { to: 'build', type: 'plantation' });
  }
  if (hunters < Math.ceil(citizens.length / CITIZENS_PER_HUNTER)) {
    return todo(`Bilde in der Schule noch einen ${asObject('hunter')} aus.`, { to: 'school' });
  }
  if (farming) {
    return wait(`${TECHNOLOGIES[farming].name} wird schon erforscht. Danach kannst du ${aBuilding('plantation', nation)} bauen.`, { to: 'research' });
  }
  if (storage.specialToFoodPercent < 100) {
    return todo('Schiebe im Rathaus den Regler beim Umwandeln ganz nach rechts, dann wird die ganze Ernte zu Nahrung.', { to: 'hall' });
  }
  return wait('Du hast alles getan. Baue erst wieder Wohnungen, wenn sich das Lager füllt.', { to: 'hall' });
}
