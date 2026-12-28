/** Forschung, Stimmung und mehrere Städte: Das HUD sagt, was die Simulation wirklich tut. */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  NATION_IDS, TECH_IDS, type RealmState, type SettlementState, type SimState, type TechId,
} from '../core/contracts';
import { playerRealm } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { CRIME_POPULATION } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import { Simulation } from '../sim/Simulation';
import { viewOfCity, type CityView } from '../ui/cityView';
import { placementHint } from '../ui/buildContent';
import { describeCommand, describeHover } from '../ui/hoverContent';
import { actionFor } from '../ui/hotkeys';
import { describeSelection } from '../ui/inspectorContent';
import { aBuilding } from '../ui/labels';
import { buildingForWish, leadToBuilding } from '../ui/leads';
import { cityRestorePrice, describeCauses, describeCrime, describeNextSteps, describeWishes } from '../ui/moodContent';
import { neighbourCitizen } from '../ui/selectionTools';
import { describeBudget, describeResearch, describeTech, missingBefore, secondsUntil, statusOf } from '../ui/techContent';
import { describeUnlocks } from '../ui/unlockContent';
import { appoint, buildingOf, byProfession, foundCity, must, placeFinished, prepareFounder, run, unlock } from './economyHelpers';

let sim: Simulation;
let state: SimState;
let city: SettlementState;
let realm: RealmState;
const view = (): CityView => viewOfCity(state, city);

beforeEach(() => {
  sim = new Simulation(12, 'azurier');
  ({ state } = sim);
  city = must(state.cities[0], 'Stadt');
  realm = playerRealm(state);
  run(sim, 1);
});

describe('Forschung', () => {
  it('beschreibt alle 30 Technologien für jedes Volk und sagt ehrlich, was später kommt', () => {
    expect(TECH_IDS).toHaveLength(30);
    for (const nation of NATION_IDS) for (const tech of TECH_IDS) {
      const card = describeTech({ ...realm, nation }, tech);
      const { now, later } = describeUnlocks(TECHNOLOGIES[tech], nation);
      expect(now.length + later.length, tech).toBeGreaterThan(0);
      expect(card.isLater, tech).toBe(now.length === 0);
      if (later.length > 0) expect(card.facts.join(' '), tech).toContain('späteren Version');
      expect(card.brings, tech).not.toBe('');
    }
    expect(describeTech(realm, 'diplomacy').facts.join(' ')).toContain('Du brauchst sie trotzdem, zum Beispiel für Recht und Ordnung.');
  });

  it('plant dieselben Voraussetzungen ein wie die Simulation', () => {
    for (const tech of TECH_IDS) {
      const trial = new Simulation(12, 'azurier');
      const { research } = playerRealm(trial.state);
      research.queue.length = 0;
      const expected = research.known.includes(tech) ? [] : [...missingBefore(playerRealm(trial.state), tech), tech];
      expect(trial.tech.research(playerRealm(trial.state).id, tech, false).ok, tech).toBe(expected.length > 0);
      expect(new Set(research.queue), tech).toEqual(new Set(expected));
    }
  });

  it('unterscheidet erforscht, laufend, eingeplant, möglich und gesperrt', () => {
    Object.assign(realm.research, { known: ['woodcutting'], queue: ['hunting', 'stonework'], progress: { hunting: 10 }, rate: 20, halt: null });
    const states: readonly [TechId, string][] = [
      ['woodcutting', 'known'], ['hunting', 'running'], ['stonework', 'queued'], ['foraging', 'available'], ['wisdom', 'locked'],
    ];
    for (const [tech, status] of states) expect(statusOf(realm, tech), tech).toBe(status);
    const { hunting, stonework } = TECHNOLOGIES;
    expect(secondsUntil(realm, 'stonework')).toBeCloseTo(((hunting.cost - 10 + stonework.cost) / 20) * 60);
    realm.research.halt = 'noGold';
    expect(statusOf(realm, 'hunting')).toBe('queued');
  });

  it('nennt bei Stillstand den Grund und führt dorthin', () => {
    expect(realm.research.halt).toBe('noLaboratory');
    expect(describeResearch(view())).toMatchObject({ isHalted: true, action: { lead: { to: 'build', type: 'laboratory' } } });
    const lab = placeFinished(sim, 'laboratory');
    run(sim, 1);
    expect(realm.research.halt).toBe('noScholar');
    expect(describeResearch(view())).toMatchObject({ isHalted: true, action: { lead: { to: 'building', id: lab.id } } });
    realm.research.halt = 'noBudget';
    expect(describeResearch(view()).text).toBe('Du investierst nichts in Forschung');
  });

  it('erklärt das Budget in Gold', () => {
    Object.assign(realm.finance, { gold: 60, taxIncome: 30, tradeIncome: 0, upkeep: 10, researchBudget: 15 });
    expect(describeBudget(realm)).toContain('+5 Gold');
    realm.finance.researchBudget = 50;
    expect(describeBudget(realm)).toBe('Das ist mehr, als du einnimmst: −30 je Abrechnung. Dein Gold reicht so noch etwa 2 min.');
  });
});

describe('Stadtübersicht', () => {
  it('gibt zu jeder Belastung einen Rat mit Ziel', () => {
    city.morale.wishes = [{ wish: 'tavern', since: 0 }];
    city.morale.causes = (['food', 'housing', 'luxury', 'crime', 'wishes', 'decay'] as const).map((cause) => ({ cause, points: -5 }));
    const causes = describeCauses(view());
    expect(causes).toHaveLength(6);
    for (const { advice, lead, name } of causes) {
      expect(advice, name).toMatch(/\.$/);
      expect(lead, name).not.toBeNull();
    }
    city.morale.causes = [{ cause: 'food', points: 8 }];
    expect(describeCauses(view())).toEqual([{ name: 'Genug zu essen', points: 8, advice: '', lead: null }]);
  });

  it('führt Wünsche erst zur Forschung, dann zum Bau, dann zum Gebäude', () => {
    city.morale.wishes = [{ wish: 'newsstand', since: 0 }];
    const type = buildingForWish('newsstand');
    expect(describeWishes(view())[0]).toMatchObject({ label: 'Forschen', text: 'Erst Buchdruck erforschen' });
    expect(leadToBuilding(view(), type)).toEqual({ to: 'research', tech: 'printing' });
    unlock(sim, 'printing');
    expect(describeWishes(view())[0]?.label).toBe('Bauen');
    expect(leadToBuilding(view(), type)).toEqual({ to: 'build', type });
    const stand = placeFinished(sim, 'newsstand');
    expect(describeWishes(view())[0]?.label).toBe('Ansehen');
    expect(leadToBuilding(view(), type)).toEqual({ to: 'building', id: stand.id });
  });

  it('weiß immer einen nächsten Schritt, Dringendes zuerst', () => {
    expect(describeNextSteps(view()).length).toBeGreaterThan(0);
    city.population.hunger = 'scarce';
    const [first] = describeNextSteps(view());
    expect(first).toMatchObject({ urgent: true, lead: { to: 'research', tech: 'hunting' } });
    unlock(sim, 'hunting');
    expect(describeNextSteps(view())[0]).toMatchObject({ urgent: true, lead: { to: 'school' } });
    expect(first?.text).toContain('Nahrung');
    placeFinished(sim, 'laboratory');
    sim.city.tick(0.1);
    const texts = describeNextSteps(view()).map(({ text }) => text).join(' ');
    expect(texts).toContain('Teile einen Gelehrten ein.');
  });

  it('rät früh zu einem Steinmetz, bis einer lernt oder arbeitet', () => {
    const advice = (): string => describeNextSteps(view()).map(({ text }) => text).join(' ');
    expect(advice()).toContain('Steinmetzen');
    expect(sim.economy.train(city.id, { from: 'carrier' }, 'stonemason').ok).toBe(true);
    expect(advice()).not.toContain('Steinmetzen');
  });

  it('nennt den Preis, den Restaurieren wirklich kostet', () => {
    const school = buildingOf(sim, 'school');
    school.hp = school.maxHp / 2;
    realm.finance.gold = 500;
    const price = cityRestorePrice(view());
    expect(price).toBeGreaterThan(0);
    expect(sim.city.restoreAll(city.id).ok).toBe(true);
    expect(500 - realm.finance.gold).toBeCloseTo(price);
    expect(cityRestorePrice(view())).toBe(0);
  });

  it('liest die Grenze für Kriminelle aus den Regeln', () => {
    city.morale.crime = 0;
    expect(describeCrime(view())).toEqual({ value: 'keine', text: `Ab ${CRIME_POPULATION} Bürgern kommen die ersten Kriminellen.` });
  });

  it('beugt die Gebäudenamen aller Völker richtig', () => {
    for (const nation of NATION_IDS) for (const { id, names } of Object.values(BUILDINGS)) {
      expect(aBuilding(id, nation)).toMatch(new RegExp(`^(ein|eine|einen) .*${names[nation].split(' ').at(-1) ?? ''}$`));
    }
  });
});

describe('Mehrere Städte', () => {
  it('begleitet Gründung und Umzug', () => {
    const founder = prepareFounder(sim);
    expect(placementHint({ problems: ['nearCity'], founderId: founder.id }, false)).toContain('zu nah');
    expect(placementHint({ problems: [], founderId: founder.id }, false)).toContain('Stadtgründer');
    const second = foundCity(sim, founder);
    const hall = must(second.buildings.find(({ type }) => type === 'townHall'), 'Rathaus');
    const mover = must(state.citizens.find(({ cityId, profession }) => cityId === city.id && profession === 'carrier'), 'Träger');
    const target = { kind: 'building', id: hall.id } as const;
    expect(describeHover(state, null, target)?.title).toBe(`Rathaus von ${second.name}`);
    expect(describeCommand(state, target, [mover])).toBe(`nach ${second.name} umziehen`);
    expect(sim.economy.command([mover.id], target)).toBe(1);
    run(sim, 200, () => mover.cityId === second.id);
    expect(mover.cityId).toBe(second.id);
    expect(describeSelection(state, { kind: 'citizen', id: mover.id })?.rows).toContainEqual(
      expect.objectContaining({ label: 'Wohnt in', value: second.name }),
    );
    const own = viewOfCity(state, city);
    expect(own.citizens.every(({ cityId }) => cityId === city.id)).toBe(true);
    expect(own.citizens.map(({ id }) => id)).toContain(neighbourCitizen(own, null, 1));
  }, 60_000);

  it('verspricht nur Polizisten das Fangen', () => {
    state.fog.enabled = false;
    const [first, second] = byProfession(sim, 'carrier');
    const officer = appoint(sim, must(first, 'Träger'), 'policeman');
    const { x, y } = city.center;
    state.criminals.push({
      id: 9999, cityId: city.id, nation: 'azurier', x, y, prevX: x, prevY: y, dirX: 1, dirY: 0, moving: false, activity: 'steal', loot: 'gold',
    });
    const target = { kind: 'criminal', id: 9999 } as const;
    expect(describeCommand(state, target, [officer])).toBe('fangen');
    expect(describeCommand(state, target, [must(second, 'Träger')])).toBe('dorthin gehen');
    expect(describeHover(state, null, target)).toMatchObject({ title: 'Krimineller', action: null });
    expect(describeSelection(state, target)?.title).toBe('Krimineller');
  });
});

it('öffnet Forschung, Übersicht und nächste Stadt über die Tastatur', () => {
  const plain = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };
  expect(['t', 'u', 'n'].map((key) => actionFor({ key, ...plain }))).toEqual(['research', 'overview', 'nextCity']);
});
