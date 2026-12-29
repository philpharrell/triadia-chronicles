import type { SettlementState, SimContext } from '../core/contracts';
import { realmOf } from '../core/realm';
import { CRIME_POPULATION, DECAY_MOTIVATION } from '../data/rules';
import { announce } from './announce';
import { decayRate, wearDown } from './decay';
import { centerOf } from './ground';
import { driftMorale } from './morale';
import { SLOW_REPEAT_SECONDS } from './Reminders';
import type { Reminders } from './Reminders';
import { updateWishes, WISH_GRACE_SECONDS } from './wishes';

/** Unter diesem Zustand ist ein Gebäude in Gefahr. */
const DAMAGED_SHARE = 0.6;
/** Ab hier spüren die Bürger die Kriminalität deutlich. */
const CRIME_ALARM = 25;

/** Lässt Stimmung, Wünsche, Kriminalität und Zustand der Gebäude mit der Zeit laufen und kündigt Probleme an. */
export class MoraleKeeper {
  /** Zeitpunkt des letzten Wunsches je Stadt. */
  private readonly lastWish = new Map<number, number>();

  constructor(private readonly context: SimContext, private readonly reminders: Reminders) {}

  /** Liefert Gebäude, die in diesem Schritt einstürzen. */
  tick(city: SettlementState, residents: number, dt: number): readonly number[] {
    this.makeWishes(city, residents);
    driftMorale(city, residents, dt);
    const ruined = this.decay(city, dt);
    this.warn(city, residents);
    return ruined;
  }

  private makeWishes(city: SettlementState, residents: number): void {
    const { state } = this.context;
    const now = state.clock.seconds;
    const news = updateWishes(city, realmOf(state, city), residents, now, this.lastWish.get(city.id) ?? -Infinity);
    if (news) this.lastWish.set(city.id, now);
    for (const { wish, since } of city.morale.wishes) {
      // Einmal beim Entstehen, einmal, wenn die Geduld zu Ende geht.
      const stage = now - since >= WISH_GRACE_SECONDS ? 'late' : 'new';
      if (this.reminders.claim(`wish:${city.id}:${wish}:${stage}`, now, WISH_GRACE_SECONDS * 2)) {
        announce(this.context, city, { kind: 'wish', wish, at: { ...city.center } });
      }
    }
  }

  private decay(city: SettlementState, dt: number): number[] {
    const rate = decayRate(city, realmOf(this.context.state, city)) * dt;
    if (rate === 0) return [];
    const ruined: number[] = [];
    for (const building of city.buildings) {
      if (building.construction >= 1 && wearDown(city, building, building.maxHp * rate, 'decay')) ruined.push(building.id);
    }
    return ruined;
  }

  /** Je Stadt eine Meldung über das schlechteste Gebäude, nicht eine je Gebäude. */
  private warn(city: SettlementState, residents: number): void {
    const { state: { clock: { seconds }, map } } = this.context;
    const { motivation, crime } = city.morale;
    const at = { ...city.center };
    const decaying = motivation < DECAY_MOTIVATION;
    if (this.reminders.due(`mood:${city.id}`, decaying, seconds, SLOW_REPEAT_SECONDS)) announce(this.context, city, { kind: 'motivationLow', at });

    const worst = city.buildings
      .filter((b) => b.construction >= 1)
      .reduce<(typeof city.buildings)[number] | null>((low, b) => (!low || b.hp / b.maxHp < low.hp / low.maxHp ? b : low), null);
    const inDanger = decaying && worst !== null && worst.hp < worst.maxHp * DAMAGED_SHARE;
    if (this.reminders.due(`decay:${city.id}`, inDanger, seconds, SLOW_REPEAT_SECONDS) && worst) {
      announce(this.context, city, { kind: 'buildingDecaying', building: worst.type, at: centerOf(map, worst) });
    }
    const guarded = city.buildings.some((b) => b.type === 'police' && b.status === 'active');
    const lawless = residents >= CRIME_POPULATION && crime >= CRIME_ALARM && !guarded;
    if (this.reminders.due(`crime:${city.id}`, lawless, seconds, SLOW_REPEAT_SECONDS)) announce(this.context, city, { kind: 'crimeRising', at });
  }
}
