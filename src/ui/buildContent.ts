import type { BuildingId, NationId, PlacementProblem, SimState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { PROFESSIONS } from '../data/professions';
import { amountOf } from './economyContent';
import type { IconName } from './icons';
import { REFUSALS } from './messages';

/** Nur Gebäude, die im jetzigen Entwicklungsstand wirklich arbeiten. */
export const BUILD_MENU = ['smallHouse', 'school', 'warehouse', 'plantation', 'watchtower'] as const satisfies readonly BuildingId[];
export type MenuBuilding = (typeof BUILD_MENU)[number];

export const BUILD_ICONS: Readonly<Record<MenuBuilding, IconName>> = {
  smallHouse: 'house', school: 'school', warehouse: 'warehouse', plantation: 'plantation', watchtower: 'watchtower',
};

export interface BuildCost { good: 'wood' | 'stone' | 'gold'; amount: number; short: boolean }

export interface BuildOption {
  name: string;
  purpose: string;
  cost: readonly BuildCost[];
  /** Grund, warum es gerade nicht geht, sonst null. */
  blocked: PlacementProblem | null;
  /** Fehlendes oder Bauzeit in einer Zeile. */
  note: string;
}

function purposeOf(type: MenuBuilding, nation: NationId): string {
  const { population, storageBonus, operator } = BUILDINGS[type];
  const needs = operator ? ` Betreiber: ${PROFESSIONS[operator].name}.` : '';
  switch (type) {
    case 'smallHouse': return `Wohnraum für ${population} Bürger.`;
    case 'school': return 'Bildet Träger aus und schult Bürger um.';
    case 'warehouse': return `Platz für ${storageBonus} mehr von jeder Ware.`;
    case 'plantation': return `Liefert ${NATIONS[nation].goods.special}.${needs}`;
    case 'watchtower': return `Lichtet den Nebel weit umher.${needs}`;
  }
}

export function describeBuildOption(state: SimState, type: MenuBuilding): BuildOption {
  const { settlement, finance } = state;
  const { names, cost, maxPerCity, buildSeconds } = BUILDINGS[type];
  const missing = {
    wood: cost.wood - amountOf(state, 'wood'),
    stone: cost.stone - amountOf(state, 'stone'),
    gold: cost.gold - Math.floor(finance.gold),
  };
  const built = settlement.buildings.filter((building) => building.type === type).length;
  const blocked = maxPerCity !== null && built >= maxPerCity ? 'cityLimit' : missing.gold > 0 ? 'gold' : null;
  // Holz und Stein dürfen fehlen: Die Baustelle wartet dann auf Nachschub.
  const later = [missing.wood > 0 ? `${missing.wood} Holz` : '', missing.stone > 0 ? `${missing.stone} Stein` : ''].filter(Boolean);
  let note = `Bauzeit ${buildSeconds} s`;
  if (blocked === 'cityLimit') note = REFUSALS.cityLimit;
  else if (blocked === 'gold') note = `Es fehlen ${missing.gold} Gold`;
  else if (later.length > 0) note = `Wartet auf ${later.join(', ')}`;
  return {
    name: names[settlement.nation],
    purpose: purposeOf(type, settlement.nation),
    cost: (['wood', 'stone', 'gold'] as const).map((good) => ({ good, amount: cost[good], short: missing[good] > 0 })),
    blocked,
    note,
  };
}

/** Satz für die Hinweiszeile im Baumodus, der wichtigste Grund zuerst. */
export function placementHint(problems: readonly PlacementProblem[], touch: boolean): string {
  const [first] = problems;
  if (first) return REFUSALS[first];
  return touch ? 'Hier passt es. Zum Bauen noch einmal antippen.' : 'Hier passt es. Ein Klick beginnt den Bau.';
}
