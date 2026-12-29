/** Ausbildung in Kaserne, Tierfarm und Magierturm. Den Träger schickt src/citizens. */
import type { BuildingState, CommandResult, MusterOrder, Refusal, SettlementState, SimContext, TilePos, UnitDef } from '../core/contracts';
import { cityOfBuilding, knows, realmById, techFactor } from '../core/realm';
import { BASE_PRICE } from '../data/trade';
import { unitDef, unitsOf } from '../data/units';
import { announce } from '../city/announce';
import { createUnit } from './soldier';

const OK: CommandResult = { ok: true };
const refuse = (reason: Refusal): CommandResult => ({ ok: false, reason });

export class Muster {
  /** Gebäude mit Rekruten, damit bei Abriss oder Einsturz niemand und nichts verloren geht. */
  private readonly open = new Map<BuildingState, SettlementState>();

  constructor(private readonly context: SimContext, private readonly release: (cityId: number, at: TilePos) => void) {}

  recruit(buildingId: number, unitId: string): CommandResult {
    const { state, nextId } = this.context;
    const city = cityOfBuilding(state, buildingId);
    const building = city?.buildings.find(({ id }) => id === buildingId);
    const realm = city && realmById(state, city.realmId);
    if (!city || !building || !realm) return refuse('notFound');
    if (realm.defeated) return refuse('defeated');
    const def = unitsOf(realm.nation, building.type).find(({ id }) => id === unitId);
    if (!def || building.status !== 'active') return refuse('notAllowed');
    if (!knows(realm, def.requiresTech)) return refuse('unknownTech');
    const { gold, weapons } = def.cost;
    if (realm.finance.gold < gold) return refuse('gold');
    if (city.storage.stock.weapons < weapons) return refuse('weapons');
    realm.finance.gold -= gold;
    city.storage.stock.weapons -= weapons;
    building.muster.push({ id: nextId(), unitId, recruitId: null, arrived: false, progress: 0 });
    this.open.set(building, city);
    return OK;
  }

  cancel(buildingId: number, orderId: number): CommandResult {
    const city = cityOfBuilding(this.context.state, buildingId);
    const building = city?.buildings.find(({ id }) => id === buildingId);
    const order = building?.muster.find(({ id }) => id === orderId);
    if (!city || !building || !order) return refuse('notFound');
    this.dismiss(city, building, order);
    return OK;
  }

  tick(dt: number): void {
    const { state } = this.context;
    for (const [building, city] of this.open) {
      if (!state.cities.includes(city)) {
        // Mit der Stadt sind auch ihre Rekruten und Waffen verloren.
        building.muster.length = 0;
      } else if (!city.buildings.includes(building)) {
        for (const order of [...building.muster]) this.dismiss(city, building, order);
      }
      if (building.muster.length === 0) this.open.delete(building);
      else this.drill(city, building, dt);
    }
  }

  private drill(city: SettlementState, building: BuildingState, dt: number): void {
    if (building.status !== 'active') return;
    const order = building.muster.find(({ arrived }) => arrived);
    if (!order) return;
    const def = unitDef(order.unitId);
    const realm = realmById(this.context.state, city.realmId);
    const pace = realm ? techFactor(realm, 'drill') : 1;
    order.progress = Math.min(1, order.progress + (dt * pace) / def.trainingSeconds);
    if (order.progress < 1) return;
    building.muster.splice(building.muster.indexOf(order), 1);
    createUnit(this.context, { unitId: def.id, realmId: city.realmId, at: doorstep(building) });
    announce(this.context, city, { kind: 'unitTrained', unitId: def.id, at: doorstep(building) });
  }

  private dismiss(city: SettlementState, building: BuildingState, order: MusterOrder): void {
    building.muster.splice(building.muster.indexOf(order), 1);
    this.refund(city, unitDef(order.unitId));
    if (order.arrived) this.release(city.id, doorstep(building));
  }

  /** Waffen, für die das Lager keinen Platz mehr hat, werden zum üblichen Preis vergütet. */
  private refund(city: SettlementState, { cost }: UnitDef): void {
    const { storage: { stock, capacityPerGood } } = city;
    const returned = Math.min(cost.weapons, Math.max(0, Math.floor(capacityPerGood - stock.weapons)));
    stock.weapons += returned;
    const realm = realmById(this.context.state, city.realmId);
    if (realm) realm.finance.gold += cost.gold + (cost.weapons - returned) * BASE_PRICE.weapons;
  }
}

const doorstep = ({ door }: BuildingState): TilePos => ({ x: door.x + 0.5, y: door.y + 0.5 });
