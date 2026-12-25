/** Spielregeln, die Simulation und HUD gemeinsam brauchen. */
import type { AnimalKind } from '../core/contracts';

/** Ist das Ziel eines Laufbefehls nicht erreichbar, gilt die nächste erreichbare Kachel in diesem Umkreis. */
export const SNAP_RADIUS = 3;
/** Nahrung je erlegtem Tier. */
export const MEAT: Record<AnimalKind, number> = { rabbit: 2, deer: 5, boar: 6 };
