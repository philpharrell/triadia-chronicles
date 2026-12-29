import { describe, expect, it } from 'vitest';
import type { PlacementCheck, ResourceNode } from '../core/contracts';
import { canClear, clearableUnder, isMarked } from '../core/clearing';
import { torusDistance } from '../core/torus';
import { Simulation } from '../sim/Simulation';
import { clearingAnswer, clearingHint, clearLabel, countNodes } from '../ui/clearingContent';
import { describeCommand, describeHover } from '../ui/hoverContent';
import { appoint, byProfession, capital, eventsOf, must, onlyWorking, run, runUntil } from './economyHelpers';

const start = (seed = 3): Simulation => new Simulation(seed, 'azurier');

/** Rohstoffe nach Entfernung zum Rathaus. */
function near(sim: Simulation, good: 'wood' | 'stone' | 'food'): ResourceNode[] {
  const { map } = sim.state;
  const { center } = capital(sim.state).settlement;
  return [...map.nodes.values()].filter((node) => node.good === good)
    .sort((a, b) => torusDistance(map, a, center) - torusDistance(map, b, center));
}

const realmOf = (sim: Simulation) => must(sim.state.realms[0], 'Reich');

describe('Bäume und Felsen gezielt wegräumen', () => {
  it('fällt genau den gewählten Baum vor allen näheren und meldet den freien Platz', () => {
    const sim = start();
    onlyWorking(sim, byProfession(sim, 'woodcutter'));
    const target = must(near(sim, 'wood')[12], 'Baum');
    const { settlement } = capital(sim.state);
    expect(sim.economy.setClearing(settlement.realmId, [target.id], true)).toEqual({ ok: true });
    expect(isMarked(sim.state, realmOf(sim), target.id)).toBe(true);
    sim.takeEvents();
    runUntil(sim, 240, 'der Baum ist weg', () => !sim.state.map.nodes.has(target.id));
    run(sim, 1);
    expect(settlement.clearing).toEqual([]);
    expect(eventsOf(sim)).toContain('clearingDone');
  });

  it('räumt auch bei vollem Lager, das Holz geht dann verloren', () => {
    const sim = start();
    onlyWorking(sim, byProfession(sim, 'woodcutter'));
    const { settlement, storage } = capital(sim.state);
    storage.stock.wood = storage.capacityPerGood;
    const target = must(near(sim, 'wood')[3], 'Baum');
    sim.economy.setClearing(settlement.realmId, [target.id], true);
    runUntil(sim, 240, 'der Baum ist weg', () => !sim.state.map.nodes.has(target.id));
    run(sim, 20);
    expect(storage.stock.wood).toBeLessThanOrEqual(storage.capacityPerGood);
    expect(sim.state.citizens.every(({ carrying }) => carrying !== 'wood')).toBe(true);
  });

  it('lässt Felsen vom Steinmetz ganz abbauen', () => {
    const sim = start();
    onlyWorking(sim, [appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'stonemason')]);
    const { settlement, storage } = capital(sim.state);
    storage.stock.stone = storage.capacityPerGood;
    const rock = must(near(sim, 'stone')[0], 'Felsen');
    sim.economy.setClearing(settlement.realmId, [rock.id], true);
    runUntil(sim, 900, 'der Felsen ist weg', () => !sim.state.map.nodes.has(rock.id));
  });

  it('nimmt Vormerkungen zurück und lehnt Sträucher und Unbekanntes ab', () => {
    const sim = start();
    const { settlement } = capital(sim.state);
    const [tree, other] = near(sim, 'wood');
    const ids = [must(tree, 'Baum').id, must(other, 'Baum').id];
    sim.economy.setClearing(settlement.realmId, ids, true);
    sim.economy.setClearing(settlement.realmId, ids, true);
    expect(settlement.clearing).toEqual(ids);
    expect(sim.economy.setClearing(settlement.realmId, ids.slice(0, 1), false)).toEqual({ ok: true });
    expect(settlement.clearing).toEqual(ids.slice(1));
    const bush = must(near(sim, 'food')[0], 'Strauch');
    expect(canClear(bush)).toBe(false);
    expect(sim.economy.setClearing(settlement.realmId, [bush.id], true).ok).toBe(false);
    expect(sim.economy.setClearing(settlement.realmId, [-5], true)).toEqual({ ok: false, reason: 'notFound' });
  });

  it('ein Rechtsklick mit dem Holzfäller fällt genau diesen Baum', () => {
    const sim = start();
    onlyWorking(sim, byProfession(sim, 'woodcutter'));
    const cutter = must(byProfession(sim, 'woodcutter')[0], 'Holzfäller');
    const target = must(near(sim, 'wood')[8], 'Baum');
    const click = { kind: 'node', id: target.id } as const;
    expect(describeCommand(sim.state, click, [cutter])).toBe('diesen Baum fällen');
    expect(sim.economy.command([cutter.id], click)).toBe(1);
    runUntil(sim, 240, 'der Baum ist weg', () => !sim.state.map.nodes.has(target.id));
  });
});

describe('Bauplatz mit Bäumen', () => {
  /** Ein Platz im Gebiet, auf dem nur Bäume oder Felsen stören. */
  function overgrown(sim: Simulation): PlacementCheck {
    const { center, territory } = capital(sim.state).settlement;
    const reach = Math.floor(territory);
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const check = sim.city.checkPlacement('smallHouse', center.x + dx, center.y + dy);
        if (clearableUnder(sim.state, check).length > 0) return check;
      }
    }
    throw new Error('Kein bewachsener Platz im Gebiet.');
  }

  it('wird nach dem Wegräumen bebaubar', () => {
    const sim = start();
    const mason = appoint(sim, must(byProfession(sim, 'carrier')[0], 'Träger'), 'stonemason');
    onlyWorking(sim, [mason, ...byProfession(sim, 'woodcutter')]);
    const { settlement } = capital(sim.state);
    sim.state.fog.enabled = false;
    const before = overgrown(sim);
    const nodes = clearableUnder(sim.state, before);
    expect(clearingHint(sim.state, nodes, false)).toMatch(/im Weg\. Ein Klick lässt (ihn|sie) wegräumen\.$/);
    expect(sim.economy.setClearing(settlement.realmId, nodes.map(({ id }) => id), true)).toEqual({ ok: true });
    expect(clearingHint(sim.state, nodes, false)).toContain('gerade Platz gemacht');
    expect(clearingAnswer(sim.state, nodes)).toBe(`Vorgemerkt: ${countNodes(nodes)}. Danach ist der Platz frei.`);
    runUntil(sim, 900, 'der Platz ist frei', () => settlement.clearing.length === 0);
    const after = sim.city.checkPlacement('smallHouse', before.x, before.y);
    expect(after.problems).not.toContain('nodes');
  });

  it('sagt, wenn der passende Beruf fehlt, und benennt den Knopf nach dem, was dort steht', () => {
    const sim = start();
    onlyWorking(sim, []);
    const tree = must(near(sim, 'wood')[0], 'Baum');
    sim.economy.setClearing(capital(sim.state).settlement.realmId, [tree.id], true);
    expect(clearingAnswer(sim.state, [tree])).toContain('fehlt dir noch ein Holzfäller');
    expect(clearLabel(tree, false)).toBe('Baum fällen');
    expect(clearLabel({ good: 'stone' }, false)).toBe('Felsen abbauen');
    expect(clearLabel(tree, true)).toBe('Doch stehen lassen');
    expect(countNodes([{ good: 'wood' }, { good: 'wood' }, { good: 'stone' }])).toBe('2 Bäume und 1 Felsen');
    expect(describeHover(sim.state, null, { kind: 'node', id: tree.id })?.facts).toContain('Vorgemerkt: Dieser Baum wird gefällt.');
  });
});
