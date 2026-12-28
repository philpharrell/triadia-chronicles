import { describe, expect, it } from 'vitest';
import type { SimContext, TechId } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { MAX_RESEARCH_BUDGET, START_TECHS } from '../data/rules';
import { TECHNOLOGIES } from '../data/technologies';
import { createTech, EXTRA_LAB_BONUS, LIBRARY_BONUS } from '../tech/createTech';
import type { CityWorld } from './cityHelpers';
import { addWorking, createRealm, flatMap, worldOn } from './cityHelpers';

const ALL = Object.values(TECHNOLOGIES);

function beginner(): CityWorld {
  const world = worldOn(flatMap(60, 60));
  world.realm.finance.gold = 10_000;
  addWorking(world, 'laboratory');
  world.realm.research.known = [...START_TECHS];
  world.realm.finance.gold = 1000;
  // Erst der nächste Schritt der Stadt stellt fest, dass das Labor arbeitet.
  world.run(0.1);
  return world;
}
const count = (world: CityWorld, kind: string): number => world.events.filter((e) => e.kind === kind).length;

function expectOrdered({ realm: { research } }: CityWorld): void {
  const seen = new Set(research.known);
  for (const id of research.queue) {
    expect(TECHNOLOGIES[id].requires.every((needed) => seen.has(needed))).toBe(true);
    expect(seen.has(id)).toBe(false);
    seen.add(id);
  }
}

describe('Forschung', () => {
  it('reiht Voraussetzungen mit ein, auch an der Spitze, und nimmt Abhängiges mit heraus', () => {
    const world = beginner();
    const { tech, realm: { id, research } } = world;
    expect(tech.research(id, 'brewing')).toEqual({ ok: true });
    expect(research.queue).toEqual(['hunting', 'foraging', 'farming', 'brewing']);
    tech.research(id, 'metallurgy');
    tech.research(id, 'foraging', true);
    expect(research.queue[0]).toBe('foraging');
    expectOrdered(world);
    tech.cancelResearch(id, 'farming');
    expect(research.queue).toEqual(['foraging', 'hunting']);
    expect(tech.cancelResearch(id, 'farming')).toEqual({ ok: false, reason: 'notFound' });
    expect(tech.research(id, 'woodcutting')).toEqual({ ok: false, reason: 'alreadyKnown' });
    expect(tech.research(12345, 'hunting')).toEqual({ ok: false, reason: 'notFound' });
  });

  it('bleibt bei zufälligen Befehlen immer in gültiger Reihenfolge', () => {
    const world = beginner();
    const { tech, realm: { id }, rng } = world;
    for (let i = 0; i < 2000; i += 1) {
      const target = ALL[Math.floor(rng() * ALL.length)]?.id ?? 'magic';
      if (rng() < 0.35) tech.cancelResearch(id, target);
      else tech.research(id, target, rng() < 0.5);
      expectOrdered(world);
    }
  });

  it('verbraucht 1 Gold je Punkt, laufend und nur bei echter Arbeit', () => {
    const world = beginner();
    const { tech, realm, home } = world;
    const { finance, research } = realm;
    tech.setResearchBudget(realm.id, 30);
    world.run(30);
    expect([finance.gold, research.halt, finance.researchSpending]).toEqual([1000, 'noTarget', 0]);
    tech.research(realm.id, 'hunting');
    expect([research.halt, finance.researchSpending, research.rate]).toEqual([null, 30, 30]);
    world.run(20);
    expect(finance.gold).toBeCloseTo(990);
    expect(research.progress.hunting).toBeCloseTo(10);
    // Punkte bleiben beim Umstellen und Abbrechen erhalten.
    tech.cancelResearch(realm.id, 'hunting');
    tech.research(realm.id, 'hunting');
    const lab = home.buildings.find((b) => b.type === 'laboratory');
    if (!lab) throw new Error('Kein Labor.');
    lab.operatorPresent = false;
    world.run(5);
    expect(research.halt).toBe('noScholar');
    world.city.setPaused(lab.id, true);
    world.run(1);
    expect(research.halt).toBe('noLaboratory');
    world.city.setPaused(lab.id, false);
    lab.operatorPresent = true;
    finance.gold = 0;
    world.run(1);
    expect(research.halt).toBe('noGold');
    expect(research.progress.hunting).toBeCloseTo(10);
    finance.gold = 500;
    world.run(82);
    expect(research.known).toContain('hunting');
    expect(count(world, 'researchFinished')).toBe(1);
    expect(research.progress.hunting).toBeUndefined();
  });

  it('gibt für die ganze Forschung genau ihre Kosten aus und endet mit complete', () => {
    const world = beginner();
    const { tech, realm: { id, finance, research } } = world;
    finance.gold = 1_000_000;
    for (const { id: target } of ALL) tech.research(id, target);
    tech.setResearchBudget(id, 5000);
    expect(finance.researchBudget).toBe(MAX_RESEARCH_BUDGET);
    const before = finance.gold;
    const cost = ALL.filter(({ id: t }) => !START_TECHS.includes(t)).reduce((sum, t) => sum + t.cost, 0);
    for (let i = 0; i < 100_000 && research.queue.length > 0; i += 1) tech.tick(0.1);
    expect(before - finance.gold).toBeCloseTo(cost, 3);
    expect(research.halt).toBe('complete');
    expect(new Set(research.known).size).toBe(ALL.length);
    expect([finance.researchSpending, research.rate]).toEqual([0, 0]);
  });

  it('belohnt weitere Labore und die Bibliothek', () => {
    const world = beginner();
    const { tech, realm } = world;
    const { known } = realm.research;
    realm.finance.gold = 100_000;
    realm.research.known = ALL.map(({ id }) => id).filter((id) => id !== 'masterMagic');
    addWorking(world, 'laboratory');
    addWorking(world, 'library');
    realm.research.known = known;
    tech.research(realm.id, 'hunting');
    tech.setResearchBudget(realm.id, 100);
    world.run(1);
    expect(realm.research.rate).toBeCloseTo(100 * (1 + EXTRA_LAB_BONUS + LIBRARY_BONUS));
    expect(realm.finance.researchSpending).toBe(100);
  });

  it('erinnert selten an fehlendes Budget oder Ziel', () => {
    const world = beginner();
    world.run(300);
    expect(count(world, 'noResearchTarget')).toBe(2);
    world.tech.research(world.realm.id, 'hunting');
    world.run(100);
    expect(count(world, 'noResearchBudget')).toBe(1);
  });

  it('trennt die Reiche und verrät keine fremden Ergebnisse', () => {
    const world = beginner();
    const rival = createRealm(500, 'khitari');
    world.state.realms.push(rival);
    const [lab] = world.home.buildings.filter((b) => b.type === 'laboratory');
    if (!lab) throw new Error('Kein Labor.');
    const morale = { motivation: 50, causes: [], crime: 0, wishes: [], tempo: 1 };
    world.state.cities.push({ ...world.home, id: 501, realmId: 500, buildings: [{ ...lab, id: 502 }], morale });
    const events: string[] = [];
    const context: SimContext = { state: world.state, rng: world.rng, nextId: () => 9000, emit: ({ kind }) => events.push(kind) };
    const tech = createTech(context);
    tech.research(500, 'hunting');
    tech.setResearchBudget(500, 60);
    for (let i = 0; i < 600; i += 1) tech.tick(0.1);
    expect(rival.research.known).toContain('hunting');
    expect(rival.finance.gold).toBeCloseTo(300 - TECHNOLOGIES.hunting.cost);
    expect(world.realm.finance.gold).toBe(1000);
    expect(world.realm.research.known).toEqual(START_TECHS);
    expect(events).not.toContain('researchFinished');
  });

  it('schaltet jedes Gebäude genau dort frei, wo der Katalog es verlangt', () => {
    for (const building of Object.values(BUILDINGS)) {
      const by: TechId[] = ALL.filter((t) => t.unlocks.buildings.includes(building.id)).map((t) => t.id);
      expect(by).toEqual(building.requiresTech === null ? [] : [building.requiresTech]);
    }
  });
});
