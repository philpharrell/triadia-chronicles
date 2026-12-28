/** Was unter dem Zeiger liegt: Kriminelle lassen sich auch hinter einem Baum anklicken. */
import { describe, expect, it } from 'vitest';
import type { CriminalState } from '../core/contracts';
import { tileToWorld } from '../core/iso';
import { pick, type Scene } from '../engine/pick';
import { Simulation } from '../sim/Simulation';
import { must } from './economyHelpers';

describe('Ziel unter dem Zeiger', () => {
  const { state } = new Simulation(12, 'azurier');
  const node = must([...state.map.nodes.values()][0], 'Baum');
  // Jedes Bild deckt den Zeiger, der Baum steht also immer davor.
  const scene = {
    state, alpha: 1, store: { get: () => ({ hit: () => true }) }, fog: { isHidden: () => false, isVisible: () => true },
  } as unknown as Scene;
  const behind = { x: node.x - 0.4, y: node.y - 0.4 };
  const foot = tileToWorld(behind.x, behind.y);
  const body = { x: foot.x, y: foot.y - 14 };

  it('trifft den Baum, solange niemand dahinter steht', () => {
    state.citizens.length = 0;
    state.animals.length = 0;
    state.cities.length = 0;
    expect(pick(scene, body, 3).kind).toBe('node');
  });

  it('trifft den Kriminellen hinter dem Baum', () => {
    const criminal: CriminalState = {
      id: 9001, cityId: 0, nation: 'azurier', ...behind, prevX: behind.x, prevY: behind.y,
      dirX: 1, dirY: 0, moving: false, activity: 'sneak', loot: null,
    };
    state.criminals.push(criminal);
    expect(pick(scene, body, 3)).toEqual({ kind: 'criminal', id: 9001 });
    expect(pick(scene, { x: body.x + 40, y: body.y }, 3).kind).not.toBe('criminal');
  });
});
