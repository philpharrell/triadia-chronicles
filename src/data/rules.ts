/** Spielregeln, die Simulation und HUD gemeinsam brauchen. */
import type { AnimalKind } from '../core/contracts';

/** Ist das Ziel eines Laufbefehls nicht erreichbar, gilt die nächste erreichbare Kachel in diesem Umkreis. */
export const SNAP_RADIUS = 3;
/** Nahrung je erlegtem Tier. */
export const MEAT: Record<AnimalKind, number> = { rabbit: 2, deer: 5, boar: 6 };
/** Jeder Bürger isst in dieser Zeit 1 Nahrung. */
export const MEAL_SECONDS = 90;
/** So viel Nahrung wird im Konverter aus einem Spezialrohstoff. */
export const FOOD_PER_SPECIAL = 2;
/** Abstand der Abrechnungen von Steuern und Unterhalt. */
export const FINANCE_CYCLE_SECONDS = 60;
