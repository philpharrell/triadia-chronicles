import { beforeEach, describe, expect, it } from 'vitest';
import type { BuildingState, CitizenState, PointTarget, ProfessionId, SimState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { FINANCE_CYCLE_SECONDS } from '../city/finance';
import { MEAL_SECONDS } from '../economy/PopulationSystem';
import { Simulation } from '../sim/Simulation';
import { BUILD_MENU, describeBuildOption, placementHint } from '../ui/buildContent';
import {
  buildingRows, demolishNote, describeConversion, describeConvertNow, describeStatus, financeRows, isPausable, needsAttention, populationRows,
} from '../ui/buildingContent';
import { CYCLE_SECONDS, describeResources, foodLasts, freeCarriers, SECONDS_PER_MEAL } from '../ui/economyContent';
import { formatDuration, formatSigned } from '../ui/format';
import { describeCommand, describeHover } from '../ui/hoverContent';
import { REFUSALS } from '../ui/messages';
import { availableByProfession, describeJob, describeQueue, TRAINABLE } from '../ui/trainingContent';
import { appoint, buildingOf, byProfession, must, placeFinished, placeSite, run, runUntil } from './economyHelpers';

let sim: Simulation;
let state: SimState;
const entry = (id: string) => must(describeResources(state).find((resource) => resource.id === id), id);
const valueOf = (rows: readonly { label: string; value: string }[], label: string): string =>
  must(rows.find((row) => row.label === label), label).value;
const carrier = (index = 0): CitizenState => must(byProfession(sim, 'carrier')[index], 'Träger');

beforeEach(() => {
  sim = new Simulation(12, 'azurier');
  ({ state } = sim);
  run(sim, 1);
});

describe('Ressourcenleiste', () => {
  it('zeigt alle sechs Einträge mit Bestand, Kapazität und Zustand', () => {
    Object.assign(state.storage.stock, { wood: 3, stone: 25, food: 0, special: 0 });
    expect(describeResources(state).map(({ id }) => id)).toEqual(['wood', 'stone', 'food', 'special', 'carriers', 'gold']);
    expect(entry('wood')).toMatchObject({ value: '3', extra: '/25', level: 'low', fill: 0.12 });
    expect(entry('stone').level).toBe('full');
    expect(entry('food').level).toBe('empty');
    expect(entry('special')).toMatchObject({ level: 'normal', label: NATIONS.azurier.goods.special });
  });

  it('rechnet mit denselben Zeiten wie die Simulation', () => {
    expect(SECONDS_PER_MEAL).toBe(MEAL_SECONDS);
    expect(CYCLE_SECONDS).toBe(FINANCE_CYCLE_SECONDS);
    state.storage.stock.food = 6;
    expect(foodLasts(state)).toBe(90);
  });

  it('zählt nur Träger, die noch lernen können', () => {
    expect(freeCarriers(state).count).toBe(4);
    expect(sim.economy.train({ from: 'carrier' }, 'hunter').ok).toBe(true);
    expect(freeCarriers(state).count).toBe(3);
    expect(availableByProfession(state).get('carrier')).toBe(3);
  });

  it('warnt vor leerer Kasse erst bei negativer Bilanz', () => {
    Object.assign(state.finance, { gold: 10, taxIncome: 18, upkeep: 7 });
    expect(entry('gold')).toMatchObject({ value: '10', extra: '+11', level: 'normal' });
    state.finance.upkeep = 28;
    expect(entry('gold')).toMatchObject({ extra: '−10', level: 'low' });
    state.finance.gold = 0;
    expect(entry('gold').level).toBe('empty');
  });
});

describe('Baumenü', () => {
  it('nennt den Hinderungsgrund und lässt fehlendes Material nur warten', () => {
    Object.assign(state.storage.stock, { wood: 2, stone: 20 });
    expect(describeBuildOption(state, 'smallHouse')).toMatchObject({ blocked: null, note: 'Wartet auf 6 Holz' });
    state.finance.gold = 5;
    expect(describeBuildOption(state, 'smallHouse')).toMatchObject({ blocked: 'gold', note: 'Es fehlen 15 Gold' });
    expect(sim.city.checkPlacement('smallHouse', 0, 0).problems).toContain('gold');
  });

  it('enthält nur Gebäude, die ihre Betreiber schon ausbilden können', () => {
    for (const type of BUILD_MENU) {
      const { operator } = BUILDINGS[type];
      if (operator) expect(TRAINABLE).toContain(operator);
      expect(describeBuildOption(state, type).cost.map(({ amount }) => amount))
        .toEqual([BUILDINGS[type].cost.wood, BUILDINGS[type].cost.stone, BUILDINGS[type].cost.gold]);
    }
  });

  it('zeigt im Baumodus den ersten Grund der Simulation', () => {
    const hall = buildingOf(sim, 'townHall');
    const { problems } = sim.city.checkPlacement('school', hall.x, hall.y);
    expect(placementHint(problems, false)).toBe(REFUSALS[must(problems[0], 'Grund')]);
    expect(placementHint([], true)).toContain('antippen');
  });
});

describe('Schulmenü', () => {
  it('bietet genau die Berufe dieser Phase an', () => {
    for (const { id, phase } of Object.values(PROFESSIONS)) expect(TRAINABLE.includes(id)).toBe(phase <= CURRENT_PHASE);
  });

  it('blendet genau das ab, was die Simulation ablehnt', () => {
    state.finance.gold = 20;
    for (const target of TRAINABLE) {
      const trial = new Simulation(12, 'azurier');
      trial.state.finance.gold = 20;
      expect(describeJob(state, { from: 'carrier' }, target).dim, target).toBe(!trial.economy.train({ from: 'carrier' }, target).ok);
    }
  });

  it('zeigt Weg, Fortschritt und Wartende der Schlange', () => {
    const school = buildingOf(sim, 'school');
    for (const target of ['hunter', 'scout'] as const) sim.economy.train({ from: 'carrier' }, target);
    expect(describeQueue(state, school.id).map((order) => order.state)).toEqual(['unterwegs', 'unterwegs']);
    runUntil(sim, 60, 'beide sind da', () => school.queue.length === 2 && school.queue.every(({ arrived }) => arrived));
    const queue = describeQueue(state, school.id);
    expect(queue.filter(({ state: text }) => text === 'wartet')).toHaveLength(1);
    expect(queue.filter(({ state: text }) => text.endsWith('%'))).toHaveLength(1);
  });
});

describe('Gebäudemenü', () => {
  it('nennt den Zustand in klaren Worten und folgt der Simulation', () => {
    const farm = placeFinished(sim, 'plantation');
    sim.city.tick(0.1);
    expect(describeStatus(farm)).toBe('Dem Gebäude fehlt ein Betreiber');
    expect(needsAttention(farm)).toBe(true);
    expect(valueOf(buildingRows(state, farm), 'Betreiber')).toBe('Plantagenbauer gesucht');
    const farmer = appoint(sim, carrier(), 'planter');
    run(sim, 2, () => farm.operatorId !== null);
    expect(farm.operatorId).toBe(farmer.id);
    expect(buildingRows(state, farm)).toContainEqual({ label: 'Betreiber', value: farmer.name, target: { kind: 'citizen', id: farmer.id } });
    runUntil(sim, 90, 'Betrieb läuft', () => farm.status === 'active');
    expect(farm.operatorPresent).toBe(true);
    expect(describeStatus(farm)).toBe('In Betrieb');
    expect(sim.city.setPaused(farm.id, true).ok).toBe(true);
    expect(describeStatus(farm)).toBe('Pausiert, ohne Wirkung und Unterhalt');
    expect(valueOf(buildingRows(state, farm), 'Unterhalt')).toBe('entfällt');
  });

  it('bietet Pausieren nur an, wo die Simulation es annimmt', () => {
    const targets: BuildingState[] = [...state.settlement.buildings, placeSite(sim, 'warehouse')];
    for (const building of targets) expect(isPausable(building), building.type).toBe(sim.city.setPaused(building.id, true).ok);
  });

  it('zeigt auf der Baustelle Material und Folgen des Abrisses', () => {
    const site = placeSite(sim, 'school');
    expect(buildingRows(state, site)[0]).toEqual({ label: 'Holz geliefert', value: '0 von 14' });
    expect(demolishNote(site)).toContain('kommt zurück ins Lager');
    expect(demolishNote(buildingOf(sim, 'school'))).toContain('Bauschutt');
  });

  it('sagt voraus, was Sofort umwandeln wirklich tut', () => {
    for (const [special, food] of [[0, 0], [4, 10], [20, 20], [5, 25], [3, 24]] as const) {
      Object.assign(state.storage.stock, { special, food });
      const text = describeConvertNow(state);
      const result = sim.economy.convertNow();
      if (result.ok) expect(text).toBe(`${special - state.storage.stock.special} Pilze werden zu ${state.storage.stock.food - food} Nahrung.`);
      else expect(text).toMatch(/nichts|kein Platz/);
    }
    sim.economy.setConversion(0);
    expect(describeConversion(state)).toContain('Alles bleibt');
    sim.economy.setConversion(100);
    expect(describeConversion(state)).toContain('ganze Ernte');
  });

  it('erklärt Zuwachs und Bilanz', () => {
    expect(valueOf(populationRows(state), 'Bürger')).toBe('6 von 6');
    expect(valueOf(populationRows(state), 'Zuwachs')).toBe('kein Platz');
    state.population.limit = 9;
    state.population.hunger = 'scarce';
    expect(valueOf(populationRows(state), 'Zuwachs')).toBe('Nahrung fehlt');
    const { taxIncome, upkeep } = state.finance;
    expect(valueOf(financeRows(state), 'Bilanz')).toBe(formatSigned(taxIncome - upkeep));
    expect([formatSigned(0), formatSigned(-4), formatDuration(33.2), formatDuration(200), formatDuration(Infinity)])
      .toEqual(['±0', '−4', '34 s', '3 min', 'unbegrenzt']);
  });
});

describe('Wirkung des Rechtsklicks', () => {
  /** Gibt den Befehl wirklich und liefert, was der Bürger daraufhin tut. */
  function taskAfter(profession: ProfessionId, target: PointTarget): string {
    const citizen = appoint(sim, carrier(), profession);
    expect(sim.economy.command([citizen.id], target)).toBe(1);
    return citizen.task;
  }

  it.each([['wood', 'woodcutter', 'Holz schlagen', 'chop'], ['stone', 'stonemason', 'Stein brechen', 'mine']] as const)(
    '%s: verspricht genau die Arbeit, die folgt', (good, profession, text, task) => {
      state.fog.enabled = false;
      const scout = carrier(1);
      const node = must([...state.map.nodes.values()].find((entry) => (
        entry.good === good && entry.amount >= 1 && sim.economy.command([scout.id], { kind: 'node', id: entry.id }) === 1
      )), 'erreichbarer Rohstoff');
      const target: PointTarget = { kind: 'node', id: node.id };
      expect(scout.task).toBe('order');
      expect(describeCommand(state, target, ['carrier'])).toBe('hierher gehen');
      state.storage.stock[good] = 5;
      expect(describeCommand(state, target, [profession])).toBe(text);
      expect(taskAfter(profession, target)).toBe(task);
      state.storage.stock[good] = state.storage.capacityPerGood;
      expect(describeCommand(state, target, [profession])).toBe('nur hingehen, das Lager ist voll');
      expect(taskAfter(profession, target)).toBe('order');
      state.fog.enabled = true;
    });

  it('lässt nur jagen, wenn das Fleisch ins Lager passt', () => {
    state.fog.enabled = false;
    const hunter = appoint(sim, carrier(), 'hunter');
    const prey = must(state.animals.find(({ id }) => sim.economy.command([hunter.id], { kind: 'animal', id }) === 1), 'Tier');
    for (const food of [0, state.storage.capacityPerGood]) {
      state.storage.stock.food = food;
      expect(sim.economy.command([hunter.id], { kind: 'animal', id: prey.id })).toBe(1);
      expect(describeCommand(state, { kind: 'animal', id: prey.id }, ['hunter'])).toBe(hunter.task === 'hunt' ? 'jagen' : 'nur hingehen, das Lager ist voll');
    }
    expect(hunter.task).toBe('order');
    state.fog.enabled = true;
  });

  it('kennt Baumeister und Betreiber', () => {
    const site: PointTarget = { kind: 'building', id: placeSite(sim, 'smallHouse').id };
    expect(describeCommand(state, site, ['carrier', 'builder'])).toBe('hier bauen');
    const tower: PointTarget = { kind: 'building', id: placeFinished(sim, 'watchtower').id };
    sim.city.tick(0.1);
    expect(describeCommand(state, tower, ['scout'])).toBe('Betrieb übernehmen');
    expect(taskAfter('scout', tower)).toBe('operate');
    expect(describeCommand(state, tower, ['carrier'])).toBe('zum Eingang gehen');
    // Der Posten ist jetzt vergeben, ein zweiter Späher geht nur hin.
    expect(describeCommand(state, tower, ['scout'])).toBe('zum Eingang gehen');
    expect(taskAfter('scout', tower)).toBe('order');
  });

  it('verspricht nichts für Bürger, die gerade im Unterricht sitzen', () => {
    const pupil = carrier();
    expect(sim.economy.train({ ids: [pupil.id] }, 'scout').ok).toBe(true);
    const hall: PointTarget = { kind: 'building', id: buildingOf(sim, 'townHall').id };
    const chosen: PointTarget = { kind: 'citizen', id: pupil.id };
    expect(describeHover(state, chosen, hall)?.action).toBe('Rechtsklick: zum Eingang gehen');
    runUntil(sim, 60, 'in der Schule', () => pupil.task === 'learn');
    expect(describeHover(state, chosen, hall)?.action).toBeNull();
    expect(sim.economy.command([pupil.id], hall)).toBe(0);
  });
});
