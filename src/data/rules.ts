/** Spielregeln, die Simulation und HUD gemeinsam brauchen. */
import type { AnimalKind, TechId } from '../core/contracts';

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
/** Obergrenze des Reglers für das Forschungsbudget, Gold je Finanzzyklus. */
export const MAX_RESEARCH_BUDGET = 200;
/** Damit beginnt jedes Reich, sonst säße es ohne Holz oder Stein fest. */
export const START_TECHS: readonly TechId[] = ['woodcutting', 'stonework'];
/** Was ein Stadtgründer aus dem Lager der Heimatstadt mitnimmt. Es ist zugleich der Startvorrat der neuen Stadt. */
export const FOUNDING_SUPPLIES = { wood: 20, stone: 15, food: 10, gold: 150 } as const;
/** So viele freie Träger begleiten ihn höchstens. */
export const FOUNDING_COMPANIONS = 2;
/** Unter dieser Motivation verfallen Gebäude. */
export const DECAY_MOTIVATION = 30;
/** Unter dieser Motivation kommen keine neuen Bürger dazu. */
export const GROWTH_MOTIVATION = 35;
/** Ab so vielen Einwohnern entsteht Kriminalität. */
export const CRIME_POPULATION = 18;
/** Ein völlig verfallenes Gebäude zu restaurieren kostet diesen Anteil seines Goldpreises. */
export const RESTORE_SHARE = 0.5;
/** Längere Städtenamen werden gekürzt. */
export const CITY_NAME_LENGTH = 24;
/** So lange wartet ein Angebot auf Antwort. */
export const OFFER_SECONDS = 120;
/** Größte Ladung eines Händlers je Weg. */
export const TRADE_LOAD = 5;
/** So viele Fernkämpfer stehen in einem Außenposten. */
export const OUTPOST_SLOTS = { smallOutpost: 2, largeOutpost: 3 } as const;
