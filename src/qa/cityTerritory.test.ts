import { describe, expect, it } from 'vitest';
import type { CitizenState } from '../core/contracts';
import { Fog } from '../core/contracts';
import { withRoom } from '../ui/roomContent';
import { flatMap, STEP, worldOn, type CityWorld } from './cityHelpers';

const residents = (world: CityWorld, count: number): void => {
  const { state: { citizens }, home } = world;
  citizens.length = 0;
  for (let id = 0; id < count; id += 1) citizens.push({ id: 1000 + id, cityId: home.id, inside: 1 } as CitizenState);
  world.city.tick(STEP);
};

describe('Stadtgebiet', () => {
  it('wächst mit den Einwohnern bis zur Obergrenze und schrumpft nie', () => {
    const world = worldOn(flatMap(64, 64));
    const radii = [6, 23, 24, 32, 48, 200, 3].map((count) => {
      residents(world, count);
      return world.home.territory;
    });
    expect(radii).toEqual([14, 14, 15, 16, 18, 18, 18]);
  });

  it('meldet Platz auf freier Wiese, auch ohne Gold', () => {
    const { city, home, realm } = worldOn(flatMap(64, 64));
    realm.finance.gold = 0;
    expect(city.hasRoom(home.id, 'temple')).toBe(true);
    expect(city.hasRoom(-1, 'temple')).toBe(false);
  });

  it('meldet keinen Platz, wenn ringsum nur Wasser oder Nebel ist', () => {
    const world = worldOn(flatMap(64, 64));
    world.state.fog.values.fill(Fog.Hidden);
    expect(world.city.hasRoom(world.home.id, 'smallHouse')).toBe(false);
    world.state.fog.values.fill(Fog.Explored);
    // Das Ergebnis gilt zehn Sekunden, danach sucht die Stadt neu.
    world.run(11);
    expect(world.city.hasRoom(world.home.id, 'smallHouse')).toBe(true);
  });
});

describe('Rat ohne Bauplatz', () => {
  it('ersetzt alle Baupläne durch einen einzigen Hinweis und behält den Rest', () => {
    const { home, realm, state } = worldOn(flatMap(64, 64));
    const view = { city: home, realm, state, citizens: [] } as unknown as Parameters<typeof withRoom>[0];
    const steps = [
      { text: 'Haus', urgent: false, lead: { to: 'build', type: 'smallHouse' } as const },
      { text: 'Tempel', urgent: false, lead: { to: 'build', type: 'temple' } as const },
      { text: 'Schule', urgent: false, lead: { to: 'school' } as const },
    ];
    expect(withRoom(view, steps, () => true)).toEqual(steps);
    const texts = withRoom(view, steps, () => false).map(({ text }) => text);
    expect(texts).toHaveLength(2);
    expect(texts[0]).toContain('kein Platz mehr');
    expect(texts[1]).toBe('Schule');
  });
});
