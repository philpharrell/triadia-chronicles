/** Betreiber zuweisen, Einstellungen und Vorratskarten: Das HUD sagt, was die Simulation wirklich tut. */
import { beforeEach, describe, expect, it } from 'vitest';
import { NATION_IDS, type BuildingState, type CitizenState, type GameController, type RealmState, type SettlementState, type SimState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { PROFESSIONS } from '../data/professions';
import { playerRealm } from '../core/realm';
import { Simulation } from '../sim/Simulation';
import { viewOfCity, type CityView } from '../ui/cityView';
import { describeCommand, describeHover } from '../ui/hoverContent';
import { actionFor } from '../ui/hotkeys';
import { describeSelection } from '../ui/inspectorContent';
import { describeEvent } from '../ui/messages';
import { describeCandidates, describePost, describeTrainingOffer } from '../ui/operatorContent';
import { describeResourceCard } from '../ui/resourceContent';
import { restoreSettings } from '../ui/SettingsPanel';
import { createSettingsStore } from '../ui/settingsStore';
import { StockTrend, TREND_MINIMUM } from '../ui/stockTrend';
import { describeTrend } from '../ui/stockWords';
import { describeQueue } from '../ui/trainingContent';
import { appoint, buildingOf, byProfession, must, placeFinished, run, runUntil, unlockProfessions } from './economyHelpers';

let sim: Simulation;
let state: SimState;
let city: SettlementState;
let realm: RealmState;
const view = (): CityView => viewOfCity(state, city);
const carrier = (index = 0): CitizenState => must(byProfession(sim, 'carrier')[index], 'Träger');
const post = (building: BuildingState) => must(describePost(state, building), 'Posten');

beforeEach(() => {
  sim = new Simulation(12, 'azurier');
  ({ state } = sim);
  city = must(state.cities[0], 'Stadt');
  realm = playerRealm(state);
  unlockProfessions(sim, 'hunter', 'planter', 'scout');
  run(sim, 1);
  sim.economy.setAutoOperators(false);
});

describe('Betreiber im Gebäudemenü', () => {
  it('gibt es nur an fertigen Gebäuden mit Posten', () => {
    expect(describePost(state, buildingOf(sim, 'townHall'))).toBeNull();
    expect(describePost(state, placeFinished(sim, 'plantation'))).toMatchObject({ profession: 'planter', holder: null });
  });

  it('erklärt den leeren Posten passend zur Einstellung', () => {
    const farm = placeFinished(sim, 'plantation');
    expect(post(farm).hint).toContain('bis du jemanden zuweist');
    sim.economy.setAutoOperators(true);
    expect(post(farm).hint).toContain('übernimmt von selbst');
  });

  it('bietet genau die an, die sofort übernehmen können, Freie zuerst', () => {
    const farm = placeFinished(sim, 'plantation');
    const tower = placeFinished(sim, 'watchtower');
    const scouts = [carrier(0), carrier(1)];
    for (const scout of scouts) appoint(sim, scout, 'scout');
    const [first, second] = scouts;
    if (!first || !second) throw new Error('Späher fehlen.');
    expect(describeCandidates(state, farm)).toEqual([]);
    expect(sim.economy.assignOperator(tower.id, { ids: [first.id] }).ok).toBe(true);
    expect(post(tower).holder).toMatchObject({ id: first.id, state: 'unterwegs hierher' });
    expect(describeCandidates(state, tower).map(({ id }) => id)).toEqual([second.id]);
    runUntil(sim, 90, 'im Dienst', () => tower.operatorPresent);
    expect(post(tower).holder?.state).toBe('im Dienst');

    const other = placeFinished(sim, 'watchtower');
    expect(describeCandidates(state, other)).toMatchObject([
      { id: second.id }, { id: first.id, doing: 'arbeitet für den Spähturm und fehlt dann dort', isPosted: true },
    ]);
    expect(describeCommand(state, { kind: 'building', id: tower.id }, [second])).toBe(`Betrieb übernehmen und ${first.name} ablösen`);
    expect(sim.economy.command([second.id], { kind: 'building', id: tower.id })).toBe(1);
    expect(tower.operatorId).toBe(second.id);
    expect(describeCommand(state, { kind: 'building', id: tower.id }, [second])).toBe('zurück an die Arbeit gehen');
  });

  it('zeigt den Nachfolger in der Schule, bis er übernimmt', () => {
    const farm = placeFinished(sim, 'plantation');
    const planter = appoint(sim, carrier(), 'planter');
    sim.economy.assignOperator(farm.id, { ids: [planter.id] });
    const offer = must(describeTrainingOffer(state, farm), 'Angebot');
    expect(offer.terms).toContain(`${PROFESSIONS.planter.cost} Gold`);
    expect(offer.terms).toContain(`Bis dahin arbeitet ${planter.name} weiter.`);
    expect(offer.sources.map(({ profession }) => profession)).not.toContain('planter');
    expect(offer.sources.find(({ profession }) => profession === 'carrier')?.count).toBe(byProfession(sim, 'carrier').length);

    expect(sim.economy.assignOperator(farm.id, { from: 'carrier' }).ok).toBe(true);
    const successor = must(post(farm).successor, 'Nachfolger');
    expect(post(farm).holder?.id).toBe(planter.id);
    expect(successor.state).toBe('wird Plantagenbauer, unterwegs zur Schule');
    expect(describeSelection(state, { kind: 'citizen', id: successor.id })?.subtitle).toBe('Träger, wird Plantagenbauer');
    const doing = describeHover(state, null, { kind: 'citizen', id: successor.id });
    expect(doing?.facts.join()).toContain('wird Plantagenbauer');
    expect(describeQueue(state, buildingOf(sim, 'school').id)[0]).toMatchObject({ target: 'Plantagenbauer', post: 'für die Pilzfarm' });
    expect(describeSelection(state, { kind: 'citizen', id: successor.id })?.rows)
      .toContainEqual({ label: 'Übernimmt dann', value: 'Pilzfarm', target: { kind: 'building', id: farm.id } });
    runUntil(sim, 120, 'Ablösung', () => farm.operatorId === successor.id);
    expect(post(farm).successor).toBeNull();
    expect(describeSelection(state, { kind: 'citizen', id: successor.id })?.rows)
      .toContainEqual({ label: 'Betreibt', value: 'Pilzfarm', target: { kind: 'building', id: farm.id } });
  });

  it('sagt vorher, wenn das Gold nicht reicht', () => {
    const farm = placeFinished(sim, 'plantation');
    realm.finance.gold = 5;
    expect(describeTrainingOffer(state, farm)).toMatchObject({ short: true });
    expect(sim.economy.assignOperator(farm.id, { from: 'carrier' })).toEqual({ ok: false, reason: 'gold' });
  });

  it('führt die Meldung über den fehlenden Betreiber zum Menü', () => {
    const event = { kind: 'operatorMissing', building: 'watchtower', at: { x: 1, y: 1 } } as const;
    expect(describeEvent(event, { ...realm, nation: 'sylvaris' })).toMatchObject({
      opens: 'watchtower', detail: 'Ausguck: Hier klicken und einen Späher zuweisen.',
    });
  });
});

describe('Einstellungen', () => {
  const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
    const values = new Map<string, string>();
    return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) };
  };
  const blocked = (): never => { throw new Error('gesperrt'); };

  it('überdauern das Neuladen', () => {
    const storage = memory();
    createSettingsStore(() => storage).write('autoOperators', false);
    expect(createSettingsStore(() => storage).read('autoOperators')).toBe(false);
    sim.economy.setAutoOperators(true);
    const game = { state, setAutoOperators: (on: boolean) => sim.economy.setAutoOperators(on) } as unknown as GameController;
    restoreSettings(game, createSettingsStore(() => storage));
    expect(state.options.autoOperators).toBe(false);
  });

  it('funktionieren ohne Speicher und mit unbrauchbarem Inhalt', () => {
    const store = createSettingsStore(blocked);
    expect(store.read('autoOperators')).toBeUndefined();
    store.write('autoOperators', false);
    expect(store.read('autoOperators')).toBe(false);
    for (const text of ['kaputt', 'null', '[1]', '{"autoOperators":"ja"}']) {
      const broken = createSettingsStore(() => ({ getItem: () => text, setItem: () => undefined }));
      expect(broken.read('autoOperators')).toBeUndefined();
    }
  });

  it('öffnen sich mit E', () => {
    const plain = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };
    expect(actionFor({ key: 'e', ...plain })).toBe('settings');
  });
});

describe('Vorratskarten', () => {
  const unknown = (): null => null;
  const steps = (id: 'food' | 'special' | 'wood'): string => describeResourceCard(view(), id, unknown).advice.steps.join(' ');

  it('beantwortet für jeden Vorrat woher, wofür und was hilft', () => {
    for (const id of ['wood', 'stone', 'food', 'special', 'carriers', 'gold'] as const) {
      const card = describeResourceCard(view(), id, unknown);
      expect(card.sources.length, id).toBeGreaterThan(0);
      for (const text of [card.title, card.amount, card.verdict, card.uses, ...card.advice.steps]) expect(text, id).not.toBe('');
      expect(card.advice.steps.length, id).toBeGreaterThan(0);
      expect(card.jumps.length, id).toBeGreaterThan(0);
    }
  });

  it('ordnet die Nahrung ein und nennt Quellen und Lager', () => {
    city.storage.stock.food = city.storage.capacityPerGood;
    const card = describeResourceCard(view(), 'food', unknown);
    expect(card.verdict).toBe('Das ist viel: Mehr passt nicht hinein.');
    expect(card.sources.map(({ name }) => name)).toEqual(['Beeren', 'Fleisch', 'Pilze']);
    expect(card.sources[1]?.now).toBe('kein Jäger');
    expect(card.jumps).toContain('storage');
    city.storage.stock.food = 3;
    city.population.hunger = 'scarce';
    expect(describeResourceCard(view(), 'food', unknown)).toMatchObject({ verdict: 'Das ist wenig.', advice: { urgent: true } });
  });

  it('rät bei Hunger zu dem, was gerade hilft', () => {
    expect(steps('food')).toBe('Bilde in der Schule einen Jäger aus.');
    appoint(sim, carrier(), 'hunter');
    // Mit dem ersten Jäger zählt die Plantage mehr als ein zweiter.
    expect(steps('food')).toBe('Baue eine Pilzfarm.');
    placeFinished(sim, 'plantation');
    city.storage.stock.special = 4;
    city.storage.stock.food = 1;
    expect(steps('food')).toContain('fehlt ein Betreiber');
    expect(steps('food')).toContain('4 Pilze');
  });

  it('nennt in Meldungen die Plantage des Volkes', () => {
    for (const nation of NATION_IDS) for (const kind of ['foodScarce', 'foodGone'] as const) {
      expect(describeEvent({ kind, at: null }, { ...realm, nation }).detail)
        .toContain(`Bilde in der Schule einen Jäger aus oder baue eine ${BUILDINGS.plantation.names[nation]}.`);
    }
  });

  it('beobachtet, ob ein Vorrat steigt oder sinkt', () => {
    const trend = new StockTrend();
    const at = (seconds: number, food: number): void => {
      state.clock.seconds = seconds;
      city.storage.stock.food = food;
      trend.sample(state.clock, city.storage);
    };
    at(0, 20);
    expect(trend.perMinute('food')).toBeNull();
    at(TREND_MINIMUM * 2, 16);
    expect(trend.perMinute('food')).toBeCloseTo(-4);
    expect(describeTrend(-4)).toBe('sinkt, etwa 4 je min');
    expect([describeTrend(null), describeTrend(0.2), describeTrend(2.6)])
      .toEqual(['wird noch beobachtet', 'bleibt etwa gleich', 'steigt, etwa 3 je min']);
    at(1, 5);
    expect(trend.perMinute('food')).toBeNull();
  });
});
