import { describe, expect, it } from 'vitest';
import { nextSettlement } from '../city/forecast';
import type { UnitState } from '../core/contracts';
import { unitDef } from '../data/units';
import type { CityWorld } from './cityHelpers';
import { addCitizen, addWorking, flatMap, worldOn } from './cityHelpers';

const addUnit = ({ state, realm }: CityWorld, unitId: string, realmId = realm.id): void => {
  state.units.push({ id: 50_000 + state.units.length, unitId, realmId, x: 1, y: 1 } as UnitState);
};

function town(residents: number): CityWorld {
  const world = worldOn(flatMap(72, 72));
  for (let i = 0; i < residents; i += 1) addCitizen(world, 'carrier');
  return world;
}

describe('Sold und Handel', () => {
  it('Truppen kosten Sold, fremde nicht, und beides steht getrennt vom Unterhalt', () => {
    const world = town(6);
    const { finance } = world.realm;
    addUnit(world, 'khitariClawWarrior');
    addUnit(world, 'khitariBroodGuard');
    addUnit(world, 'azurierMasterMage', 999);
    world.run(0.1);
    const pay = unitDef('khitariClawWarrior').upkeep + unitDef('khitariBroodGuard').upkeep;
    expect(finance.unitUpkeep).toBe(pay);
    const { gold, taxIncome, upkeep } = finance;
    world.run(60);
    expect(finance.gold).toBe(gold + taxIncome - upkeep - pay);
    world.state.units.length = 0;
    world.run(0.1);
    expect(finance.unitUpkeep).toBe(0);
  });

  it('meldet fehlendes Gold auch dann, wenn nur der Sold zu hoch ist', () => {
    const world = town(6);
    for (let i = 0; i < 40; i += 1) addUnit(world, 'khitariClawWarrior');
    world.realm.finance.gold = 5;
    world.run(61);
    expect(world.realm.finance.gold).toBe(0);
    expect(world.events.filter(({ kind }) => kind === 'goldGone')).toHaveLength(1);
  });

  it('der Handel zählt je Abrechnung einmal und wird nicht doppelt gutgeschrieben', () => {
    const world = town(6);
    const { finance } = world.realm;
    // So bucht die Wirtschaft ein Geschäft.
    finance.gold += 12;
    finance.tradeRunning += 12;
    world.run(0.1);
    const { gold, taxIncome, upkeep } = finance;
    expect(finance.tradeIncome).toBe(0);
    world.run(60);
    expect(finance).toMatchObject({ tradeIncome: 12, tradeRunning: 0, gold: gold + taxIncome - upkeep });
    world.run(60);
    expect(finance.tradeIncome).toBe(0);
  });
});

describe('Vorschau der Abrechnung', () => {
  it('sagt die nächste Abrechnung auf das Goldstück genau voraus', () => {
    const world = town(20);
    const { realm, tech } = world;
    const { finance } = realm;
    addWorking(world, 'laboratory');
    addWorking(world, 'tavern');
    addUnit(world, 'khitariClawWarrior');
    realm.research.known = ['woodcutting', 'stonework'];
    tech.research(realm.id, 'grandFortification');
    tech.setResearchBudget(realm.id, 20);
    finance.gold = 1000;
    finance.cycle = 0;
    world.run(0.1);
    // Die Stimmung bleibt für den Vergleich stehen.
    const { motivation } = world.home.morale;
    const preview = nextSettlement(realm);
    expect(preview).toMatchObject({ pay: 1, research: 20, seconds: 60 });
    expect(preview.total).toBe(preview.taxes - preview.upkeep - preview.pay - preview.research);
    for (let i = 0; i < 599; i += 1) {
      world.home.morale.motivation = motivation;
      world.run(0.1);
    }
    expect(finance.cycle).toBeLessThan(0.01);
    expect(finance.gold).toBeCloseTo(1000 + preview.total, 0);
  });

  it('nennt die Sekunden und wie lange das Gold noch reicht', () => {
    const { realm } = town(0);
    Object.assign(realm.finance, { gold: 30, taxIncome: 10, upkeep: 12, unitUpkeep: 3, researchSpending: 5, cycle: 0.5 });
    expect(nextSettlement(realm)).toEqual({ taxes: 10, upkeep: 12, pay: 3, research: 5, total: -10, seconds: 30, minutesLeft: 3 });
    Object.assign(realm.finance, { gold: 0, cycle: 0.999 });
    expect(nextSettlement(realm)).toMatchObject({ minutesLeft: 0, seconds: 1 });
    Object.assign(realm.finance, { taxIncome: 20, cycle: 0 });
    expect(nextSettlement(realm)).toMatchObject({ total: 0, minutesLeft: null, seconds: 60 });
    realm.finance.taxIncome = 50;
    expect(nextSettlement(realm)).toMatchObject({ total: 30, minutesLeft: null });
  });
});
