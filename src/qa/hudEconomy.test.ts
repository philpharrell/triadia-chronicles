import { PLAYER } from './helpers';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BuildingState, CitizenState, PointTarget, ProfessionId, RealmState, SettlementState, SimState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { playerRealm } from '../core/realm';
import { TECHNOLOGIES } from '../data/technologies';
import { Simulation } from '../sim/Simulation';
import { BUILD_MENU, describeBuildOption, placementHint } from '../ui/buildContent';
import {
  buildingRows, demolishNote, describeConversion, describeConvertNow, describeStatus, isPausable, needsAttention, populationRows,
} from '../ui/buildingContent';
import { viewOfCity, type CityView } from '../ui/cityView';
import { describeResources, foodLasts, freeCarriers } from '../ui/economyContent';
import { formatDuration, formatSigned } from '../ui/format';
import { describeCommand, describeHover, type Commanded } from '../ui/hoverContent';
import { REFUSALS } from '../ui/messages';
import { availableByProfession, describeJob, describeQueue, TRAINABLE } from '../ui/trainingContent';
import { appoint, buildingOf, byProfession, must, placeFinished, placeSite, run, runUntil, unlockAll, unlockProfessions } from './economyHelpers';

let sim: Simulation;
let state: SimState;
let city: SettlementState;
let realm: RealmState;
const view = (): CityView => viewOfCity(state, city);
const entry = (id: string) => must(describeResources(view()).find((resource) => resource.id === id), id);
const valueOf = (rows: readonly { label: string; value: string }[], label: string): string =>
  must(rows.find((row) => row.label === label), label).value;
const carrier = (index = 0): CitizenState => must(byProfession(sim, 'carrier')[index], 'Träger');

beforeEach(() => {
  sim = new Simulation(12, 'azurier');
  ({ state } = sim);
  city = must(state.cities[0], 'Stadt');
  realm = playerRealm(state);
  run(sim, 1);
});

describe('Ressourcenleiste', () => {
  it('zeigt alle Einträge mit Bestand, Kapazität und Zustand', () => {
    Object.assign(city.storage.stock, { wood: 3, stone: 25, food: 0, special: 0 });
    expect(describeResources(view()).map(({ id }) => id)).toEqual(['wood', 'stone', 'food', 'special', 'luxury', 'iron', 'weapons', 'carriers', 'gold']);
    expect(entry('wood')).toMatchObject({ value: '3', extra: '/25', level: 'low', fill: 0.12 });
    expect(entry('stone').level).toBe('full');
    expect(entry('food').level).toBe('empty');
    expect(entry('special')).toMatchObject({ level: 'normal', label: NATIONS.azurier.goods.special });
  });

  it('rechnet mit denselben Zeiten wie die Simulation', () => {
    city.storage.stock.food = 6;
    expect(foodLasts(view())).toBe(90);
  });

  it('zählt nur Träger, die noch lernen können', () => {
    unlockProfessions(sim, 'hunter');
    expect(freeCarriers(view()).count).toBe(4);
    expect(sim.economy.train(city.id, { from: 'carrier' }, 'hunter').ok).toBe(true);
    expect(freeCarriers(view()).count).toBe(3);
    expect(availableByProfession(view()).get('carrier')).toBe(3);
  });

  it('warnt vor leerer Kasse erst bei negativer Bilanz', () => {
    Object.assign(realm.finance, { gold: 10, taxIncome: 18, upkeep: 7 });
    expect(entry('gold')).toMatchObject({ value: '10', extra: '+11', level: 'normal' });
    realm.finance.upkeep = 28;
    expect(entry('gold')).toMatchObject({ extra: '−10', level: 'low' });
    realm.finance.gold = 0;
    expect(entry('gold').level).toBe('empty');
  });
});

describe('Baumenü', () => {
  it('nennt den Hinderungsgrund und lässt fehlendes Material nur warten', () => {
    Object.assign(city.storage.stock, { wood: 2, stone: 20 });
    expect(describeBuildOption(view(), 'smallHouse')).toMatchObject({ blocked: null, note: 'Wartet auf 6 Holz' });
    realm.finance.gold = 5;
    expect(describeBuildOption(view(), 'smallHouse')).toMatchObject({ blocked: 'gold', note: 'Es fehlen 15 Gold' });
    expect(sim.city.checkPlacement('smallHouse', 0, 0).problems).toContain('gold');
  });

  it('enthält nur Gebäude, die ihre Betreiber schon ausbilden können', () => {
    for (const type of BUILD_MENU) {
      const { operator } = BUILDINGS[type];
      if (operator) expect(TRAINABLE).toContain(operator);
      expect(describeBuildOption(view(), type).cost.map(({ amount }) => amount))
        .toEqual([BUILDINGS[type].cost.wood, BUILDINGS[type].cost.stone, BUILDINGS[type].cost.gold]);
    }
  });

  it('sperrt genau, was noch erforscht werden muss, und nennt die Technologie', () => {
    realm.finance.gold = 10_000;
    const spots = Array.from({ length: 26 * 26 }, (_, i) => ({ x: city.center.x - 13 + (i % 26), y: city.center.y - 13 + Math.floor(i / 26) }));
    for (const type of BUILD_MENU) {
      const { locked, note } = describeBuildOption(view(), type);
      const spot = spots.find(({ x, y }) => sim.city.checkPlacement(type, x, y).problems.length === 0);
      const { x, y } = must(spot, type);
      const answer = sim.city.place(PLAYER, type, x, y);
      expect(locked !== null, type).toBe(!answer.ok && answer.reason === 'unknownTech');
      if (locked) expect(note).toBe(`Forschung: ${TECHNOLOGIES[locked].name}`);
    }
    unlockAll(sim);
    for (const type of BUILD_MENU) expect(describeBuildOption(view(), type).locked, type).toBeNull();
  });

  it('führt jedes Gebäude dieser Phase genau einmal', () => {
    const wanted = Object.values(BUILDINGS).filter(({ id, phase }) => phase <= CURRENT_PHASE && id !== 'townHall').map(({ id }) => id);
    expect([...BUILD_MENU].sort()).toEqual(wanted.sort());
  });

  it('zeigt im Baumodus den ersten Grund der Simulation', () => {
    const hall = buildingOf(sim, 'townHall');
    const { problems } = sim.city.checkPlacement('school', hall.x, hall.y);
    expect(placementHint({ problems, founderId: null }, false)).toBe(REFUSALS[must(problems[0], 'Grund')]);
    expect(placementHint({ problems: [], founderId: null }, true)).toContain('antippen');
  });
});

describe('Schulmenü', () => {
  it('bietet genau die Berufe dieser Phase an', () => {
    for (const { id, phase } of Object.values(PROFESSIONS)) expect(TRAINABLE.includes(id)).toBe(phase <= CURRENT_PHASE);
  });

  it('blendet genau das ab, was die Simulation ablehnt', () => {
    realm.finance.gold = 20;
    for (const target of TRAINABLE) {
      const trial = new Simulation(12, 'azurier');
      playerRealm(trial.state).finance.gold = 20;
      const { dim, locked } = describeJob(view(), { from: 'carrier' }, target);
      const answer = trial.economy.train(must(trial.state.cities[0], 'Stadt').id, { from: 'carrier' }, target);
      expect(dim, target).toBe(!answer.ok);
      expect(locked !== null, target).toBe(!answer.ok && answer.reason === 'unknownTech');
    }
  });

  it('zeigt Weg, Fortschritt und Wartende der Schlange', () => {
    unlockProfessions(sim, 'hunter', 'scout');
    const school = buildingOf(sim, 'school');
    for (const target of ['hunter', 'scout'] as const) sim.economy.train(city.id, { from: 'carrier' }, target);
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
    const farmer = appoint(sim, carrier(), 'planter');
    run(sim, 2, () => farm.operatorId !== null);
    expect(farm.operatorId).toBe(farmer.id);
    runUntil(sim, 90, 'Betrieb läuft', () => farm.status === 'active');
    expect(farm.operatorPresent).toBe(true);
    expect(describeStatus(farm)).toBe('In Betrieb');
    expect(sim.city.setPaused(farm.id, true).ok).toBe(true);
    expect(describeStatus(farm)).toBe('Pausiert, ohne Wirkung und Unterhalt');
    expect(valueOf(buildingRows(farm), 'Unterhalt')).toBe('entfällt');
  });

  it('bietet Pausieren nur an, wo die Simulation es annimmt', () => {
    const targets: BuildingState[] = [...city.buildings, placeSite(sim, 'warehouse')];
    for (const building of targets) expect(isPausable(building), building.type).toBe(sim.city.setPaused(building.id, true).ok);
  });

  it('zeigt auf der Baustelle Material und Folgen des Abrisses', () => {
    const site = placeSite(sim, 'school');
    expect(buildingRows(site)[0]).toEqual({ label: 'Holz geliefert', value: '0 von 14' });
    expect(demolishNote(site)).toContain('kommt zurück ins Lager');
    expect(demolishNote(buildingOf(sim, 'school'))).toContain('Bauschutt');
  });

  it('sagt voraus, was Sofort umwandeln wirklich tut', () => {
    for (const [special, food] of [[0, 0], [4, 10], [20, 20], [5, 25], [3, 24]] as const) {
      Object.assign(city.storage.stock, { special, food });
      const text = describeConvertNow(view());
      const result = sim.economy.convertNow(city.id);
      if (result.ok) expect(text).toBe(`${special - city.storage.stock.special} Pilze werden zu ${city.storage.stock.food - food} Nahrung.`);
      else expect(text).toMatch(/nichts|kein Platz/);
    }
    sim.economy.setConversion(city.id, 0);
    expect(describeConversion(view())).toContain('Alles bleibt');
    sim.economy.setConversion(city.id, 100);
    expect(describeConversion(view())).toContain('ganze Ernte');
  });

  it('erklärt den Zuwachs', () => {
    expect(valueOf(populationRows(view()), 'Bürger')).toBe('6 von 6');
    expect(valueOf(populationRows(view()), 'Zuwachs')).toBe('kein Platz');
    city.population.limit = 9;
    city.population.hunger = 'scarce';
    expect(valueOf(populationRows(view()), 'Zuwachs')).toBe('Nahrung fehlt');
    expect([formatSigned(0), formatSigned(-4), formatDuration(33.2), formatDuration(200), formatDuration(Infinity)])
      .toEqual(['±0', '−4', '34 s', '3 min', 'unbegrenzt']);
  });
});

describe('Wirkung des Rechtsklicks', () => {
  /** Irgendein Bürger mit diesem Beruf, der noch kein Gebäude führt. */
  const as = (profession: ProfessionId): Commanded => ({ id: -1, cityId: city.id, profession });

  /** Gibt den Befehl wirklich und liefert, was der Bürger daraufhin tut. */
  function taskAfter(profession: ProfessionId, target: PointTarget): string {
    const citizen = appoint(sim, carrier(), profession);
    expect(sim.economy.command([citizen.id], target)).toBe(1);
    return citizen.task;
  }

  it.each([['wood', 'woodcutter', 'diesen Baum fällen', 'chop'], ['stone', 'stonemason', 'Stein brechen', 'mine']] as const)(
    '%s: verspricht genau die Arbeit, die folgt', (good, profession, text, task) => {
      state.fog.enabled = false;
      const scout = carrier(1);
      const node = must([...state.map.nodes.values()].find((entry) => (
        entry.good === good && entry.amount >= 1 && sim.economy.command([scout.id], { kind: 'node', id: entry.id }) === 1
      )), 'erreichbarer Rohstoff');
      const target: PointTarget = { kind: 'node', id: node.id };
      expect(scout.task).toBe('order');
      expect(describeCommand(state, target, [as('carrier')])).toBe('hierher gehen');
      city.storage.stock[good] = 5;
      expect(describeCommand(state, target, [as(profession)])).toBe(text);
      expect(taskAfter(profession, target)).toBe(task);
      city.storage.stock[good] = city.storage.capacityPerGood;
      // Einen Baum fällt er auch bei vollem Lager: Der Spieler will diesen Platz frei haben.
      expect(describeCommand(state, target, [as(profession)])).toBe(good === 'wood' ? text : 'nur hingehen, das Lager ist voll');
      if (good === 'stone') expect(taskAfter(profession, target)).toBe('order');
      state.fog.enabled = true;
    });

  it('lässt nur jagen, wenn das Fleisch ins Lager passt', () => {
    state.fog.enabled = false;
    const hunter = appoint(sim, carrier(), 'hunter');
    const prey = must(state.animals.find(({ id }) => sim.economy.command([hunter.id], { kind: 'animal', id }) === 1), 'Tier');
    for (const food of [0, city.storage.capacityPerGood]) {
      city.storage.stock.food = food;
      expect(sim.economy.command([hunter.id], { kind: 'animal', id: prey.id })).toBe(1);
      expect(describeCommand(state, { kind: 'animal', id: prey.id }, [as('hunter')])).toBe(hunter.task === 'hunt' ? 'jagen' : 'nur hingehen, das Lager ist voll');
    }
    expect(hunter.task).toBe('order');
    state.fog.enabled = true;
  });

  it('kennt Baumeister und Betreiber', () => {
    const site: PointTarget = { kind: 'building', id: placeSite(sim, 'smallHouse').id };
    expect(describeCommand(state, site, [as('carrier'), as('builder')])).toBe('hier bauen');
    const tower: PointTarget = { kind: 'building', id: placeFinished(sim, 'watchtower').id };
    sim.city.tick(0.1);
    expect(describeCommand(state, tower, [as('scout')])).toBe('Betrieb übernehmen');
    expect(taskAfter('scout', tower)).toBe('operate');
    expect(describeCommand(state, tower, [as('carrier')])).toBe('zum Eingang gehen');
    // Ein zweiter Späher löst den ersten ab.
    expect(describeCommand(state, tower, [as('scout')])).toMatch(/^Betrieb übernehmen und .+ ablösen$/);
    expect(taskAfter('scout', tower)).toBe('operate');
  });

  it('verspricht nichts für Bürger, die gerade im Unterricht sitzen', () => {
    unlockProfessions(sim, 'scout');
    const pupil = carrier();
    expect(sim.economy.train(city.id, { ids: [pupil.id] }, 'scout').ok).toBe(true);
    const hall: PointTarget = { kind: 'building', id: buildingOf(sim, 'townHall').id };
    const chosen: PointTarget = { kind: 'citizen', id: pupil.id };
    expect(describeHover(state, chosen, hall)?.action).toBe('Rechtsklick: zum Eingang gehen');
    runUntil(sim, 60, 'in der Schule', () => pupil.task === 'learn');
    expect(describeHover(state, chosen, hall)?.action).toBeNull();
    expect(sim.economy.command([pupil.id], hall)).toBe(0);
  });
});
