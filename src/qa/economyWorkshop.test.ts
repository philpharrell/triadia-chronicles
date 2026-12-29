import { describe, expect, it } from 'vitest';
import type { GoodId, SettlementState } from '../core/contracts';
import { NATIONS } from '../data/nations';
import { PRICE_RANGE } from '../data/trade';
import { WALK_SPEED } from '../citizens/movement';
import { DELICACY_SECONDS } from '../economy/PopulationSystem';
import { MINE_WOOD_RESERVE, RECIPES } from '../economy/production';
import { tradeOutlook, tradePartners } from '../economy/tradeOutlook';
import { Simulation } from '../sim/Simulation';
import { capital, must, onlyWorking, removeAnimals, run, runUntil } from './economyHelpers';
import { addTown, openIn, runEconomy, setRule, setStance, spawnIn } from './economyTowns';
import { PLAYER } from './helpers';

const home = (sim: Simulation): SettlementState => capital(sim.state).settlement;

function quietTown(seed = 1): Simulation {
  const sim = new Simulation(seed, 'azurier');
  removeAnimals(sim);
  onlyWorking(sim, []);
  return sim;
}

describe('Mine und Waffenschmiede', () => {
  it.each([['mine', 'stonemason', MINE_WOOD_RESERVE], ['weaponsmith', 'weaponsmith', 0]] as const)('%s: ein Stück Rohware wird ein Stück Ware', (type, operator, rest) => {
    const sim = quietTown();
    const { building, operator: worker } = openIn(sim, home(sim), type, operator);
    sim.economy.assignOperator(building.id, { ids: [worker.id] });
    const { from, to, seconds } = RECIPES[type];
    const { stock } = home(sim).storage;
    stock[from] = rest + 3;
    stock[to] = 0;
    runUntil(sim, 30, 'Dienst', () => building.operatorPresent);
    const elapsed = runEconomy(sim, seconds * 3, () => stock[to] === 1);
    expect(elapsed).toBeGreaterThan(seconds * 0.6);
    expect(stock[from]).toBe(rest + 2);
    runEconomy(sim, seconds * 6);
    expect([stock[from], stock[to]]).toEqual([rest, 3]);
  });

  it('hält bei vollem Lager an und verbraucht dann nichts', () => {
    const sim = quietTown();
    const { building, operator } = openIn(sim, home(sim), 'mine', 'stonemason');
    sim.economy.assignOperator(building.id, { ids: [operator.id] });
    const { storage } = home(sim);
    Object.assign(storage.stock, { wood: 20, iron: storage.capacityPerGood });
    runEconomy(sim, 90);
    expect(storage.stock).toMatchObject({ wood: 20, iron: storage.capacityPerGood });
    expect(sim.takeEvents().some((event) => event.kind === 'storageFull' && event.good === 'iron')).toBe(true);
  });
});

describe('Der letzte Steinmetz', () => {
  it('bleibt draußen, erst einen zweiten setzt die Automatik in die Mine', () => {
    const sim = quietTown();
    const town = home(sim);
    const { building, operator } = openIn(sim, town, 'mine', 'stonemason');
    // Volles Lager: Der Steinmetz hat nichts zu tun und stünde bereit.
    town.storage.stock.stone = town.storage.capacityPerGood;
    runEconomy(sim, 10);
    expect(building.operatorId).toBeNull();
    const second = spawnIn(sim, town, 'stonemason');
    runEconomy(sim, 10);
    expect([operator.id, second.id]).toContain(building.operatorId);
  });
});

describe('Genussmittel', () => {
  it('werden langsam und je Volk einzeln verbraucht, mehr Einwohner brauchen mehr', () => {
    const eaten = (extra: number): number => {
      const sim = quietTown();
      const { storage } = home(sim);
      for (let i = 0; i < extra; i += 1) spawnIn(sim, home(sim), 'scholar');
      Object.assign(storage.delicacies, { sylvaris: 20, khitari: 1 });
      const people = sim.state.citizens.length;
      home(sim).population.limit = 0;
      runEconomy(sim, DELICACY_SECONDS / 2);
      expect(20 - storage.delicacies.sylvaris).toBe(Math.floor(people / 2));
      expect(storage.delicacies).toMatchObject({ azurier: 0, khitari: 0 });
      return 20 - storage.delicacies.sylvaris;
    };
    expect(eaten(12)).toBeGreaterThan(eaten(0));
  });
});

describe('Handelsregeln', () => {
  it('hält Grenzen für Preis und Bestand ein und lehnt Unsinn ab', () => {
    const sim = quietTown();
    const town = home(sim);
    const { capacityPerGood } = town.storage;
    expect(sim.economy.setTradeRule(town.id, 'wood', { sell: true, price: 999, maxStock: 999, minStock: -4 })).toEqual({ ok: true });
    expect(town.trade.wood).toEqual({ buy: false, sell: true, price: PRICE_RANGE.max, maxStock: capacityPerGood, minStock: 0 });
    sim.economy.setTradeRule(town.id, 'wood', { price: 0 });
    expect(town.trade.wood).toMatchObject({ price: PRICE_RANGE.min, sell: true });
    expect(sim.economy.setTradeRule(town.id, 'wood', { price: Number.NaN, buy: true })).toEqual({ ok: false, reason: 'notAllowed' });
    expect(town.trade.wood.buy).toBe(false);
    expect(sim.economy.setTradeRule(-1, 'wood', { buy: true })).toEqual({ ok: false, reason: 'notFound' });
  });
});

describe('Handelsübersicht', () => {
  function fair(): { sim: Simulation; own: SettlementState; other: SettlementState } {
    const sim = new Simulation(1, 'azurier');
    const other = addTown(sim, 'khitari');
    onlyWorking(sim, []);
    for (const town of [home(sim), other]) openIn(sim, town, 'market', 'trader');
    run(sim, 3);
    for (const { storage: { stock } } of [home(sim), other]) Object.assign(stock, { wood: 20, iron: 20 });
    return { sim, own: home(sim), other };
  }
  const sellHalt = (sim: Simulation, good: GoodId = 'wood'): unknown => tradeOutlook(sim.state, home(sim).id, good).sell?.halt;
  const buyHalt = (sim: Simulation, good: GoodId = 'wood'): unknown => tradeOutlook(sim.state, home(sim).id, good).buy?.halt;

  it('nennt Partner und den Grund, wenn nichts verkauft wird', () => {
    const { sim, own, other } = fair();
    expect(tradePartners(sim.state, own.id)).toMatchObject([{ cityId: other.id, own: false, stance: 'truce', blocked: null }]);
    expect(tradeOutlook(sim.state, own.id, 'wood')).toEqual({ buy: null, sell: null });
    setRule(own, 'wood', { sell: true, minStock: 10, price: 6 });
    expect(sellHalt(sim)).toBe('notInterested');
    setRule(other, 'wood', { buy: true, maxStock: 25, price: 4 });
    expect(sellHalt(sim)).toBe('price');
    setRule(other, 'wood', { price: 8 });
    expect(tradeOutlook(sim.state, own.id, 'wood').sell).toMatchObject({ amount: 5, gold: 35, halt: null, partner: { cityId: other.id } });
    own.storage.stock.wood = 10;
    expect(sellHalt(sim)).toBe('belowMinimum');
    own.storage.stock.wood = 20;
    setRule(other, 'wood', { maxStock: 20 });
    expect(sellHalt(sim)).toBe('partnerSupplied');
    setStance(sim, PLAYER, other.realmId, 'war');
    expect(sellHalt(sim)).toBe('noPartner');
    expect(tradePartners(sim.state, own.id)[0]?.blocked).toBe('war');
  });

  it('nennt den Grund, wenn nichts eingekauft wird', () => {
    const { sim, own, other } = fair();
    setRule(own, 'iron', { buy: true, maxStock: 20, price: 9 });
    setRule(other, 'iron', { sell: true, minStock: 25, price: 7 });
    expect(buyHalt(sim, 'iron')).toBe('partnerShort');
    setRule(other, 'iron', { minStock: 10 });
    expect(buyHalt(sim, 'iron')).toBe('aboveMaximum');
    own.storage.stock.iron = 18;
    expect(tradeOutlook(sim.state, own.id, 'iron').buy).toMatchObject({ amount: 2, gold: 16, halt: null });
    must(sim.state.realms[0], 'Reich').finance.gold = 3;
    expect(buyHalt(sim, 'iron')).toBe('noGold');
    own.storage.capacityPerGood = 18;
    expect(buyHalt(sim, 'iron')).toBe('storageFull');
    for (const { buildings } of sim.state.cities) for (const b of buildings) if (b.type === 'market') b.status = 'waiting';
    expect(buyHalt(sim, 'iron')).toBe('noTrader');
    for (const b of own.buildings) if (b.type === 'market') b.paused = true;
    expect(buyHalt(sim, 'iron')).toBe('noMarket');
  });

  it('ändert den Spielstand nicht', () => {
    const { sim, own, other } = fair();
    setRule(own, 'wood', { sell: true, buy: true });
    setRule(other, 'wood', { sell: true, buy: true });
    const before = JSON.stringify(sim.state.cities);
    tradeOutlook(sim.state, own.id, 'wood');
    expect(JSON.stringify(sim.state.cities)).toBe(before);
  });
});

describe('Tempo der Händler', () => {
  it('nutzt den Bonus der Khitari', () => {
    const speed = (nation: 'azurier' | 'khitari'): number => {
      const sim = new Simulation(1, nation);
      onlyWorking(sim, []);
      const trader = spawnIn(sim, home(sim), 'trader');
      sim.state.wear.values.fill(0);
      sim.economy.command([trader.id], { kind: 'tile', x: trader.x + 6, y: trader.y + 6 });
      let best = 0;
      run(sim, 2, () => {
        best = Math.max(best, Math.hypot(trader.x - trader.prevX, trader.y - trader.prevY) * 10);
        return false;
      });
      return best;
    };
    expect(speed('khitari') / speed('azurier')).toBeCloseTo(NATIONS.khitari.bonus.carrierSpeed, 1);
    expect(speed('azurier')).toBeGreaterThanOrEqual(WALK_SPEED * 0.99);
  });
});
