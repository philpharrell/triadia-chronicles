import type { BuildingState, RealmState, SettlementState } from '../core/contracts';
import { techFactor } from '../core/realm';
import { DECAY_MOTIVATION } from '../data/rules';

/** Verfall und Kriminelle verschonen Rathaus und letzte Schule, der Krieg nicht. */
export type DamageCause = 'decay' | 'crime' | 'war';

/** Rathaus und letzte Schule verfallen höchstens bis hierher, damit eine Stadt nie verloren ist. */
export const PROTECTED_SHARE = 0.2;
/** Anteil des Zustands je Sekunde bei Motivation 0. An der Schwelle beginnt der Verfall bei null. */
const DECAY_PER_SECOND = 0.04 / 60;

/** Das Rathaus und die letzte fertige Schule. */
export function isProtected({ buildings }: SettlementState, building: BuildingState): boolean {
  if (building.type === 'townHall') return true;
  if (building.type !== 'school' || building.construction < 1) return false;
  return !buildings.some((b) => b !== building && b.type === 'school' && b.construction >= 1);
}

/** Zieht Zustand ab. Liefert true, wenn das Gebäude einstürzen muss. Im Krieg ist nichts geschützt. */
export function wearDown(city: SettlementState, building: BuildingState, amount: number, cause: DamageCause): boolean {
  if (!(amount > 0)) return false;
  const floor = cause !== 'war' && isProtected(city, building) ? building.maxHp * PROTECTED_SHARE : 0;
  building.hp = Math.max(Math.min(building.hp, floor), building.hp - amount);
  return building.hp <= 0;
}

/** Anteil des Zustands, den jedes fertige Gebäude je Sekunde verliert. */
export function decayRate({ morale: { motivation } }: SettlementState, realm: RealmState): number {
  const misery = Math.max(0, 1 - motivation / DECAY_MOTIVATION);
  return misery === 0 ? 0 : DECAY_PER_SECOND * misery * techFactor(realm, 'decay');
}
