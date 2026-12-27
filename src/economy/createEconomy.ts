/** Verbindet Lager, Rohstoffe, Wildtiere, Schule, Bevölkerung und Bürger. */
import type { CityService, EconomyService, ProfessionId, SimContext, TilePos } from '../core/contracts';
import { ClaimKind, Claims } from '../citizens/claims';
import { CitizenSystem } from '../citizens/CitizenSystem';
import { Navigator } from '../citizens/navigation';
import { Places } from '../citizens/places';
import type { Services } from '../citizens/services';
import { isOpen, Town } from '../citizens/town';
import { Announcer } from './Announcer';
import { NodeSystem } from './NodeSystem';
import { PlantationSystem } from './plantations';
import { PopulationSystem } from './PopulationSystem';
import { School } from './School';
import { Staffing } from './Staffing';
import { Storage } from './Storage';
import { WildlifeSystem } from './wildlife/WildlifeSystem';

export const START_CITIZENS: readonly ProfessionId[] = [
  'builder', 'woodcutter', 'carrier', 'carrier', 'carrier', 'carrier',
];

/** Innere Module, für Tests und Messungen. Spiel und HUD nutzen nur EconomyService. */
export interface Economy extends EconomyService {
  readonly claims: Claims;
  readonly citizens: CitizenSystem;
  readonly wildlife: WildlifeSystem;
}

export function createEconomy(context: SimContext, city: CityService): Economy {
  const { state } = context;
  const claims = new Claims();
  const announcer = new Announcer(context);
  const nav = new Navigator(state);
  const town = new Town(state);
  const storage = new Storage(context, claims, announcer);
  const isReachable = (pos: TilePos): boolean => {
    const door = town.hall?.door;
    return door !== undefined && nav.regions.connected(nav.tileOf(pos), nav.tileOf(door));
  };
  const nodes = new NodeSystem(context, (tile) => claims.holder(ClaimKind.Tile, tile) !== null, isReachable);
  // Tiere beißen in Beete, Plantagen rufen Tiere: der Biss wird erst im Spiel aufgelöst.
  const wildlife = new WildlifeSystem(context, nav, (plantation) => plantations.bite(plantation));
  const plantations = new PlantationSystem(context, announcer, (plantation, count) => wildlife.raid(plantation, count));
  const services: Services = {
    context, state, city, claims, nav, town, places: new Places(nav, claims), storage, nodes, wildlife, announcer,
  };
  const citizens = new CitizenSystem(services);
  const school = new School(context, town, nav, citizens, citizens.posts);
  const staffing = new Staffing(services, citizens, school);

  /** Neue Bürger treten aus einem offenen Wohnhaus, sonst aus dem Rathaus. */
  const birthTile = (): number => {
    const homes = town.buildings.filter((building) => (
      (building.type === 'smallHouse' || building.type === 'largeHouse') && isOpen(building)
    ));
    const home = homes[Math.floor(context.rng() * homes.length)] ?? town.hall;
    return home ? nav.tileOf(home.door) : nav.paths.nearestWalkable(state.settlement.center);
  };
  const population = new PopulationSystem(context, announcer, () => {
    const tile = birthTile();
    if (tile === -1) return;
    const { name, x, y } = citizens.spawn('carrier', tile);
    context.emit({ kind: 'citizenBorn', name, at: { x, y } });
  });

  const doors = town.buildings.map((building) => nav.tileOf(building.door));
  START_CITIZENS.forEach((profession, i) => {
    citizens.spawn(profession, doors[i % Math.max(1, doors.length)] ?? nav.paths.nearestWalkable(state.settlement.center));
  });

  return {
    claims,
    citizens,
    wildlife,
    tick(dt) {
      town.refresh();
      nav.beginTick();
      population.tick(dt);
      school.tick(dt);
      plantations.tick(dt);
      nodes.tick(dt);
      wildlife.tick(dt);
      citizens.tick(dt);
    },
    command: (ids, target) => citizens.command(ids, target),
    train(who, target) {
      town.refresh();
      nav.refresh();
      return school.train(who, target);
    },
    assignOperator(buildingId, who) {
      town.refresh();
      nav.refresh();
      return staffing.assign(buildingId, who);
    },
    setAutoOperators: (enabled) => citizens.posts.setAuto(enabled),
    cancelTraining: (citizenId) => school.cancel(citizenId),
    setConversion: (percent) => storage.setConversion(percent),
    convertNow: () => storage.convertNow(),
  };
}
