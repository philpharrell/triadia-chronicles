import type {
  BuildGood, BuildingIssue, BuildingState, BuildingStatus, SimContext, SimState,
} from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { missingMaterial } from './construction';
import { Reminders } from './Reminders';

const BUILD_GOODS: readonly BuildGood[] = ['wood', 'stone'];

/** Was die Baustellen der Stadt gerade brauchen könnten. */
export interface Workforce {
  builder: boolean;
  carrier: boolean;
  /** Diese Güter sind schon auf dem Weg zu einer Baustelle. */
  underway: Record<BuildGood, boolean>;
}

export function surveyWorkforce({ citizens }: SimState): Workforce {
  const force: Workforce = { builder: false, carrier: false, underway: { wood: false, stone: false } };
  for (const { profession, task, carrying } of citizens) {
    if (profession === 'builder') force.builder = true;
    else if (profession === 'carrier') force.carrier = true;
    if (task === 'deliver' && (carrying === 'wood' || carrying === 'stone')) force.underway[carrying] = true;
  }
  return force;
}

export function statusOf(building: BuildingState): BuildingStatus {
  if (building.construction < 1) return 'site';
  if (building.paused) return 'paused';
  if (BUILDINGS[building.type].operator === null) return 'active';
  return building.operatorId !== null && building.operatorPresent ? 'active' : 'waiting';
}

/** Das Lager kann ein benötigtes Gut nicht liefern, und es ist auch keines unterwegs. */
export function isStockedOut(state: SimState, building: BuildingState, good: BuildGood, force: Workforce): boolean {
  return missingMaterial(building, good) > 0 && state.storage.stock[good] < 1 && !force.underway[good];
}

/** Bei voller Umwandlung braucht der Spezialrohstoff nur Platz für die Nahrung, die daraus wird. */
function hasRoomForSpecial({ storage: { stock, capacityPerGood, specialToFoodPercent } }: SimState): boolean {
  if (stock.special + 1 <= capacityPerGood) return true;
  return specialToFoodPercent >= 100 && stock.food + 2 <= capacityPerGood;
}

/** Größtes aktuelles Hindernis. Erwartet einen aktuellen Status. */
export function issueOf(state: SimState, building: BuildingState, force: Workforce): BuildingIssue | null {
  const { status, operatorId, raidedUntil, beds } = building;
  if (status === 'paused') return null;
  if (status === 'site') {
    if (!force.builder) return 'builder';
    const wanting = BUILD_GOODS.filter((good) => missingMaterial(building, good) > 0);
    if (wanting.length === 0) return null;
    return !force.carrier || wanting.some((good) => isStockedOut(state, building, good, force)) ? 'materials' : null;
  }
  if (raidedUntil > state.clock.seconds) return 'raided';
  // Ein zugeteilter Betreiber ist unterwegs, dann fehlt nichts.
  if (status === 'waiting') return operatorId === null ? 'operator' : null;
  return beds.some((bed) => bed >= 1) && !hasRoomForSpecial(state) ? 'storageFull' : null;
}

/** Hält Status und Hindernis aller Gebäude aktuell und meldet Änderungen und Dauerzustände. */
export class OperationMonitor {
  private readonly reminders = new Reminders();

  constructor(private readonly context: SimContext) {}

  update(): void {
    const { state, emit } = this.context;
    const force = surveyWorkforce(state);
    for (const building of state.settlement.buildings) {
      const before = building.status;
      building.status = statusOf(building);
      building.issue = issueOf(state, building, force);
      const started = before === 'waiting' && building.status === 'active';
      if (started && this.reminders.claim(`started:${building.id}`, state.clock.seconds)) {
        emit({ kind: 'operationStarted', building: building.type, at: building.door });
      }
    }
  }

  /** Einmal je Simulationsschritt nach update(). Stadtweite Probleme melden sich nur einmal, nicht je Baustelle. */
  remind(): void {
    const { state, emit } = this.context;
    const { seconds } = state.clock;
    const { buildings } = state.settlement;
    for (const { id, type, status, operatorId, door } of buildings) {
      const lacksOperator = status === 'waiting' && operatorId === null;
      if (this.reminders.due(`operator:${id}`, lacksOperator, seconds)) emit({ kind: 'operatorMissing', building: type, at: door });
    }
    const sites = buildings.filter((b) => b.status === 'site');
    const idle = sites.find((b) => b.issue === 'builder');
    if (this.reminders.due('builder', idle !== undefined, seconds)) emit({ kind: 'builderMissing', at: idle?.door ?? null });
    const force = surveyWorkforce(state);
    for (const good of BUILD_GOODS) {
      const starved = sites.find((b) => isStockedOut(state, b, good, force));
      if (this.reminders.due(good, starved !== undefined, seconds)) emit({ kind: 'materialsMissing', good, at: starved?.door ?? null });
    }
  }

  forget(id: number): void {
    this.reminders.forget(`operator:${id}`);
    this.reminders.forget(`started:${id}`);
  }
}
