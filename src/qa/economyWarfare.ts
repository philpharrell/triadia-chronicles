/** Spielt Partien mit Nachbarn, Handel und Krieg zufällig durch und prüft jeden Schritt. */
import { CONFIG } from '../core/Config';
import type { BuildingId, BuildingState, CitizenTask, GoodId, PointTarget, SettlementState } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { createRng } from '../core/random';
import { unitsOf } from '../data/units';
import { Simulation } from '../sim/Simulation';
import { brokenRule, economyOf, must, STEP, unlockAll } from './economyHelpers';
import { openIn } from './economyTowns';
import { PLAYER } from './helpers';

const GOODS: readonly GoodId[] = ['wood', 'stone', 'food', 'iron', 'weapons', 'special', 'luxury'];
const TYPES: readonly BuildingId[] = ['smallHouse', 'warehouse', 'mine', 'weaponsmith', 'market', 'smallOutpost'];
/** Aufgaben, bei denen Stillstand erlaubt ist. */
const PATIENT = new Set<CitizenTask>(['free', 'learn', 'operate', 'plant', 'build', 'order', 'recover', 'defend']);
const STUCK_SECONDS = 45;

export function playWar(seed: number, minutes: number): { sim: Simulation; trades: number; recruits: number; ms: number } {
  const nation = must(NATION_IDS[seed % 3], 'Volk');
  const sim = new Simulation(seed, nation, { neighbors: NATION_IDS.filter((id) => id !== nation), size: CONFIG.sharedMap });
  const { economy, city, military, diplomacy, state } = sim;
  const realm = must(state.realms[0], 'Reich');
  const home = must(state.cities[0], 'Stadt');
  const rng = createRng(seed * 104_729);
  const pick = <T>(items: readonly T[]): T => must(items[Math.floor(rng() * items.length)], 'Auswahl');
  const someone = (): number[] => state.citizens.filter(() => rng() < 0.2).map(({ id }) => id);
  const own = (): SettlementState => state.cities.find(({ realmId }) => realmId === PLAYER) ?? home;
  const building = (): BuildingState => pick(rng() < 0.7 ? own().buildings : pick(state.cities).buildings);
  const target = (): PointTarget => {
    const roll = rng();
    const unit = roll < 0.3 && state.units.length > 0 ? pick(state.units) : null;
    if (unit) return { kind: 'unit', id: unit.id };
    if (roll < 0.6) return { kind: 'building', id: building().id };
    const { center } = pick(state.cities);
    return { kind: 'tile', x: center.x + rng() * 16 - 8, y: center.y + rng() * 16 - 8 };
  };
  const troops = (): number[] => state.units.filter(({ realmId }) => realmId === PLAYER).map(({ id }) => id);
  const actions: readonly (() => unknown)[] = [
    () => economy.setTradeRule(own().id, pick(GOODS), { buy: rng() < 0.5, sell: rng() < 0.5, price: 1 + Math.floor(rng() * 20), minStock: Math.floor(rng() * 12) }),
    () => economy.setTradeRule(own().id, pick(GOODS), { sell: true, minStock: 2, price: 2 }),
    () => { for (const type of ['barracks', 'beastFarm'] as const) for (const b of own().buildings) if (b.type === type) military.recruit(b.id, pick(unitsOf(nation, type)).id); return null; },
    () => { const b = building(); const order = b.muster[0]; return order && rng() < 0.5 && military.cancelRecruit(b.id, order.id); },
    () => diplomacy.propose(PLAYER, pick(state.realms).id, rng() < 0.4 ? 'war' : 'truce'),
    () => { for (const relation of state.relations) if (rng() < 0.2) relation.stance = pick(['war', 'truce', 'peace']); return null; },
    () => economy.command(someone(), target()),
    () => military.command(troops(), target()),
    () => military.command(troops(), target()),
    () => economy.wound(pick(state.citizens).id),
    () => { const b = building(); return rng() < 0.4 && city.setPaused(b.id, !b.paused); },
    () => rng() < 0.15 && city.demolish(pick(own().buildings).id),
    () => rng() < 0.3 && city.damage(building(), rng() < 0.1 ? 5_000 : 150, 'war'),
    () => { const { center } = own(); return city.place(PLAYER, pick(TYPES), center.x + rng() * 20 - 10, center.y + rng() * 20 - 10); },
    () => economy.train(own().id, { from: 'carrier' }, pick(['hunter', 'policeman', 'trader', 'stonemason'])),
    () => economy.assignOperator(pick(own().buildings).id, rng() < 0.3 ? null : { from: 'trader' }),
  ];
  unlockAll(sim);
  realm.finance.gold = 5_000;
  openIn(sim, home, 'barracks', 'carrier');
  openIn(sim, home, 'market', 'trader');
  openIn(sim, home, 'police', 'policeman');
  const quietSince = new Map<number, number>();
  let suspicion: string | null = null;
  let stock: Record<string, number> = { ...home.storage.stock };
  let [trades, recruits, spent] = [0, 0, 0];
  for (let tick = 0; tick < (minutes * 60) / STEP; tick += 1) {
    if (tick % 40 === 0) {
      realm.finance.gold = Math.max(realm.finance.gold, 600);
      if (tick % 400 === 0) for (const good of GOODS) home.storage.stock[good] = Math.max(home.storage.stock[good], 12);
      pick(actions)();
      stock = { ...state.cities[0]?.storage.stock };
    }
    const before = performance.now();
    sim.step(STEP);
    spent += performance.now() - before;
    recruits = Math.max(recruits, state.units.filter(({ realmId }) => realmId === PLAYER).length);
    for (const { kind } of sim.takeEvents()) if (kind === 'tradeDone') trades += 1;
    // Fällt eine Stadt im Kampf, räumt die Wirtschaft beim nächsten Schritt oder Befehl auf.
    economy.command([], { kind: 'tile', x: 0, y: 0 });
    const broken = brokenRule(sim, stock);
    // Gebäude stürzen erst nach der Wirtschaft ein. Einen Schritt später muss alles wieder stimmen.
    if (broken && broken === suspicion) throw new Error(`Seed ${seed}, Schritt ${tick}: ${broken}`);
    suspicion = broken;
    stock = { ...state.cities[0]?.storage.stock };
    if (economyOf(sim).cities.length !== state.cities.length) throw new Error(`Seed ${seed}, Schritt ${tick}: vergessene Stadt`);
    const { seconds } = state.clock;
    for (const { id, moving, activity, task, name } of state.citizens) {
      if (moving || activity === 'work' || PATIENT.has(task)) quietSince.delete(id);
      else if (!quietSince.has(id)) quietSince.set(id, seconds);
      if (seconds - (quietSince.get(id) ?? seconds) > STUCK_SECONDS) throw new Error(`Seed ${seed}, Schritt ${tick}: ${name} hängt bei ${task}`);
    }
    if (!state.cities.includes(home)) return { sim: finish(sim, minutes), trades, recruits, ms: spent / (tick + 1) };
  }
  return { sim, trades, recruits, ms: (spent * STEP) / (minutes * 60) };
}

/** Ohne eigene Stadt gibt es nichts mehr zu befehlen, die Welt läuft trotzdem weiter. */
function finish(sim: Simulation, minutes: number): Simulation {
  let suspicion: string | null = null;
  while (sim.state.clock.seconds < minutes * 60 - STEP / 2) {
    sim.step(STEP);
    const broken = sim.state.cities.length > 0 ? brokenRule(sim, null) : null;
    // Die Vorräte der ersten übrigen Stadt sind hier nicht vergleichbar.
    if (broken && !broken.startsWith('Lager') && broken === suspicion) throw new Error(`Nach dem Fall der Stadt: ${broken}`);
    suspicion = broken;
  }
  return sim;
}
