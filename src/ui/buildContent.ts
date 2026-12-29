import type { BuildingId, Facing, NationId, PlacementCheck, PlacementProblem, TechId } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { FOUNDING_SUPPLIES, OUTPOST_SLOTS } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import type { CityView } from './cityView';
import { amountOf } from './economyContent';
import { formatSpan } from './format';
import type { IconName } from './icons';
import { REFUSALS } from './messages';
import { missingTechFor } from './unlockContent';

/** Gruppen des Baumenüs, gleiche `column` steht untereinander. Ein Rathaus entsteht nur, wenn ein Stadtgründer eine Stadt gründet. */
const GROUPS: readonly { title: string; types: readonly BuildingId[]; column: number }[] = [
  { title: 'Wohnen', types: ['smallHouse', 'largeHouse'], column: 0 },
  { title: 'Wissen', types: ['school', 'laboratory', 'library'], column: 0 },
  { title: 'Vorräte', types: ['warehouse', 'plantation', 'luxuryFactory', 'mine', 'weaponsmith'], column: 1 },
  { title: 'Freude', types: ['tavern', 'newsstand', 'temple', 'theater'], column: 2 },
  { title: 'Ordnung und Gold', types: ['police', 'watchtower', 'bank', 'market', 'embassy'], column: 3 },
  { title: 'Militär', types: ['barracks', 'smallOutpost', 'largeOutpost', 'beastFarm', 'mageTower'], column: 4 },
];

/** Nur Gebäude, die im jetzigen Entwicklungsstand wirklich arbeiten. */
export const BUILD_GROUPS = GROUPS
  .map(({ types, ...group }) => ({ ...group, types: types.filter((type) => BUILDINGS[type].phase <= CURRENT_PHASE) }))
  .filter(({ types }) => types.length > 0);
export const BUILD_MENU: readonly BuildingId[] = BUILD_GROUPS.flatMap(({ types }) => types);

export const BUILD_ICONS: Readonly<Record<BuildingId, IconName>> = {
  townHall: 'home', smallHouse: 'house', largeHouse: 'largeHouse', school: 'school', laboratory: 'flask', library: 'library',
  warehouse: 'warehouse', plantation: 'plantation', luxuryFactory: 'luxury', tavern: 'tavern', newsstand: 'news', temple: 'temple',
  theater: 'theater', police: 'police', watchtower: 'watchtower', bank: 'bank', market: 'market', embassy: 'embassy',
  mine: 'mine', weaponsmith: 'weaponsmith', barracks: 'barracks', smallOutpost: 'outpost', largeOutpost: 'largeOutpost',
  beastFarm: 'beetle', mageTower: 'magic',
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
    case 'market': return 'Handelt mit Nachbarn';
    case 'embassy': return 'Verhandelt für dich';
    case 'mine': return 'Macht Holz zu Eisen';
    case 'weaponsmith': return 'Macht Eisen zu Waffen';
    case 'barracks': return 'Bildet Truppen aus';
    case 'beastFarm': return 'Besondere Truppen';
    case 'mageTower': return 'Bildet Magiekundige aus';
    case 'smallOutpost': case 'largeOutpost': return `Platz für ${OUTPOST_SLOTS[type]} Schützen`;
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
  let note = `Bauzeit ${formatSpan(buildSeconds)}`;
  if (locked) note = `Forschung: ${TECHNOLOGIES[locked].name}`;
  else if (blocked === 'cityLimit') note = REFUSALS.cityLimit;
  else if (blocked === 'gold') note = `Es fehlen ${missing.gold} Gold`;
  else if (later.length > 0) note = `Wartet auf ${later.join(', ')}`;
  const facts = [description];
  if (comfort > 0) facts.push(`Hebt die Stimmung um bis zu ${comfort} Punkte.`);
  if (operator) facts.push(`Hier arbeitet: ${PROFESSIONS[operator].name}`);
  facts.push(`Kostet ${cost.gold} Gold, ${cost.wood} Holz und ${cost.stone} Stein, danach ${upkeep} Gold Unterhalt.`);
  if (built > 0) facts.push(`Schon in ${city.name}: ${built}`);
  if (!note.startsWith('Bauzeit')) facts.push(`Bauzeit ${formatSpan(buildSeconds)}`);
  facts.push(locked ? `Dafür musst du erst ${TECHNOLOGIES[locked].name} erforschen.` : note);
  return {
    name: names[city.nation], purpose: purposeOf(type, city.nation), blocked, locked, note, facts,
    cost: (['wood', 'stone', 'gold'] as const).map((good) => ({ good, amount: cost[good], short: missing[good] > 0 })),
  };
}

/** „20 Holz, 15 Stein, 10 Nahrung und 150 Gold“ */
export const FOUNDING_PRICE =
  `${FOUNDING_SUPPLIES.wood} Holz, ${FOUNDING_SUPPLIES.stone} Stein, ${FOUNDING_SUPPLIES.food} Nahrung und ${FOUNDING_SUPPLIES.gold} Gold`;

/** Seite, zu der die Tür zeigt, so wie man sie auf dem Bildschirm sieht. */
export const ENTRANCE: Readonly<Record<Facing, string>> = { left: 'Eingang vorne links', right: 'Eingang vorne rechts' };

/** Satz für die Hinweiszeile im Baumodus, der wichtigste Grund zuerst. */
export function placementHint({ problems, founderId }: Pick<PlacementCheck, 'problems' | 'founderId'>, touch: boolean): string {
  const [first] = problems;
  if (first) return REFUSALS[first];
  if (founderId !== null) {
    return touch ? 'Hier passt es. Zum Losschicken noch einmal antippen.' : 'Hier passt es. Ein Klick schickt den Stadtgründer los.';
  }
  return touch ? 'Hier passt es. Zum Bauen noch einmal antippen.' : 'Hier passt es. Ein Klick beginnt den Bau.';
}
