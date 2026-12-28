/** Krieg, Waffenstillstand und Frieden, und wie Nachbarn dazu stehen. */
import { describe, expect, it } from 'vitest';
import type { DiplomaticStance } from '../core/contracts';
import { stanceBetween } from '../core/realm';
import { OFFER_SECONDS } from '../data/rules';
import { attitudeOf, nextOffer, PEACE_AFTER_SECONDS, TRUCE_AFTER_SECONDS } from '../diplomacy/attitude';
import { erect, must, realmAt, troop, village, warWorld } from './militaryHelpers';
import type { WarWorld } from './militaryHelpers';

interface Court { world: WarWorld; me: number; them: number; stance(): DiplomaticStance }

/** Zwei Städte, wahlweise mit besetzter Botschaft. */
function court(start: DiplomaticStance, embassies: readonly boolean[] = [true, true]): Court {
  const world = warWorld({
    stance: start,
    setup: (context) => embassies.forEach((hasEmbassy, i) => {
      const at = 16 + i * 30;
      const city = village(context, realmAt(context.state, i), at, at);
      if (hasEmbassy) erect(context, city, 'embassy', at + 5, at);
    }),
  });
  const [me, them] = [realmAt(world.state, 0).id, realmAt(world.state, 1).id];
  return { world, me, them, stance: () => stanceBetween(world.state, me, them) };
}

describe('Diplomatie', () => {
  it('Krieg gilt sofort und braucht keine Botschaft', () => {
    const { world, me, them, stance } = court('peace', [false, false]);
    expect(world.diplomacy.propose(me, them, 'war')).toEqual({ ok: true });
    expect(stance()).toBe('war');
    expect(world.diplomacy.propose(me, them, 'war')).toEqual({ ok: false, reason: 'sameStance' });
    expect(world.events.filter(({ kind }) => kind === 'stanceChanged')).toHaveLength(1);
  });

  it('Frieden gibt es nur über Botschaft und Waffenstillstand', () => {
    const lonely = court('war', [false, true]);
    expect(lonely.world.diplomacy.propose(lonely.me, lonely.them, 'truce')).toEqual({ ok: false, reason: 'noEmbassy' });
    const { world, me, them } = court('war');
    expect(world.diplomacy.propose(me, them, 'peace')).toEqual({ ok: false, reason: 'atWar' });
    expect(world.diplomacy.propose(me, me, 'truce')).toEqual({ ok: false, reason: 'notFound' });
    expect(world.diplomacy.propose(me, 12_345, 'truce')).toEqual({ ok: false, reason: 'notFound' });
  });

  it('ein Angebot wartet auf Antwort und lässt sich ablehnen oder annehmen', () => {
    const { world, me, them, stance } = court('war');
    expect(world.diplomacy.propose(me, them, 'truce')).toEqual({ ok: true });
    expect(stance()).toBe('war');
    expect(world.diplomacy.propose(me, them, 'truce')).toEqual({ ok: false, reason: 'offerPending' });
    const { id } = must(world.state.offers[0], 'Angebot');
    expect(world.diplomacy.answer(id, false)).toEqual({ ok: true });
    expect(world.events.at(-1)).toMatchObject({ kind: 'offerDeclined', realmId: them, stance: 'truce' });
    expect(world.diplomacy.answer(id, true)).toEqual({ ok: false, reason: 'notFound' });
    world.diplomacy.propose(me, them, 'truce');
    world.diplomacy.answer(must(world.state.offers[0], 'Angebot').id, true);
    expect(stance()).toBe('truce');
    expect(world.state.offers).toEqual([]);
  });

  it('verfällt ein Angebot, erfährt es der Absender genau einmal', () => {
    const { world, me, them } = court('war');
    world.diplomacy.propose(me, them, 'truce');
    world.run(OFFER_SECONDS + 5);
    expect(world.state.offers).toEqual([]);
    expect(world.events.filter(({ kind }) => kind === 'offerDeclined')).toHaveLength(1);
  });

  it('bieten beide dasselbe an, sind sie sich sofort einig', () => {
    const { world, me, them, stance } = court('truce');
    world.diplomacy.propose(them, me, 'peace');
    expect(world.events.at(-1)).toMatchObject({ kind: 'offerReceived', realmId: them, stance: 'peace' });
    expect(world.diplomacy.propose(me, them, 'peace')).toEqual({ ok: true });
    expect(stance()).toBe('peace');
    expect(world.state.offers).toEqual([]);
  });

  it('eine Kriegserklärung löscht offene Angebote', () => {
    const { world, me, them } = court('truce');
    world.diplomacy.propose(them, me, 'peace');
    world.diplomacy.propose(me, them, 'war');
    expect(world.state.offers).toEqual([]);
  });

  it('ohne Diplomaten erreicht den Spieler kein Angebot', () => {
    const { world, me, them } = court('war', [false, true]);
    expect(world.diplomacy.propose(them, me, 'truce')).toEqual({ ok: false, reason: 'noEmbassy' });
    expect(world.events).toEqual([]);
  });

  it('mit besiegten Völkern verhandelt niemand, ihre Angebote verfallen', () => {
    const { world, me, them } = court('truce');
    world.diplomacy.propose(them, me, 'peace');
    realmAt(world.state, 1).defeated = true;
    world.diplomacy.tick(0.1);
    expect(world.state.offers).toEqual([]);
    expect(world.diplomacy.propose(me, them, 'peace')).toEqual({ ok: false, reason: 'defeated' });
  });
});

describe('Haltung eines Nachbarn', () => {
  it('wird mit der Zeit milder und sagt, wie lange es noch dauert', () => {
    const { world, me, them } = court('war');
    troop(world, realmAt(world.state, 1), ['sylvarisCrossbow'], 50, 50);
    const ask = (stance: 'truce' | 'peace'): ReturnType<typeof attitudeOf> => attitudeOf(world.state, them, me, stance);
    expect(ask('truce')).toMatchObject({ willing: false, reason: 'angry', waitSeconds: TRUCE_AFTER_SECONDS });
    expect(ask('truce').text).toContain('3 Minuten');
    expect(ask('peace')).toMatchObject({ willing: false, reason: 'needsTruce' });
    world.state.clock.seconds = TRUCE_AFTER_SECONDS;
    expect(ask('truce')).toMatchObject({ willing: true, reason: 'tired', waitSeconds: 0 });
    Object.assign(must(world.state.relations[0], 'Verhältnis'), { stance: 'truce', since: TRUCE_AFTER_SECONDS });
    expect(ask('peace')).toMatchObject({ willing: false, reason: 'wary' });
    world.state.clock.seconds += PEACE_AFTER_SECONDS;
    expect(ask('peace')).toMatchObject({ willing: true, reason: 'trusting' });
  });

  it('ohne Truppen willigt er sofort ein', () => {
    const { world, me, them } = court('war');
    expect(attitudeOf(world.state, them, me, 'truce')).toMatchObject({ willing: true, reason: 'beaten' });
  });

  it('nennt den nächsten friedlicheren Schritt', () => {
    const steps = (['war', 'truce', 'peace'] as const).map((start) => {
      const { world, me, them } = court(start);
      return nextOffer(world.state, them, me);
    });
    expect(steps).toEqual(['truce', 'peace', null]);
  });
});
