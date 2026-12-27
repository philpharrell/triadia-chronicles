import type { FinanceState, GoodId, NationId, SimState, TrainingOrder } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { FINANCE_CYCLE_SECONDS, MEAL_SECONDS } from '../data/rules';
import { formatDuration, formatSigned } from './format';
import type { IconName } from './icons';

/** Waren, die es im jetzigen Entwicklungsstand wirklich gibt. */
export const STORED_GOODS = ['wood', 'stone', 'food', 'special'] as const satisfies readonly GoodId[];
export type StoredGood = (typeof STORED_GOODS)[number];

/** Darunter gelten Holz und Stein als knapp. */
const LOW_STOCK = 5;

export type Level = 'normal' | 'low' | 'empty' | 'full';
export type ResourceId = StoredGood | 'carriers' | 'gold';

/** Zustand in einem Wort, damit er nicht allein an der Farbe hängt. */
export const LEVEL_WORDS: Readonly<Record<Level, string>> = { normal: '', low: 'knapp', empty: 'leer', full: 'voll' };

export interface ResourceEntry {
  id: ResourceId;
  icon: IconName;
  label: string;
  value: string;
  /** Kleiner Zusatz: Kapazität oder Bilanz. */
  extra: string;
  /** Füllstand 0..1, null ohne Obergrenze. */
  fill: number | null;
  level: Level;
  /** Kurze Angaben für Tooltip und Vorlesehilfe. Alles Weitere steht auf der Karte, siehe resourceContent.ts. */
  facts: readonly string[];
}

const SPECIAL_ICON: Readonly<Record<NationId, IconName>> = { azurier: 'mushroom', sylvaris: 'cocoa', khitari: 'grub' };
export function goodIcon(good: StoredGood, nation: NationId): IconName {
  return good === 'special' ? SPECIAL_ICON[nation] : good;
}

export function amountOf({ storage }: SimState, good: GoodId): number {
  return Math.floor(storage.stock[good]);
}

export function levelOf(state: SimState, good: StoredGood): Level {
  const amount = amountOf(state, good);
  if (amount >= state.storage.capacityPerGood) return 'full';
  if (good === 'special') return 'normal';
  if (amount <= 0) return 'empty';
  if (good === 'food') return state.population.hunger === 'none' ? 'normal' : 'low';
  return amount < LOW_STOCK ? 'low' : 'normal';
}

/** Einträge aller Schulen, Bürger-Id zu Ausbildung. */
export function trainingOrders({ settlement }: SimState): Map<number, TrainingOrder> {
  return new Map(settlement.buildings.flatMap(({ queue }) => queue).map((order) => [order.citizenId, order]));
}

/** Träger, die für eine Ausbildung infrage kommen, und wie viele davon gerade nichts zu tun haben. */
export function freeCarriers(state: SimState): { count: number; idle: number } {
  const learning = trainingOrders(state);
  const carriers = state.citizens.filter(({ id, profession }) => profession === 'carrier' && !learning.has(id));
  return { count: carriers.length, idle: carriers.filter(({ task }) => task === 'free').length };
}

export function balanceOf({ taxIncome, tradeIncome, upkeep, researchBudget }: FinanceState): number {
  return taxIncome + tradeIncome - upkeep - researchBudget;
}

/** Sekunden, die der Vorrat ohne Nachschub reicht. */
export function foodLasts(state: SimState): number {
  return state.citizens.length === 0 ? Infinity : (state.storage.stock.food * MEAL_SECONDS) / state.citizens.length;
}

function warningFor(level: Level, good: StoredGood): string | null {
  switch (level) {
    case 'full': return 'Lager voll: Es passt nichts mehr hinein.';
    case 'empty': return good === 'food' ? 'Hungersnot: Alle arbeiten langsamer.' : 'Aufgebraucht: Baustellen müssen warten.';
    case 'low': return 'Der Vorrat wird knapp.';
    case 'normal': return null;
  }
}

function describeStock(state: SimState, good: StoredGood): ResourceEntry {
  const { capacityPerGood } = state.storage;
  const { nation } = state.settlement;
  const level = levelOf(state, good);
  const amount = amountOf(state, good);
  const warning = warningFor(level, good);
  const facts = [`${amount} von ${capacityPerGood} im Lager`];
  if (warning) facts.push(warning);
  if (good === 'food' && amount > 0) facts.push(`Reicht ohne Nachschub etwa ${formatDuration(foodLasts(state))}.`);
  return {
    id: good, icon: goodIcon(good, nation), label: NATIONS[nation].goods[good],
    value: String(amount), extra: `/${capacityPerGood}`, level, facts,
    fill: capacityPerGood > 0 ? Math.min(1, amount / capacityPerGood) : 0,
  };
}

function describeCarriers(state: SimState): ResourceEntry {
  const { count, idle } = freeCarriers(state);
  return {
    id: 'carriers', icon: 'carrier', label: 'Freie Träger', value: String(count), extra: '', fill: null,
    level: count === 0 ? 'empty' : 'normal',
    facts: [count === 0 ? 'Alle Bürger haben einen Beruf oder lernen gerade.' : `${idle} davon ohne Aufgabe`],
  };
}

function describeGold({ finance }: SimState): ResourceEntry {
  const balance = balanceOf(finance);
  const gold = Math.floor(finance.gold);
  const facts = [
    `Steuern ${formatSigned(finance.taxIncome + finance.tradeIncome)}, Unterhalt ${formatSigned(-finance.upkeep)}`,
    `Bilanz ${formatSigned(balance)} je Abrechnung, die nächste in ${formatDuration((1 - finance.cycle) * FINANCE_CYCLE_SECONDS)}`,
  ];
  if (balance < 0 && gold > 0) facts.push(`Reicht noch etwa ${formatDuration((gold / -balance) * FINANCE_CYCLE_SECONDS)}.`);
  return {
    id: 'gold', icon: 'gold', label: 'Gold', value: String(gold), extra: formatSigned(balance), fill: null, facts,
    level: gold <= 0 ? 'empty' : balance < 0 && gold < -balance * 3 ? 'low' : 'normal',
  };
}

/** Inhalt der Ressourcenleiste in Anzeigereihenfolge. */
export function describeResources(state: SimState): ResourceEntry[] {
  return [...STORED_GOODS.map((good) => describeStock(state, good)), describeCarriers(state), describeGold(state)];
}
