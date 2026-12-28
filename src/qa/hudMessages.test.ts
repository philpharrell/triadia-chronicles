import { describe, expect, it } from 'vitest';
import { NATION_IDS, type NationId, type RealmState, type SimEvent, type TechId, type Wish } from '../core/contracts';
import { describeEvent, REFUSALS } from '../ui/messages';
import { HISTORY_SIZE, LIFETIME, MERGE_SECONDS, QUIET_SECONDS, STATE_QUIET_SECONDS, TickerLog, VISIBLE_SIZE } from '../ui/tickerLog';

const at = { x: 4, y: 5 };
const realmOf = (nation: NationId, known: TechId[] = []): RealmState => ({
  id: 1, nation, controller: 'player', defeated: false,
  finance: { gold: 0, taxIncome: 0, tradeIncome: 0, tradeRunning: 0, upkeep: 0, unitUpkeep: 0, researchBudget: 0, researchSpending: 0, cycle: 0 },
  research: { known, queue: [], progress: {}, rate: 0, halt: 'noBudget' },
});
const EVENTS: readonly SimEvent[] = [
  { kind: 'buildingFinished', building: 'plantation', at },
  { kind: 'buildingDemolished', building: 'school', at },
  { kind: 'operatorMissing', building: 'watchtower', at },
  { kind: 'operationStarted', building: 'plantation', at },
  { kind: 'materialsMissing', good: 'wood', at },
  { kind: 'storageFull', good: 'special', at },
  { kind: 'trainingFinished', profession: 'hunter', name: 'Jorin', at },
  { kind: 'citizenBorn', name: 'Jorin', at },
  { kind: 'builderMissing', at },
  { kind: 'animalsEating', at },
  { kind: 'foodScarce', at },
  { kind: 'foodGone', at },
  { kind: 'goldGone', at },
  { kind: 'wish', wish: 'tavern', at },
  { kind: 'motivationLow', at },
  { kind: 'crimeRising', at },
  { kind: 'theft', loot: 'gold', amount: 4, at },
  { kind: 'criminalCaught', at },
  { kind: 'buildingDecaying', building: 'tavern', at },
  { kind: 'buildingCollapsed', building: 'tavern', at },
  { kind: 'vandalism', building: 'tavern', at },
  { kind: 'researchFinished', tech: 'storage', at: null },
  { kind: 'noResearchBudget', at: null },
  { kind: 'noResearchTarget', at: null },
  { kind: 'cityFounded', name: 'Neu-Funkental', at },
  { kind: 'unitTrained', unitId: 'azurierArcher', at },
  { kind: 'unitLost', unitId: 'azurierArcher', at },
  { kind: 'unitPromoted', unitId: 'azurierArcher', star: 'bronze', at },
  { kind: 'underAttack', city: 'Funkental', at },
  { kind: 'stanceChanged', realmId: 2, stance: 'war', at: null },
  { kind: 'stanceChanged', realmId: 2, stance: 'peace', at: null },
  { kind: 'offerReceived', realmId: 2, stance: 'truce', at: null },
  { kind: 'offerDeclined', realmId: 2, stance: 'truce', at: null },
  { kind: 'cityLost', name: 'Funkental', own: true, at },
  { kind: 'cityLost', name: 'Blattheim', own: false, at },
  { kind: 'realmDefeated', realmId: 2, at: null },
  { kind: 'tradeDone', good: 'wood', amount: 5, gold: 15, at },
];

describe('Meldungstexte', () => {
  it('enthält die vorgegebenen Meldungen wörtlich', () => {
    const texts = EVENTS.map((event) => describeEvent(event, realmOf('azurier')).text);
    for (const wanted of [
      'Dem Gebäude fehlt ein Betreiber', 'Ein Gebäude hat seinen Betrieb aufgenommen', 'Tiere fressen deine Plantagen auf!',
      'Deine Lager sind voll', 'In einer Stadt wird die Nahrung knapp', 'Hungersnot',
      'Du investierst nichts in Forschung', 'Deine Bevölkerung wünscht sich ein Wirtshaus',
    ]) expect(texts).toContain(wanted);
    expect(new Set(texts).size).toBe(EVENTS.length);
  });

  it('nennt Gebäude und Waren in den Worten jedes Volkes', () => {
    const plantation: SimEvent = { kind: 'operationStarted', building: 'plantation', at };
    expect(new Set(NATION_IDS.map((nation) => describeEvent(plantation, realmOf(nation)).detail)).size).toBe(3);
    const full: SimEvent = { kind: 'storageFull', good: 'special', at };
    expect(new Set(NATION_IDS.map((nation) => describeEvent(full, realmOf(nation)).detail)).size).toBe(3);
  });

  it('führt Wünsche und Hinweise zur Forschung an die richtige Stelle', () => {
    const wishes: readonly Wish[] = ['tavern', 'newsstand', 'police', 'temple', 'theater', 'library', 'luxury'];
    for (const wish of wishes) {
      const { text, detail, leads } = describeEvent({ kind: 'wish', wish, at }, realmOf('sylvaris'));
      expect(text).toMatch(/^Deine Bevölkerung wünscht sich (ein|eine|einen|mehr) /);
      expect(detail).toContain('Erforsche');
      expect(leads).toEqual({ to: 'wish', wish });
    }
    expect(describeEvent({ kind: 'noResearchBudget', at: null }, realmOf('khitari')).leads).toEqual({ to: 'research' });
  });

  it('erklärt jede Ablehnung mit einem eigenen ganzen Satz', () => {
    const sentences = Object.values(REFUSALS);
    for (const sentence of sentences) expect(sentence).toMatch(/^[A-ZÄÖÜ].+\.$/);
    expect(new Set(sentences).size).toBe(sentences.length);
  });
});

describe('Ereignisticker', () => {
  const message = (text: string, tone: 'info' | 'warn' = 'info') => ({ text, detail: '', tone });

  it('fasst Wiederholungen zusammen und springt zum neuesten Ort', () => {
    const log = new TickerLog();
    log.push(message('A', 'warn'), { x: 1, y: 1 }, 0);
    log.push(message('B'), null, 5);
    const again = log.push(message('A', 'warn'), { x: 9, y: 9 }, 30);
    expect(again).toMatchObject({ count: 2, at: { x: 9, y: 9 } });
    expect(log.history.map(({ text }) => text)).toEqual(['A', 'B']);
    log.push(message('A', 'warn'), null, 30 + MERGE_SECONDS + 1);
    expect(log.history.map(({ count }) => count)).toEqual([1, 2, 1]);
  });

  it('blendet Meldungen aus, hält die unter dem Zeiger fest und merkt sich alles', () => {
    const log = new TickerLog();
    const info = log.push(message('Info'), null, 0);
    const warn = log.push(message('Warnung', 'warn'), null, 0);
    log.tick(LIFETIME.info + 0.1, null);
    expect(log.visible).toEqual([warn]);
    log.tick(LIFETIME.warn, warn.id);
    expect(log.visible).toEqual([warn]);
    log.dismiss(warn.id);
    expect(log.visible).toEqual([]);
    expect(log.history).toEqual([warn, info]);
  });

  it('drängt sich mit Dauerzuständen nicht auf, zeigt aber neue Orte sofort', () => {
    const log = new TickerLog();
    const place = { x: 3, y: 3 };
    const entry = log.push(message('Lager voll', 'warn'), place, 0);
    log.tick(LIFETIME.warn + 1, null);
    for (let clock = 45; clock < QUIET_SECONDS; clock += 45) log.push(message('Lager voll', 'warn'), { ...place }, clock);
    expect(log.visible).toEqual([]);
    expect(entry.count).toBe(3);
    log.push(message('Lager voll', 'warn'), { x: 8, y: 3 }, 100);
    expect(log.visible).toEqual([entry]);
    log.dismiss(entry.id);
    log.push(message('Lager voll', 'warn'), { x: 8, y: 3 }, 100 + QUIET_SECONDS);
    expect(log.visible).toEqual([entry]);
  });

  it('sammelt volle Lager aller Waren in einer Meldung', () => {
    const log = new TickerLog();
    const full = (good: 'wood' | 'stone' | 'food', clock: number, x = 1) =>
      log.push(describeEvent({ kind: 'storageFull', good, at }, realmOf('azurier', ['storage'])), { x, y: 1 }, clock);
    const entry = full('stone', 0);
    expect(entry.detail).toBe('Stein: Baue ein Lagerhaus.');
    full('wood', 1);
    full('food', 2);
    expect(log.history).toEqual([entry]);
    expect(entry).toMatchObject({ detail: 'Holz, Stein und Nahrung: Baue ein Lagerhaus.', count: 1 });
    // Wiederholungen verlängern nichts und holen sie nicht zurück, auch nicht von anderen Türen.
    log.tick(LIFETIME.warn - 1, null);
    for (const good of ['wood', 'stone', 'food'] as const) full(good, 46, 9);
    expect(entry.left).toBeCloseTo(1);
    log.tick(1, null);
    for (const good of ['wood', 'stone', 'food'] as const) full(good, 91, 4);
    expect(log.visible).toEqual([]);
    // Volle Lager melden sich erst nach langer Ruhe wieder.
    full('wood', 2 + QUIET_SECONDS);
    expect(log.visible).toEqual([]);
    full('wood', 2 + STATE_QUIET_SECONDS);
    expect(log.visible).toEqual([entry]);
    expect(log.history).toHaveLength(1);
  });

  it('zeigt volle Lager sofort wieder, wenn eine Ware dazukommt, und vergisst geleerte', () => {
    const log = new TickerLog();
    const full = (good: 'wood' | 'special', clock: number) =>
      log.push(describeEvent({ kind: 'storageFull', good, at }, realmOf('khitari', ['storage'])), at, clock);
    const entry = full('wood', 0);
    log.dismiss(entry.id);
    full('special', 20);
    expect(log.visible).toEqual([entry]);
    expect(entry.detail).toBe('Holz und Goldhonig: Baue eine Lagerwabe.');
    full('special', 80);
    full('special', 1 + MERGE_SECONDS);
    expect(entry.detail).toBe('Goldhonig: Baue eine Lagerwabe.');
  });

  it('meldet Änderungen nur, wenn sich etwas Sichtbares ändert', () => {
    const log = new TickerLog();
    log.push(message('Info'), null, 0);
    const before = log.revision;
    log.tick(1, null);
    expect(log.revision).toBe(before);
    log.tick(LIFETIME.info, null);
    expect(log.revision).toBe(before + 1);
    log.tick(1, null);
    expect(log.revision).toBe(before + 1);
  });

  it('begrenzt sichtbare Meldungen und Chronik', () => {
    const log = new TickerLog();
    for (let i = 0; i < HISTORY_SIZE + 5; i += 1) log.push(message(`Nr. ${i}`), null, i);
    expect(log.visible).toHaveLength(VISIBLE_SIZE);
    expect(log.history).toHaveLength(HISTORY_SIZE);
    expect(log.history[0]?.text).toBe(`Nr. ${HISTORY_SIZE + 4}`);
  });
});
