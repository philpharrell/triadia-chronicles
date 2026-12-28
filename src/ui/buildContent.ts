import type { BuildingId, NationId, PlacementCheck, PlacementProblem, TechId } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { FOUNDING_SUPPLIES } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import type { CityView } from './cityView';
import { amountOf } from './economyContent';
import type { IconName } from './icons';
import { REFUSALS } from './messages';
import { missingTechFor } from './unlockContent';

/** Spalten des Baumenüs. Ein Rathaus entsteht nur, wenn ein Stadtgründer eine Stadt gründet. */
const GROUPS: readonly { title: string; types: readonly BuildingId[] }[] = [
  { title: 'Wohnen', types: ['smallHouse', 'largeHouse'] },
  { title: 'Vorräte', types: ['warehouse', 'plantation', 'luxuryFactory', 'mine', 'weaponsmith'] },
  { title: 'Wissen', types: ['school', 'laboratory', 'library'] },
  { title: 'Freude', types: ['tavern', 'newsstand', 'temple', 'theater'] },
  { title: 'Ordnung und Gold', types: ['police', 'watchtower', 'bank', 'market', 'embassy'] },
  { title: 'Militär', types: ['barracks', 'smallOutpost', 'largeOutpost', 'beastFarm', 'mageTower'] },
];

/** Nur Gebäude, die im jetzigen Entwicklungsstand wirklich arbeiten. */
export const BUILD_GROUPS = GROUPS
  .map(({ title, types }) => ({ title, types: types.filter((type) => BUILDINGS[type].phase <= CURRENT_PHASE) }))
  .filter(({ types }) => types.length > 0);
export const BUILD_MENU: readonly BuildingId[] = BUILD_GROUPS.flatMap(({ types }) => types);

export const BUILD_ICONS: Readonly<Partial<Record<BuildingId, IconName>>> = {
  townHall: 'home', smallHouse: 'house', largeHouse: 'largeHouse', school: 'school', laboratory: 'flask', library: 'library',
  warehouse: 'warehouse', plantation: 'plantation', luxuryFactory: 'luxury', tavern: 'tavern', newsstand: 'news', temple: 'temple',
  theater: 'theater', police: 'police', watchtower: 'watchtower', bank: 'bank',
};

export interface BuildCost { good: 'wood' | 'stone' | 'gold'; amount: number; short: boolean }

export interface BuildOption {
  name: string;
  /** Nutzen in wenigen Worten für die Karte. */
  purpose: string;
  cost: readonly BuildCost[];
  /** Grund, warum es gerade nicht geht, sonst null. */
  blocked: PlacementProblem | null;
  /** Diese Technologie fehlt noch, der Klick führt dorthin. */
  locked: TechId | null;
  /** Fehlendes oder Bauzeit in einer Zeile. */
  note: string;
  facts: readonly string[];
}

function purposeOf(type: BuildingId, nation: NationId): string {
  const { population, storageBonus, comfort, description } = BUILDINGS[type];
  if (population > 0) return `Platz für ${population} Bürger`;
  if (storageBonus > 0) return `+${storageBonus} Platz je Ware`;
  switch (type) {
    case 'school': return 'Lehrt neue Berufe';
    case 'laboratory': return 'Erforscht Neues';
    case 'library': return 'Hilft forschen';
    case 'plantation': return `Liefert ${NATIONS[nation].goods.special}`;
    case 'luxuryFactory': return `Macht ${NATIONS[nation].goods.luxury}`;
    case 'watchtower': return 'Lichtet den Nebel';
    case 'police': return 'Fängt Kriminelle';
    case 'bank': return 'Mehr Steuern';
    default: return comfort > 0 ? 'Bessere Laune' : description;
  }
}

export function describeBuildOption(view: CityView, type: BuildingId): BuildOption {
  const { city, realm } = view;
  const { names, description, cost, maxPerCity, buildSeconds, upkeep, operator, comfort } = BUILDINGS[type];
  const missing = {
    wood: cost.wood - amountOf(view, 'wood'),
    stone: cost.stone - amountOf(view, 'stone'),
    gold: cost.gold - Math.floor(realm.finance.gold),
  };
  const locked = missingTechFor(realm, type);
  const built = city.buildings.filter((building) => building.type === type).length;
  const blocked = maxPerCity !== null && built >= maxPerCity ? 'cityLimit' : missing.gold > 0 ? 'gold' : null;
  // Holz und Stein dürfen fehlen: Die Baustelle wartet dann auf Nachschub.
  const later = [missing.wood > 0 ? `${missing.wood} Holz` : '', missing.stone > 0 ? `${missing.stone} Stein` : ''].filter(Boolean);
  let note = `Bauzeit ${buildSeconds} s`;
  if (locked) note = `Erst ${TECHNOLOGIES[locked].name}`;
  else if (blocked === 'cityLimit') note = REFUSALS.cityLimit;
  else if (blocked === 'gold') note = `Es fehlen ${missing.gold} Gold`;
  else if (later.length > 0) note = `Wartet auf ${later.join(', ')}`;
  const facts = [description];
  if (comfort > 0) facts.push(`Hebt die Stimmung um bis zu ${comfort} Punkte.`);
  if (operator) facts.push(`Hier arbeitet: ${PROFESSIONS[operator].name}`);
  facts.push(`Kostet ${cost.gold} Gold, ${cost.wood} Holz und ${cost.stone} Stein, danach ${upkeep} Gold Unterhalt.`);
  if (built > 0) facts.push(`Schon in ${city.name}: ${built}`);
  if (!note.startsWith('Bauzeit')) facts.push(`Bauzeit ${buildSeconds} s`);
  facts.push(locked ? `Dafür musst du erst ${TECHNOLOGIES[locked].name} erforschen.` : note);
  return {
    name: names[city.nation], purpose: purposeOf(type, city.nation), blocked, locked, note, facts,
    cost: (['wood', 'stone', 'gold'] as const).map((good) => ({ good, amount: cost[good], short: missing[good] > 0 })),
  };
}

/** „20 Holz, 15 Stein, 10 Nahrung und 150 Gold“ */
export const FOUNDING_PRICE =
  `${FOUNDING_SUPPLIES.wood} Holz, ${FOUNDING_SUPPLIES.stone} Stein, ${FOUNDING_SUPPLIES.food} Nahrung und ${FOUNDING_SUPPLIES.gold} Gold`;

/** Satz für die Hinweiszeile im Baumodus, der wichtigste Grund zuerst. */
export function placementHint({ problems, founderId }: Pick<PlacementCheck, 'problems' | 'founderId'>, touch: boolean): string {
  const [first] = problems;
  if (first) return REFUSALS[first];
  if (founderId !== null) {
    return touch ? 'Hier passt es. Zum Losschicken noch einmal antippen.' : 'Hier passt es. Ein Klick schickt den Stadtgründer los.';
  }
  return touch ? 'Hier passt es. Zum Bauen noch einmal antippen.' : 'Hier passt es. Ein Klick beginnt den Bau.';
}
