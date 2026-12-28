/** Kleine Überfälle auf das nächste Dorf des Spielers, nur im Krieg. */
import type { BuildingState, MilitaryService, RealmState, SettlementState, SimContext, UnitState } from '../core/contracts';
import { buildingById, citiesOf, playerRealm, stanceBetween } from '../core/realm';
import { torusDistance } from '../core/torus';
import { outpostSlots } from '../military/stats';

/** Frühestens so lange nach der Kriegserklärung. */
export const FIRST_RAID_SECONDS = 240;
const FIRST_RAID_SPREAD = 60;
/** Pause zwischen zwei Überfällen. */
const PAUSE_SECONDS = 210;
const PAUSE_SPREAD = 90;
export const RAID_SIZE = { min: 2, max: 4 } as const;
/** So viele bleiben immer zu Hause. */
const HOME_GUARD = 1;
/** Danach kehren sie um, auch ohne Erfolg. */
const RAID_SECONDS = 210;
const RETREAT_SECONDS = 120;
/** Schwer Verwundete bleiben daheim. */
const FIT_SHARE = 0.6;
const RETRY_SECONDS = 20;
const CHECK_SECONDS = 1;

interface Raid { readonly ids: readonly number[]; readonly targetId: number; readonly endsAt: number; returning: boolean }

export class Raids {
  private raid: Raid | null = null;
  /** Spielzeit des nächsten Überfalls, null im Frieden. */
  private nextAt: number | null = null;
  private count = 0;
  private checkIn = 0;

  constructor(private readonly context: SimContext, private readonly military: MilitaryService, private readonly realm: RealmState) {}

  /** So viele Leute bekommt der nächste Überfall. Jeder zweite wird größer. */
  get size(): number {
    return this.nextAt === null ? 0 : Math.min(RAID_SIZE.max, RAID_SIZE.min + Math.floor(this.count / 2));
  }

  has(unitId: number): boolean { return this.raid?.ids.includes(unitId) === true; }

  tick(dt: number): void {
    this.checkIn -= dt;
    if (this.checkIn > 0) return;
    this.checkIn = CHECK_SECONDS;
    const { state, rng } = this.context;
    const { seconds } = state.clock;
    const player = playerRealm(state).id;
    if (stanceBetween(state, this.realm.id, player) !== 'war') {
      if (this.raid && !this.raid.returning) this.retreat(this.raid);
      this.raid = null;
      this.nextAt = null;
      this.count = 0;
      return;
    }
    this.nextAt ??= seconds + FIRST_RAID_SECONDS + rng() * FIRST_RAID_SPREAD;
    if (this.raid) this.lead(this.raid);
    else if (seconds >= this.nextAt && !this.setOut()) this.nextAt = seconds + RETRY_SECONDS;
  }

  private setOut(): boolean {
    const { state } = this.context;
    const [home] = citiesOf(state, this.realm.id);
    const target = home && this.chooseTarget(home);
    if (!target) return false;
    const fit = state.units.filter(({ realmId, inside, order, hp, maxHp }) => (
      realmId === this.realm.id && inside === null && order === null && hp >= maxHp * FIT_SHARE
    ));
    const raiders = fit.slice(0, Math.min(this.size, fit.length - HOME_GUARD));
    if (home.alarmUntil > state.clock.seconds || raiders.length < RAID_SIZE.min) return false;
    const ids = raiders.map(({ id }) => id);
    if (this.military.command(ids, { kind: 'building', id: target.id }) < raiders.length) {
      this.military.command(ids, { kind: 'tile', x: home.center.x, y: home.center.y });
      return false;
    }
    this.raid = { ids, targetId: target.id, endsAt: state.clock.seconds + RAID_SECONDS, returning: false };
    return true;
  }

  /** Außenposten, dann Kaserne, dann das nächste andere Gebäude. Das Rathaus ist nie das Ziel eines Überfalls. */
  private chooseTarget(home: SettlementState): BuildingState | null {
    const { state } = this.context;
    const distance = ({ door }: BuildingState): number => torusDistance(state.map, home.center, door);
    const rank = (building: BuildingState): number => (outpostSlots(building) > 0 ? 0 : building.type === 'barracks' ? 1 : 2);
    const [target] = citiesOf(state, playerRealm(state).id).flatMap(({ buildings }) => buildings)
      .filter(({ type }) => type !== 'townHall')
      .sort((a, b) => rank(a) - rank(b) || distance(a) - distance(b));
    return target ?? null;
  }

  private lead(raid: Raid): void {
    const { state, rng } = this.context;
    const { seconds } = state.clock;
    const alive = this.survivors(raid);
    if (raid.returning) {
      if (alive.some(({ order }) => order !== null) && seconds < raid.endsAt + RETREAT_SECONDS) return;
      this.raid = null;
      this.count += 1;
      this.nextAt = seconds + PAUSE_SECONDS + rng() * PAUSE_SPREAD;
      return;
    }
    const isDone = buildingById(state, raid.targetId) === null || alive.every(({ order }) => order === null);
    if (isDone || alive.length <= raid.ids.length / 2 || seconds >= raid.endsAt) this.retreat(raid);
  }

  private survivors({ ids }: Raid): UnitState[] { return this.context.state.units.filter(({ id }) => ids.includes(id)); }

  private retreat(raid: Raid): void {
    raid.returning = true;
    const [home] = citiesOf(this.context.state, this.realm.id);
    const hall = home?.buildings.find(({ type }) => type === 'townHall');
    if (hall) this.military.command(raid.ids, { kind: 'building', id: hall.id });
  }
}
