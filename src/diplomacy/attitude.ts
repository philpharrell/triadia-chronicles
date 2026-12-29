/**
 * Haltung eines Nachbarn, allein aus dem Spielstand gerechnet. Nachbarn antworten genau danach, das HUD erklärt damit ihre Antwort.
 *
 * `attitudeOf(state, neighborId, askerId, stance): Attitude`
 *   Wie der Nachbar zu einem Angebot des anderen Reichs steht. `willing`: Er würde es jetzt annehmen. `text` ist ein
 *   fertiger Satz für den Spieler, `waitSeconds` die Spielzeit, bis die Zeit allein ihn umstimmt.
 * `nextOffer(state, neighborId, askerId): 'truce' | 'peace' | null`
 *   Das nächste friedlichere Verhältnis, null im Frieden.
 * `hasDiplomat(state, realmId): boolean`
 *   Ob das Reich eine besetzte Botschaft hat. Ohne sie kann es Angebote weder schicken noch empfangen.
 */
import type { DiplomacyOffer, SimState } from '../core/contracts';
import { citiesOf, realmById, stanceBetween } from '../core/realm';

/** Nach so langem Krieg ist ein Nachbar zum Waffenstillstand bereit. */
export const TRUCE_AFTER_SECONDS = 180;
/** So lange muss ein Waffenstillstand halten, bevor er Frieden schließt. */
export const PEACE_AFTER_SECONDS = 150;

export type AttitudeReason =
  | 'defeated' | 'thinking' | 'content' | 'needsTruce' | 'angry' | 'beaten' | 'tired' | 'wary' | 'trusting';

export interface Attitude {
  readonly willing: boolean;
  readonly reason: AttitudeReason;
  readonly waitSeconds: number;
  readonly text: string;
}

const attitude = (reason: AttitudeReason, text: string, willing = false, waitSeconds = 0): Attitude => ({ willing, reason, waitSeconds, text });

function inMinutes(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return minutes <= 1 ? 'In etwa einer Minute' : `In etwa ${minutes} Minuten`;
}

export function attitudeOf(state: SimState, neighborId: number, askerId: number, stance: DiplomacyOffer['stance']): Attitude {
  if (realmById(state, neighborId)?.defeated !== false) return attitude('defeated', 'Dieses Volk ist besiegt.');
  const verdict = judge(state, neighborId, askerId, stance);
  const isPending = state.offers.some(({ from, to }) => from === askerId && to === neighborId);
  return isPending ? { ...verdict, reason: 'thinking', text: 'Sie überlegen noch.' } : verdict;
}

export function nextOffer(state: SimState, neighborId: number, askerId: number): DiplomacyOffer['stance'] | null {
  const current = stanceBetween(state, neighborId, askerId);
  if (current === 'war') return 'truce';
  return current === 'truce' ? 'peace' : null;
}

export const hasDiplomat = (state: SimState, realmId: number): boolean => (
  citiesOf(state, realmId).some(({ buildings }) => buildings.some(({ type, status }) => type === 'embassy' && status === 'active'))
);

function judge(state: SimState, neighborId: number, askerId: number, stance: DiplomacyOffer['stance']): Attitude {
  const current = stanceBetween(state, neighborId, askerId);
  const since = state.relations.find(({ a, b }) => (a === neighborId && b === askerId) || (a === askerId && b === neighborId))?.since ?? 0;
  const lasted = state.clock.seconds - since;
  if (current === 'war') {
    if (stance === 'peace') return attitude('needsTruce', 'Sie wollen erst einen Waffenstillstand.');
    if (!state.units.some(({ realmId }) => realmId === neighborId)) {
      return attitude('beaten', 'Sie haben keine Truppen mehr und nehmen einen Waffenstillstand sofort an.', true);
    }
    const wait = TRUCE_AFTER_SECONDS - lasted;
    return wait > 0
      ? attitude('angry', `Sie sind noch wütend. ${inMinutes(wait)} hören sie dir zu.`, false, wait)
      : attitude('tired', 'Sie sind des Krieges müde und nehmen einen Waffenstillstand an.', true);
  }
  if (current === 'peace') return attitude('content', 'Ihr lebt in Frieden.');
  if (stance === 'truce') return attitude('content', 'Zwischen euch gilt schon ein Waffenstillstand.');
  const wait = PEACE_AFTER_SECONDS - lasted;
  return wait > 0
    ? attitude('wary', `Sie wollen sehen, dass der Waffenstillstand hält. ${inMinutes(wait)} sind sie bereit für Frieden.`, false, wait)
    : attitude('trusting', 'Sie vertrauen dir und nehmen ein Friedensangebot an.', true);
}
