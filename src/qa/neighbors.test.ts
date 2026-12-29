/** Verhalten der Nachbarn im Alltag und im Krieg. */
import { describe, expect, it } from 'vitest';
import type { DiplomaticStance, NationId, SettlementState, UnitState } from '../core/contracts';
import { NATION_IDS } from '../core/contracts';
import { stanceBetween } from '../core/realm';
import { torusDistance } from '../core/torus';
import { unitDef } from '../data/units';
import { GROWTH } from '../ai/guard';
import { GOLD_LIMIT } from '../ai/household';
import { neighborRules } from '../ai/merchant';
import { FIRST_RAID_SECONDS, RAID_SIZE } from '../ai/raids';
import { attitudeOf } from '../diplomacy/attitude';
import { brokenRule, erect, idsOf, must, neighborVillage, realmAt, troop, village, waitFor, warWorld } from './militaryHelpers';
import type { WarWorld } from './militaryHelpers';

interface Scene extends WarWorld { home: SettlementState; other: SettlementState; theirs(): UnitState[] }

/** Kleine Stadt des Spielers mit Außenposten, Kaserne und Botschaft neben einem Nachbardorf. */
function scene(stance: DiplomaticStance, nation: NationId = 'sylvaris', seed = 1): Scene {
  const world = warWorld({
    stance, seed, ai: true, nations: [nation === 'azurier' ? 'khitari' : 'azurier', nation],
    setup: (context) => {
      const city = village(context, realmAt(context.state, 0), 14, 14);
      erect(context, city, 'smallOutpost', 22, 16);
      erect(context, city, 'barracks', 18, 8);
      erect(context, city, 'embassy', 8, 8);
      neighborVillage(context, realmAt(context.state, 1), 44, 44);
    },
  });
  const [home, other] = world.state.cities;
  const { id } = realmAt(world.state, 1);
  return {
    ...world, home: must(home, 'Heimat'), other: must(other, 'Dorf'),
    theirs: () => world.state.units.filter(({ realmId }) => realmId === id),
  };
}
const isRaiding = ({ order }: UnitState): boolean => order?.kind === 'attack';

describe('Dorf des Nachbarn', () => {
  it('startet mit zwei Schützen im Außenposten und zwei bis drei Wachen', () => {
    for (const nation of NATION_IDS) {
      const troops = scene('peace', nation).theirs();
      const crew = troops.filter(({ inside }) => inside !== null);
      expect(crew.map(({ unitId }) => unitDef(unitId).role)).toEqual(['ranged', 'ranged']);
      expect([2, 3]).toContain(troops.length - crew.length);
    }
  });

  it('bietet Frieden an, wird aber nach zwei unbeantworteten Angeboten seltener', () => {
    const world = scene('truce');
    const player = realmAt(world.state, 0).id;
    const embassy = must(world.home.buildings.find(({ type }) => type === 'embassy'), 'Botschaft');
    const offers: number[] = [];
    for (let i = 0; i < 2400 && offers.length < 4; i += 1) {
      embassy.status = 'active';
      world.run(1);
      const open = world.state.offers.find(({ to }) => to === player);
      if (open && !offers.includes(open.expiresAt)) offers.push(open.expiresAt);
    }
    const [first = 0, second = 0, third = 0] = offers;
    expect(second - first).toBeLessThan(300);
    expect(third - second).toBeGreaterThan(1100);
  });

  it('bleibt satt und hortet kein Gold', () => {
    const world = scene('peace');
    const { finance } = realmAt(world.state, 1);
    Object.assign(world.other.storage.stock, { food: 0, wood: 0, stone: 0 });
    world.run(240);
    for (const good of ['food', 'wood', 'stone'] as const) expect(world.other.storage.stock[good], good).toBeGreaterThan(5);
    finance.gold = 1500;
    world.run(120);
    expect(finance.gold).toBeLessThanOrEqual(GOLD_LIMIT + 10);
    // Ohne Wirtschaft gibt es hier keine Steuern, der Sold läuft aber weiter.
    expect(finance.gold).toBeGreaterThan(GOLD_LIMIT - 60);
  });

  it('verbraucht gesuchte Waren, damit der Handel weitergeht', () => {
    const world = scene('peace');
    const { stock } = world.other.storage;
    stock.stone = 40;
    world.run(120);
    expect(stock.stone).toBeLessThan(30);
  });

  it('handelt im Frieden zu besseren Preisen', () => {
    for (const nation of NATION_IDS) {
      const [war, peace] = [neighborRules(nation, 'war'), neighborRules(nation, 'peace')];
      for (const good of ['wood', 'stone', 'food', 'luxury'] as const) {
        if (war[good].buy) expect(peace[good].price).toBeGreaterThan(war[good].price);
        else expect(peace[good].price).toBeLessThan(war[good].price);
      }
    }
  });

  it('repariert im Frieden, nicht im Krieg', () => {
    const shares = (['peace', 'war'] as const).map((stance) => {
      const world = scene(stance);
      const school = must(world.other.buildings.find(({ type }) => type === 'school'), 'Schule');
      school.hp = school.maxHp / 2;
      world.run(60);
      return school.hp / school.maxHp;
    });
    expect(shares[0]).toBeGreaterThan(0.95);
    expect(shares[1]).toBeLessThan(0.55);
  });

  it('ersetzt Gefallene nach einer Wartezeit durch die Kaserne', () => {
    const world = scene('peace');
    const count = world.theirs().length;
    const lost = must(world.theirs().find(({ inside }) => inside === null), 'Wache');
    world.state.units.splice(world.state.units.indexOf(lost), 1);
    const barracks = must(world.other.buildings.find(({ type }) => type === 'barracks'), 'Kaserne');
    world.run(60);
    expect(barracks.muster).toEqual([]);
    waitFor(world, 40, 'Auftrag', () => barracks.muster.length > 0);
    waitFor(world, 60, 'Ersatz', () => world.theirs().length === count);
  });
});

describe('Wache des Nachbarn', () => {
  it('wächst mit der Spielzeit bis zu einer festen Grenze', () => {
    const world = scene('peace');
    const start = world.theirs().length;
    const { finance } = realmAt(world.state, 1);
    // Hier gibt es keine Steuern, den Sold bezahlt deshalb der Test.
    const live = (seconds: number): void => { for (let i = 0; i < seconds / 60; i += 1) { finance.gold = 400; world.run(60); } };
    live(GROWTH.startSeconds - 60);
    expect(world.theirs()).toHaveLength(start);
    live(GROWTH.everySeconds * (GROWTH.most + 2));
    expect(world.theirs()).toHaveLength(start + GROWTH.most);
  });

  it('kämpft geschlossen und sammelt sich danach wieder am Rathaus', () => {
    const world = scene('war', 'azurier');
    const { map } = world.state;
    const { center } = world.other;
    const guards = world.theirs().filter(({ inside }) => inside === null);
    // Eine Wache steht weit draußen, der Angreifer kommt von der anderen Seite und ist außer Sicht.
    const far = must(guards[0], 'Wache');
    Object.assign(far, { x: center.x - 9, y: center.y });
    const [intruder] = troop(world, realmAt(world.state, 0), ['khitariClawWarrior'], center.x + 8, center.y);
    must(intruder, 'Angreifer').maxHp = must(intruder, 'Angreifer').hp = 5_000;
    waitFor(world, 4, 'Gegenwehr', () => guards.every(({ activity }) => activity !== 'idle'));
    world.state.units.splice(world.state.units.indexOf(must(intruder, 'Angreifer')), 1);
    world.run(25);
    for (const guard of guards) expect(torusDistance(map, guard, center)).toBeLessThan(7.5);
  });
});

describe('Diplomatie der Nachbarn', () => {
  it('antworten nach kurzer Bedenkzeit genau so, wie es das HUD ankündigt', () => {
    for (const [asked, expected] of [[10, 'war'], [200, 'truce']] as const) {
      const world = scene('war');
      const [me, them] = [realmAt(world.state, 0).id, realmAt(world.state, 1).id];
      world.run(asked);
      expect(attitudeOf(world.state, them, me, 'truce').willing).toBe(expected === 'truce');
      expect(world.diplomacy.propose(me, them, 'truce')).toEqual({ ok: true });
      world.run(3);
      expect(world.state.offers).toHaveLength(1);
      world.run(8);
      expect(world.state.offers).toEqual([]);
      expect(stanceBetween(world.state, me, them)).toBe(expected);
    }
  });

  it('bieten nach langem Waffenstillstand von selbst Frieden an und erklären nie Krieg', () => {
    const world = scene('truce');
    world.run(600);
    expect(world.events.filter(({ kind }) => kind === 'offerReceived')).toHaveLength(1);
    expect(world.events.some((event) => event.kind === 'stanceChanged')).toBe(false);
  });
});

describe('Überfälle', () => {
  it('kommen frühestens nach vier Minuten, zu zweit bis zu viert und nie aufs Rathaus', () => {
    for (const nation of NATION_IDS) {
      const world = scene('war', nation, 3);
      const hall = must(world.home.buildings[0], 'Rathaus');
      const start = waitFor(world, FIRST_RAID_SECONDS + 120, 'Überfall', () => world.theirs().some(isRaiding));
      expect(start, nation).toBeGreaterThanOrEqual(FIRST_RAID_SECONDS);
      const raiders = world.theirs().filter(isRaiding).length;
      expect(raiders).toBeGreaterThanOrEqual(RAID_SIZE.min);
      expect(raiders).toBeLessThanOrEqual(RAID_SIZE.max);
      let broken: string | null = null;
      world.run(400, () => { broken ??= brokenRule(world); return false; });
      expect(broken).toBeNull();
      expect(hall.hp).toBe(hall.maxHp);
    }
  });

  it('gibt es weder im Frieden noch im Waffenstillstand', () => {
    for (const stance of ['peace', 'truce'] as const) {
      const world = scene(stance);
      expect(world.run(420, () => world.theirs().some(isRaiding))).toBe(420);
    }
  });

  it('wehrt ein Neuling mit besetztem Außenposten und zwei Wachen ab', () => {
    for (const nation of NATION_IDS) {
      const world = scene('war', nation, 2);
      const me = realmAt(world.state, 0);
      const fort = must(world.home.buildings.find(({ type }) => type === 'smallOutpost'), 'Außenposten');
      const [archer, guard] = me.nation === 'azurier' ? ['azurierArcher', 'azurierSwordsman'] : ['khitariFireSpitter', 'khitariClawWarrior'];
      const troops = troop(world, me, [archer, archer, guard, guard].map((id) => must(id, 'Einheit')), 23, 20);
      world.military.command(idsOf(troops.slice(0, 2)), { kind: 'building', id: fort.id });
      const count = world.home.buildings.length;
      world.run(520);
      expect(world.home.buildings, nation).toHaveLength(count);
      expect(world.events.some(({ kind }) => kind === 'underAttack'), nation).toBe(true);
    }
  });

  it('kehren nach einem Waffenstillstand heim', () => {
    const world = scene('war');
    waitFor(world, 400, 'Überfall', () => world.theirs().some(isRaiding));
    const raiders = world.theirs().filter(isRaiding);
    world.run(8);
    must(world.state.relations[0], 'Verhältnis').stance = 'truce';
    world.run(60);
    for (const unit of raiders) expect(torusDistance(world.state.map, unit, world.other.center)).toBeLessThan(10);
  });
});
