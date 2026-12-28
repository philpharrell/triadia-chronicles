import type { BuildingId, RealmState, SettlementState, TechId, Wish } from '../core/contracts';
import { knows } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { TECHNOLOGIES } from '../data/technologies';
import { isRunning } from './buildingState';

interface WishRule {
  wish: Wish;
  /** Ab so vielen Einwohnern. */
  residents: number;
}

/** In dieser Reihenfolge wächst der Anspruch der Bürger. */
export const WISHES: readonly WishRule[] = [
  { wish: 'tavern', residents: 9 },
  { wish: 'newsstand', residents: 14 },
  { wish: 'police', residents: 18 },
  { wish: 'temple', residents: 20 },
  { wish: 'luxury', residents: 23 },
  { wish: 'theater', residents: 27 },
  { wish: 'library', residents: 32 },
];
/** Neue Wünsche kommen einzeln, frühestens in diesem Abstand. */
export const WISH_GAP_SECONDS = 150;
/** So lange wartet die Stadt geduldig, bevor ein Wunsch die Motivation drückt. */
export const WISH_GRACE_SECONDS = 360;
/** Schrumpft die Stadt nur kurz unter die Schwelle, bleibt der Wunsch bestehen. */
const RESIDENT_SLACK = 2;

const techOf = (wish: Wish): TechId | null => BUILDINGS[wish === 'luxury' ? 'luxuryFactory' : wish].requiresTech;

/** Erforscht oder mit dem jetzigen Wissen erforschbar. */
export function isWithinReach(realm: RealmState, wish: Wish): boolean {
  const tech = techOf(wish);
  return tech === null || knows(realm, tech) || TECHNOLOGIES[tech].requires.every((needed) => knows(realm, needed));
}

const isStaffed = ({ buildings }: SettlementState, type: BuildingId): boolean => (
  buildings.some((b) => b.type === type && isRunning(b) && b.operatorId !== null)
);

export const isFulfilled = (city: SettlementState, wish: Wish): boolean => (
  wish === 'luxury' ? city.storage.stock.luxury >= 1 : isStaffed(city, wish)
);

export interface WishNews { wish: Wish; since: number }

/** Streicht Erfülltes und nimmt höchstens einen neuen Wunsch auf. `lastWish` ist der Zeitpunkt des vorigen. */
export function updateWishes(city: SettlementState, realm: RealmState, residents: number, now: number, lastWish: number): WishNews | null {
  const { wishes } = city.morale;
  const wanted = WISHES.filter(({ wish }) => isWithinReach(realm, wish) && !isFulfilled(city, wish));
  for (let i = wishes.length - 1; i >= 0; i -= 1) {
    const held = wishes[i];
    if (!wanted.some(({ wish, residents: min }) => wish === held?.wish && residents >= min - RESIDENT_SLACK)) wishes.splice(i, 1);
  }
  if (now - lastWish < WISH_GAP_SECONDS) return null;
  const next = wanted.find(({ wish, residents: min }) => residents >= min && !wishes.some((held) => held.wish === wish));
  if (!next) return null;
  const news = { wish: next.wish, since: now };
  wishes.push(news);
  return news;
}
