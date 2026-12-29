import type {
  BuildGood, BuildingId, BuildingState, CityService, CommandResult, Facing, PlacementCheck, PlacementOptions, Refusal, SettlementState, SimContext,
} from '../core/contracts';
import { citiesOf, cityById, cityOfBuilding, knows, playerRealm, realmById, realmOf, restorePrice } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { CURRENT_PHASE } from '../data/professions';
import { CITY_NAME_LENGTH, FOUNDING_SUPPLIES } from '../data/rules';
import { announce } from './announce';
import { createBuilding } from './buildingState';
import { updateCapacity } from './capacity';
import { acceptMaterial, buildFor, missingMaterial } from './construction';
import { createSettlement, pickCityName } from './createSettlement';
import { wearDown, type DamageCause } from './decay';
import { demolitionRefusal, leaveRubble, returnMaterial, ruinsOf, takeStones } from './demolition';
import { advanceFinance, updateBudget, updateFigures } from './finance';
import { centerOf, footprintTiles } from './ground';
import { updateCauses } from './morale';
import { MoraleKeeper } from './MoraleKeeper';
import { OperationMonitor } from './OperationMonitor';
import { PlacementRules } from './PlacementRules';
import { Reminders } from './Reminders';
import { growTerritory, updateOutposts } from './territory';

const OK: CommandResult = { ok: true };
const refuse = (reason: Refusal): CommandResult => ({ ok: false, reason });

/** Führt Bauplätze, Baustellen, Betrieb, Stimmung und Finanzen aller Städte aller Reiche zusammen. */
class Cities implements CityService {
  private readonly rules: PlacementRules;
  private readonly monitor: OperationMonitor;
  private readonly keeper: MoraleKeeper;

  constructor(private readonly context: SimContext) {
    const reminders = new Reminders();
    this.rules = new PlacementRules(context.state);
    this.monitor = new OperationMonitor(context, reminders);
    this.keeper = new MoraleKeeper(context, reminders);
    this.refresh();
  }

  checkPlacement(type: BuildingId, x: number, y: number, { founderId, facing }: PlacementOptions = {}): PlacementCheck {
    const founding = type === 'townHall' && founderId !== undefined ? this.rules.founding(founderId, false) : null;
    return this.rules.check(type, x, y, { founding, facing });
  }

  hasRoom(cityId: number, type: BuildingId): boolean {
    const city = cityById(this.context.state, cityId);
    return city !== null && this.rules.hasRoom(city, type);
  }

  /** Wer gerade auf dem Bauplatz steht, geht von selbst hinaus (src/citizens und src/economy/wildlife). */
  place(realmId: number, type: BuildingId, x: number, y: number, facing?: Facing): CommandResult {
    const { state, nextId } = this.context;
    const { cost, phase, requiresTech } = BUILDINGS[type];
    if (phase > CURRENT_PHASE) return refuse('notAllowed');
    const realm = realmById(state, realmId);
    if (!realm) return refuse('notFound');
    const check = this.rules.check(type, x, y, { facing, realm });
    const city = cityById(state, check.cityId);
    if (!city) return refuse(check.problems[0] ?? 'outsideTerritory');
    if (!knows(realm, requiresTech)) return refuse('unknownTech');
    const [reason] = check.problems;
    if (reason) return refuse(reason);
    realm.finance.gold -= cost.gold;
    this.erect(city, createBuilding({
      id: nextId(), type, nation: city.nation, x: check.x, y: check.y, door: check.door, facing: check.facing, finished: false,
    }));
    return OK;
  }

  found(x: number, y: number, founderId: number, facing?: Facing): SettlementState | null {
    const { state, nextId, rng } = this.context;
    const founding = this.rules.founding(founderId, true);
    if (!founding) return null;
    const realm = realmOf(state, founding.home);
    const check = this.rules.check('townHall', x, y, { founding, facing, realm });
    if (check.problems.length > 0) return null;
    const { wood, stone, food } = FOUNDING_SUPPLIES;
    const hall = createBuilding({
      id: nextId(), type: 'townHall', nation: realm.nation, x: check.x, y: check.y, door: check.door, facing: check.facing,
      finished: true,
    });
    const city = createSettlement({
      id: nextId(),
      realmId: realm.id,
      nation: realm.nation,
      name: pickCityName(realm.nation, state.cities.map(({ name }) => name), rng),
      center: centerOf(state.map, hall),
      buildings: [],
      stock: { wood, stone, food },
    });
    state.cities.push(city);
    this.erect(city, hall);
    announce(this.context, city, { kind: 'cityFounded', name: city.name, at: hall.door });
    return city;
  }

  rename(cityId: number, name: string): CommandResult {
    const city = cityById(this.context.state, cityId);
    if (!city) return refuse('notFound');
    const clean = [...name.replace(/\s+/g, ' ').trim()].slice(0, CITY_NAME_LENGTH).join('').trim();
    if (clean === '') return refuse('notAllowed');
    city.name = clean;
    return OK;
  }

  restore(buildingId: number): CommandResult {
    const { state } = this.context;
    const city = cityOfBuilding(state, buildingId);
    const building = city?.buildings.find((b) => b.id === buildingId);
    if (!city || !building) return refuse('notFound');
    const realm = realmOf(state, city);
    const price = restorePrice(realm, building);
    if (price === 0) return refuse(building.construction < 1 ? 'notAllowed' : 'intact');
    if (realm.finance.gold < price) return refuse('gold');
    realm.finance.gold -= price;
    building.hp = building.maxHp;
    this.refresh();
    return OK;
  }

  restoreAll(cityId: number): CommandResult {
    const city = cityById(this.context.state, cityId);
    if (!city) return refuse('notFound');
    const damaged = city.buildings
      .filter((b) => b.construction >= 1 && b.hp < b.maxHp)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    if (damaged.length === 0) return refuse('intact');
    const results = damaged.map(({ id }) => this.restore(id));
    return results.some(({ ok }) => ok) ? OK : refuse('gold');
  }

  damage(building: BuildingState, amount: number, cause: DamageCause): boolean {
    const city = this.homeOf(building);
    if (!city || !wearDown(city, building, amount, cause)) return false;
    if (building.type === 'townHall') this.fall(city);
    else this.collapse(city, building);
    return true;
  }

  demolish(buildingId: number): CommandResult {
    const { state } = this.context;
    const city = cityOfBuilding(state, buildingId);
    const building = city?.buildings.find((b) => b.id === buildingId);
    if (!city || !building) return refuse('notFound');
    const reason = demolitionRefusal(city, building);
    if (reason) return refuse(reason);
    returnMaterial(city, building);
    this.remove(city, building);
    announce(this.context, city, { kind: 'buildingDemolished', building: building.type, at: centerOf(state.map, building) });
    return OK;
  }

  setPaused(buildingId: number, paused: boolean): CommandResult {
    const building = cityOfBuilding(this.context.state, buildingId)?.buildings.find((b) => b.id === buildingId);
    if (!building) return refuse('notFound');
    if (building.type === 'townHall' || building.construction < 1) return refuse('notAllowed');
    building.paused = paused;
    this.refresh();
    return OK;
  }

  missing(building: BuildingState, good: BuildGood): number {
    return this.homeOf(building) ? missingMaterial(building, good) : 0;
  }

  deliver(building: BuildingState, good: BuildGood, amount: number): number {
    return this.homeOf(building) ? acceptMaterial(building, good, amount) : 0;
  }

  construct(building: BuildingState, dt: number): boolean {
    const city = this.homeOf(building);
    if (!city || !buildFor(building, dt)) return false;
    if (building.construction >= 1) {
      this.refresh();
      announce(this.context, city, { kind: 'buildingFinished', building: building.type, at: building.door });
    }
    return true;
  }

  takeRubble(rubbleId: number, amount: number): number {
    return takeStones(this.context.state.rubble, rubbleId, amount);
  }

  tick(dt: number): void {
    const { state } = this.context;
    this.refresh();
    const residents = this.countResidents();
    for (const city of [...state.cities]) {
      const ruined = this.keeper.tick(city, residents.get(city.id) ?? 0, dt);
      for (const building of city.buildings.filter(({ id }) => ruined.includes(id))) this.collapse(city, building);
      this.monitor.remind(city);
    }
    for (const realm of state.realms) {
      if (realm.defeated || !advanceFinance(realm, dt)) continue;
      const capital = state.cities.find(({ realmId }) => realmId === realm.id);
      const hall = capital?.buildings.find((b) => b.type === 'townHall');
      if (capital) announce(this.context, capital, { kind: 'goldGone', at: hall?.door ?? null });
    }
  }

  /** Bringt alle abgeleiteten Werte auf den aktuellen Stand, auch bei angehaltenem Spiel. */
  private refresh(): void {
    const { state } = this.context;
    const residents = this.countResidents();
    for (const city of state.cities) {
      const count = residents.get(city.id) ?? 0;
      this.monitor.update(city);
      growTerritory(city, count);
      updateOutposts(state.map, city);
      updateCapacity(city);
      updateCauses(city, count, state.clock.seconds);
      updateBudget(city, count);
    }
    for (const realm of state.realms) updateFigures(state, realm);
  }

  private countResidents(): Map<number, number> {
    const count = new Map<number, number>();
    for (const { cityId } of this.context.state.citizens) count.set(cityId, (count.get(cityId) ?? 0) + 1);
    return count;
  }

  private erect(city: SettlementState, building: BuildingState): void {
    const { map } = this.context.state;
    city.buildings.push(building);
    for (const tile of footprintTiles(map, building.x, building.y, building.size, 0)) map.buildingAt[tile] = building.id;
    this.rules.invalidate();
    this.refresh();
  }

  private remove(city: SettlementState, building: BuildingState): void {
    this.clear(city, building);
    leaveRubble(this.context, building);
    this.rules.invalidate();
    this.refresh();
  }

  /** Nimmt das Gebäude aus Stadt und Karte. */
  private clear(city: SettlementState, building: BuildingState): void {
    const { map } = this.context.state;
    city.buildings.splice(city.buildings.indexOf(building), 1);
    for (const tile of footprintTiles(map, building.x, building.y, building.size, 0)) {
      if (map.buildingAt[tile] === building.id) map.buildingAt[tile] = -1;
    }
    building.operatorId = null;
    building.operatorPresent = false;
    this.monitor.forget(building.id);
  }

  /** Mit dem Rathaus verschwindet die ganze Stadt. Bürger und Truppen räumen Wirtschaft und Militär auf. */
  private fall(city: SettlementState): void {
    const { state, emit } = this.context;
    const buildings = [...city.buildings];
    for (const building of buildings) this.clear(city, building);
    for (const building of ruinsOf(buildings)) leaveRubble(this.context, building);
    state.cities.splice(state.cities.indexOf(city), 1);
    this.rules.invalidate();
    this.refresh();
    const at = { ...city.center };
    emit({ kind: 'cityLost', name: city.name, own: city.realmId === playerRealm(state).id, at });
    const realm = realmById(state, city.realmId);
    if (!realm || citiesOf(state, realm.id).length > 0) return;
    realm.defeated = true;
    emit({ kind: 'realmDefeated', realmId: realm.id, at });
  }

  private collapse(city: SettlementState, building: BuildingState): void {
    this.remove(city, building);
    announce(this.context, city, { kind: 'buildingCollapsed', building: building.type, at: centerOf(this.context.state.map, building) });
  }

  /** Ein Träger kann noch ein Gebäude im Sinn haben, das es nicht mehr gibt. */
  private homeOf(building: BuildingState): SettlementState | null {
    return this.context.state.cities.find(({ buildings }) => buildings.includes(building)) ?? null;
  }
}

export function createCity(context: SimContext): CityService {
  return new Cities(context);
}
