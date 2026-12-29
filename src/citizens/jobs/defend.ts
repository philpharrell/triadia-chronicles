/** Jäger und Polizisten verteidigen ihre Stadt. Gegen Soldaten sind sie deutlich im Nachteil. */
import type { ProfessionId, UnitState } from '../../core/contracts';
import { atWar } from '../../core/realm';
import { torusDistance } from '../../core/torus';
import { NATIONS } from '../../data/nations';
import { lookAt } from '../movement';
import type { Services } from '../services';
import type { Job, JobResult, Worker } from '../worker';

/** Wurfweite eines Jägers, auch bei der Jagd. */
export const THROW_RANGE = 3;
/** Ein Soldat richtet je Schlag etwa das Zwei- bis Dreifache an. */
export const MILITIA: Partial<Record<ProfessionId, { readonly damage: number; readonly range: number; readonly pace: number }>> = {
  hunter: { damage: 4, range: THROW_RANGE, pace: 1 },
  policeman: { damage: 5, range: 1.3, pace: 1.2 },
};
export const STRIKE_SECONDS = 1.6;
/** Ohne einen Treffer in dieser Zeit gibt er die Verfolgung auf. */
export const PURSUIT_SECONDS = 45;

const REPATH_SECONDS = 0.6;
const TILE_SLACK = 0.8;

/** Kämpfen darf, wer kein Gebäude betreibt, außer Polizisten einer Wache. Schüler lernen weiter. */
export function isMilitia({ town }: Services, { citizen, postId, training }: Worker): boolean {
  if (!MILITIA[citizen.profession] || training) return false;
  return postId === null || town.find(postId)?.type === 'police';
}

/** Begehbare Kachel, von der aus der Feind in Reichweite ist, auch wenn er über Wasser oder Häusern fliegt. -1 ohne Weg. */
function spotNear({ nav }: Services, { citizen }: Worker, foe: UnitState, range: number): number {
  // Beide stehen irgendwo auf ihrer Kachel, deshalb zählt nur, was sicher reicht.
  return nav.regions.nearest(nav.tileOf(foe), nav.regions.label(nav.tileOf(citizen)), Math.max(0, range - TILE_SLACK));
}

/** Nächster erreichbarer Feind im Stadtgebiet. Wer in einem Außenposten steht, ist unverwundbar. */
export function findFoe(services: Services, worker: Worker): UnitState | null {
  const { alarm: { foes }, state: { map } } = services;
  const range = MILITIA[worker.citizen.profession]?.range;
  if (foes.length === 0 || range === undefined || !isMilitia(services, worker)) return null;
  let best: UnitState | null = null;
  let bestDistance = Infinity;
  for (const foe of foes) {
    const distance = torusDistance(map, worker.citizen, foe);
    if (distance >= bestDistance || foe.inside !== null || spotNear(services, worker, foe, range) === -1) continue;
    best = foe;
    bestDistance = distance;
  }
  return best;
}

export class DefendJob implements Job {
  readonly rank = 'work';
  readonly task = 'defend';
  private spot = -1;
  private repath = 0;
  private cooldown = 0;
  private sinceHit = 0;
  private readonly damage: number;
  private readonly range: number;

  /** Auf Befehl des Spielers verfolgt er den Feind auch außerhalb des Stadtgebiets. */
  constructor(
    private readonly services: Services,
    private readonly worker: Worker,
    private readonly foe: UnitState,
    private readonly isOrdered = false,
  ) {
    const { profession, nation } = worker.citizen;
    const { damage, range, pace } = MILITIA[profession] ?? { damage: 0, range: 0, pace: 1 };
    // Der Bonus für Fernkampf gilt wie bei der Jagd für Reichweite und Wirkung.
    const bonus = profession === 'hunter' ? NATIONS[nation].bonus.ranged : 1;
    this.damage = damage * bonus;
    this.range = range * bonus;
    worker.pace = pace;
  }

  tick(dt: number): JobResult {
    const { services: { state, nav, military }, worker, foe } = this;
    if (!this.isThreat()) return 'done';
    this.cooldown -= dt;
    this.sinceHit += dt;
    if (this.sinceHit > PURSUIT_SECONDS) return 'failed';
    if (torusDistance(state.map, worker.citizen, foe) > this.range) return this.approach(dt);
    nav.halt(worker);
    this.spot = -1;
    lookAt(state, worker.citizen, foe);
    worker.working = true;
    if (this.cooldown > 0) return 'busy';
    this.cooldown = STRIKE_SECONDS;
    this.sinceHit = 0;
    military.strike(foe.id, this.damage, { x: worker.citizen.x, y: worker.citizen.y });
    return 'busy';
  }

  end(): void { this.worker.pace = 1; }

  private isThreat(): boolean {
    const { services: { state, realm, alarm }, foe } = this;
    return foe.inside === null && state.units.includes(foe) && atWar(state, realm.id, foe.realmId)
      && (this.isOrdered || alarm.foes.includes(foe));
  }

  private approach(dt: number): JobResult {
    const { services, worker, foe } = this;
    this.repath -= dt;
    if (this.spot === -1 || this.repath <= 0) {
      this.spot = spotNear(services, worker, foe, this.range);
      this.repath = REPATH_SECONDS;
    }
    if (this.spot === -1) return 'failed';
    const walk = services.nav.walkTo(worker, this.spot, dt);
    if (walk === 'arrived') this.spot = -1;
    return walk === 'unreachable' ? 'failed' : 'busy';
  }
}

export function defendCity(services: Services, worker: Worker): Job | null {
  const foe = findFoe(services, worker);
  return foe && new DefendJob(services, worker, foe);
}

/** Angriff auf Befehl, nur im Krieg. */
export function attack(services: Services, worker: Worker, unit: UnitState): Job | null {
  const { state, realm } = services;
  return atWar(state, realm.id, unit.realmId) ? new DefendJob(services, worker, unit, true) : null;
}
