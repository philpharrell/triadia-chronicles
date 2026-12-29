/** Krieg, Waffenstillstand und Frieden zwischen den Reichen. */
import type {
  CommandResult, DiplomacyOffer, DiplomacyRelation, DiplomacyService, DiplomaticStance, Refusal, SimContext,
} from '../core/contracts';
import { playerRealm, realmById, stanceBetween } from '../core/realm';
import { OFFER_SECONDS } from '../data/rules';
import { hasDiplomat } from './attitude';

const OK: CommandResult = { ok: true };
const refuse = (reason: Refusal): CommandResult => ({ ok: false, reason });

class Diplomacy implements DiplomacyService {
  constructor(private readonly context: SimContext) {}

  propose(from: number, to: number, stance: DiplomaticStance): CommandResult {
    const { state, nextId } = this.context;
    const sender = realmById(state, from);
    const receiver = realmById(state, to);
    if (!sender || !receiver || from === to) return refuse('notFound');
    if (sender.defeated || receiver.defeated) return refuse('defeated');
    const current = stanceBetween(state, from, to);
    if (current === stance) return refuse('sameStance');
    if (stance === 'war') {
      this.change(from, to, stance);
      return OK;
    }
    if (!hasDiplomat(state, from)) return refuse('noEmbassy');
    // Aus dem Krieg führt der Weg über den Waffenstillstand.
    if (stance === 'peace' && current === 'war') return refuse('atWar');
    // Vom Frieden zurück zum Waffenstillstand braucht es keine Zustimmung.
    if (stance === 'truce' && current === 'peace') {
      this.change(from, to, stance);
      return OK;
    }
    if (state.offers.some((offer) => offer.from === from && offer.to === to)) return refuse('offerPending');
    // Bietet die andere Seite gerade dasselbe an, sind sich beide einig.
    if (state.offers.some((offer) => offer.from === to && offer.to === from && offer.stance === stance)) {
      this.change(from, to, stance);
      return OK;
    }
    // Der Spieler erfährt von Angeboten nur durch einen Diplomaten in seiner Botschaft.
    if (receiver.controller === 'player' && !hasDiplomat(state, to)) return refuse('noEmbassy');
    const offer: DiplomacyOffer = { id: nextId(), from, to, stance, expiresAt: state.clock.seconds + OFFER_SECONDS };
    state.offers.push(offer);
    if (to === playerRealm(state).id) this.context.emit({ kind: 'offerReceived', realmId: from, stance, at: null });
    return OK;
  }

  answer(offerId: number, accept: boolean): CommandResult {
    const offer = this.context.state.offers.find(({ id }) => id === offerId);
    if (!offer) return refuse('notFound');
    if (accept) this.change(offer.from, offer.to, offer.stance);
    else this.decline(offer);
    return OK;
  }

  tick(): void {
    const { state } = this.context;
    for (const offer of [...state.offers]) {
      if ([offer.from, offer.to].some((id) => realmById(state, id)?.defeated !== false)) this.withdraw(offer);
      else if (state.clock.seconds >= offer.expiresAt) this.decline(offer);
    }
  }

  /** Auch ein verfallenes Angebot ist abgelehnt. Wer es geschickt hat, soll nicht vergeblich warten. */
  private decline(offer: DiplomacyOffer): void {
    const { state, emit } = this.context;
    this.withdraw(offer);
    if (offer.from === playerRealm(state).id) emit({ kind: 'offerDeclined', realmId: offer.to, stance: offer.stance, at: null });
  }

  private withdraw(offer: DiplomacyOffer): void {
    const { offers } = this.context.state;
    const index = offers.indexOf(offer);
    if (index !== -1) offers.splice(index, 1);
  }

  /** Mit jedem neuen Verhältnis verfallen alle Angebote zwischen den beiden. */
  private change(a: number, b: number, stance: DiplomaticStance): void {
    const { state, emit } = this.context;
    const isPair = (first: number, second: number): boolean => (first === a && second === b) || (first === b && second === a);
    let relation = state.relations.find((entry) => isPair(entry.a, entry.b));
    if (!relation) {
      relation = { a, b, stance, since: 0 } satisfies DiplomacyRelation;
      state.relations.push(relation);
    }
    relation.stance = stance;
    relation.since = state.clock.seconds;
    for (const offer of state.offers.filter(({ from, to }) => isPair(from, to))) this.withdraw(offer);
    const player = playerRealm(state).id;
    if (a === player || b === player) emit({ kind: 'stanceChanged', realmId: a === player ? b : a, stance, at: null });
  }
}

export const createDiplomacy = (context: SimContext): DiplomacyService => new Diplomacy(context);
