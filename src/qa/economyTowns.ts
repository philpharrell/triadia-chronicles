/** Fremde Städte und Truppen für Tests, ohne Gegner-KI und ohne echte Kämpfe. */
import type {
  BuildingId, BuildingState, CitizenState, DiplomaticStance, GoodId, NationId, ProfessionId, RealmState, SettlementState,
  TilePos, TradeRule, UnitState,
} from '../core/contracts';
import { realmOf } from '../core/realm';
import { START_TECHS } from '../data/rules';
import { unitDef, unitsOf } from '../data/units';
import type { Simulation } from '../sim/Simulation';
import { appoint, economyOf, must, placeFinished, prepareFounder, siteForCity, STEP } from './economyHelpers';
import { PLAYER } from './helpers';

/** Hebt `unitsOf` ohne Umweg über ein Gebäude: irgendeine Einheit des Volks. */
const anyUnit = (nation: NationId): string => must(unitsOf(nation, 'barracks')[0], 'Einheit').id;

/** Weitere Stadt, gegründet ohne Weg und Einsatz. Mit `nation` gehört sie einem neuen Reich ohne Gegner-KI. */
export function addTown(sim: Simulation, nation?: NationId): SettlementState {
  const { state } = sim;
  const founder = prepareFounder(sim);
  const { x, y } = siteForCity(sim, founder);
  const town = must(sim.city.found(x, y, founder.id), 'Stadt');
  appoint(sim, founder, 'carrier');
  if (nation) {
    const id = 1_000 + state.realms.length;
    const [own] = state.realms;
    const realm: RealmState = {
      ...structuredClone(must(own, 'Reich')), id, nation, controller: 'player', defeated: false,
    };
    realm.research.known = [...START_TECHS];
    realm.finance.gold = 1_000;
    for (const other of state.realms) state.relations.push({ a: other.id, b: id, stance: 'truce', since: 0 });
    state.realms.push(realm);
    town.realmId = id;
    town.nation = nation;
    for (const building of town.buildings) building.nation = nation;
  }
  sim.step(STEP);
  return town;
}

export const setStance = ({ state }: Simulation, a: number, b: number, stance: DiplomaticStance): void => {
  must(state.relations.find((entry) => (entry.a === a && entry.b === b) || (entry.a === b && entry.b === a)), 'Verhältnis').stance = stance;
};

export function spawnIn(sim: Simulation, town: SettlementState, profession: ProfessionId, at: TilePos = must(town.buildings[0], 'Rathaus').door): CitizenState {
  const { citizens, cities } = economyOf(sim);
  const { home } = must(cities.find(({ settlement }) => settlement === town), town.name);
  return citizens.spawn(home, profession, Math.floor(at.y) * sim.state.map.width + Math.floor(at.x));
}

/** Fertiges Gebäude mit Betreiber an der Tür. */
export function openIn(sim: Simulation, town: SettlementState, type: BuildingId, operator: ProfessionId): { building: BuildingState; operator: CitizenState } {
  realmOf(sim.state, town).finance.gold += 1_000;
  const building = placeFinished(sim, type, 0, town);
  return { building, operator: spawnIn(sim, town, operator, building.door) };
}

export function setRule(town: SettlementState, good: GoodId, change: Partial<TradeRule>): void { Object.assign(town.trade[good], change); }

/** Nur Wirtschaft und Bürger: keine Steuern, keine Kämpfe, keine Forschung. Gold bewegt dann allein der Handel. */
export function runEconomy(sim: Simulation, seconds: number, check: () => boolean | void = () => false): number {
  const { clock } = sim.state;
  for (let i = 1; i <= Math.round(seconds / STEP); i += 1) {
    sim.economy.tick(STEP);
    clock.tick += 1;
    clock.seconds += STEP;
    if (check()) return i * STEP;
  }
  return seconds;
}

export interface FakeWar { readonly foes: UnitState[]; readonly strikes: { readonly unitId: number; readonly amount: number }[] }

/** Ersatz für die Truppen: Feinde stehen, wo der Test sie hinstellt, und Treffer werden nur gezählt. */
export function fakeWar(sim: Simulation): FakeWar {
  const war: FakeWar = { foes: [], strikes: [] };
  sim.military.tick = () => undefined;
  sim.military.threats = (cityId) => (sim.state.cities.some(({ id, realmId }) => id === cityId && realmId === PLAYER) ? war.foes : []);
  sim.military.strike = (unitId, amount) => { war.strikes.push({ unitId, amount }); };
  return war;
}

export function addUnit(sim: Simulation, realmId: number, nation: NationId, at: TilePos): UnitState {
  const def = unitDef(anyUnit(nation));
  const unit: UnitState = {
    id: 900_000 + sim.state.units.length, unitId: def.id, nation, realmId, name: 'Feind', hp: def.hp, maxHp: def.hp, experience: 0,
    star: 'none', order: null, activity: 'idle', inside: null, x: at.x, y: at.y, prevX: at.x, prevY: at.y, dirX: 1, dirY: 0, moving: false,
  };
  sim.state.units.push(unit);
  return unit;
}
