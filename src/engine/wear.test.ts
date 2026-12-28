import { describe, expect, it } from 'vitest';
import type { BuildingState, Facing } from '../core/contracts';
import { Simulation } from '../sim/Simulation';
import { foreseenSprites } from './essentials';
import { wearKeys } from './layers/buildingArt';

const { state } = new Simulation(5, 'khitari');
const [hall] = state.cities[0]?.buildings ?? [];
if (!hall) throw new Error('Rathaus fehlt.');
const worn = (share: number, facing: Facing = 'left'): BuildingState => ({ ...hall, facing, hp: hall.maxHp * share });

describe('Sichtbarer Verfall', () => {
  it.each([[1, null], [0.81, null], [0.79, 1], [0.54, 2], [0.29, 3], [0, 3]])('zeigt bei Zustand %f Stufe %s', (share, level) => {
    expect(wearKeys(worn(share), 'khitari').now).toBe(level === null ? null : `worn/khitari/townHall-${level}`);
  });

  it('gehört beim gedrehten Haus zum gedrehten Bild', () => {
    expect(wearKeys(worn(0.79, 'right'), 'khitari').now).toBe('worn/khitari/townHall-1-right');
  });

  it('malt die nächste Stufe schon vor dem Wechsel', () => {
    expect(wearKeys(worn(0.85), 'khitari').soon).toBe('worn/khitari/townHall-1');
    expect(wearKeys(worn(0.95), 'khitari').soon).toBeNull();
  });
});

describe('Vorausschau', () => {
  it('nennt Grafiken des eigenen Volks und keine doppelt', () => {
    const keys = [...foreseenSprites(state)];
    expect(keys.length).toBeGreaterThan(0);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.filter((key) => key.includes('/azurier') || key.includes('/sylvaris'))).toEqual([]);
  });
});
