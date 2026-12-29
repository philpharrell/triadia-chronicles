/** Einfaches Verhalten der Nachbarvölker. Bauen, forschen und gründen kommt mit der Gegner-KI. */
import type { CityService, DiplomacyService, MilitaryService, RealmState, SimContext, SimSystem } from '../core/contracts';
import { Envoy } from './envoy';
import { Guard } from './guard';
import { Household } from './household';
import { Merchant } from './merchant';
import { Raids } from './raids';

export interface NeighborServices { city: CityService; military: MilitaryService; diplomacy: DiplomacyService }

class Neighbor {
  private readonly household: Household;
  private readonly merchant: Merchant;
  private readonly raids: Raids;
  private readonly guard: Guard;
  private readonly envoy: Envoy;

  constructor(context: SimContext, { city, military, diplomacy }: NeighborServices, readonly realm: RealmState) {
    this.household = new Household(context, city, realm);
    this.merchant = new Merchant(context, realm);
    this.raids = new Raids(context, military, realm);
    this.guard = new Guard(context, military, realm, () => this.raids.size, (unitId) => this.raids.has(unitId));
    this.envoy = new Envoy(context, diplomacy, realm);
    this.merchant.tick();
  }

  tick(dt: number): void {
    this.household.tick(dt);
    this.merchant.tick();
    this.raids.tick(dt);
    this.guard.tick(dt);
    this.envoy.tick();
  }
}

export function createNeighbors(context: SimContext, services: NeighborServices): SimSystem {
  const neighbors = context.state.realms
    .filter(({ controller }) => controller === 'neighbor')
    .map((realm) => new Neighbor(context, services, realm));
  return {
    tick(dt) {
      for (const neighbor of neighbors) if (!neighbor.realm.defeated) neighbor.tick(dt);
    },
  };
}
