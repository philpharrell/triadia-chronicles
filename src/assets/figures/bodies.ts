import type { NationId } from '../../core/contracts';

/** Körpermaße gelten vor dieser Vergrößerung. */
export const BODY_SCALE = 1.15;

/** Maße eines Volks: Höhen über dem Boden, Halbmesser und Reichweiten. */
export interface Build {
  hip: number; leg: number; foot: number; belly: number; chest: number; shoulder: number;
  head: number; headZ: number;
  /** Länge des hängenden Arms, Halbmesser von Arm und Hand. */
  arm: number; armWidth: number; hand: number;
  stride: number;
  /** Anteil des Schienbeins, den der Stiefelschaft bedeckt. */
  boot: number;
  /** Wie weit die Arbeitshand nach unten und oben greift und wie tief sich der Rücken beugt. */
  low: number; high: number; bend: number;
}

export const BUILD: Record<NationId, Build> = {
  azurier: {
    hip: 6, leg: 2, foot: 1.95, belly: 4.7, chest: 4.2, shoulder: 12.2, head: 5.8, headZ: 17.8,
    arm: 5.4, armWidth: 1.75, hand: 2.05, stride: 2.9, boot: 0.6, low: 0.92, high: 1, bend: 1,
  },
  sylvaris: {
    hip: 11.4, leg: 1.45, foot: 1.25, belly: 2.35, chest: 2.75, shoulder: 20.2, head: 4.1, headZ: 25.6,
    arm: 8.6, armWidth: 1.15, hand: 1.2, stride: 4.3, boot: 0.72, low: 1.45, high: 0.4, bend: 1.5,
  },
  khitari: {
    hip: 9, leg: 0.95, foot: 1, belly: 1.95, chest: 2.6, shoulder: 16, head: 4.7, headZ: 21,
    arm: 7.2, armWidth: 0.85, hand: 1.15, stride: 3.8, boot: 0, low: 1.16, high: 0.8, bend: 1.2,
  },
};

/** Maße der fertigen Figur in Weltpixeln, für Treffer, Schatten, Markierung und Last. */
export interface Stature {
  /** Höhe samt Kopfbedeckung und halbe Breite. */
  top: number;
  half: number;
  shadow: number;
  ring: number;
  /** Höhe der Last vor der Brust und auf dem Rücken und ihr Abstand vom Körper. */
  front: number;
  back: number;
  reach: number;
  /** Schrittzyklen je gelaufener Kachel, kurze Beine trippeln. */
  strides: number;
}

export const STATURE: Record<NationId, Stature> = {
  azurier: { top: 40, half: 12, shadow: 0.82, ring: 1.2, front: 7.8, back: 13, reach: 8.6, strides: 1.08 },
  sylvaris: { top: 49, half: 9, shadow: 0.66, ring: 1.08, front: 17, back: 23, reach: 6.4, strides: 0.8 },
  khitari: { top: 45, half: 11, shadow: 0.74, ring: 1.14, front: 13, back: 17, reach: 7, strides: 0.92 },
};
