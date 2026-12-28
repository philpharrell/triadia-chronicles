/**
 * Werte einer Einheit mit allen Boni, für den Kampf und fürs HUD. Reine Funktionen ohne eigenen Zustand.
 *
 *   unitPower(def, star = 'none', paid = true): UnitPower   Schaden, Gebäudeschaden, Heilung, Reichweite, Schlagabstand
 *   hallFactor(role): number                                Anteil des Gebäudeschadens, der am Rathaus wirkt
 *   nextStar(unit): { star, progress } | null               nächster Stern und Weg dorthin (0..1), null bei Gold
 *   isUnpaid(finance): boolean                              das Gold reicht nicht für den nächsten Sold
 *   garrisonOf(state, buildingId): UnitState[]              wer in diesem Außenposten steht
 *   freeSlots(state, building): number                      freie Plätze, Einheiten auf dem Weg dorthin zählen als da
 */
import type { BuildingState, ExperienceStar, FinanceState, SimState, UnitDef, UnitRole, UnitState } from '../core/contracts';
import { STAR_BONUS } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { OUTPOST_SLOTS } from '../data/rules';
import { unitDef } from '../data/units';

/** Fester Abstand zwischen zwei Schlägen. */
export const STRIKE_SECONDS = 1.5;
/** Heilung je Griff eines Heilers. */
export const HEALING = 12;
/** So stark kämpfen Truppen, deren Sold fehlt. */
export const UNPAID_FACTOR = 0.7;
/** Ein Rathaus hat dicke Mauern: Es fällt nicht in Sekunden, und ein Saboteur allein scheitert daran. */
export const hallFactor = (role: UnitRole): number => (role === 'saboteur' ? 0.25 : 0.75);

/** Erfahrung für den Stern, als Vielfaches der eigenen Lebenspunkte. */
const STAR_STEPS: readonly { star: Exclude<ExperienceStar, 'none'>; lives: number }[] = [
  { star: 'bronze', lives: 2 }, { star: 'silver', lives: 5 }, { star: 'gold', lives: 11 },
];

export interface UnitPower {
  damage: number;
  /** Schaden an Gebäuden. */
  buildingDamage: number;
  /** Nur Heiler, sonst 0. */
  healing: number;
  /** Reichweite in Kacheln. */
  range: number;
  strikeSeconds: number;
}

export function unitPower(def: UnitDef, star: ExperienceStar = 'none', paid = true): UnitPower {
  const talent = def.role === 'ranged' ? NATIONS[def.nation].bonus.ranged : 1;
  const strength = (1 + STAR_BONUS[star]) * (paid ? 1 : UNPAID_FACTOR);
  const damage = def.damage * talent * strength;
  return {
    damage,
    buildingDamage: damage * def.buildingDamageFactor,
    healing: def.role === 'healer' ? HEALING * strength : 0,
    range: def.range * talent,
    strikeSeconds: STRIKE_SECONDS,
  };
}

/** Nötige Erfahrung und Stern der nächsten Stufe. */
export function starAhead({ star, unitId }: UnitState): { star: ExperienceStar; experience: number } | null {
  const rank = STAR_STEPS.findIndex((step) => step.star === star);
  const next = STAR_STEPS[rank + 1];
  return next ? { star: next.star, experience: next.lives * unitDef(unitId).hp } : null;
}

export function nextStar(unit: UnitState): { star: ExperienceStar; progress: number } | null {
  const ahead = starAhead(unit);
  return ahead && { star: ahead.star, progress: Math.min(1, unit.experience / ahead.experience) };
}

export const isUnpaid = ({ gold, taxIncome, upkeep, unitUpkeep }: FinanceState): boolean => (
  unitUpkeep > 0 && gold + taxIncome - upkeep < unitUpkeep
);

export const garrisonOf = ({ units }: SimState, buildingId: number): UnitState[] => (
  units.filter(({ inside }) => inside === buildingId)
);

export function outpostSlots({ type }: BuildingState): number {
  return type === 'smallOutpost' || type === 'largeOutpost' ? OUTPOST_SLOTS[type] : 0;
}

export function freeSlots({ units }: SimState, building: BuildingState): number {
  const taken = units.filter(({ inside, order }) => (
    inside === building.id || (order?.kind === 'garrison' && order.buildingId === building.id)
  )).length;
  return Math.max(0, outpostSlots(building) - taken);
}
