/** Eine Stadt aus Sicht ihrer Bürger: wer hier lebt, wer welchen Posten hat und was zu tun ist. */
import { School } from '../economy/School';
import { TradeDesk } from '../economy/TradeDesk';
import { JobBoard } from './jobs/board';
import type { PostCrew } from './Posts';
import { Posts } from './Posts';
import type { Services } from './services';
import type { Worker } from './worker';

/** Zugriff auf alle Bürger, ohne ihre Steuerung zu kennen. */
export interface Census {
  workerOf(citizenId: number): Worker | null;
  /** Beendet die laufende Aufgabe und gibt alles frei. */
  interrupt(worker: Worker): void;
}

export class Home implements PostCrew {
  /** Nur CitizenSystem ändert die Liste. */
  readonly workers: Worker[] = [];
  readonly board: JobBoard;
  readonly posts: Posts;
  readonly school: School;
  readonly desk: TradeDesk;

  constructor(readonly services: Services, private readonly census: Census) {
    this.board = new JobBoard(services);
    this.posts = new Posts(services, this);
    this.school = new School(services.context, this);
    this.desk = new TradeDesk(services);
  }

  /** Nur Bürger dieser Stadt. */
  workerOf(citizenId: number): Worker | null {
    const worker = this.census.workerOf(citizenId);
    return worker?.home === this ? worker : null;
  }

  interrupt(worker: Worker): void { this.census.interrupt(worker); }
}
