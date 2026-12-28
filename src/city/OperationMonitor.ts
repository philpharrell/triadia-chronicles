import type {
  BuildGood, BuildingIssue, BuildingState, BuildingStatus, CitizenState, SettlementState, SimContext,
} from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { FOOD_PER_SPECIAL } from '../data/rules';
import { announce } from './announce';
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

export function surveyWorkforce(citizens: readonly CitizenState[], cityId: number): Workforce {
  const force: Workforce = { builder: false, carrier: false, underway: { wood: false, stone: false } };
  for (const { cityId: home, profession, task, carrying } of citizens) {
    if (home !== cityId) continue;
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
export function isStockedOut(city: SettlementState, building: BuildingState, good: BuildGood, force: Workforce): boolean {
  return missingMaterial(building, good) > 0 && city.storage.stock[good] < 1 && !force.underway[good];
}

/** Bei voller Umwandlung braucht der Spezialrohstoff nur Platz für die Nahrung, die daraus wird. */
function hasRoomForSpecial({ storage: { stock, capacityPerGood, specialToFoodPercent } }: SettlementState): boolean {
  if (stock.special + 1 <= capacityPerGood) return true;
  return specialToFoodPercent >= 100 && stock.food + FOOD_PER_SPECIAL <= capacityPerGood;
}

/** Größtes aktuelles Hindernis. Erwartet einen aktuellen Status. */
export function issueOf(city: SettlementState, building: BuildingState, force: Workforce, now: number): BuildingIssue | null {
  const { status, operatorId, raidedUntil, beds } = building;
  if (status === 'paused') return null;
  if (status === 'site') {
    if (!force.builder) return 'builder';
    const wanting = BUILD_GOODS.filter((good) => missingMaterial(building, good) > 0);
    if (wanting.length === 0) return null;
    return !force.carrier || wanting.some((good) => isStockedOut(city, building, good, force)) ? 'materials' : null;
  }
  if (raidedUntil > now) return 'raided';
  // Ein zugeteilter Betreiber ist unterwegs, dann fehlt nichts.
  if (status === 'waiting') return operatorId === null ? 'operator' : null;
  return beds.some((bed) => bed >= 1) && !hasRoomForSpecial(city) ? 'storageFull' : null;
}

/** Hält Status und Hindernisse aller Gebäude einer Stadt aktuell und meldet Änderungen und Dauerzustände. */
export class OperationMonitor {
  constructor(private readonly context: SimContext, private readonly reminders: Reminders) {}

  update(city: SettlementState): void {
    const { state: { citizens, clock } } = this.context;
    const force = surveyWorkforce(citizens, city.id);
    for (const building of city.buildings) {
      const before = building.status;
      building.status = statusOf(building);
      building.issue = issueOf(city, building, force, clock.seconds);
      const started = before === 'waiting' && building.status === 'active';
      if (started && this.reminders.claim(`started:${building.id}`, clock.seconds)) {
        announce(this.context, city, { kind: 'operationStarted', building: building.type, at: building.door });
      }
    }
  }

  /** Einmal je Simulationsschritt nach update(). Stadtweite Probleme melden sich nur einmal, nicht je Baustelle. */
  remind(city: SettlementState): void {
    const { state: { citizens, clock: { seconds } } } = this.context;
    const { buildings } = city;
    for (const { id, type, status, operatorId, door } of buildings) {
      const lacksOperator = status === 'waiting' && operatorId === null;
      if (this.reminders.due(`operator:${id}`, lacksOperator, seconds)) announce(this.context, city, { kind: 'operatorMissing', building: type, at: door });
    }
    const sites = buildings.filter((b) => b.status === 'site');
    const idle = sites.find((b) => b.issue === 'builder');
    if (this.reminders.due(`builder:${city.id}`, idle !== undefined, seconds)) announce(this.context, city, { kind: 'builderMissing', at: idle?.door ?? null });
    const force = surveyWorkforce(citizens, city.id);
    for (const good of BUILD_GOODS) {
      const starved = sites.find((b) => isStockedOut(city, b, good, force));
      if (this.reminders.due(`${good}:${city.id}`, starved !== undefined, seconds)) {
        announce(this.context, city, { kind: 'materialsMissing', good, at: starved?.door ?? null });
      }
    }
  }

  forget(id: number): void {
    this.reminders.forget(`operator:${id}`);
    this.reminders.forget(`started:${id}`);
  }
}
