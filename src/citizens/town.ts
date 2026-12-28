/** Nachschlagewerk der Gebäude einer Stadt, je Schritt einmal aufgefrischt. */
import type { BuildingState, SettlementState, TilePos } from '../core/contracts';

export const isSite = (building: BuildingState): boolean => building.status === 'site';
/** Fertig und nicht pausiert, mit oder ohne Betreiber. */
export const isOpen = (building: BuildingState): boolean => building.status !== 'site' && !building.paused;
/** Hier wird Ware abgeholt und abgegeben. */
export const isDepot = (building: BuildingState): boolean => (
  (building.type === 'townHall' || building.type === 'warehouse') && isOpen(building)
);

export function buildingCenter(building: BuildingState): TilePos {
  return { x: building.x + building.size / 2, y: building.y + building.size / 2 };
}

export class Town {
  private readonly byId = new Map<number, BuildingState>();
  private hallBuilding: BuildingState | null = null;

  constructor(private readonly settlement: SettlementState) { this.refresh(); }

  refresh(): void {
    this.byId.clear();
    this.hallBuilding = null;
    for (const building of this.settlement.buildings) {
      this.byId.set(building.id, building);
      if (building.type === 'townHall' && !this.hallBuilding) this.hallBuilding = building;
    }
  }

  get buildings(): readonly BuildingState[] { return this.settlement.buildings; }
  get hall(): BuildingState | null { return this.hallBuilding; }

  find(id: number | null): BuildingState | null { return id === null ? null : this.byId.get(id) ?? null; }
  has(building: BuildingState): boolean { return this.byId.get(building.id) === building; }
}
