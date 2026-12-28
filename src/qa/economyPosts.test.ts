import { beforeEach, describe, expect, it } from 'vitest';
import type { BuildingState, CitizenState, CommandResult, PointTarget, ProfessionId } from '../core/contracts';
import { PROFESSIONS } from '../data/professions';
import { Simulation } from '../sim/Simulation';
import {
  capital, unlockProfessions, appoint, brokenRule, buildingOf, byProfession, economyOf, must, placeFinished, placeSite, run, runUntil, STEP, workerOf,
} from './economyHelpers';

const HOLD_SECONDS = 20;
const OK: CommandResult = { ok: true };
const refusal = (reason: string): { ok: false; reason: string } => ({ ok: false, reason });

let sim: Simulation;
let farm: BuildingState;

const citizen = (index: number): CitizenState => must(sim.state.citizens[index], 'Bürger');
const planter = (index: number): CitizenState => appoint(sim, citizen(index), 'planter');
const assign = (who: Parameters<Simulation['economy']['assignOperator']>[1], building = farm): CommandResult => (
  sim.economy.assignOperator(building.id, who)
);
const assignId = (who: CitizenState, building = farm): CommandResult => assign({ ids: [who.id] }, building);
const onDuty = (who: CitizenState, building = farm) => (): boolean => building.operatorId === who.id && building.operatorPresent;
const inQueue = (who: CitizenState): BuildingState['queue'][number] => (
  must(capital(sim.state).settlement.buildings.flatMap((b) => b.queue).find((o) => o.citizenId === who.id), 'Ausbildung')
);

/** Läuft und prüft jede Sekunde alle Regeln. */
function pass(seconds: number): void {
  for (let i = 0; i < seconds; i += 1) {
    run(sim, 1);
    expect(brokenRule(sim, capital(sim.state).storage.stock)).toBeNull();
  }
}

beforeEach(() => {
  sim = new Simulation(3, 'azurier');
  capital(sim.state).finance.gold = 1000;
  unlockProfessions(sim, 'hunter', 'planter', 'scout');
  farm = placeFinished(sim, 'plantation');
});

describe('Betreiber von Hand zuweisen', () => {
  beforeEach(() => sim.economy.setAutoOperators(false));

  it('lässt Posten leer, bis der Spieler jemanden einteilt', () => {
    const worker = planter(2);
    pass(20);
    expect(farm.operatorId).toBeNull();
    expect(sim.takeEvents().some((e) => e.kind === 'operatorMissing')).toBe(true);
    expect(assignId(worker)).toEqual(OK);
    expect(farm).toMatchObject({ operatorId: worker.id, operatorPresent: false });
    runUntil(sim, 60, 'Dienst', onDuty(worker));
    sim.step(STEP);
    expect(sim.takeEvents().some((e) => e.kind === 'operationStarted')).toBe(true);
    expect(farm.status).toBe('active');
  });

  it('löst den bisherigen Betreiber sofort ab, er ist danach frei', () => {
    const [first, second] = [planter(2), planter(3)];
    assignId(first);
    runUntil(sim, 60, 'Dienst', onDuty(first));
    pass(46);
    sim.takeEvents();
    expect(assignId(second)).toEqual(OK);
    expect(farm.operatorId).toBe(second.id);
    expect(workerOf(sim, first).postId).toBeNull();
    runUntil(sim, 60, 'Übergabe', onDuty(second));
    pass(5);
    expect(first.task).toBe('free');
    const kinds = sim.takeEvents().map((e) => e.kind);
    expect(kinds).not.toContain('operatorMissing');
    expect(kinds.filter((kind) => kind === 'operationStarted')).toHaveLength(1);
  });

  it('bringt getragene Ware zuerst ins Lager', () => {
    const woodcutter = must(byProfession(sim, 'woodcutter')[0], 'Holzfäller');
    capital(sim.state).storage.stock.wood = 0;
    runUntil(sim, 120, 'Holz in der Hand', () => woodcutter.carrying === 'wood');
    woodcutter.profession = 'planter';
    expect(assignId(woodcutter)).toEqual(OK);
    expect(woodcutter.carrying).toBe('wood');
    runUntil(sim, 60, 'Dienst', onDuty(woodcutter));
    expect(capital(sim.state).storage.stock.wood).toBeGreaterThan(0);
  });

  it('nimmt mit { from } zuerst Freie, andere Betreiber nur, wenn sonst niemand da ist', () => {
    const second = placeFinished(sim, 'plantation');
    const [busy, free] = [planter(2), planter(3)];
    assignId(busy, second);
    expect(assign({ from: 'planter' })).toEqual(OK);
    expect(farm.operatorId).toBe(free.id);
    expect(assign({ from: 'planter' })).toEqual(OK);
    expect(farm.operatorId).toBe(busy.id);
    expect(second.operatorId).toBeNull();
    expect(assign({ from: 'planter' })).toEqual(OK);
    expect(farm.operatorId).toBe(free.id);
  });

  it('versetzt den Betreiber eines anderen Gebäudes auf Wunsch', () => {
    const second = placeFinished(sim, 'plantation');
    const worker = planter(2);
    assignId(worker);
    runUntil(sim, 60, 'Dienst', onDuty(worker));
    expect(assignId(worker, second)).toEqual(OK);
    expect(farm).toMatchObject({ operatorId: null, operatorPresent: false });
    runUntil(sim, 60, 'neuer Dienst', onDuty(worker, second));
  });

  it('nennt den Grund, wenn es nicht geht', () => {
    const worker = planter(2);
    expect(sim.economy.assignOperator(-1, { ids: [worker.id] })).toEqual(refusal('notFound'));
    expect(assignId(worker, buildingOf(sim, 'townHall'))).toEqual(refusal('notAllowed'));
    expect(assignId(worker, placeSite(sim, 'plantation'))).toEqual(refusal('notAllowed'));
    expect(assign({ ids: [-1] })).toEqual(refusal('notFound'));
    expect(assign({ ids: [] })).toEqual(refusal('noCandidate'));
    expect(assign({ from: 'hunter' })).toEqual(refusal('noCandidate'));
    expect(assignId(worker)).toEqual(OK);
    expect(assignId(worker)).toEqual(refusal('alreadyOperator'));
    expect(assign({ from: 'planter' })).toEqual(refusal('noCandidate'));
    const pupil = citizen(3);
    sim.economy.train(capital(sim.state).settlement.id, { ids: [pupil.id] }, 'hunter');
    expect(assignId(pupil)).toEqual(refusal('alreadyTraining'));
    capital(sim.state).finance.gold = 0;
    expect(assignId(citizen(4))).toEqual(refusal('gold'));
    capital(sim.state).finance.gold = 1000;
    sim.city.setPaused(buildingOf(sim, 'school').id, true);
    expect(assignId(citizen(4))).toEqual(refusal('noSchool'));
    expect(farm.operatorId).toBe(worker.id);
  });
});

describe('Nachfolger aus der Schule', () => {
  it.each([true, false])('Automatik %s: der Alte arbeitet weiter, bis der Neue ausgelernt hat', (auto) => {
    const old = planter(2);
    assignId(old);
    sim.economy.setAutoOperators(auto);
    runUntil(sim, 60, 'Dienst', onDuty(old));
    const { gold } = capital(sim.state).finance;
    expect(assign({ from: 'carrier' })).toEqual(OK);
    expect(capital(sim.state).finance.gold).toBe(gold - PROFESSIONS.planter.cost);
    const order = must(buildingOf(sim, 'school').queue[0], 'Schüler');
    expect(order.postId).toBe(farm.id);
    const pupil = must(sim.state.citizens.find(({ id }) => id === order.citizenId), 'Schüler');
    runUntil(sim, 120, 'Abschluss', () => {
      if (pupil.profession !== 'planter') expect(onDuty(old)()).toBe(true);
      return pupil.profession === 'planter';
    });
    expect(farm.operatorId).toBe(pupil.id);
    runUntil(sim, 60, 'Übernahme', onDuty(pupil));
    pass(10);
    expect(farm.operatorId).toBe(pupil.id);
  });

  it('merkt vor, wer den Beruf schon lernt, und vergisst es beim Abbruch', () => {
    const pupil = citizen(3);
    sim.economy.train(capital(sim.state).settlement.id, { ids: [pupil.id] }, 'planter');
    const { gold } = capital(sim.state).finance;
    expect(inQueue(pupil).postId).toBeNull();
    expect(assignId(pupil)).toEqual(OK);
    expect(inQueue(pupil).postId).toBe(farm.id);
    expect(capital(sim.state).finance.gold).toBe(gold);
    expect(sim.economy.cancelTraining(pupil.id)).toEqual(OK);
    pass(5);
    expect(farm.operatorId).toBeNull();
  });

  it('gibt den Posten dem zuletzt Gewählten, der andere lernt ohne Posten weiter', () => {
    sim.economy.setAutoOperators(false);
    const [early, late] = [citizen(3), citizen(4)];
    assignId(early);
    assignId(late);
    expect(inQueue(early)).toMatchObject({ target: 'planter', postId: null });
    expect(inQueue(late).postId).toBe(farm.id);
    runUntil(sim, 200, 'beide ausgelernt', () => [early, late].every((c) => c.profession === 'planter'));
    runUntil(sim, 60, 'Dienst', onDuty(late));
    // Eine direkte Zuweisung schlägt jede Vormerkung.
    assignId(citizen(5));
    assignId(early);
    expect(inQueue(citizen(5)).postId).toBeNull();
    expect(farm.operatorId).toBe(early.id);
  });

  it.each(['demolish', 'pause'] as const)('verträgt es, wenn das Gebäude beim Abschluss fort ist oder ruht: %s', (action) => {
    const pupil = citizen(3);
    assignId(pupil);
    run(sim, 1);
    if (action === 'demolish') sim.city.demolish(farm.id);
    else sim.city.setPaused(farm.id, true);
    runUntil(sim, 120, 'Abschluss', () => pupil.profession === 'planter');
    pass(10);
    if (action === 'demolish') {
      expect(workerOf(sim, pupil).postId).toBeNull();
      return;
    }
    expect(farm).toMatchObject({ operatorId: pupil.id, operatorPresent: false });
    sim.city.setPaused(farm.id, false);
    runUntil(sim, 60, 'Dienst', onDuty(pupil));
  });
});

describe('Abziehen und Automatik', () => {
  it('setzt Abgezogene nicht wieder ein, andere schon', () => {
    const removed = planter(2);
    runUntil(sim, 60, 'Dienst', onDuty(removed));
    expect(assign(null)).toEqual(OK);
    expect(farm).toMatchObject({ operatorId: null, operatorPresent: false });
    pass(30);
    expect(farm.operatorId).toBeNull();
    const other = planter(3);
    runUntil(sim, 60, 'Ersatz', onDuty(other));
  });

  it('streicht auch den vorgemerkten Nachfolger', () => {
    const pupil = citizen(3);
    assignId(pupil);
    assign(null);
    expect(inQueue(pupil).postId).toBeNull();
  });

  it.each(['von Hand', 'aus und an'])('die Sperre endet: %s', (way) => {
    const removed = planter(2);
    runUntil(sim, 60, 'Dienst', onDuty(removed));
    assign(null);
    pass(5);
    if (way === 'von Hand') {
      assignId(removed);
      // Wieder frei ohne den Spieler: Die Automatik darf ihn jetzt zurückholen.
      sim.economy.train(capital(sim.state).settlement.id, { ids: [removed.id] }, 'hunter');
      sim.economy.cancelTraining(removed.id);
    } else {
      sim.economy.setAutoOperators(false);
      sim.economy.setAutoOperators(true);
    }
    runUntil(sim, 60, 'Rückkehr', onDuty(removed));
  });

  it('gilt je Gebäude: ein anderes darf der Abgezogene übernehmen', () => {
    const removed = planter(2);
    runUntil(sim, 60, 'Dienst', onDuty(removed));
    assign(null);
    const second = placeFinished(sim, 'plantation');
    runUntil(sim, 60, 'anderes Gebäude', onDuty(removed, second));
    expect(farm.operatorId).toBeNull();
  });
});

describe('Der Posten bleibt', () => {
  const professions: readonly (readonly [ProfessionId, 'plantation' | 'watchtower'])[] = [
    ['planter', 'plantation'], ['scout', 'watchtower'],
  ];
  it.each(professions.flatMap(([p, b]) => [true, false].map((auto) => [p, b, auto] as const)))(
    '%s (%s), Automatik %s: Rückkehr nach Laufbefehl und Pause', (profession, type, auto) => {
      const building = type === 'plantation' ? farm : placeFinished(sim, type);
      const [holder, rival] = [appoint(sim, citizen(2), profession), citizen(3)];
      assignId(holder, building);
      sim.economy.setAutoOperators(auto);
      runUntil(sim, 60, 'Dienst', onDuty(holder, building));
      appoint(sim, rival, profession);
      const hall: PointTarget = { kind: 'building', id: buildingOf(sim, 'townHall').id };
      expect(sim.economy.command([holder.id], hall)).toBe(1);
      runUntil(sim, 60, 'Ankunft', () => holder.order === null);
      run(sim, HOLD_SECONDS - 1);
      expect(holder.task).toBe('order');
      expect(building).toMatchObject({ operatorId: holder.id, operatorPresent: false });
      runUntil(sim, 60, 'Rückkehr', onDuty(holder, building));
      sim.city.setPaused(building.id, true);
      pass(15);
      expect(building).toMatchObject({ operatorId: holder.id, operatorPresent: false });
      expect(holder.inside).toBeNull();
      sim.city.setPaused(building.id, false);
      runUntil(sim, 90, 'Rückkehr', onDuty(holder, building));
      expect(workerOf(sim, rival).postId === building.id).toBe(false);
    });

  it('endet mit der Umschulung, dann rückt die Automatik nach', () => {
    const [holder, next] = [planter(2), planter(3)];
    assignId(holder);
    runUntil(sim, 60, 'Dienst', onDuty(holder));
    expect(sim.economy.train(capital(sim.state).settlement.id, { ids: [holder.id] }, 'hunter')).toEqual(OK);
    expect(farm.operatorId).toBeNull();
    runUntil(sim, 60, 'Ersatz', onDuty(next));
  });
});

describe('Rechtsklick auf ein besetztes Gebäude', () => {
  const click = (group: readonly CitizenState[]): number => (
    sim.economy.command(group.map(({ id }) => id), { kind: 'building', id: farm.id })
  );

  it('zählt als Zuweisung von Hand', () => {
    sim.economy.setAutoOperators(false);
    const [old, fresh] = [planter(2), planter(3)];
    assignId(old);
    runUntil(sim, 60, 'Dienst', onDuty(old));
    assignId(citizen(4));
    expect(click([fresh])).toBe(1);
    expect(farm.operatorId).toBe(fresh.id);
    expect(inQueue(citizen(4)).postId).toBeNull();
    runUntil(sim, 60, 'Dienst', onDuty(fresh));
    expect(fresh.order).toBeNull();
  });

  it('aus einer Gruppe übernimmt genau einer, die anderen gehen nur hin', () => {
    const old = planter(2);
    assignId(old);
    const group = [planter(3), planter(4), citizen(5)];
    expect(click(group)).toBe(3);
    const heir = must(group.find(({ id }) => id === farm.operatorId), 'Nachfolger');
    expect(heir.profession).toBe('planter');
    expect(group.filter((c) => workerOf(sim, c).postId !== null)).toEqual([heir]);
    runUntil(sim, 60, 'Dienst', onDuty(heir));
    expect(group.filter((c) => c !== heir).every(({ task }) => task === 'order')).toBe(true);
  });

  it('löst niemanden ab, wenn der Betreiber selbst zur Gruppe gehört', () => {
    const [old, other] = [planter(2), planter(3)];
    assignId(old);
    runUntil(sim, 60, 'Dienst', onDuty(old));
    expect(click([other, old])).toBe(2);
    expect(farm.operatorId).toBe(old.id);
    runUntil(sim, 60, 'Dienst', onDuty(old));
    expect(workerOf(sim, other).postId).toBeNull();
    expect(economyOf(sim).cities[0]?.home.posts.holderOf(farm)?.citizen).toBe(old);
  });
});
