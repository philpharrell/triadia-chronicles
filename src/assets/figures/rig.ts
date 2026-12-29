import type { Ctx } from '../kit/surface';
import type { Build } from './bodies';
import type { Costume, Look } from './costume';
import type { Outfit } from './outfits';
import type { Pose } from './poses';
import type { Brush, Figure } from './skeleton';

/** Alles, was die Maler eines Volks über ein Einzelbild wissen müssen. */
export interface Rig {
  figure: Figure;
  ctx: Ctx;
  build: Build;
  outfit: Outfit;
  costume: Costume;
  look: Look;
  pose: Pose;
  /** Höhe der Hüfte, Brust und Kopf als (nach vorn, Höhe). */
  hip: number;
  chest: readonly [number, number];
  head: readonly [number, number];
  /** Pinsel im Mittelpunkt des Kopfs, der sich mit ihm dreht. */
  skull: Brush;
  /** Augen gerade zu. */
  blink: boolean;
  /** Flügelschlag, -1 bis 1. */
  flutter: number;
}

/** Rumpf und Kopf eines Volks. Beine, Arme, Werkzeug und Gepäck sind allen gemeinsam. */
export interface Anatomy {
  torso(rig: Rig): void;
  head(rig: Rig): void;
}
