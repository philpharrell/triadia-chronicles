/** Jedes Gebäude führt beim Anklicken zu seiner Aufgabe, und wer lernt, nennt den neuen Beruf. */
import { beforeEach, describe, expect, it } from 'vitest';
import type { BuildingId, SimState } from '../core/contracts';
import { playerRealm } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { PROFESSIONS } from '../data/professions';
import { Simulation } from '../sim/Simulation';
import { viewOfCity, type CityView } from '../ui/cityView';
import { functionLink, functionStatus } from '../ui/functionContent';
import { HOTKEYS } from '../ui/hotkeys';
import { describePost } from '../ui/operatorContent';
import { describeTraining } from '../ui/trainingContent';
import { buildingOf, must, placeFinished, run, runUntil, unlockProfessions } from './economyHelpers';

let sim: Simulation;
let state: SimState;
const view = (): CityView => viewOfCity(state, must(state.cities[0], 'Stadt'));

beforeEach(() => {
  sim = new Simulation(12, 'azurier');
  ({ state } = sim);
  run(sim, 1);
});

const active = (type: BuildingId) => ({ type, status: 'active' }) as const;

describe('Aufgabe eines Gebäudes', () => {
  it.each([
    ['laboratory', 'research', 'research'], ['library', 'research', 'research'],
    ['embassy', 'neighbours', 'neighbours'], ['market', 'neighbours', 'neighbours'],
    ['tavern', 'overview', 'overview'], ['police', 'overview', 'overview'], ['bank', 'overview', 'overview'],
    ['temple', 'overview', 'overview'], ['theater', 'overview', 'overview'], ['newsstand', 'overview', 'overview'],
    ['townHall', 'overview', 'overview'],
  ] as const)('%s öffnet %s und nennt die Taste', (type, to, action) => {
    const link = must(functionLink(view(), active(type)), 'Knopf');
    expect(link.lead.to).toBe(to);
    expect(link.action).toBe(action);
    expect(HOTKEYS[action]).toBeDefined();
    expect(link.fact).not.toBe('');
  });

  it('führt von jeder Werkstatt zu ihrer Ware', () => {
    for (const [type, id] of [['plantation', 'special'], ['luxuryFactory', 'luxury'], ['mine', 'iron'], ['weaponsmith', 'weapons']] as const) {
      expect(functionLink(view(), active(type))?.lead).toEqual({ to: 'resource', id });
    }
  });

  it('bietet Truppen erst an, wenn es welche gibt, und auf der Baustelle nichts', () => {
    expect(functionLink(view(), active('barracks'))).toBeNull();
    for (const type of Object.keys(BUILDINGS) as BuildingId[]) {
      expect(functionLink(view(), { type, status: 'site' })).toBeNull();
      expect(functionStatus(view(), { type, status: 'site' })).toBeNull();
    }
  });

  it('zeigt im Labor den Stand der Forschung und in der Botschaft die Nachbarn', () => {
    playerRealm(state).finance.researchBudget = 12;
    expect(functionStatus(view(), active('laboratory'))?.rows).toContainEqual({ label: 'Gold dafür', value: '12 je Minute' });
    expect(functionStatus(view(), active('embassy'))?.rows).toHaveLength(state.realms.length - 1);
  });
});

describe('Zielberuf', () => {
  it('steht vom Einteilen bis zum Abschluss dabei', () => {
    unlockProfessions(sim, 'planter');
    const farm = placeFinished(sim, 'plantation');
    expect(state.citizens.map(({ id }) => describeTraining(state, id))).toEqual(state.citizens.map(() => null));
    expect(sim.economy.assignOperator(farm.id, { from: 'carrier' }).ok).toBe(true);
    const pupil = must(state.citizens.find(({ id }) => describeTraining(state, id)), 'Schüler');
    expect(describeTraining(state, pupil.id)).toMatchObject({
      target: 'Plantagenbauer', becomes: 'wird Plantagenbauer', state: 'unterwegs zur Schule', postId: farm.id,
    });
    const school = buildingOf(sim, 'school');
    runUntil(sim, 60, 'im Unterricht', () => (school.queue[0]?.progress ?? 0) > 0);
    expect(describeTraining(state, pupil.id)?.state).toMatch(/^noch etwa \d+/);
    expect(describePost(state, farm)?.successor?.state).toMatch(/^wird Plantagenbauer, noch etwa/);
    runUntil(sim, 2 * PROFESSIONS.planter.trainingSeconds, 'Abschluss', () => pupil.profession === 'planter');
    expect(describeTraining(state, pupil.id)).toBeNull();
  });
});
