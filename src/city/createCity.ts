import type {
  BuildGood, BuildingId, BuildingState, CityService, CommandResult, PlacementCheck, SimContext,
} from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { createBuilding } from './buildingState';
import { updateCapacity } from './capacity';
import { acceptMaterial, buildFor, missingMaterial } from './construction';
import { demolitionRefusal, leaveRubble, returnMaterial, takeStones } from './demolition';
import { advanceFinance, updateFigures } from './finance';
import { centerOf, footprintTiles } from './ground';
import { OperationMonitor } from './OperationMonitor';
import { PlacementRules } from './PlacementRules';

const OK: CommandResult = { ok: true };

/** Führt Bauplätze, Baustellen, Abriss, Betrieb, Kapazitäten und Finanzen einer Stadt zusammen. */
class City implements CityService {
  private readonly rules: PlacementRules;
  private readonly monitor: OperationMonitor;

  constructor(private readonly context: SimContext) {
    this.rules = new PlacementRules(context.state);
    this.monitor = new OperationMonitor(context);
    this.refresh();
  }

  checkPlacement(type: BuildingId, x: number, y: number): PlacementCheck {
    return this.rules.check(type, x, y);
  }

  /** Wer gerade auf dem Bauplatz steht, geht von selbst hinaus (src/citizens und src/economy/wildlife). */
  place(type: BuildingId, x: number, y: number): CommandResult {
    const { state, nextId } = this.context;
    const { map, settlement, finance } = state;
    const check = this.rules.check(type, x, y);
    const [reason] = check.problems;
    if (reason) return { ok: false, reason };
    finance.gold -= BUILDINGS[type].cost.gold;
    const building = createBuilding({
      id: nextId(), type, nation: settlement.nation, x: check.x, y: check.y, door: check.door, finished: false,
    });
    settlement.buildings.push(building);
    for (const tile of footprintTiles(map, check.x, check.y, check.size, 0)) map.buildingAt[tile] = building.id;
    this.rules.invalidate();
    this.refresh();
    return OK;
  }

  demolish(buildingId: number): CommandResult {
    const { state, emit } = this.context;
    const { map, settlement: { buildings } } = state;
    const index = buildings.findIndex((b) => b.id === buildingId);
    const building = buildings[index];
    if (!building) return { ok: false, reason: 'notFound' };
    const reason = demolitionRefusal(state, building);
    if (reason) return { ok: false, reason };

    buildings.splice(index, 1);
    for (const tile of footprintTiles(map, building.x, building.y, building.size, 0)) {
      if (map.buildingAt[tile] === building.id) map.buildingAt[tile] = -1;
    }
    building.operatorId = null;
    building.operatorPresent = false;
    returnMaterial(state, building);
    leaveRubble(this.context, building);
    this.monitor.forget(building.id);
    this.rules.invalidate();
    this.refresh();
    emit({ kind: 'buildingDemolished', building: building.type, at: centerOf(map, building) });
    return OK;
  }

  setPaused(buildingId: number, paused: boolean): CommandResult {
    const building = this.context.state.settlement.buildings.find((b) => b.id === buildingId);
    if (!building) return { ok: false, reason: 'notFound' };
    if (building.type === 'townHall' || building.construction < 1) return { ok: false, reason: 'notAllowed' };
    building.paused = paused;
    this.refresh();
    return OK;
  }

  missing(building: BuildingState, good: BuildGood): number {
    return this.stands(building) ? missingMaterial(building, good) : 0;
  }

  deliver(building: BuildingState, good: BuildGood, amount: number): number {
    return this.stands(building) ? acceptMaterial(building, good, amount) : 0;
  }

  construct(building: BuildingState, dt: number): boolean {
    if (!this.stands(building) || !buildFor(building, dt)) return false;
    if (building.construction >= 1) {
      this.refresh();
      this.context.emit({ kind: 'buildingFinished', building: building.type, at: building.door });
    }
    return true;
  }

  takeRubble(rubbleId: number, amount: number): number {
    return takeStones(this.context.state.rubble, rubbleId, amount);
  }

  tick(dt: number): void {
    const { state, emit } = this.context;
    this.refresh();
    this.monitor.remind();
    if (advanceFinance(state, dt)) {
      const hall = state.settlement.buildings.find((b) => b.type === 'townHall');
      emit({ kind: 'goldGone', at: hall?.door ?? null });
    }
  }

  /** Bringt alle abgeleiteten Werte auf den aktuellen Stand, auch bei angehaltenem Spiel. */
  private refresh(): void {
    updateCapacity(this.context.state);
    updateFigures(this.context.state);
    this.monitor.update();
  }

  /** Ein Träger kann noch ein Gebäude im Sinn haben, das es nicht mehr gibt. */
  private stands(building: BuildingState): boolean {
    return this.context.state.settlement.buildings.includes(building);
  }
}

export function createCity(context: SimContext): CityService {
  return new City(context);
}
