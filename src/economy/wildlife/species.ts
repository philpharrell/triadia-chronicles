/** Kennwerte der Wildtiere. */
import type { AnimalKind, TerrainCode } from '../../core/contracts';
import { Terrain } from '../../core/contracts';

export interface Species {
  /** Kacheln pro Sekunde. */
  readonly walkSpeed: number;
  readonly fleeSpeed: number;
  /** Ab dieser Entfernung zu einem Bürger flieht das Tier. */
  readonly alertRadius: number;
  /** Lockerer Radius um die Herdenmitte. */
  readonly herdRadius: number;
  readonly grazeSeconds: { readonly min: number; readonly max: number };
  readonly terrain: readonly TerrainCode[];
}

export const SPECIES: Record<AnimalKind, Species> = {
  deer: {
    walkSpeed: 0.8, fleeSpeed: 3.2, alertRadius: 4.5, herdRadius: 3, grazeSeconds: { min: 3, max: 9 },
    terrain: [Terrain.Grass, Terrain.Meadow, Terrain.ForestFloor],
  },
  boar: {
    walkSpeed: 0.7, fleeSpeed: 2.5, alertRadius: 3, herdRadius: 2.2, grazeSeconds: { min: 3, max: 8 },
    terrain: [Terrain.ForestFloor, Terrain.Grass],
  },
  rabbit: {
    walkSpeed: 1.2, fleeSpeed: 3, alertRadius: 3.5, herdRadius: 2.2, grazeSeconds: { min: 1.5, max: 5 },
    terrain: [Terrain.Meadow, Terrain.Grass],
  },
};

export const HITS_TO_KILL = 3;

/** Auf einer Karte dieser Größe leben genau die Herden aus HERDS, auf einer größeren entsprechend mehr. */
export const HERD_AREA = 72 * 72;
export const HERDS: readonly { readonly kind: AnimalKind; readonly size: number }[] = [
  { kind: 'deer', size: 4 }, { kind: 'rabbit', size: 4 }, { kind: 'boar', size: 3 }, { kind: 'deer', size: 4 },
  { kind: 'rabbit', size: 4 }, { kind: 'boar', size: 3 }, { kind: 'deer', size: 4 },
];

/** Fluchttempo nach Zahl der Treffer: Ein schwer verletztes Tier ist langsamer als ein Jäger. */
export function fleeFactor(hits: number): number {
  if (hits <= 0) return 1;
  return hits === 1 ? 0.7 : 0.25;
}
