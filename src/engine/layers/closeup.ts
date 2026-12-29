import { ANIMAL_CLIPS } from '../../assets/figures/animals';
import { CITIZEN_CLIPS } from '../../assets/figures/poses';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { nearKey } from '../../assets/figures/near';
import type { Sprite2D } from '../TextureStore';
import type { Frame } from './scene';

/** Ab so vielen Bildschirmpixeln je Pixel des Bogens lohnt die scharfe Fassung. */
const STRETCH = 1.4;

/** Scharfe Fassung eines Einzelbilds für nahe Ansichten. */
export interface Sharp { art: Sprite2D; index: number }

/**
 * Aus der Nähe reicht die Auflösung des ganzen Bogens nicht. Dann entsteht je Richtung und Bewegung ein eigener,
 * viel feinerer Streifen. Bis er fertig ist, bleibt der gewöhnliche Bogen zu sehen, auf den die Figur ohnehin zurückfällt.
 */
export function closeUp({ store, view }: Frame, key: SpriteKey, art: Sprite2D, column: number, facing: number): Sharp | null {
  if (art.own || view.zoom * view.density * art.unit < STRETCH) return null;
  const clips = key.startsWith('animal/') ? ANIMAL_CLIPS : CITIZEN_CLIPS;
  for (const [clip, { from, count }] of Object.entries(clips)) {
    if (column < from || column >= from + count) continue;
    const near = store.get(nearKey(key, Math.min(art.rows - 1, Math.abs(facing)), clip));
    return near ? { art: near, index: column - from } : null;
  }
  return null;
}
