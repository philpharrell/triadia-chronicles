/** Ratschläge der Übersicht: was ein Neuling als Nächstes tun soll. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { RealmState, SettlementState, SimState } from '../core/contracts';
import { playerRealm } from '../core/realm';
import { Simulation } from '../sim/Simulation';
import { viewOfCity, type CityView } from '../ui/cityView';
import { planFood } from '../ui/foodContent';
import { describeNextSteps } from '../ui/moodContent';
import { appoint, buildingOf, byProfession, must, placeFinished, run, runUntil, unlock } from './economyHelpers';

let sim: Simulation;
let state: SimState;
let city: SettlementState;
let realm: RealmState;
const view = (): CityView => viewOfCity(state, city);
const advice = (): string => describeNextSteps(view()).map(({ text }) => text).join(' ');
const carrier = () => must(byProfession(sim, 'carrier')[0], 'Träger');

beforeEach(() => {
  sim = new Simulation(12, 'azurier');
  ({ state } = sim);
  city = must(state.cities[0], 'Stadt');
  realm = playerRealm(state);
});

/** Steinmetz und ein laufendes Labor, damit nichts Dringenderes im Weg steht. */
function settle(): void {
  appoint(sim, carrier(), 'stonemason');
  const lab = placeFinished(sim, 'laboratory');
  appoint(sim, carrier(), 'scholar');
  realm.finance.researchBudget = 5;
  realm.research.queue.push('hunting');
  runUntil(sim, 120, 'Gelehrter forscht', () => lab.status === 'active' && realm.research.halt === null);
}

describe('Rat bei knapper Nahrung', () => {
  it('nennt ein halb volles Lager nie knapp, auch wenn viele davon essen', () => {
    settle();
    city.storage.stock.food = city.storage.capacityPerGood;
    const settlers = Array.from({ length: 40 }, () => carrier());
    const crowded = { ...view(), citizens: [...view().citizens, ...settlers] };
    const texts = describeNextSteps(crowded).map(({ text }) => text).join(' ');
    expect(texts).not.toContain('Nahrung wird knapp');
    expect(texts).toContain('Dein Lager ist für so viele Bürger zu klein. Erforsche');
    unlock(sim, 'storage');
    realm.finance.gold = 100;
    expect(describeNextSteps(crowded).find(({ text }) => text.startsWith('Dein Lager'))).toMatchObject({
      text: expect.stringContaining('Baue ein Lagerhaus.') as string, lead: { to: 'build', type: 'warehouse' },
    });
  });

  it('führt zur Plantage ohne Betreiber, statt eine weitere zu empfehlen', () => {
    unlock(sim, 'hunting', 'farming');
    appoint(sim, carrier(), 'hunter');
    sim.economy.setAutoOperators(false);
    const farm = placeFinished(sim, 'plantation');
    expect(farm.status).toBe('waiting');
    expect(planFood(view())).toMatchObject({ lead: { to: 'building', id: farm.id } });
  });

  it('rät im Wechsel zu Jägern und Plantagen, damit eine volle Stadt nicht festsitzt', () => {
    unlock(sim, 'hunting', 'farming');
    realm.finance.gold = 1000;
    appoint(sim, carrier(), 'hunter');
    const crowd = (): CityView => ({ ...view(), citizens: [...view().citizens, ...Array.from({ length: 40 }, () => carrier())] });
    expect(planFood(crowd()).lead).toEqual({ to: 'build', type: 'plantation' });
    for (let i = 0; i < 2; i += 1) {
      const farm = placeFinished(sim, 'plantation');
      sim.economy.assignOperator(farm.id, { ids: [appoint(sim, carrier(), 'planter').id] });
    }
    expect(planFood(crowd())).toMatchObject({ advice: 'Bilde in der Schule noch einen Jäger aus.', lead: { to: 'school' } });
  });

  it('wartet, solange die Jagd schon erforscht wird', () => {
    realm.research.queue.push('hunting');
    expect(planFood(view())).toMatchObject({ isUnderway: true });
  });
});

describe('Vorschläge', () => {
  it('sagt, wie viel Gold noch fehlt, statt einen Bau zu versprechen', () => {
    settle();
    unlock(sim, 'storage', 'banking');
    realm.finance.gold = 5;
    expect(advice()).toMatch(/Spare noch \d+ Gold, dann kannst du ein/);
    expect(advice()).not.toContain('Baue');
  });

  it('führt zur zweiten Stadt: sparen, ausbilden, gründen', () => {
    settle();
    unlock(sim, 'founding');
    realm.finance.gold = 10;
    const step = () => describeNextSteps(view()).find(({ text }) => /zweite Stadt|Stadtgründer/.test(text));
    expect(step()?.text).toContain('Spare dafür noch 290 Gold');
    realm.finance.gold = 400;
    expect(step()).toMatchObject({ lead: { to: 'school' } });
    const founder = appoint(sim, carrier(), 'cityFounder');
    expect(step()).toMatchObject({ lead: { to: 'citizen', id: founder.id } });
  });

  it('rät in einer Stadt ohne Schule zuerst zur Schule', () => {
    realm.finance.gold = 1000;
    city.buildings.splice(city.buildings.indexOf(buildingOf(sim, 'school')), 1);
    const steps = describeNextSteps(view());
    expect(steps[0]).toMatchObject({ urgent: true, lead: { to: 'build', type: 'school' } });
    expect(steps.some(({ lead }) => lead.to === 'school')).toBe(false);
  });

  it('meldet Kriminelle nicht, solange die Wache schon gebaut wird, danach führt es zur Schule', () => {
    city.morale.crime = 40;
    unlock(sim, 'law');
    realm.finance.gold = 500;
    expect(advice()).toContain('Baue eine Polizeiwache');
    const police = placeFinished(sim, 'police');
    police.status = 'site';
    expect(advice()).not.toContain('Kriminelle');
    police.status = 'active';
    expect(describeNextSteps(view()).find(({ text }) => text.startsWith('Kriminelle'))).toMatchObject({ lead: { to: 'school' } });
    expect(buildingOf(sim, 'school')).toBeDefined();
    run(sim, 1);
  });
});
