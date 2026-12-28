import { describe, expect, it } from 'vitest';
import { Fog, Terrain, type PointTarget } from '../core/contracts';
import { tileToWorld } from '../core/iso';
import { Simulation } from '../sim/Simulation';
import { inkOn } from '../ui/colors';
import { formatClock } from '../ui/format';
import { describeSelection } from '../ui/inspectorContent';
import { isInsideMap, minimapToTile, worldBounds, wrapShifts } from '../ui/minimapMath';
import { STEP } from './helpers';

const SIZE = { width: 72, height: 48 };

describe('Minimap', () => {
  it('rechnet Bildpunkte in Kacheln zurück', () => {
    const bounds = worldBounds(SIZE);
    for (const [x, y] of [[0.5, 0.5], [71.5, 0.5], [30, 20], [0.5, 47.5]] as const) {
      const world = tileToWorld(x, y);
      const tile = minimapToTile(SIZE, (world.x - bounds.left) / bounds.width, world.y / bounds.height);
      expect(tile.x).toBeCloseTo(x);
      expect(tile.y).toBeCloseTo(y);
      expect(isInsideMap(SIZE, tile)).toBe(true);
    }
    expect(isInsideMap(SIZE, minimapToTile(SIZE, 0, 0))).toBe(false);
  });

  it('zeichnet Bereiche an den Rändern auf beiden Seiten', () => {
    expect(wrapShifts(10, 20, 72)).toEqual([0]);
    expect(wrapShifts(-5, 5, 72)).toEqual([0, 72]);
    expect(wrapShifts(70, 80, 72)).toEqual([-72, 0]);
    expect(wrapShifts(-80, 90, 72)).toEqual([-72, 0, 72, 144]);
  });
});

describe('Auswahltexte', () => {
  const sim = new Simulation(12, 'azurier');
  const { state } = sim;
  const look = (selection: PointTarget) => describeSelection(state, selection);

  it('beschreibt Gebäude, Bürger und Rohstoffe und kennt Verschwundenes nicht', () => {
    const [building] = state.cities[0]?.buildings ?? [];
    const [citizen] = state.citizens;
    if (!building || !citizen) throw new Error('Das Dorf ist leer.');
    expect(look({ kind: 'building', id: building.id })?.title).not.toBe('');
    expect(look({ kind: 'citizen', id: citizen.id })?.title).toBe(citizen.name);
    for (const kind of ['node', 'building', 'animal', 'citizen', 'criminal'] as const) {
      expect(look({ kind, id: -5 })).toBeNull();
    }
  });

  it('verrät im Nebel weder Gelände noch Tiere', () => {
    for (let i = 0; i < 20; i += 1) sim.step(STEP);
    const hidden = state.fog.values.findIndex((v, i) => v === Fog.Hidden && state.map.terrain[i] === Terrain.Water);
    const tile = { kind: 'tile', x: hidden % state.map.width, y: Math.floor(hidden / state.map.width) } as const;
    expect(hidden).toBeGreaterThanOrEqual(0);
    expect(look(tile)?.title).toBe('Unerforschtes Gebiet');
    state.fog.enabled = false;
    expect(look(tile)?.title).toBe('Wasser');
    state.fog.enabled = true;
  });
});

describe('Anzeigehilfen', () => {
  it('formatiert Zeit und wählt lesbare Schrift', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(3725.9)).toBe('1:02:05');
    expect(inkOn('#ffffff')).not.toBe(inkOn('#000000'));
  });
});
