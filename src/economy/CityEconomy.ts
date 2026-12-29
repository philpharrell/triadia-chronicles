/** Wirtschaft einer Stadt: eigenes Lager, eigene Schule, Posten, Bevölkerung, Beete und Beeren. */
import type { BuildingState, SettlementState } from '../core/contracts';
import { realmOf } from '../core/realm';
import type { CitizenSystem } from '../citizens/CitizenSystem';
import { Alarm } from '../citizens/Alarm';
import { Home } from '../citizens/home';
import type { Services, SharedServices } from '../citizens/services';
import { isOpen, Town } from '../citizens/town';
import { Announcer } from './Announcer';
import type { BerryPatch } from './BerryPatch';
import { createBerryPatch } from './BerryPatch';
import { ClearingWatch } from './clearing';
import { Muster } from './Muster';
import { PlantationSystem } from './plantations';
import { PopulationSystem } from './PopulationSystem';
import { Staffing } from './Staffing';
import { Storage } from './Storage';

export class CityEconomy {
  readonly home: Home;
  readonly storage: Storage;
  readonly staffing: Staffing;
  readonly plantations: PlantationSystem;
  readonly berries: BerryPatch;
  private readonly services: Services;
  private readonly population: PopulationSystem;
  private readonly muster: Muster;
  private readonly clearing: ClearingWatch;

  constructor(
    shared: SharedServices,
    readonly settlement: SettlementState,
    private readonly citizens: CitizenSystem,
    neighbors: readonly BerryPatch[],
  ) {
    const { context, state, claims, nav, wildlife } = shared;
    const announcer = new Announcer(context, settlement);
    const town = new Town(settlement);
    this.storage = new Storage(settlement, claims, announcer);
    this.berries = createBerryPatch(context, settlement, neighbors, (pos) => {
      const door = town.hall?.door;
      return door !== undefined && nav.regions.connected(nav.tileOf(pos), nav.tileOf(door));
    });
    this.services = {
      ...shared, settlement, realm: realmOf(state, settlement), town, storage: this.storage, berries: this.berries, announcer,
      alarm: new Alarm(shared.military, settlement),
    };
    this.home = new Home(this.services, citizens);
    this.muster = new Muster(this.home, citizens);
    this.staffing = new Staffing(this.home, this.home.school);
    this.plantations = new PlantationSystem(context, settlement, announcer, (building, count) => wildlife.raid(building, count));
    this.clearing = new ClearingWatch(state, settlement, announcer);
    this.population = new PopulationSystem(settlement, () => this.home.workers.length, announcer, () => this.welcome());
  }

  refresh(): void { this.services.town.refresh(); }

  tick(dt: number): void {
    this.services.alarm.tick(dt);
    this.population.tick(dt);
    this.home.school.tick(dt);
    this.muster.tick(dt);
    this.plantations.tick(dt);
    this.berries.tick(dt);
    this.clearing.tick();
  }

  has(building: BuildingState): boolean { return this.services.town.has(building); }

  /** Neue Bürger treten aus einem offenen Wohnhaus, sonst aus dem Rathaus. */
  private welcome(): void {
    const { town, nav, context, announcer } = this.services;
    const houses = town.buildings.filter((building) => (
      (building.type === 'smallHouse' || building.type === 'largeHouse') && isOpen(building)
    ));
    const house = houses[Math.floor(context.rng() * houses.length)] ?? town.hall;
    const tile = house ? nav.tileOf(house.door) : nav.paths.nearestWalkable(this.settlement.center);
    if (tile === -1) return;
    const { name, x, y } = this.citizens.spawn(this.home, 'carrier', tile);
    announcer.tell({ kind: 'citizenBorn', name, at: { x, y } });
  }
}
