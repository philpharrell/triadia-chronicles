/** Truppen in einfachen Worten: was sie können, wie es ihnen geht und was sie gerade tun. */
import {
  Fog, STAR_BONUS, type PointTarget, type SimState, type UnitDef, type UnitRole, type UnitState,
} from '../core/contracts';
import { buildingById, playerRealm, stanceBetween } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { unitDef, UNITS } from '../data/units';
import { nextStar } from '../military/stats';
import type { Row } from './buildingContent';
import { fogAt } from './fogView';
import { formatPercent } from './format';
import type { InspectorModel } from './inspectorContent';
import { STANCE_LABELS, STAR_LABELS, withNation } from './labels';

export const ROLE_TEXT: Readonly<Record<UnitRole, string>> = {
  ranged: 'Kämpft aus der Ferne und kann Außenposten besetzen.',
  melee: 'Kämpft aus der Nähe und hält viel aus.',
  saboteur: 'Schwach im Kampf, reißt aber Gebäude besonders schnell ein.',
  siege: 'Stark gegen Gebäude und trifft mehrere Gegner auf einmal.',
  healer: 'Heilt verwundete Truppen in der Nähe von selbst.',
  mage: 'Trifft aus großer Entfernung mehrere Gegner auf einmal.',
  flyer: 'Fliegt schnell und geradeaus, auch über Wasser und Häuser.',
};

const TRAITS: readonly { label: string; words: readonly [string, string, string]; of(unit: UnitDef): number }[] = [
  { label: 'Hält aus', words: ['wenig', 'einiges', 'viel'], of: ({ hp }) => hp },
  { label: 'Schaden', words: ['gering', 'mittel', 'hoch'], of: ({ damage }) => damage },
  { label: 'Gegen Gebäude', words: ['schwach', 'mittel', 'stark'], of: ({ damage, buildingDamageFactor }) => damage * buildingDamageFactor },
  { label: 'Reichweite', words: ['nah', 'mittel', 'weit'], of: ({ range }) => range },
  { label: 'Tempo', words: ['langsam', 'mittel', 'schnell'], of: ({ speed }) => speed },
];

/** Werte in Worten, gemessen an allen Einheiten des Spiels: schwächstes, mittleres und stärkstes Drittel. */
export function describeTraits(unit: UnitDef): Row[] {
  return TRAITS.map(({ label, words, of }) => {
    const weaker = UNITS.filter((other) => of(other) < of(unit)).length / UNITS.length;
    return { label, value: words[weaker < 1 / 3 ? 0 : weaker < 2 / 3 ? 1 : 2] };
  });
}

/** „Bronzestern, 25 % mehr Schaden und Heilung“ */
export function describeStar({ star }: Pick<UnitState, 'star'>): string {
  return star === 'none' ? STAR_LABELS.none : `${STAR_LABELS[star]}, ${formatPercent(STAR_BONUS[star])} stärker`;
}

/** Was die Einheit gerade tut, als Satzteil ohne Namen. */
export function describeActivity(state: SimState, { activity, order, inside }: UnitState): string {
  if (activity === 'fight') return 'kämpft';
  if (activity === 'heal') return 'heilt Verwundete';
  const post = buildingById(state, inside);
  if (post) return 'hält Wache im Außenposten';
  switch (order?.kind) {
    case 'move': return 'ist unterwegs';
    case 'attack': return 'greift an';
    case 'patrol': return 'geht Patrouille';
    case 'garrison': return 'geht zum Außenposten';
    default: return activity === 'walk' ? 'ist unterwegs' : 'wartet auf Befehle';
  }
}

/** Eigene Truppe oder die eines Nachbarn, dann ohne Einblick in Befehle. */
export function describeUnit(state: SimState, unit: UnitState): InspectorModel {
  const player = playerRealm(state).id;
  const def = unitDef(unit.unitId);
  const health = { label: 'Leben', value: unit.maxHp > 0 ? unit.hp / unit.maxHp : 0 };
  if (unit.realmId !== player) {
    const visible = fogAt(state, unit) === Fog.Visible;
    return {
      title: def.name, subtitle: `Truppe der ${NATIONS[unit.nation].name}`,
      description: visible ? ROLE_TEXT[def.role] : 'Im Nebel verschwunden.',
      rows: [
        { label: 'Verhältnis', value: STANCE_LABELS[stanceBetween(state, player, unit.realmId)] },
        ...(visible ? [{ label: 'Erfahrung', value: describeStar(unit) }] : []),
      ],
      meter: visible ? health : null, place: visible ? unit : null,
    };
  }
  const post = buildingById(state, unit.inside);
  const next = nextStar(unit);
  const rows: Row[] = [
    { label: 'Tätigkeit', value: describeActivity(state, unit) },
    { label: 'Erfahrung', value: describeStar(unit) },
    ...(next ? [{ label: `Bis zum ${STAR_LABELS[next.star]}`, value: formatPercent(next.progress) }] : []),
    { label: 'Sold', value: `${def.upkeep} Gold je Minute` },
  ];
  if (post) rows.push({ label: 'Steht in', value: BUILDINGS[post.type].names[post.nation], target: { kind: 'building', id: post.id } });
  return {
    title: unit.name, subtitle: unit.name === def.name ? 'Deine Truppe' : def.name, description: ROLE_TEXT[def.role],
    rows, meter: health, place: unit,
  };
}

export interface TroopSummary { sold: number; health: number }

/** Sold und durchschnittliches Leben einer Gruppe. */
export function summarizeUnits(units: readonly UnitState[]): TroopSummary {
  const sold = units.reduce((sum, { unitId }) => sum + unitDef(unitId).upkeep, 0);
  const hp = units.reduce((sum, unit) => sum + unit.hp, 0);
  const maxHp = units.reduce((sum, unit) => sum + unit.maxHp, 0);
  return { sold, health: maxHp > 0 ? hp / maxHp : 0 };
}

export interface UnitCommand {
  /** Wirkung des Rechtsklicks, null wenn er nichts bewirkt. */
  effect: string | null;
  /** Warum es nicht geht, sonst leer. */
  reason: string;
}

/** Was ein Rechtsklick mit diesen Einheiten bewirkt. */
export function describeUnitCommand(state: SimState, target: PointTarget, units: readonly UnitState[], foreignRealmId: number | null): UnitCommand {
  if (foreignRealmId !== null) {
    const stance = stanceBetween(state, playerRealm(state).id, foreignRealmId);
    if (stance === 'war') return { effect: 'angreifen', reason: '' };
    const nation = state.realms.find(({ id }) => id === foreignRealmId)?.nation ?? null;
    return { effect: null, reason: `${withNation(nation).replace('mit', 'Mit')} bist du im ${STANCE_LABELS[stance]}.` };
  }
  if (target.kind === 'building') {
    const building = buildingById(state, target.id);
    const isOutpost = building?.type === 'smallOutpost' || building?.type === 'largeOutpost';
    if (isOutpost && building.status !== 'site' && units.some(({ unitId }) => unitDef(unitId).role === 'ranged')) {
      return { effect: 'Außenposten besetzen', reason: '' };
    }
    return isOutpost && building.status !== 'site'
      ? { effect: 'hingehen', reason: 'Nur Fernkämpfer können ihn besetzen.' } : { effect: 'hingehen', reason: '' };
  }
  return { effect: target.kind === 'tile' || target.kind === 'node' || target.kind === 'rubble' ? 'hierher gehen' : 'dorthin gehen', reason: '' };
}
