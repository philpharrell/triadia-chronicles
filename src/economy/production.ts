/** Herstellung in Gebäuden mit Betreiber: Aus einem Stück Rohware wird ein Stück Ware. */
import type { BuildingId, GoodId } from '../core/contracts';

/** So viel Holz lässt die Mine für Baustellen im Lager. */
export const MINE_WOOD_RESERVE = 6;

export interface Recipe {
  readonly from: GoodId;
  readonly to: GoodId;
  /** Arbeitszeit je Stück bei normalem Tempo. */
  readonly seconds: number;
  /** Dieser Bestand der Rohware bleibt unangetastet. */
  readonly reserve: number;
}

export const RECIPES = {
  luxuryFactory: { from: 'special', to: 'luxury', seconds: 25, reserve: 0 },
  mine: { from: 'wood', to: 'iron', seconds: 25, reserve: MINE_WOOD_RESERVE },
  weaponsmith: { from: 'iron', to: 'weapons', seconds: 35, reserve: 0 },
} as const satisfies Partial<Record<BuildingId, Recipe>>;

export const recipeOf = (type: BuildingId): Recipe | null => (type in RECIPES ? RECIPES[type as keyof typeof RECIPES] : null);
