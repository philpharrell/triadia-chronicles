/** Die Stärken der Völker, ihre Warennamen und die großen Bilder. */
import { describe, expect, it } from 'vitest';
import { ARTWORKS } from '../assets/artRegistry';
import { SPROUT_GROWTH, TEND_GROWTH } from '../citizens/jobs/operate';
import { strikeRange, THROW_RANGE } from '../citizens/jobs/hunt';
import { NATION_IDS, type NationId } from '../core/contracts';
import { restorePrice } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { NATIONS } from '../data/nations';
import { RESTORE_SHARE, START_TECHS } from '../data/rules';
import { GROW_SECONDS } from '../economy/plantations';
import { Simulation } from '../sim/Simulation';
import { addWorking, createRealm, flatMap, worldOn } from './cityHelpers';
import { appoint, byProfession, capital, must, onlyWorking, placeFinished } from './economyHelpers';

const LIMIT = 60_000;

/** Gelernter Anteil der ersten Technologie nach einer Minute. */
function learned(nation: NationId): number {
  const world = worldOn(flatMap(60, 60));
  world.realm.nation = nation;
  world.realm.finance.gold = 10_000;
  addWorking(world, 'laboratory');
  world.realm.research.known = [...START_TECHS];
  world.run(0.1);
  world.tech.setResearchBudget(world.realm.id, 20);
  world.tech.research(world.realm.id, 'hunting');
  world.run(10);
  return world.realm.research.progress.hunting ?? 0;
}

/** Wachstum eines Beets in 20 Sekunden, ohne dass jemand pflegt. */
function ripened(nation: NationId): number {
  const sim = new Simulation(97, nation);
  const plantation = placeFinished(sim, 'plantation');
  onlyWorking(sim, []);
  plantation.beds.fill(0);
  plantation.beds[0] = 0.1;
  let grown = 0;
  for (let second = 0; second < 20; second += 1) {
    plantation.operatorPresent = true;
    const before = plantation.beds[0] ?? 0;
    sim.step(0.1);
    grown += (plantation.beds[0] ?? 0) - before;
  }
  return grown;
}

/** Schnellster Schritt eines Berufs, gemessen ohne Trampelpfade. */
function topSpeed(nation: NationId, profession: 'carrier' | 'scout'): number {
  const sim = new Simulation(97, nation);
  const citizen = must(byProfession(sim, 'carrier')[0], 'Träger');
  if (profession !== 'carrier') appoint(sim, citizen, profession);
  let fastest = 0;
  for (let i = 0; i < 900; i += 1) {
    sim.state.wear.values.fill(0);
    const { x, y } = citizen;
    sim.step(0.1);
    const step = Math.hypot(citizen.x - x, citizen.y - y);
    if (step < 1) fastest = Math.max(fastest, step);
  }
  return fastest;
}

describe('Stärken der Völker', () => {
  it('Azurier forschen 10 % schneller und restaurieren 20 % günstiger', () => {
    expect(learned('azurier') / learned('sylvaris')).toBeCloseTo(1.1, 2);
    const price = (nation: NationId): number => {
      const sim = new Simulation(97, nation);
      const house = placeFinished(sim, 'largeHouse');
      house.hp = house.maxHp / 2;
      return restorePrice(createRealm(1, nation), house);
    };
    const full = (BUILDINGS.largeHouse.cost.gold * RESTORE_SHARE) / 2;
    expect(price('sylvaris')).toBe(Math.ceil(full));
    expect(price('azurier')).toBe(Math.ceil(full * 0.8));
  }, LIMIT);

  it('Plantagen der Sylvaris wachsen 15 % schneller, ihre Jägerinnen werfen 15 % weiter', () => {
    expect(ripened('khitari')).toBeCloseTo(2 / GROW_SECONDS, 3);
    expect(ripened('sylvaris') / ripened('khitari')).toBeCloseTo(1.15, 2);
    expect(SPROUT_GROWTH + TEND_GROWTH).toBeLessThan(1);
    expect(strikeRange(0, NATIONS.sylvaris.bonus.ranged)).toBeCloseTo(THROW_RANGE * 1.15);
    expect(strikeRange(0, NATIONS.azurier.bonus.ranged)).toBe(THROW_RANGE);
  }, LIMIT);

  it('Träger der Khitari laufen 15 % schneller, andere Berufe nicht', () => {
    expect(topSpeed('khitari', 'carrier') / topSpeed('azurier', 'carrier')).toBeCloseTo(1.15, 1);
    expect(topSpeed('khitari', 'scout')).toBeCloseTo(topSpeed('azurier', 'scout'), 2);
  }, LIMIT);

  it('nennt für jedes Volk genau die Stärken, die auch wirken', () => {
    for (const id of NATION_IDS) {
      const { bonus, bonusText } = NATIONS[id];
      const effective = Object.values(bonus).filter((factor) => factor !== 1);
      expect(effective.length).toBeGreaterThan(0);
      for (const factor of effective) expect(bonusText).toContain(`${Math.round(Math.abs(factor - 1) * 100)}\u00a0%`);
    }
  });
});

describe('Honig der Khitari', () => {
  it('heißt überall gleich und wird wie jede Spezialware zu Nahrung', () => {
    expect(NATIONS.khitari.goods).toMatchObject({ special: 'Goldhonig', luxury: 'Honigmet' });
    expect(BUILDINGS.plantation.names.khitari).toBe('Wabenfarm');
    expect(BUILDINGS.luxuryFactory.names.khitari).toBe('Met-Brauerei');
    const sim = new Simulation(291, 'khitari');
    const city = capital(sim.state);
    onlyWorking(sim, []);
    city.storage.stock.food = 5;
    city.storage.stock.special = 4;
    expect(sim.economy.convertNow(city.cities[0]?.id ?? 0)).toEqual({ ok: true });
    expect(city.storage.stock).toMatchObject({ food: 13, special: 0 });
  }, LIMIT);
});

describe('Große Bilder', () => {
  const files = Object.keys(import.meta.glob('../../public/assets/art/*'));

  it('liegen unter ihrem festen Namen bereit, und jedes hat einen Ersatzverlauf', () => {
    for (const { file, fallback } of Object.values(ARTWORKS)) {
      expect(files).toContain(`../../public/assets/art/${file}`);
      expect(fallback.every((color) => /^#[0-9a-f]{6}$/.test(color))).toBe(true);
    }
  });
});
