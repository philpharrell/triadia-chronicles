import { describe, expect, it } from 'vitest';
import { Fog, Terrain } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { createFog } from '../world/FogOfWar';
import { createPathWear } from '../world/PathWearSystem';
import { indexOf, mapFor } from './helpers';

const map = mapFor(11);

describe('Nebel des Krieges', () => {
  it('beginnt verborgen und deckt einen Kreis auf, auch über die Kartenecke', () => {
    const fog = createFog(map);
    expect(fog.values.every((v) => v === Fog.Hidden)).toBe(true);
    const source = { x: 0.5, y: 0.5, radius: 5 };
    fog.update([source]);
    for (let y = 0; y < map.height; y += 1) {
      for (let x = 0; x < map.width; x += 1) {
        const distance = torusDistance(map, source, { x: x + 0.5, y: y + 0.5 });
        const value = fog.values[indexOf(map, x, y)];
        if (distance < source.radius - 1) expect(value).toBe(Fog.Visible);
        if (distance > source.radius + 1) expect(value).toBe(Fog.Hidden);
      }
    }
  });

  it('merkt sich Erkundetes und zählt nur echte Änderungen', () => {
    const fog = createFog(map);
    fog.update([{ x: 20, y: 20, radius: 4 }]);
    const { revision } = fog;
    fog.update([{ x: 20, y: 20, radius: 4 }]);
    expect(fog.revision).toBe(revision);
    fog.update([{ x: 50, y: 50, radius: 4 }]);
    expect(fog.revision).toBeGreaterThan(revision);
    expect(fog.values[indexOf(map, 20, 20)]).toBe(Fog.Explored);
    expect(fog.values[indexOf(map, 50, 50)]).toBe(Fog.Visible);
  });

  it('erkundet weiter, wenn die Anzeige ausgeschaltet ist', () => {
    const fog = createFog(map);
    fog.enabled = false;
    fog.update([{ x: 8, y: 8, radius: 3 }]);
    expect(fog.values[indexOf(map, 8, 8)]).toBe(Fog.Visible);
    expect(fog.values[indexOf(map, 40, 40)]).toBe(Fog.Hidden);
  });
});

describe('Trampelpfade', () => {
  const land = map.terrain.findIndex((code) => code !== Terrain.Water);
  const x = (land % map.width) + 0.5;
  const y = Math.floor(land / map.width) + 0.5;

  it('werden durch Schritte fester und schneller, aber nie über die Grenze', () => {
    const wear = createPathWear(map);
    expect(wear.speedFactor(x, y)).toBe(1);
    let previous = 0;
    for (let i = 0; i < 200; i += 1) {
      wear.stamp(x, y, 0.1);
      const value = wear.values[land] ?? -1;
      expect(value).toBeGreaterThanOrEqual(previous);
      expect(value).toBeLessThanOrEqual(1);
      previous = value;
    }
    expect(wear.speedFactor(x, y)).toBeGreaterThan(1.3);
    expect(wear.speedFactor(x, y)).toBeLessThanOrEqual(1.5);
    expect(wear.speedFactor(x - map.width, y + map.height)).toBeCloseTo(wear.speedFactor(x, y));
    expect(wear.values.filter((value) => value > 0)).toHaveLength(1);
  });

  it('melden sichtbare Änderungen genau einmal', () => {
    const wear = createPathWear(map);
    for (let i = 0; i < 40; i += 1) wear.stamp(x, y, 0.1);
    expect(wear.takeDirty()).toEqual([land]);
    expect(wear.takeDirty()).toEqual([]);
  });

  it('wachsen ohne Schritte wieder zu', () => {
    const wear = createPathWear(map);
    for (let i = 0; i < 40; i += 1) wear.stamp(x, y, 0.1);
    const full = wear.values[land] ?? 0;
    for (let i = 0; i < 600; i += 1) wear.tick(0.1);
    const later = wear.values[land] ?? 0;
    expect(later).toBeLessThan(full);
    for (let i = 0; i < 3600; i += 1) wear.tick(1);
    expect(wear.values[land]).toBe(0);
    expect(wear.speedFactor(x, y)).toBe(1);
  });
});
