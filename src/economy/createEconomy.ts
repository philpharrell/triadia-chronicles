/** Verbindet die Wirtschaft aller Städte mit Karte, Wildtieren, Kriminellen und Bürgern. */
import type { CityService, CommandResult, EconomyService, MilitaryService, Refusal, SettlementState, SimContext } from '../core/contracts';
import { cityById, realmOf } from '../core/realm';
import { ClaimKind, Claims } from '../citizens/claims';
import { CitizenSystem } from '../citizens/CitizenSystem';
import type { Home } from '../citizens/home';
import { Navigator } from '../citizens/navigation';
import { Places } from '../citizens/places';
import type { SharedServices } from '../citizens/services';
import { CityEconomy } from './CityEconomy';
import { setClearing } from './clearing';
import { CrimeSystem } from './crime/CrimeSystem';
import { sendExpedition } from './expedition';
import { changeRule } from './market';
import { NodeSystem } from './NodeSystem';
import { startCrew } from './startCrew';
import { WildlifeSystem } from './wildlife/WildlifeSystem';

/** Innere Module, für Tests und Messungen. Spiel und HUD nutzen nur EconomyService. */
export interface Economy extends EconomyService {
  readonly claims: Claims;
  readonly citizens: CitizenSystem;
  readonly wildlife: WildlifeSystem;
  readonly crime: CrimeSystem;
  readonly cities: readonly CityEconomy[];
}

const refuse = (reason: Refusal): CommandResult => ({ ok: false, reason });

export function createEconomy(context: SimContext, city: CityService, military: Pick<MilitaryService, 'threats' | 'strike'>): Economy {
  const { state } = context;
  const claims = new Claims();
  const nav = new Navigator(state);
  const nodes = new NodeSystem(context, (tile) => claims.holder(ClaimKind.Tile, tile) !== null);
  const cities: CityEconomy[] = [];
  const homes: Home[] = [];
  const wildlife = new WildlifeSystem(context, nav, (plantation) => (
    cities.find((entry) => entry.has(plantation))?.plantations.bite(plantation)
  ));
  const crime = new CrimeSystem(context, nav, city, homes);
  const shared: SharedServices = {
    context, state, city, claims, nav, places: new Places(nav, claims), nodes, wildlife, crime, military, homes,
  };
  const citizens = new CitizenSystem(shared, homes);

  const join = (settlement: SettlementState): CityEconomy => {
    const known = cities.find((entry) => entry.settlement === settlement);
    if (known) return known;
    nav.refresh();
    nav.regions.rebuild();
    const entry = new CityEconomy(shared, settlement, citizens, cities.map(({ berries }) => berries));
    cities.push(entry);
    homes.push(entry.home);
    return entry;
  };
  /** Eine gefallene Stadt nimmt alle mit, die zu ihr gehören, auch Händler, Gründer und Kriminelle unterwegs. */
  const leave = (entry: CityEconomy): void => {
    entry.refresh();
    for (const worker of [...entry.home.workers]) citizens.remove(worker);
    crime.forget(entry.home);
    cities.splice(cities.indexOf(entry), 1);
    homes.splice(homes.indexOf(entry.home), 1);
  };
  const update = (): void => {
    for (const entry of cities.filter(({ settlement }) => !state.cities.includes(settlement))) leave(entry);
    for (const settlement of state.cities) join(settlement);
    for (const entry of cities) entry.refresh();
  };
  const refresh = (): void => {
    update();
    nav.refresh();
  };
  const cityOf = (id: number): CityEconomy | null => cities.find(({ settlement }) => settlement.id === id) ?? null;

  for (const settlement of state.cities) {
    const { home } = join(settlement);
    for (const { profession, building } of startCrew(realmOf(state, settlement), settlement)) {
      citizens.spawn(home, profession, building ? nav.tileOf(building.door) : nav.paths.nearestWalkable(settlement.center));
    }
  }

  return {
    claims, citizens, wildlife, crime, cities,
    tick(dt) {
      update();
      nav.beginTick();
      for (const entry of cities) entry.tick(dt);
      nodes.tick(dt);
      wildlife.tick(dt);
      crime.tick(dt);
      citizens.tick(dt);
    },
    command(ids, target) {
      refresh();
      return citizens.command(ids, target);
    },
    setClearing(realmId, nodeIds, wanted) {
      refresh();
      return setClearing(shared, realmId, nodeIds, wanted);
    },
    train(cityId, who, target) {
      refresh();
      return cityOf(cityId)?.home.school.train(who, target) ?? refuse('notFound');
    },
    cancelTraining: (citizenId) => citizens.workerOf(citizenId)?.home.school.cancel(citizenId) ?? refuse('notFound'),
    assignOperator(buildingId, who) {
      refresh();
      const owner = cities.find(({ settlement }) => settlement.buildings.some(({ id }) => id === buildingId));
      return owner?.staffing.assign(buildingId, who) ?? refuse('notFound');
    },
    setAutoOperators(enabled) {
      if (enabled && !state.options.autoOperators) for (const { posts } of homes) posts.forgetDismissals();
      state.options.autoOperators = enabled;
    },
    sendFounder(founderId, x, y, facing) {
      refresh();
      return sendExpedition(shared, citizens, founderId, { x, y }, (settlement) => join(settlement).home, facing);
    },
    setConversion: (cityId, percent) => cityOf(cityId)?.storage.setConversion(percent),
    convertNow: (cityId) => cityOf(cityId)?.storage.convertNow() ?? refuse('notFound'),
    setTradeRule(cityId, good, change) {
      const settlement = cityById(state, cityId);
      return settlement ? changeRule(settlement, good, change) : refuse('notFound');
    },
    release(cityId, at) {
      refresh();
      const tile = nav.paths.nearestWalkable(at);
      const home = cityOf(cityId)?.home;
      if (home && tile !== -1) citizens.spawn(home, 'carrier', tile);
    },
    wound(citizenId) {
      const worker = citizens.workerOf(citizenId);
      if (worker) citizens.wound(worker);
    },
  };
}
