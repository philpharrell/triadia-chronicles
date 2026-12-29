import type { BuildingId, GoodId, NationId, ProfessionId, SettlementState, SimState, TrainingOrder } from '../core/contracts';
import { knows } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { MEAL_SECONDS } from '../data/rules';
import type { CityView } from './cityView';
import { formatDuration, formatSigned } from './format';
import type { IconName } from './icons';
import { balanceOf, moneyFacts } from './moneyContent';

/** Waren, die es im jetzigen Entwicklungsstand wirklich gibt. */
export const STORED_GOODS = ['wood', 'stone', 'food', 'special', 'luxury', 'iron', 'weapons'] as const satisfies readonly GoodId[];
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
  /** Kleiner Zusatz: Kapazität oder was je Spielminute dazukommt. */
  extra: string;
  /** Füllstand 0..1, null ohne Obergrenze. */
  fill: number | null;
  level: Level;
  /** Kurze Angaben für Tooltip und Vorlesehilfe. Alles Weitere steht auf der Karte, siehe resourceContent.ts. */
  facts: readonly string[];
}

const SPECIAL_ICON: Readonly<Record<NationId, IconName>> = { azurier: 'mushroom', sylvaris: 'cocoa', khitari: 'honey' };
export function goodIcon(good: StoredGood, nation: NationId): IconName {
  return good === 'special' ? SPECIAL_ICON[nation] : good;
}

export function amountOf({ city: { storage } }: { city: Pick<SettlementState, 'storage'> }, good: GoodId): number {
  return Math.floor(storage.stock[good]);
}

export function levelOf(view: CityView, good: StoredGood): Level {
  const { population, storage } = view.city;
  const amount = amountOf(view, good);
  if (amount >= storage.capacityPerGood) return 'full';
  if (good !== 'food' && good !== 'wood' && good !== 'stone') return 'normal';
  if (amount <= 0) return 'empty';
  if (good === 'food') return population.hunger === 'none' ? 'normal' : 'low';
  return amount < LOW_STOCK ? 'low' : 'normal';
}

/** Einträge aller Schulen aller Städte, Bürger-Id zu Ausbildung. */
export function trainingOrders({ cities }: SimState): Map<number, TrainingOrder> {
  return new Map(cities.flatMap(({ buildings }) => buildings).flatMap(({ queue }) => queue).map((order) => [order.citizenId, order]));
}

/** Bürger in diesem Beruf, samt denen, die ihn gerade lernen. */
export function countWorkers({ state, citizens }: CityView, profession: ProfessionId): number {
  const orders = trainingOrders(state);
  return citizens.filter((citizen) => (orders.get(citizen.id)?.target ?? citizen.profession) === profession).length;
}

/** Wer davon draußen arbeitet, also kein Gebäude betreibt: Ein Steinmetz in der Mine bricht keinen Stein mehr. */
export function countGatherers(view: CityView, profession: ProfessionId): number {
  const posts = view.city.buildings.filter(({ type, operatorId }) => operatorId !== null && BUILDINGS[type].operator === profession);
  return countWorkers(view, profession) - posts.length;
}

/** Träger, die für eine Ausbildung infrage kommen, und wie viele davon gerade nichts zu tun haben. */
export function freeCarriers({ state, citizens }: CityView): { count: number; idle: number } {
  const learning = trainingOrders(state);
  const carriers = citizens.filter(({ id, profession }) => profession === 'carrier' && !learning.has(id));
  return { count: carriers.length, idle: carriers.filter(({ task }) => task === 'free').length };
}

/** Sekunden, die der Vorrat ohne Nachschub reicht. */
export function foodLasts({ city, citizens }: CityView): number {
  return citizens.length === 0 ? Infinity : (city.storage.stock.food * MEAL_SECONDS) / citizens.length;
}

function warningFor(level: Level, good: StoredGood): string | null {
  switch (level) {
    case 'full': return 'Lager voll: Es passt nichts mehr hinein.';
    case 'empty': return good === 'food' ? 'Hungersnot: Alle arbeiten langsamer.' : 'Aufgebraucht: Baustellen müssen warten.';
    case 'low': return 'Der Vorrat wird knapp.';
    case 'normal': return null;
  }
}

function describeStock(view: CityView, good: StoredGood): ResourceEntry {
  const { nation, storage: { capacityPerGood } } = view.city;
  const level = levelOf(view, good);
  const amount = amountOf(view, good);
  const warning = warningFor(level, good);
  const facts = [`${amount} von ${capacityPerGood} im Lager`];
  if (warning) facts.push(warning);
  if (good === 'food' && amount > 0) facts.push(`Reicht ohne Nachschub etwa ${formatDuration(foodLasts(view))}.`);
  return {
    id: good, icon: goodIcon(good, nation), label: NATIONS[nation].goods[good],
    value: String(amount), extra: `/${capacityPerGood}`, level, facts,
    fill: capacityPerGood > 0 ? Math.min(1, amount / capacityPerGood) : 0,
  };
}

function describeCarriers(view: CityView): ResourceEntry {
  const { count, idle } = freeCarriers(view);
  return {
    id: 'carriers', icon: 'carrier', label: 'Träger', value: String(count), extra: '', fill: null,
    level: count === 0 ? 'empty' : 'normal',
    facts: [count === 0 ? 'Alle Bürger haben einen Beruf oder lernen gerade.' : `${idle} davon ohne Aufgabe`],
  };
}

function describeGold(view: CityView): ResourceEntry {
  const balance = balanceOf(view.realm);
  const gold = Math.floor(view.realm.finance.gold);
  return {
    id: 'gold', icon: 'gold', label: 'Gold', value: String(gold), extra: formatSigned(balance), fill: null, facts: moneyFacts(view),
    level: gold <= 0 ? 'empty' : balance < 0 && gold < -balance * 3 ? 'low' : 'normal',
  };
}

/** Diese Waren gibt es erst mit dem passenden Gebäude oder durch Handel. */
const MADE_IN: Readonly<Partial<Record<ResourceId, BuildingId>>> = { luxury: 'luxuryFactory', iron: 'mine', weapons: 'weaponsmith' };

/** Luxusgüter, Eisen und Waffen stehen erst in der Leiste, wenn sie im Spiel eine Rolle spielen. */
export function playsRole({ city, realm }: CityView, id: ResourceId): boolean {
  const source = MADE_IN[id];
  if (!source || id === 'carriers' || id === 'gold') return true;
  return city.storage.stock[id] > 0 || knows(realm, BUILDINGS[source].requiresTech);
}

/** Alle Einträge der Ressourcenleiste in Anzeigereihenfolge. */
export function describeResources(view: CityView): ResourceEntry[] {
  return [...STORED_GOODS.map((good) => describeStock(view, good)), describeCarriers(view), describeGold(view)];
}
