/** Innerer Zustand eines Bürgers. Nur src/citizens kennt ihn, nach außen gilt CitizenState. */
import type { CitizenState, TilePos } from '../core/contracts';
import type { Goal } from './errands';

/**
 * Tagesablauf: rest → planOut → out → work → planBack → back → rest.
 * Laufbefehl: order → work oder hold → planBack. `escape` führt aus einer zugebauten Kachel heraus.
 */
export type Phase = 'rest' | 'planOut' | 'out' | 'work' | 'planBack' | 'back' | 'escape' | 'order' | 'hold';

/** Angenommener Laufbefehl des Spielers. */
export interface Order {
  /** Zielkachel, für andere Befehle belegt, bis der Bürger wieder aufbricht. */
  readonly tile: number;
  readonly path: number[];
  /** Punkt, den der Bürger nach der Ankunft ansieht. */
  readonly face: TilePos | null;
  /** Arbeit am Ziel oder null, wenn der Bürger dort nur wartet. */
  readonly goal: Goal | null;
  /** Das Ziel ist ein Lager: getragene Ware wird abgegeben. */
  readonly delivers: boolean;
}

export interface Walker {
  readonly citizen: CitizenState;
  readonly index: number;
  readonly homeId: number;
  /** Seitlicher Versatz zur Kachelmitte. */
  readonly laneX: number;
  readonly laneY: number;
  phase: Phase;
  timer: number;
  path: number[];
  step: number;
  goal: Goal | null;
  tripsLeft: number;
  failures: number;
  stampedTile: number;
  order: Order | null;
}
