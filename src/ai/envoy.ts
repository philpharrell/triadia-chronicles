/** Diplomatie eines Nachbarn: beantwortet Angebote nach kurzer Bedenkzeit und macht selbst welche. */
import type { DiplomacyService, RealmState, SimContext } from '../core/contracts';
import { playerRealm, stanceBetween } from '../core/realm';
import { attitudeOf } from '../diplomacy/attitude';

/** Bedenkzeit in Sekunden. */
export const THINKING = { min: 4, max: 9 } as const;
/** So lange nach dem letzten Wechsel des Verhältnisses macht der Nachbar von selbst ein Angebot. */
export const OFFER_AFTER = { truce: 330, peace: 480 } as const;
/** Danach versucht er es erneut. Bleiben zwei Angebote unbeantwortet, drängt er nur noch selten. */
const REPEAT_SECONDS = 240;
const PATIENT_OFFERS = 2;
const RARE_SECONDS = 1200;
/** Ohne besetzte Botschaft auf beiden Seiten schaut er später noch einmal. */
const RETRY_SECONDS = 20;

export class Envoy {
  /** Spielzeit der Antwort je Angebot. */
  private readonly answers = new Map<number, number>();
  private offerAt = 0;
  /** Angebote seit dem letzten Wechsel des Verhältnisses. */
  private made = { since: 0, count: 0 };

  constructor(private readonly context: SimContext, private readonly diplomacy: DiplomacyService, private readonly realm: RealmState) {}

  tick(): void {
    this.answer();
    this.approach();
  }

  private answer(): void {
    const { state, rng } = this.context;
    const { seconds } = state.clock;
    const open = state.offers.filter(({ to }) => to === this.realm.id);
    for (const id of this.answers.keys()) if (!open.some((offer) => offer.id === id)) this.answers.delete(id);
    for (const { id, from, stance } of open) {
      const due = this.answers.get(id) ?? seconds + THINKING.min + rng() * (THINKING.max - THINKING.min);
      this.answers.set(id, due);
      if (seconds >= due) this.diplomacy.answer(id, attitudeOf(state, this.realm.id, from, stance).willing);
    }
  }

  /** Krieg erklärt ein Nachbar nie, er bietet nur Besseres an. */
  private approach(): void {
    const { state } = this.context;
    const { seconds } = state.clock;
    const player = playerRealm(state).id;
    const current = stanceBetween(state, this.realm.id, player);
    if (current === 'peace' || seconds < this.offerAt) return;
    const stance = current === 'war' ? 'truce' : 'peace';
    const since = state.relations.find(({ a, b }) => [a, b].includes(player) && [a, b].includes(this.realm.id))?.since ?? 0;
    if (this.made.since !== since) this.made = { since, count: 0 };
    if (seconds - since < OFFER_AFTER[stance]) return;
    const isSent = this.diplomacy.propose(this.realm.id, player, stance).ok;
    if (isSent) this.made.count += 1;
    this.offerAt = seconds + (!isSent ? RETRY_SECONDS : this.made.count < PATIENT_OFFERS || stance === 'truce' ? REPEAT_SECONDS : RARE_SECONDS);
  }
}
