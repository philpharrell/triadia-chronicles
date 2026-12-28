import { describe, expect, it } from 'vitest';
import { STATURE } from '../assets/figures/bodies';
import { UNIT_FIGURES, unitLayout } from '../assets/figures/units';
import { unitSize } from '../assets/figures/unitSizes';
import type { StrikeState } from '../core/contracts';
import { UNITS } from '../data/units';
import { Simulation } from '../sim/Simulation';
import { borderCircles } from './ground/borders';
import { MAX_CIRCLES } from './ground/groundShader';
import { StrikeBook } from './strikeBook';
import { styleOf } from './strikeStyles';

describe('Figuren der Einheiten', () => {
  it('gibt es für genau die Einheiten des Katalogs', () => {
    expect([...UNIT_FIGURES].sort()).toEqual(UNITS.map(({ id }) => id).sort());
  });

  it.each(UNITS)('$id ist größer als ein Bürger oder deutlich breiter', ({ id, nation, role }) => {
    const { top, half, lift } = unitSize(id, nation);
    const citizen = STATURE[nation];
    expect(top >= citizen.top * 1.15 || half >= citizen.half * 1.15).toBe(true);
    expect(lift > 0).toBe(role === 'flyer');
  });

  it('bringt eigene Bögen jeder Auflösung auf dieselbe Größe', () => {
    for (const id of ['azurierArcher', 'sylvarisCatapult']) {
      const painted = unitLayout(id);
      const cell = id === 'azurierArcher' ? 72 : 100;
      expect(unitLayout(id, 16 * cell * 4).scale / painted.scale).toBeCloseTo(4 / (id === 'azurierArcher' ? 2.75 : 2.2));
    }
  });
});

describe('Schläge', () => {
  const { state } = new Simulation(3, 'azurier', { neighbors: ['sylvaris'] });
  const at = { x: 10.5, y: 10.5 };
  const unit = (id: number, unitId: string, x: number, inside: number | null = null) => ({
    id, unitId, nation: 'azurier', realmId: 1, name: '', hp: 1, maxHp: 1, experience: 0, star: 'none', order: null, activity: 'fight', inside,
    x, y: at.y, prevX: x, prevY: at.y, dirX: 1, dirY: 0, moving: false,
  } as const);
  const strike = (id: number, unitId: number): StrikeState => ({ id, unitId, role: 'ranged', nation: 'azurier', from: at, to: { x: 14.5, y: 10.5 }, splash: 0, startedAt: state.clock.seconds, hitsAt: state.clock.seconds + 0.4 });

  it('zeigt jeden Schuss bei der Einheit, die ihn abgibt', () => {
    state.units.push({ ...unit(1, 'azurierArcher', at.x) }, { ...unit(2, 'azurierArcher', at.x + 0.1) }, { ...unit(3, 'azurierSkyDrake', 14.5) });
    state.strikes.push(strike(101, 1), strike(102, 2));
    const book = new StrikeBook();
    book.update(state, 1);
    expect([book.since(1), book.since(2), book.since(3)]).toEqual([0, 0, null]);
    expect(book.launchOf(101).unitId).toBe('azurierArcher');
    // Der Flugdrache wird in der Luft getroffen.
    expect(book.launchOf(101).to).toBeGreaterThan(book.launchOf(101).from + 20);
  });

  it('bleibt ohne passende Einheit bei der Rolle', () => {
    expect(new StrikeBook().launchOf(999).unitId).toBeNull();
    expect(styleOf({ role: 'citizen', nation: 'khitari' }, null, 4).missile).toBe('arrow');
    expect(styleOf({ role: 'citizen', nation: 'khitari' }, null, 1).missile).toBeNull();
  });
});

describe('Stadtgrenzen', () => {
  const { state } = new Simulation(3, 'azurier', { neighbors: ['sylvaris', 'khitari'] });
  const own = state.cities[0];
  if (!own) throw new Error('Stadt fehlt.');

  it('enthalten Außenposten und unterscheiden eigene von fremden', () => {
    own.outposts = [{ x: 3, y: 4, radius: 5 }];
    const circles = borderCircles(state, own.center, own.id, own.id);
    const foreign = state.cities.filter(({ realmId }) => realmId !== own.realmId);
    expect(circles.filter(({ rank }) => rank === 1).map(({ radius }) => radius)).toEqual([own.territory, 5]);
    expect(circles.filter(({ rank }) => rank === -1)).toHaveLength(foreign.reduce((sum, { outposts }) => sum + 1 + outposts.length, 0));
  });

  it('bleiben bei sehr vielen Kreisen in der Grenze des Shaders', () => {
    own.outposts = Array.from({ length: 40 }, (_, i) => ({ x: i, y: 1, radius: 4 }));
    expect(borderCircles(state, { x: 2, y: 1 }, -1, own.id)).toHaveLength(MAX_CIRCLES);
  });
});
