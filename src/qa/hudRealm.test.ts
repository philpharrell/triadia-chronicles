/** Texte zu Kasse, Handel, Nachbarn und Truppen, geprüft gegen das, was die Simulation wirklich tut. */
import { beforeEach, describe, expect, it } from 'vitest';
import { nextSettlement } from '../city/forecast';
import { NATION_IDS, type BuildingId, type BuildingState, type RealmState, type SettlementState } from '../core/contracts';
import { BASE_PRICE, PRICE_RANGE } from '../data/trade';
import { unitsOf } from '../data/units';
import { Simulation } from '../sim/Simulation';
import { viewOfCity, type CityView } from '../ui/cityView';
import { describeEmbassy, describeNeighbours, describeWarQuestion, hasOpenOffer } from '../ui/diplomacyContent';
import { describeEnd } from '../ui/endContent';
import { describePartners, describePrice, describeRule, describeTradeGood, pricePresets, TRADE_GOODS } from '../ui/marketContent';
import { describeIdeas } from '../ui/ideas';
import { describeEvent } from '../ui/messages';
import { balanceOf, describeBudget, goldLasts, moneyRows } from '../ui/moneyContent';
import { describeGarrison, describeMuster, describeRecruits, musterNote } from '../ui/musterContent';
import { TickerLog } from '../ui/tickerLog';
import { must, placeFinished, unlock, unlockAll } from './economyHelpers';
import { addTown, addUnit, openIn, setRule, setStance } from './economyTowns';
import { PLAYER } from './helpers';

let sim: Simulation;
let city: SettlementState;
let realm: RealmState;
const view = (): CityView => viewOfCity(sim.state, city);

beforeEach(() => {
  sim = new Simulation(7, 'azurier');
  city = must(sim.state.cities[0], 'Stadt');
  realm = must(sim.state.realms[0], 'Reich');
});

/** Fertiges Gebäude, das niemanden braucht. */
function finished(type: BuildingId): BuildingState {
  realm.finance.gold += 1_000;
  const building = placeFinished(sim, type);
  building.status = 'active';
  return building;
}

/** Fertiges Gebäude, in dem jemand arbeitet. */
function staffed(type: BuildingId, profession: Parameters<typeof openIn>[3]): BuildingState {
  const { building } = openIn(sim, city, type, profession);
  building.status = 'active';
  return building;
}

describe('Kasse', () => {
  it('zeigt eine Rechnung, deren Posten das Ergebnis ergeben', () => {
    Object.assign(realm.finance, { gold: 100, taxIncome: 9, upkeep: 4, unitUpkeep: 2, researchSpending: 5, tradeIncome: 3 });
    const rows = moneyRows(view());
    const numbers = rows.filter(({ value }) => /^[+−-]?\d+$/.test(value)).map(({ value, isSum }) => ({ amount: Number(value.replace('−', '-')), isSum }));
    const sum = must(numbers.find(({ isSum }) => isSum), 'Ergebnis').amount;
    expect(numbers.filter(({ isSum }) => !isSum).reduce((total, { amount }) => total + amount, 0)).toBe(sum);
    expect(sum).toBe(1);
    expect(rows.map(({ label }) => label)).toContain('Übrig bleiben');
    expect(goldLasts(realm)).toBeNull();
  });

  it('sagt bei einem Minus, wie lange das Gold reicht', () => {
    Object.assign(realm.finance, { gold: 60, taxIncome: 4, upkeep: 10, unitUpkeep: 0, researchSpending: 0, tradeIncome: 0 });
    expect(balanceOf(realm)).toBe(-6);
    expect(nextSettlement(realm).minutesLeft).toBe(10);
    expect(goldLasts(realm)).toBe('noch etwa 10 min');
    expect(moneyRows(view()).map(({ label }) => label)).toEqual(expect.arrayContaining(['Es fehlen', 'Dein Gold reicht']));
  });

  it('schlägt ein Forschungsgold vor, bei dem wirklich etwas übrig bleibt', () => {
    for (const income of [1, 2, 7, 10.4, 31]) {
      Object.assign(realm.finance, { gold: 50, taxIncome: income, upkeep: 0, unitUpkeep: 0, tradeIncome: 0, researchBudget: 40, researchSpending: 40 });
      const { suggestion, text } = describeBudget(realm);
      if (income <= 1) { expect(suggestion).toBeNull(); continue; }
      const amount = must(suggestion, `Vorschlag bei ${income}`);
      expect(income - amount).toBeGreaterThan(0);
      expect(text).toContain(`höchstens ${amount}`);
      Object.assign(realm.finance, { researchBudget: amount, researchSpending: amount });
      expect(balanceOf(realm)).toBeGreaterThan(0);
    }
  });
});

describe('Marktplatz', () => {
  it('bietet nur Preise an, die sich einstellen lassen, und ordnet sie ein', () => {
    for (const good of TRADE_GOODS) {
      const presets = pricePresets(good);
      for (const { price } of presets) {
        expect(price).toBeGreaterThanOrEqual(PRICE_RANGE.min);
        expect(price).toBeLessThanOrEqual(PRICE_RANGE.max);
        expect(describePrice(good, price) === 'Das ist der übliche Preis.').toBe(price === BASE_PRICE[good]);
      }
      expect(new Set(presets.map(({ price }) => price)).size, good).toBe(3);
    }
  });

  it('nennt den Grund, solange nichts gehandelt wird, und dann das nächste Geschäft', () => {
    expect(describeTradeGood(view(), 'wood').tone).toBe('off');
    setRule(city, 'wood', { sell: true, minStock: 5 });
    expect(describeRule(view(), 'wood').selling).toContain('noch nicht offen');
    staffed('market', 'trader');
    expect(describeRule(view(), 'wood').selling).toContain('Niemand kann gerade');
    const other = addTown(sim, 'khitari');
    openIn(sim, other, 'market', 'trader');
    Object.assign(city.storage.stock, { wood: 20 });
    Object.assign(other.storage.stock, { wood: 0 });
    expect(describeTradeGood(view(), 'wood').tone).toBe('waiting');
    setRule(other, 'wood', { buy: true, maxStock: 20, price: BASE_PRICE.wood + 2 });
    expect(describeRule(view(), 'wood')).toMatchObject({ sellWaits: false, selling: expect.stringContaining('Als Nächstes') });
    expect(describeTradeGood(view(), 'wood')).toMatchObject({ tone: 'running', state: 'Verkauf' });
    setStance(sim, PLAYER, other.realmId, 'war');
    expect(describeRule(view(), 'wood').sellWaits).toBe(true);
    expect(describePartners(view()).map(({ value }) => value)).toContain('Krieg, kein Handel');
  });
});

describe('Handelsmeldungen', () => {
  it('stehen gesammelt in der Chronik und blenden nichts ein', () => {
    const log = new TickerLog();
    for (const amount of [5, 4, 5]) {
      const event = { kind: 'tradeDone', good: 'wood', amount, gold: amount * 3, at: { x: 1, y: 1 } } as const;
      log.push(describeEvent(event, realm, sim.state.realms), event.at, amount);
    }
    expect(log.visible).toEqual([]);
    expect(log.history).toHaveLength(1);
    expect(log.history[0]?.detail).toContain('4 Holz für 12 Gold');
  });
});

describe('Meldungen bei Angriff und Niederlage', () => {
  it('nennen Angreifer statt Verfall und reden die eigene Niederlage nicht als fremde', () => {
    const collapsed = { kind: 'buildingCollapsed', building: 'tavern', at: { x: 1, y: 1 } } as const;
    expect(describeEvent(collapsed, realm).detail).toContain('Verfall');
    expect(describeEvent(collapsed, realm, sim.state.realms, true).detail).toContain('Angreifer');
    const own = describeEvent({ kind: 'realmDefeated', realmId: realm.id, at: null }, realm, sim.state.realms);
    expect(own).toMatchObject({ text: 'Dein Volk hat keine Stadt mehr', tone: 'warn' });
  });
});

describe('Nachbarvölker', () => {
  /** Besetzte Botschaften auf beiden Seiten. Erst nach allen Bauten, denn jeder Bau prüft die Posten neu. */
  function openEmbassies(): void {
    for (const town of sim.state.cities) openIn(sim, town, 'embassy', 'diplomat');
    for (const building of sim.state.cities.flatMap(({ buildings }) => buildings)) building.status = 'active';
  }

  it('warnt vor einem Krieg, den man ohne Botschaft nicht beenden kann', () => {
    const { realmId } = addTown(sim, 'sylvaris');
    const warning = (): string => describeWarQuestion(sim.state, realmId).consequences.join(' ');
    expect(describeEmbassy(view()).ready).toBe(false);
    expect(warning()).toContain('nicht beenden');
    expect(sim.diplomacy.propose(PLAYER, realmId, 'peace')).toEqual({ ok: false, reason: 'noEmbassy' });
    openEmbassies();
    expect(describeEmbassy(view()).ready).toBe(true);
    expect(warning()).not.toContain('nicht beenden');
    expect(sim.diplomacy.propose(PLAYER, realmId, 'peace').ok).toBe(true);
  });

  it('warnt vor einem Krieg gegen ein Dorf mit mehr Kämpfern', () => {
    const { realmId } = addTown(sim, 'sylvaris');
    const warning = (): string => describeWarQuestion(sim.state, realmId).consequences.join(' ');
    expect(warning()).toContain('Du hast keine Truppen');
    const own = addUnit(sim, PLAYER, 'azurier', { x: 5, y: 5 });
    expect(warning()).not.toContain('bewachen etwa');
    addUnit(sim, realmId, 'sylvaris', { x: 8, y: 8 });
    expect(warning()).toContain('bewachen etwa 1 Kämpfer, du hast 1');
    expect(own.realmId).toBe(PLAYER);
  });

  it('zeigt Verhältnis, Angebote und den nächsten möglichen Schritt', () => {
    const { realmId } = addTown(sim, 'khitari');
    openEmbassies();
    const model = () => must(describeNeighbours(sim.state).find((entry) => entry.realmId === realmId), 'Nachbar');
    expect(model()).toMatchObject({ stance: 'truce', proposal: 'peace', offer: null, pending: '' });
    sim.diplomacy.propose(realmId, PLAYER, 'peace');
    expect(hasOpenOffer(sim.state)).toBe(true);
    sim.diplomacy.answer(must(model().offer, 'Angebot').id, true);
    expect(model()).toMatchObject({ stance: 'peace', proposal: null, offer: null });
    sim.diplomacy.propose(PLAYER, realmId, 'war');
    expect(model()).toMatchObject({ stance: 'war', proposal: 'truce' });
    sim.diplomacy.propose(PLAYER, realmId, 'truce');
    expect(model().pending).toContain('einen Waffenstillstand');
  });
});

describe('Truppen', () => {
  it('sperrt genau die Einheiten, die sich nicht ausbilden lassen', () => {
    for (const nation of NATION_IDS) {
      sim = new Simulation(7, nation);
      city = must(sim.state.cities[0], 'Stadt');
      realm = must(sim.state.realms[0], 'Reich');
      const barracks = finished('barracks');
      const check = (): void => {
        for (const { id, locked, short, lockText } of describeRecruits(view(), 'barracks')) {
          const possible = locked === null && !short.gold && !short.weapons;
          expect(lockText !== '', id).toBe(locked !== null);
          expect(sim.military.recruit(barracks.id, id).ok, id).toBe(possible);
        }
      };
      Object.assign(realm.finance, { gold: 0 });
      check();
      Object.assign(realm.finance, { gold: 5_000 });
      check();
      unlockAll(sim);
      city.storage.stock.weapons = 20;
      check();
      expect(describeMuster(barracks).length).toBeGreaterThanOrEqual(unitsOf(nation, 'barracks').length);
    }
  });

  it('erklärt, worauf eine Ausbildung wartet', () => {
    const barracks = finished('barracks');
    const [unit] = unitsOf('azurier', 'barracks');
    const unitId = must(unit, 'Einheit').id;
    barracks.muster.push(
      { id: 1, unitId, recruitId: 5, arrived: true, progress: 0.4 },
      { id: 2, unitId, recruitId: 6, arrived: false, progress: 0 },
      { id: 3, unitId, recruitId: null, arrived: false, progress: 0 },
    );
    const [first, second, third] = describeMuster(barracks);
    expect(first).toMatchObject({ isTraining: true, progress: 0.4 });
    expect(second?.state).toBe('ein Träger ist auf dem Weg hierher');
    expect(third?.state).toBe('wartet auf einen freien Träger');
    const tower = finished('mageTower');
    tower.status = 'waiting';
    expect(musterNote(view(), tower)).toMatchObject({ isWarning: true, text: expect.stringContaining('jemand arbeiten') });
  });

  it('zählt die Besatzung eines Außenpostens', () => {
    const post = placeFinished(sim, 'smallOutpost');
    expect(describeGarrison(sim.state, post).units).toEqual([]);
    addUnit(sim, PLAYER, 'azurier', post.door).inside = post.id;
    const { title, units } = describeGarrison(sim.state, post);
    expect(units).toHaveLength(1);
    expect(title).toMatch(/^1 von \d+ Plätzen besetzt$/);
  });
});

describe('Rat zu Markt und Truppen', () => {
  const texts = (): string => describeIdeas(view()).map(({ text }) => text).join(' ');

  it('führt vom Marktplatz über Waffen bis zur ersten Einheit', () => {
    realm.finance.gold = 5_000;
    unlock(sim, 'trade');
    expect(texts()).toContain('Baue einen Marktplatz');
    staffed('market', 'trader');
    expect(texts()).toContain('Noch wird nichts gehandelt');
    setRule(city, 'wood', { sell: true });
    expect(texts()).not.toContain('Noch wird nichts gehandelt');
    const barracks = finished('barracks');
    expect(texts()).not.toContain('erste Einheit');
    city.storage.stock.weapons = 5;
    expect(texts()).toContain('erste Einheit');
    sim.military.recruit(barracks.id, must(unitsOf('azurier', 'barracks')[0], 'Einheit').id);
    expect(texts()).not.toContain('erste Einheit');
  });
});

describe('Ende', () => {
  it('unterscheidet Sieg und Niederlage', () => {
    const won = describeEnd(sim.state, true);
    const lost = describeEnd(sim.state, false);
    expect(won.title).not.toBe(lost.title);
    expect(won.text).toContain('Azuriern');
  });
});
