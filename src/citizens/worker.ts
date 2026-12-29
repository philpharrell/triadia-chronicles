/** Innerer Zustand eines Bürgers. Nach außen gilt nur CitizenState. */
import type {
  BuildingState, CitizenState, CitizenTask, GoodId, MovingEntity, NationId, ProfessionId, SimState, TrainingOrder,
} from '../core/contracts';
import type { Home } from './home';

/** Nach `failed` macht der Bürger eine kurze Pause, nach `done` geht es sofort weiter. */
export type JobResult = 'busy' | 'done' | 'failed';

/**
 * `idle` wird abgebrochen, sobald es Arbeit gibt. `light` weicht nur einem freien Betreiberposten.
 * `work` läuft bis zum Ende oder bis zu einer Unterbrechung.
 */
export type JobRank = 'idle' | 'light' | 'work';

/** Eine Aufgabe. Reservierungen gibt die Bürgersteuerung nach jedem Ende selbst frei. */
export interface Job {
  readonly rank: JobRank;
  readonly task: CitizenTask;
  /** Kachel, an der gearbeitet wird, falls sie von Anfang an feststeht. */
  readonly goal?: number;
  tick(dt: number): JobResult;
  /** Räumt auf, was keine Reservierung ist. Wird genau einmal aufgerufen, auch bei Abbruch. */
  end?(): void;
}

export interface Training {
  readonly school: BuildingState;
  readonly order: TrainingOrder;
  /** Sekunden, in denen die Schule nicht erreichbar war. */
  stranded: number;
}

/** Alles, was auf Kachelwegen läuft: Bürger und Kriminelle. */
export interface Traveller {
  readonly figure: MovingEntity & { readonly nation: NationId; readonly carrying?: GoodId | null; readonly profession?: ProfessionId };
  /** Seitlicher Versatz zur Kachelmitte. */
  readonly laneX: number;
  readonly laneY: number;
  /** Zielkachel des laufenden Wegs oder -1. */
  destination: number;
  path: readonly number[];
  step: number;
  stampedTile: number;
  /** Tempofaktor, 1 = normaler Schritt. */
  pace: number;
}

export interface Worker extends Traveller {
  /** Dasselbe Objekt wie `figure`. */
  readonly citizen: CitizenState;
  /** Stadt, in der er lebt und arbeitet. Wechselt nur beim Umzug. */
  home: Home;
  /** Laufende Nummer, bestimmt den Namen je Volk. */
  readonly index: number;
  job: Job | null;
  /** Menge der getragenen Ware, 0 ohne `citizen.carrying`. */
  load: number;
  /** Spielzeit, ab der wieder nach Arbeit gesucht wird. */
  seekAt: number;
  /** Arbeitet in diesem Schritt sichtbar. */
  working: boolean;
  /** Kachel eines Spielerbefehls oder -1. */
  orderTile: number;
  /** Ausgang aus einer zugebauten Kachel oder -1. */
  exit: number;
  /** Seit wann der Bürger vom Rathaus abgeschnitten ist. */
  cutOffSince: number | null;
  training: Training | null;
  /** Gebäude, das der Bürger betreibt oder gleich betreibt. */
  postId: number | null;
  /** So lange steht er schon mit Ware vor einem vollen Lager, auch über neue Befehle hinweg. */
  unloadWait: number;
  /** Vorher bricht ein Jäger nicht zur nächsten Jagd auf. */
  restUntil: number;
  /** Spielzeit, bis zu der er verwundet ist, 0 ohne Wunde. */
  woundedUntil: number;
  /** Tier, das diesem Jäger entkommen ist, und bis wann er es meidet. */
  avoid: { animalId: number; until: number } | null;
}

export const isWounded = ({ woundedUntil }: Worker, { clock }: SimState): boolean => clock.seconds < woundedUntil;

export function clearLoad(worker: Worker): void {
  worker.unloadWait = 0;
  worker.load = 0;
  worker.citizen.carrying = null;
}
