/** Truppen: Ausbildung, Befehle, Bewegung und Kampf aller Reiche. */
import type { CityService, MilitaryService, PointTarget, SimContext, TilePos, UnitState } from '../core/contracts';
import { atWar, buildingById, cityById, realmById } from '../core/realm';
import { torusDistance } from '../core/torus';
import { ownerOf } from '../city/territory';
import { Alarm } from './Alarm';
import { Battlefield } from './Battlefield';
import { Combat } from './Combat';
import { Conduct } from './Conduct';
import { Formation } from './formation';
import { Garrisons } from './Garrisons';
import { March } from './March';
import { Muster } from './Muster';
import { Orders } from './Orders';
import { Recovery } from './Recovery';
import type { Soldier } from './soldier';
import { enlist } from './soldier';

/** Was Truppen von der Wirtschaft brauchen. */
export interface CivilLink {
  release(cityId: number, at: TilePos): void;
  wound(citizenId: number): void;
}

class Military implements MilitaryService {
  private readonly soldiers = new Map<number, Soldier>();
  private readonly march: March;
  private readonly field: Battlefield;
  private readonly combat: Combat;
  private readonly conduct: Conduct;
  private readonly orders: Orders;
  private readonly muster: Muster;
  private readonly recovery: Recovery;

  constructor(private readonly context: SimContext, city: CityService, civil: CivilLink) {
    const { state } = context;
    const { soldiers } = this;
    this.march = new March(state);
    this.field = new Battlefield(state);
    this.combat = new Combat(context, city, (id) => civil.wound(id), soldiers, this.field, new Alarm(context));
    const formation = new Formation(state, this.march);
    const garrisons = new Garrisons(state, this.march);
    this.conduct = new Conduct(state, soldiers, this.march, this.field, this.combat, formation, garrisons);
    this.orders = new Orders(state, soldiers, this.march, this.field, formation, garrisons, this.conduct);
    this.muster = new Muster(context, (cityId, at) => civil.release(cityId, at));
    this.recovery = new Recovery(context, soldiers, this.combat);
  }

  recruit(buildingId: number, unitId: string): ReturnType<MilitaryService['recruit']> { return this.muster.recruit(buildingId, unitId); }

  cancelRecruit(buildingId: number, orderId: number): ReturnType<MilitaryService['cancelRecruit']> {
    return this.muster.cancel(buildingId, orderId);
  }

  command(unitIds: readonly number[], target: PointTarget, patrol = false): number {
    this.refresh();
    return this.orders.command(unitIds, target, patrol);
  }

  stop(unitIds: readonly number[]): void {
    this.refresh();
    this.orders.stop(unitIds);
  }

  vacate(buildingId: number): ReturnType<MilitaryService['vacate']> {
    this.refresh();
    return this.orders.vacate(buildingId);
  }

  strike(unitId: number, amount: number, from: TilePos): void {
    this.adopt();
    this.combat.strikeByCitizen(unitId, amount, from);
  }

  threats(cityId: number): readonly UnitState[] {
    const { state } = this.context;
    const city = cityById(state, cityId);
    if (!city) return [];
    const { map, cities, units } = state;
    return units
      .filter((unit) => unit.inside === null && atWar(state, unit.realmId, city.realmId) && ownerOf(map, cities, unit) === city)
      .sort((a, b) => torusDistance(map, a, city.center) - torusDistance(map, b, city.center));
  }

  tick(dt: number): void {
    this.muster.tick(dt);
    this.adopt();
    if (this.soldiers.size > 0) {
      this.march.beginTick();
      this.field.refresh();
      this.conduct.beginTick();
      this.conduct.leaveRuins();
      for (const soldier of this.soldiers.values()) this.conduct.act(soldier, dt);
      this.recovery.tick(dt);
    }
    this.combat.land(dt);
    // In diesem Schritt können ein Außenposten oder ein ganzes Reich gefallen sein.
    this.adopt();
    this.conduct.leaveRuins();
  }

  /** Befehle kommen auch bei angehaltenem Spiel, dann ist der Stand der Karte vielleicht alt. */
  private refresh(): void {
    this.adopt();
    this.march.nav.refresh();
  }

  /** Neue Einheiten übernehmen, verschwundene vergessen. Besiegte Reiche haben keine Truppen mehr. */
  private adopt(): void {
    const { state, rng } = this.context;
    const { units } = state;
    for (let i = units.length - 1; i >= 0; i -= 1) {
      const unit = units[i];
      if (unit && realmById(state, unit.realmId)?.defeated !== false) units.splice(i, 1);
    }
    const alive = new Set(units);
    for (const [id, { unit }] of this.soldiers) if (!alive.has(unit)) this.soldiers.delete(id);
    for (const unit of units) {
      if (this.soldiers.has(unit.id)) continue;
      const soldier = enlist(unit, this.march.tileOf(unit), buildingById(state, unit.inside), rng);
      this.soldiers.set(unit.id, soldier);
      if (unit.inside === null) this.conduct.settle(soldier);
    }
  }
}

export function createMilitary(context: SimContext, city: CityService, civil: CivilLink): MilitaryService {
  return new Military(context, city, civil);
}
