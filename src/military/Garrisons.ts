/** Besatzung der Außenposten: wer hinein darf, wo sie steht und wo sie wieder herauskommt. */
import type { BuildingState, SimState } from '../core/contracts';
import { citiesOf } from '../core/realm';
import { tileIndex, wrap } from '../core/torus';
import type { March } from './March';
import type { Soldier } from './soldier';
import { outpostSlots } from './stats';

export class Garrisons {
  constructor(private readonly state: SimState, private readonly march: March) {}

  /** Eigener, fertiger und geöffneter Außenposten oder null. */
  find(realmId: number, buildingId: number): BuildingState | null {
    for (const { buildings } of citiesOf(this.state, realmId)) {
      const fort = buildings.find(({ id }) => id === buildingId);
      if (fort) return outpostSlots(fort) > 0 && this.isOpen(fort) ? fort : null;
    }
    return null;
  }

  /** Steht noch und ist weder Baustelle noch pausiert. */
  isOpen({ id, x, y, status }: BuildingState): boolean {
    const { map } = this.state;
    return status === 'active' && map.buildingAt[tileIndex(map, x, y)] === id;
  }

  admit(soldier: Soldier, fort: BuildingState): void {
    const { unit } = soldier;
    const { width, height } = this.state.map;
    this.march.halt(soldier);
    soldier.fort = fort;
    unit.inside = fort.id;
    unit.order = null;
    unit.moving = false;
    this.put(soldier, wrap(fort.x + fort.size / 2, width), wrap(fort.y + fort.size / 2, height));
  }

  /** Stellt die Einheit vor die Tür. */
  release(soldier: Soldier): void {
    const { unit, fort } = soldier;
    const { paths } = this.march.nav;
    unit.inside = null;
    soldier.fort = null;
    const door = fort ? this.march.tileOf(fort.door) : -1;
    const tile = door !== -1 && paths.isWalkable(door) ? door : paths.nearestWalkable(unit);
    if (tile === -1) return;
    const { x, y } = this.march.centerOf(tile);
    this.put(soldier, x, y);
    soldier.post = tile;
  }

  private put({ unit }: Soldier, x: number, y: number): void {
    unit.x = x;
    unit.y = y;
    // Kein Gleiten durch die Mauer.
    unit.prevX = x;
    unit.prevY = y;
  }
}
