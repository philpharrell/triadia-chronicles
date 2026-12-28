import { describe, expect, it } from 'vitest';
import { TAX_PER_CITIZEN } from '../city/finance';
import { WISH_GAP_SECONDS, WISH_GRACE_SECONDS } from '../city/wishes';
import type { BuildingId, BuildingState } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { CRIME_POPULATION, DECAY_MOTIVATION, START_TECHS } from '../data/rules';
import type { CityWorld } from './cityHelpers';
import { addCitizen, addWorking, finish, flatMap, placeSite, worldOn } from './cityHelpers';

function town(residents: number): CityWorld {
  const world = worldOn(flatMap(72, 72));
  for (let i = 0; i < residents; i += 1) addCitizen(world, 'carrier');
  world.realm.finance.gold = 100_000;
  return world;
}
const count = (world: CityWorld, kind: string): number => world.events.filter((e) => e.kind === kind).length;
const pointsOf = ({ home }: CityWorld, cause: string): number => home.morale.causes.find((c) => c.cause === cause)?.points ?? 0;
const find = ({ home }: CityWorld, type: BuildingId): BuildingState => {
  const building = home.buildings.find((b) => b.type === type);
  if (!building) throw new Error(`${type} fehlt.`);
  return building;
};

describe('Motivation', () => {
  it('beginnt ausgeglichen und nähert sich langsam der Summe der Ursachen', () => {
    const world = town(4);
    const { home } = world;
    world.run(60);
    expect(home.morale.motivation).toBeCloseTo(50);
    expect(home.morale.tempo).toBeCloseTo(1);
    addWorking(world, 'tavern');
    world.run(30);
    expect(home.morale.motivation).toBeCloseTo(53);
    world.run(300);
    const sum = home.morale.causes.reduce((total, { points }) => total + points, 0);
    expect(home.morale.motivation).toBeCloseTo(sum);
    expect(home.budget.taxIncome).toBe(Math.round(4 * TAX_PER_CITIZEN * (0.5 + sum / 100)));
    const sizes = home.morale.causes.map(({ points }) => Math.abs(points));
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(sizes).not.toContain(0);
    home.population.hunger = 'famine';
    world.run(1);
    expect(home.morale.tempo).toBeLessThan(0.6);
  });

  it('erreicht mit allen Vergnügungen fast das Maximum', () => {
    const world = town(4);
    for (const type of ['tavern', 'newsstand', 'temple', 'theater', 'library'] as const) addWorking(world, type);
    world.home.storage.stock.luxury = 5;
    world.run(900);
    expect(world.home.morale.motivation).toBeGreaterThanOrEqual(95);
  });

  it('fremde Genussmittel zählen deutlich mehr als das eigene, jedes weitere Volk etwas dazu', () => {
    const world = town(4);
    const { storage } = world.home;
    storage.stock.luxury = 5;
    world.run(1);
    const own = pointsOf(world, 'luxury');
    // Das eigene Volk steht nie in den Fremdwaren, zählt dort also auch nichts.
    storage.delicacies.khitari = 5;
    world.run(1);
    expect(pointsOf(world, 'delicacy')).toBe(0);
    storage.delicacies.azurier = 3;
    world.run(1);
    const one = pointsOf(world, 'delicacy');
    expect(one).toBeGreaterThanOrEqual(own * 1.5);
    storage.delicacies.sylvaris = 0.4;
    world.run(1);
    const two = pointsOf(world, 'delicacy');
    expect(two).toBeGreaterThan(one);
    expect(two - one).toBeLessThan(own);
    expect(pointsOf(world, 'luxury')).toBe(own);
  });

  it('eine Bank hebt die Steuern, eine zweite nicht', () => {
    const world = town(6);
    world.run(1);
    const before = world.home.budget.taxIncome;
    addWorking(world, 'bank');
    world.run(1);
    const withBank = world.home.budget.taxIncome;
    expect(withBank / before).toBeGreaterThan(1.25);
    addWorking(world, 'bank');
    world.run(1);
    expect(world.home.budget.taxIncome).toBe(withBank);
  });
});

describe('Wünsche', () => {
  it('kommen einzeln, der Reihe nach und tun erst nach der Schonfrist weh', () => {
    const world = town(40);
    const { morale } = world.home;
    world.run(1);
    expect(morale.wishes.map((w) => w.wish)).toEqual(['tavern']);
    world.run(WISH_GAP_SECONDS - 5);
    expect(morale.wishes).toHaveLength(1);
    world.run(10);
    expect(morale.wishes.map((w) => w.wish)).toEqual(['tavern', 'newsstand']);
    expect(pointsOf(world, 'wishes')).toBe(0);
    world.run(WISH_GRACE_SECONDS - WISH_GAP_SECONDS);
    expect(pointsOf(world, 'wishes')).toBeLessThan(0);
    addWorking(world, 'tavern');
    world.run(1);
    expect(morale.wishes.some((w) => w.wish === 'tavern')).toBe(false);
  });

  it('verlangen nichts, was noch nicht erforschbar ist', () => {
    const world = town(40);
    world.realm.research.known = [...START_TECHS];
    world.run(600);
    expect(world.home.morale.wishes).toEqual([]);
    world.realm.research.known.push('hunting', 'foraging', 'farming');
    world.run(1);
    expect(world.home.morale.wishes.map((w) => w.wish)).toEqual(['tavern']);
  });
});

describe('Kriminalität', () => {
  it('beginnt mit der Stadtgröße, bleibt begrenzt und sinkt mit einer Wache', () => {
    const small = town(CRIME_POPULATION - 1);
    small.run(600);
    expect(small.home.morale.crime).toBe(0);
    const world = town(25);
    world.run(1800);
    const { crime } = world.home.morale;
    expect(crime).toBeGreaterThan(15);
    expect(crime).toBeLessThan(75);
    expect(count(world, 'crimeRising')).toBeGreaterThan(0);
    addWorking(world, 'police');
    world.run(600);
    expect(world.home.morale.crime).toBeLessThan(crime - 15);
  });
});

describe('Verfall', () => {
  it('beginnt erst unter der Schwelle, lässt Gebäude einstürzen und verschont Rathaus und letzte Schule', () => {
    const world = town(6);
    const { home, city, state } = world;
    const house = find(world, 'smallHouse');
    home.population.hunger = 'famine';
    world.run(150);
    expect(home.morale.motivation).toBeGreaterThan(DECAY_MOTIVATION);
    expect(house.hp).toBe(house.maxHp);
    // Dauerhaft ganz unten, das stellt sich im Spiel nur mit vielen Problemen zugleich ein.
    for (let i = 0; i < 4000; i += 1) {
      home.morale.motivation = 0;
      world.run(1);
    }
    expect(home.buildings.map((b) => b.type)).toEqual(['townHall', 'school']);
    for (const b of home.buildings) expect(b.hp / b.maxHp).toBeCloseTo(0.2);
    expect(count(world, 'buildingCollapsed')).toBe(1);
    expect([...state.map.buildingAt]).not.toContain(house.id);
    expect(state.rubble.length).toBeGreaterThan(0);
    expect(city.damage(find(world, 'townHall'), 1e9, 'crime')).toBe(false);
    expect(count(world, 'motivationLow')).toBeLessThan(35);
  });

  it('restauriert gegen Gold, das am stärksten beschädigte Gebäude zuerst', () => {
    const world = town(6);
    const { city, home, realm } = world;
    const house = find(world, 'smallHouse');
    const school = find(world, 'school');
    expect(city.restore(house.id)).toEqual({ ok: false, reason: 'intact' });
    expect(city.restoreAll(home.id)).toEqual({ ok: false, reason: 'intact' });
    city.damage(house, house.maxHp * 0.5, 'crime');
    city.damage(school, school.maxHp * 0.7, 'crime');
    realm.research.known = [...START_TECHS];
    realm.finance.gold = 21;
    expect(city.restoreAll(home.id)).toEqual({ ok: true });
    expect([school.hp, house.hp, realm.finance.gold]).toEqual([school.maxHp, house.maxHp * 0.5, 0]);
    expect(city.restoreAll(home.id)).toEqual({ ok: false, reason: 'gold' });
    expect(city.restore(999_999)).toEqual({ ok: false, reason: 'notFound' });
    expect(city.damage(house, 1e6, 'crime')).toBe(true);
    expect(home.buildings).not.toContain(house);
    expect(city.damage(house, 1, 'crime')).toBe(false);
  });
});

describe('Auswege', () => {
  it.each([6, 12, 20, 35])('%i Bürger: halb zerfallen, ohne Gold, unmotiviert und kriminell erholt sich die Stadt', (residents) => {
    const world = town(residents);
    const { home, city, realm } = world;
    for (const type of ['tavern', 'police', 'laboratory', 'warehouse', 'temple', 'plantation'] as const) finish(world, placeSite(world, type));
    for (const b of home.buildings) city.damage(b, b.maxHp * 0.5, 'crime');
    home.morale.motivation = 0;
    home.morale.crime = 100;
    realm.finance.gold = 0;
    // Der Spieler schaltet nur ab, was gerade nichts bringt.
    for (const b of home.buildings) if (!['townHall', 'school', 'smallHouse'].includes(b.type)) city.setPaused(b.id, true);
    world.run(900);
    expect(realm.finance.gold).toBeGreaterThan(residents < 10 ? 30 : 100);
    if (residents >= 12) {
      const tavern = find(world, 'tavern');
      city.setPaused(tavern.id, false);
      tavern.operatorId = 1;
      tavern.operatorPresent = true;
    }
    for (let i = 0; i < 40; i += 1) {
      world.run(60);
      city.restoreAll(home.id);
    }
    expect(home.morale.motivation).toBeGreaterThan(DECAY_MOTIVATION);
    expect(home.buildings.every((b) => b.hp > b.maxHp * 0.9)).toBe(true);
    expect(BUILDINGS.townHall.population + realm.finance.gold).toBeGreaterThan(100);
  });

  it('auch ganz ohne Zutun fällt die Stadt nicht ins Bodenlose', () => {
    const world = town(20);
    const { home, realm } = world;
    realm.finance.gold = 0;
    home.morale.motivation = 0;
    home.morale.crime = 100;
    world.run(7200);
    expect(home.buildings.some((b) => b.type === 'school')).toBe(true);
    expect(realm.finance.taxIncome).toBeGreaterThan(realm.finance.upkeep);
    expect(realm.finance.gold).toBeGreaterThan(500);
  });
});
