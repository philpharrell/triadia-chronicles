import { describe, expect, it } from 'vitest';
import type { BuildingState, CitizenState, GoodId, NationId, SettlementState, SimEvent } from '../core/contracts';
import { createRng } from '../core/random';
import { realmOf } from '../core/realm';
import { torusDistance } from '../core/torus';
import { TRADE_LOAD } from '../data/rules';
import { Simulation } from '../sim/Simulation';
import { appoint, brokenRule, capital, economyOf, must, onlyWorking, removeAnimals, workerOf } from './economyHelpers';
import { addTown, openIn, runEconomy, setRule, setStance, spawnIn } from './economyTowns';
import { PLAYER } from './helpers';

const HARD_GOODS = ['wood', 'stone', 'iron', 'weapons'] as const satisfies readonly GoodId[];

interface Fair {
  sim: Simulation; home: SettlementState; other: SettlementState; market: BuildingState; stall: BuildingState; trader: CitizenState;
}

/** Zwei Städte mit Marktplatz. Nur der Spieler hat einen Händler, sonst arbeitet niemand. */
function fair(seed = 1, nation?: NationId): Fair {
  const sim = new Simulation(seed, 'azurier');
  removeAnimals(sim);
  const other = addTown(sim, nation);
  const home = capital(sim.state).settlement;
  const { building: market, operator: trader } = openIn(sim, home, 'market', 'trader');
  const { building: stall, operator } = openIn(sim, other, 'market', 'trader');
  onlyWorking(sim, [trader]);
  expect(operator.profession).toBe('scholar');
  for (const town of [home, other]) Object.assign(town.storage.stock, { wood: 10, stone: 10, food: 10, iron: 0, weapons: 0, special: 0, luxury: 0 });
  sim.takeEvents();
  return { sim, home, other, market, stall, trader };
}

const goldOf = (sim: Simulation, town: SettlementState): number => realmOf(sim.state, town).finance.gold;
const deals = (sim: Simulation): SimEvent[] => sim.takeEvents().filter(({ kind }) => kind === 'tradeDone');
const underway = ({ trader }: Fair): boolean => trader.task === 'trade';

function until(world: Fair, seconds: number, what: string, done: () => boolean): void {
  runEconomy(world.sim, seconds, done);
  if (!done()) throw new Error(`Nach ${seconds} Sekunden noch nicht: ${what}`);
}

function tour(world: Fair): void {
  until(world, 60, 'Aufbruch', () => underway(world));
  until(world, 300, 'Rückkehr', () => !underway(world));
}

/** Alle Ware dieser Art im Lager und in den Händen. */
function total(sim: Simulation, good: GoodId): number {
  const carried = economyOf(sim).citizens.workers.reduce((sum, { citizen, load }) => sum + (citizen.carrying === good ? load : 0), 0);
  return carried + sim.state.cities.reduce((sum, { storage }) => sum + storage.stock[good], 0);
}

describe('Händler', () => {
  it('trägt Ware zum Partner, bringt etwas zurück und bezahlt die Mitte beider Preise', () => {
    const world = fair(1, 'khitari');
    const { sim, home, other, market, stall, trader } = world;
    home.storage.stock.wood = 20;
    other.storage.stock.iron = 9;
    setRule(home, 'wood', { sell: true, minStock: 12, price: 3 });
    setRule(other, 'wood', { buy: true, maxStock: 20, price: 5 });
    setRule(home, 'iron', { buy: true, maxStock: 20, price: 8 });
    setRule(other, 'iron', { sell: true, minStock: 6, price: 7 });
    const before = [goldOf(sim, home), goldOf(sim, other)];
    until(world, 60, 'Aufbruch', () => underway(world));
    expect(trader).toMatchObject({ carrying: 'wood', inside: null });
    let nearest = Infinity;
    let heaviest = 0;
    until(world, 300, 'Rückkehr', () => {
      nearest = Math.min(nearest, torusDistance(sim.state.map, trader, { x: stall.door.x + 0.5, y: stall.door.y + 0.5 }));
      heaviest = Math.max(heaviest, workerOf(sim, trader).load);
      expect(market.operatorPresent && market.operatorId === trader.id).toBe(true);
      return !underway(world);
    });
    expect(nearest, 'war wirklich dort').toBeLessThan(0.5);
    expect(heaviest).toBe(TRADE_LOAD);
    // 5 Holz zu 4 Gold, 3 Eisen zu 7,5 Gold.
    expect(goldOf(sim, home)).toBe((before[0] ?? 0) + 20 - 22);
    expect(goldOf(sim, other)).toBe((before[1] ?? 0) - 20 + 22);
    expect(realmOf(sim.state, home).finance.tradeRunning).toBe(-2);
    expect(realmOf(sim.state, other).finance.tradeRunning).toBe(2);
    expect([home.storage.stock.wood, other.storage.stock.wood]).toEqual([15, 15]);
    expect([home.storage.stock.iron, other.storage.stock.iron]).toEqual([3, 6]);
    expect(deals(sim)).toMatchObject([{ good: 'wood', amount: 5, gold: 20 }, { good: 'iron', amount: 3, gold: -22 }]);
    expect(trader.carrying).toBeNull();
  });

  it('macht aus fremdem Genussmittel eine Delikatesse und aus fremder Spezialware Nahrung', () => {
    const world = fair(1, 'khitari');
    const { sim, home, other } = world;
    Object.assign(home.storage.stock, { special: 14, luxury: 0, food: 5 });
    Object.assign(other.storage.stock, { special: 0, luxury: 14, food: 4 });
    setRule(home, 'special', { sell: true, minStock: 9 });
    setRule(other, 'special', { buy: true, maxStock: 20 });
    setRule(home, 'luxury', { buy: true, maxStock: 5 });
    setRule(other, 'luxury', { sell: true, minStock: 4 });
    until(world, 60, 'Aufbruch', () => underway(world));
    let gained = 0;
    let food = other.storage.stock.food;
    until(world, 300, 'Rückkehr', () => {
      gained = Math.max(gained, other.storage.stock.food - food);
      ({ food } = other.storage.stock);
      return !underway(world);
    });
    expect(gained, '5 Stück werden zu 10 Nahrung').toBe(10);
    expect(other.storage.stock).toMatchObject({ special: 0, luxury: 9 });
    expect(home.storage.stock).toMatchObject({ special: 9, luxury: 0 });
    expect(home.storage.delicacies).toEqual({ azurier: 0, sylvaris: 0, khitari: 5 });
    // Der Höchstbestand ist erreicht, fremde Ware lässt sich nicht weiterverkaufen.
    setRule(home, 'luxury', { sell: true, minStock: 0 });
    setRule(other, 'luxury', { buy: true, sell: false, minStock: 0, maxStock: 20 });
    runEconomy(sim, 60, () => { expect(underway(world)).toBe(false); });
  });

  it('bringt Ware ohne Gold in eine andere eigene Stadt', () => {
    const world = fair(2);
    const { sim, home, other } = world;
    home.storage.stock.stone = 20;
    setRule(home, 'stone', { sell: true, minStock: 10, price: 30 });
    setRule(other, 'stone', { buy: true, maxStock: 15, price: 2 });
    const gold = goldOf(sim, home);
    tour(world);
    expect([home.storage.stock.stone, other.storage.stock.stone]).toEqual([15, 15]);
    expect(goldOf(sim, home)).toBe(gold);
    expect(deals(sim)).toMatchObject([{ good: 'stone', amount: 5, gold: 0 }]);
  });

  it('kauft nur, was der Käufer bezahlen kann, und bringt den Rest zurück', () => {
    const world = fair(1, 'khitari');
    const { sim, home, other } = world;
    home.storage.stock.wood = 20;
    setRule(home, 'wood', { sell: true, price: 4 });
    setRule(other, 'wood', { buy: true, price: 4 });
    until(world, 60, 'Aufbruch', () => underway(world));
    realmOf(sim.state, other).finance.gold = 9;
    until(world, 300, 'Rückkehr', () => !underway(world));
    expect(goldOf(sim, other)).toBe(1);
    expect([home.storage.stock.wood, other.storage.stock.wood]).toEqual([18, 12]);
    expect(deals(sim)).toMatchObject([{ good: 'wood', amount: 2, gold: 8 }]);
  });

  it('lässt jede eingeschaltete Ware an die Reihe kommen', () => {
    const world = fair(1, 'khitari');
    const { sim, home, other } = world;
    const seen = new Set<GoodId>();
    for (const good of HARD_GOODS) {
      setRule(home, good, { sell: true, minStock: 0 });
      setRule(other, good, { buy: true, maxStock: 25 });
    }
    runEconomy(sim, 700, () => {
      for (const good of HARD_GOODS) {
        home.storage.stock[good] = 20;
        other.storage.stock[good] = 0;
      }
      for (const event of deals(sim)) if (event.kind === 'tradeDone') seen.add(event.good);
      return seen.size === HARD_GOODS.length;
    });
    expect([...seen].sort()).toEqual([...HARD_GOODS].sort());
  });

  it('kommt auch aus einer fremden Stadt zum Spieler', () => {
    const world = fair(1, 'khitari');
    const { sim, home, other, trader, stall } = world;
    appoint(sim, trader, 'scholar');
    const visitor = spawnIn(sim, other, 'trader', stall.door);
    home.storage.stock.wood = 20;
    setRule(home, 'wood', { sell: true, price: 3 });
    setRule(other, 'wood', { buy: true, price: 5 });
    const gold = goldOf(sim, home);
    runEconomy(sim, 300, () => goldOf(sim, home) > gold);
    expect(home.storage.stock.wood).toBe(15);
    expect(visitor).toMatchObject({ carrying: 'wood', task: 'trade' });
    expect(deals(sim)).toMatchObject([{ good: 'wood', amount: 5, gold: 20 }]);
    runEconomy(sim, 300, () => visitor.task !== 'trade');
    expect(other.storage.stock.wood).toBe(15);
  });
});

describe('Störungen auf der Reise', () => {
  function loaded(nation: NationId | undefined = 'khitari'): Fair {
    const world = fair(1, nation);
    world.home.storage.stock.wood = 20;
    setRule(world.home, 'wood', { sell: true });
    setRule(world.other, 'wood', { buy: true });
    until(world, 60, 'Aufbruch', () => underway(world));
    runEconomy(world.sim, 3);
    expect(world.home.storage.stock.wood).toBe(15);
    return world;
  }
  const intact = ({ sim, home, other }: Fair): void => {
    expect([home.storage.stock.wood, other.storage.stock.wood]).toEqual([20, 10]);
    expect(deals(sim)).toEqual([]);
  };

  it.each([
    ['Kriegserklärung', ({ sim, other }: Fair) => setStance(sim, PLAYER, other.realmId, 'war')],
    ['pausierter Marktplatz', ({ sim, stall }: Fair) => { sim.city.setPaused(stall.id, true); }],
    ['abgerissener Marktplatz', ({ sim, stall }: Fair) => { expect(sim.city.demolish(stall.id).ok).toBe(true); }],
    ['gefallene Stadt', ({ sim, other }: Fair) => { sim.state.cities.splice(sim.state.cities.indexOf(other), 1); }],
    ['geänderte Regel', ({ other }: Fair) => setRule(other, 'wood', { buy: false })],
  ])('%s: Er kehrt mit der Ware um', (_name, disturb) => {
    const world = loaded();
    disturb(world);
    expect(world.trader.carrying).toBe('wood');
    until(world, 300, 'Rückkehr', () => !underway(world));
    intact(world);
    runEconomy(world.sim, 40, () => { expect(underway(world)).toBe(false); });
  });

  it.each([
    ['Befehl des Spielers', ({ sim, trader, home }: Fair) => {
      expect(sim.economy.command([trader.id], { kind: 'tile', ...home.center })).toBe(1);
    }],
    ['Umschulung', ({ sim, trader, home }: Fair) => {
      expect(sim.economy.train(home.id, { ids: [trader.id] }, 'woodcutter').ok).toBe(true);
    }],
    ['Verwundung', ({ sim, trader }: Fair) => sim.economy.wound(trader.id)],
    ['pausierter eigener Marktplatz', ({ sim, market }: Fair) => { sim.city.setPaused(market.id, true); }],
    ['abgezogener Händler', ({ sim, market }: Fair) => { sim.economy.assignOperator(market.id, null); }],
  ])('%s: Die Ware ist sofort wieder im Lager', (_name, disturb) => {
    const world = loaded();
    disturb(world);
    runEconomy(world.sim, 0.2);
    expect(world.trader).toMatchObject({ carrying: null });
    expect(world.trader.task).not.toBe('trade');
    intact(world);
  });

  it('verliert nichts, wenn das Lager zu Hause inzwischen kleiner ist', () => {
    const world = loaded();
    world.home.storage.capacityPerGood = 12;
    setStance(world.sim, PLAYER, world.other.realmId, 'war');
    until(world, 300, 'Rückkehr', () => !underway(world));
    expect(world.home.storage.stock.wood).toBe(20);
  });

  it('verschwindet mit seiner Stadt', () => {
    const world = loaded();
    const { sim, home, trader } = world;
    sim.state.cities.splice(sim.state.cities.indexOf(home), 1);
    runEconomy(sim, 0.1);
    expect(sim.state.citizens).not.toContain(trader);
    expect(economyOf(sim).claims.owners()).not.toContain(trader.id);
  });

  it('handelt im Krieg gar nicht und nach einem Waffenstillstand wieder', () => {
    const world = fair(1, 'khitari');
    const { sim, home, other } = world;
    home.storage.stock.wood = 20;
    setRule(home, 'wood', { sell: true });
    setRule(other, 'wood', { buy: true });
    setStance(sim, PLAYER, other.realmId, 'war');
    runEconomy(sim, 60, () => { expect(underway(world)).toBe(false); });
    setStance(sim, PLAYER, other.realmId, 'truce');
    until(world, 60, 'Aufbruch', () => underway(world));
  });
});

describe('Bilanz', () => {
  it.each([1, 2, 3, 4, 5, 6])('Gold und Ware bleiben bei wildem Handel gleich (Seed %i)', (seed) => {
    const sim = new Simulation(seed, 'azurier');
    removeAnimals(sim);
    const home = capital(sim.state).settlement;
    const towns = [home, addTown(sim, 'khitari'), addTown(sim, seed % 2 === 0 ? 'sylvaris' : undefined)];
    const markets = towns.map((town) => openIn(sim, town, 'market', 'trader').building);
    const rng = createRng(seed * 31);
    const pick = <T>(items: readonly T[]): T => must(items[Math.floor(rng() * items.length)], 'Auswahl');
    const traders = sim.state.citizens.filter(({ profession }) => profession === 'trader');
    onlyWorking(sim, traders);
    for (const { storage: { stock } } of towns) Object.assign(stock, { wood: 14, stone: 14, iron: 14, weapons: 14 });
    const wealth = (): number => sim.state.realms.reduce((sum, { finance: { gold } }) => sum + gold, 0);
    const sums = (): number[] => [wealth(), ...HARD_GOODS.map((good) => total(sim, good))];
    const start = sums();
    let volume = 0;
    for (let round = 0; round < 90; round += 1) {
      const good = pick(HARD_GOODS);
      const seller = pick(towns);
      for (const town of towns) {
        setRule(town, good, {
          buy: town !== seller || rng() < 0.2, sell: town === seller || rng() < 0.2, price: 1 + Math.floor(rng() * 12),
          minStock: Math.floor(rng() * 8), maxStock: 15 + Math.floor(rng() * 10),
        });
      }
      for (const relation of sim.state.relations) if (rng() < 0.15) relation.stance = rng() < 0.3 ? 'war' : 'truce';
      for (const { id } of markets) sim.city.setPaused(id, rng() < 0.05);
      if (rng() < 0.1) sim.economy.command([pick(traders).id], { kind: 'tile', ...pick(towns).center });
      if (rng() < 0.05) sim.economy.wound(pick(traders).id);
      runEconomy(sim, 10, () => {
        expect(brokenRule(sim, null)).toBeNull();
        expect(sums()).toEqual(start);
      });
      volume += sim.takeEvents().filter(({ kind }) => kind === 'tradeDone').length;
    }
    expect(volume, 'es wurde gehandelt').toBeGreaterThan(5);
  });
});
