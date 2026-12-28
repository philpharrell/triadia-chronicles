import type { BuildingState, PointTarget } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { FINANCE_CYCLE_SECONDS, FOOD_PER_SPECIAL, GROWTH_MOTIVATION, MEAL_SECONDS } from '../data/rules';
import type { CityView } from './cityView';
import { balanceOf, foodLasts } from './economyContent';
import { formatDuration, formatPercent, formatSigned } from './format';

/** Zeile aus Bezeichnung und Wert. Mit `target` wird der Wert zum Sprung dorthin. */
export interface Row { label: string; value: string; target?: PointTarget }

/** Ab diesem Wert ist ein Beet reif. */
const RIPE = 1;

export function missingMaterial({ type, delivered }: BuildingState): string[] {
  const { cost } = BUILDINGS[type];
  const missing: string[] = [];
  if (delivered.wood < cost.wood) missing.push('Holz');
  if (delivered.stone < cost.stone) missing.push('Stein');
  return missing;
}

function siteStatus(building: BuildingState): string {
  if (building.issue === 'builder') return 'Baustelle: Es fehlt ein Baumeister';
  if (building.issue === 'materials') return `Baustelle wartet auf ${missingMaterial(building).join(' und ') || 'Material'}`;
  return `Im Bau, ${formatPercent(building.construction)} geschafft`;
}

/** Zustand eines Gebäudes in klaren Worten. */
export function describeStatus(building: BuildingState): string {
  if (building.paused) return 'Pausiert, ohne Wirkung und Unterhalt';
  if (building.status === 'site') return siteStatus(building);
  if (building.status === 'waiting' && building.operatorId !== null) return 'Der Betreiber ist unterwegs hierher';
  if (building.status === 'waiting' || building.issue === 'operator') return 'Dem Gebäude fehlt ein Betreiber';
  switch (building.issue) {
    case 'raided': return 'Tiere fressen die Beete leer';
    case 'storageFull': return 'In Betrieb, aber das Lager ist voll';
    case 'gold': return 'In Betrieb, aber das Gold ist aufgebraucht';
    default: return 'In Betrieb';
  }
}

/** Rathaus und Baustellen lassen sich nicht pausieren. */
export function isPausable({ type, status }: BuildingState): boolean {
  return type !== 'townHall' && status !== 'site';
}

export function needsAttention({ status, issue, paused, operatorId }: BuildingState): boolean {
  return !paused && (issue !== null || (status === 'waiting' && operatorId === null));
}

export function ripeBeds({ beds }: BuildingState): number {
  return beds.filter((bed) => bed >= RIPE).length;
}

/** Was dieses Gebäude leistet und kostet, auf der Baustelle das gelieferte Material. */
export function buildingRows(building: BuildingState): Row[] {
  const { cost, upkeep, population, storageBonus } = BUILDINGS[building.type];
  if (building.status === 'site') {
    return [
      { label: 'Holz geliefert', value: `${building.delivered.wood} von ${cost.wood}` },
      { label: 'Stein geliefert', value: `${building.delivered.stone} von ${cost.stone}` },
    ];
  }
  const rows: Row[] = [];
  if (building.beds.length > 0) rows.push({ label: 'Reife Beete', value: `${ripeBeds(building)} von ${building.beds.length}` });
  if (population > 0) rows.push({ label: 'Wohnraum', value: `${population} Bürger` });
  if (storageBonus > 0) rows.push({ label: 'Lagerplatz', value: `+${storageBonus} je Ware` });
  if (upkeep > 0) rows.push({ label: 'Unterhalt', value: building.paused ? 'entfällt' : `${upkeep} Gold` });
  return rows;
}

function growthText({ citizens, city: { population, morale } }: CityView): string {
  if (citizens.length >= population.limit) return 'kein Platz';
  switch (population.hunger) {
    case 'famine': return 'Hungersnot';
    case 'scarce': return 'Nahrung fehlt';
    case 'none': return morale.motivation < GROWTH_MOTIVATION ? 'Stimmung zu schlecht' : formatPercent(population.growth);
  }
}

export function populationRows(view: CityView): Row[] {
  const { citizens, city: { population, storage } } = view;
  const eaten = (citizens.length * 60) / MEAL_SECONDS;
  return [
    { label: 'Bürger', value: `${citizens.length} von ${population.limit}` },
    { label: 'Zuwachs', value: growthText(view) },
    { label: 'Verbrauch', value: `${eaten.toLocaleString('de-DE', { maximumFractionDigits: 1 })} je min` },
    { label: 'Nahrung für', value: storage.stock.food > 0 ? formatDuration(foodLasts(view)) : 'nichts da' },
  ];
}

/** Kasse des ganzen Reichs. */
export function financeRows({ realm: { finance } }: CityView): Row[] {
  return [
    { label: 'Steuern', value: formatSigned(finance.taxIncome + finance.tradeIncome) },
    { label: 'Unterhalt', value: formatSigned(-finance.upkeep) },
    { label: 'Forschung', value: formatSigned(-finance.researchSpending) },
    { label: 'Bilanz', value: formatSigned(balanceOf(finance)) },
    { label: 'Fällig in', value: formatDuration((1 - finance.cycle) * FINANCE_CYCLE_SECONDS) },
  ];
}

/** Erklärt den Schieberegler in einem Satz. */
export function describeConversion({ city: { storage, nation } }: CityView): string {
  const special = NATIONS[nation].goods.special;
  const percent = storage.specialToFoodPercent;
  if (percent <= 0) return `Alles bleibt als ${special} im Lager.`;
  if (percent >= 100) return `Die ganze Ernte wird zu Nahrung, aus 1 werden ${FOOD_PER_SPECIAL}.`;
  return `${percent} % der Ernte werden zu Nahrung, aus 1 werden ${FOOD_PER_SPECIAL}. Der Rest bleibt.`;
}

/** Was „Sofort umwandeln“ jetzt bewirkt. */
export function describeConvertNow({ city: { storage, nation } }: CityView): string {
  const special = Math.floor(storage.stock.special);
  if (special === 0) return 'Es liegt nichts zum Umwandeln im Lager.';
  const used = Math.min(special, Math.floor(Math.max(0, storage.capacityPerGood - storage.stock.food) / FOOD_PER_SPECIAL));
  if (used === 0) return 'Im Lager ist kein Platz für mehr Nahrung.';
  return `${used} ${NATIONS[nation].goods.special} werden zu ${used * FOOD_PER_SPECIAL} Nahrung.`;
}

/** Folgen eines Abrisses, als Hinweis vor dem zweiten Druck. */
export function demolishNote({ status }: BuildingState): string {
  return status === 'site'
    ? 'Zum Abreißen noch einmal drücken. Unverbautes Material kommt zurück ins Lager.'
    : 'Zum Abreißen noch einmal drücken. Zurück bleibt Bauschutt mit der Hälfte des Steins.';
}
