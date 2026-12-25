import { describe, expect, it } from 'vitest';
import { tileToWorld, worldToTile } from '../core/iso';
import { tileIndex, torusDistance, wrap, wrapDelta } from '../core/torus';

const SIZE = { width: 72, height: 48 };

describe('Torus', () => {
  it('wickelt jeden Wert in den gültigen Bereich', () => {
    expect(wrap(-0.5, 72)).toBeCloseTo(71.5);
    expect(wrap(72, 72)).toBe(0);
    expect(wrap(-144, 72)).toBe(0);
    for (const value of [-1e-18, -1e-9, 71.9999999, -500.25, 1e6]) {
      const wrapped = wrap(value, 72);
      expect(wrapped).toBeGreaterThanOrEqual(0);
      expect(wrapped).toBeLessThan(72);
    }
  });

  it('findet über jede Naht den kürzesten Weg', () => {
    expect(wrapDelta(71, 1, 72)).toBeCloseTo(2);
    expect(wrapDelta(1, 71, 72)).toBeCloseTo(-2);
    for (let a = 0; a < 72; a += 5.5) {
      for (let b = 0; b < 72; b += 7.25) {
        const delta = wrapDelta(a, b, 72);
        expect(Math.abs(delta)).toBeLessThanOrEqual(36);
        expect(Math.abs(wrapDelta(wrap(a + delta, 72), b, 72))).toBeLessThan(1e-9);
      }
    }
  });

  it('misst über die Ecke hinweg und in beide Richtungen gleich', () => {
    const a = { x: 0.5, y: 0.5 };
    const b = { x: 71.5, y: 47.5 };
    expect(torusDistance(SIZE, a, b)).toBeCloseTo(Math.SQRT2);
    expect(torusDistance(SIZE, b, a)).toBeCloseTo(torusDistance(SIZE, a, b));
  });

  it('ordnet Punkte jenseits des Randes der gegenüberliegenden Kachel zu', () => {
    expect(tileIndex(SIZE, -0.2, 0)).toBe(71);
    expect(tileIndex(SIZE, 72.4, 48.1)).toBe(0);
    expect(tileIndex(SIZE, 3.9, -0.1)).toBe(47 * 72 + 3);
  });
});

describe('Isometrische Projektion', () => {
  it('ist umkehrbar', () => {
    for (const [x, y] of [[0, 0], [12.25, 7.5], [-3, 80], [71.9, 0.1]] as const) {
      const world = tileToWorld(x, y);
      const tile = worldToTile(world.x, world.y);
      expect(tile.x).toBeCloseTo(x);
      expect(tile.y).toBeCloseTo(y);
    }
  });
});
