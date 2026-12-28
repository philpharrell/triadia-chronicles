/** Schläge, Schüsse und Heilung: wirken, sobald sie ankommen, und bringen Erfahrung. */
import type { CityService, StrikeState, SimContext, TilePos, UnitState } from '../core/contracts';
import { cityById, playerRealm, realmById } from '../core/realm';
import { torusDistance, wrap } from '../core/torus';
import { ownerOf } from '../city/territory';
import type { Alarm } from './Alarm';
import type { Battlefield } from './Battlefield';
import { prefersBuildings } from './Battlefield';
import type { Foe, Soldier } from './soldier';
import { figureOf, foeId } from './soldier';
import { hallFactor, isUnpaid, starAhead, STRIKE_SECONDS, unitPower } from './stats';

/** Kacheln je Sekunde, die ein Geschoss fliegt. Nahkampf trifft nach MELEE_SECONDS. */
const FLIGHT_SPEED = { ranged: 14, siege: 8, mage: 10, flyer: 12, healer: 9 } as const;
const MELEE_SECONDS = 0.15;
/** Anteil des Schadens, den Feinde neben dem Ziel abbekommen. */
export const SPLASH_SHARE = 0.5;
/** Mauern lehren weniger als Gegner. */
export const WALL_EXPERIENCE = 0.25;
/** So viel ihrer Lebenspunkte gewinnt eine Einheit bei einem neuen Stern zurück. */
export const STAR_HEALING = 0.3;
/** So viel hält ein Jäger oder Polizist aus, bevor er heimgeht. */
export const CITIZEN_HP = 40;
/** Nach dieser Zeit ohne Treffer ist er wieder frisch. */
const CITIZEN_REST_SECONDS = 25;
/** So lange bleiben Einträge für die Darstellung nach dem Einschlag stehen. */
const STRIKE_KEPT_SECONDS = 1.5;

interface Blow {
  readonly lands: number;
  readonly by: Soldier | null;
  readonly damage: number;
  readonly wallDamage: number;
  readonly foe: Foe | null;
  /** Geheilte Einheit statt eines Ziels. */
  readonly friend: Soldier | null;
}

export class Combat {
  private readonly blows: Blow[] = [];
  private readonly bruises = new Map<number, { hp: number; at: number }>();

  constructor(
    private readonly context: SimContext,
    private readonly city: CityService,
    private readonly wound: (citizenId: number) => void,
    private readonly soldiers: Map<number, Soldier>,
    private readonly field: Battlefield,
    private readonly alarm: Alarm,
  ) {}

  /** Schlägt zu, wenn der Schlagabstand vorbei ist. */
  attack(soldier: Soldier, foe: Foe): void {
    if (soldier.cooldown > 0) return;
    const { damage, buildingDamage } = this.powerOf(soldier);
    const wall = foe.kind === 'building' && foe.building.type === 'townHall' ? hallFactor(soldier.def.role) : 1;
    const lands = this.show(soldier, this.aim(soldier.unit, foe), soldier.def.splash);
    this.blows.push({ lands, by: soldier, damage, wallDamage: buildingDamage * wall, foe, friend: null });
  }

  heal(soldier: Soldier, friend: Soldier): void {
    if (soldier.cooldown > 0) return;
    const lands = this.show(soldier, friend.unit, 0);
    this.blows.push({ lands, by: soldier, damage: this.powerOf(soldier).healing, wallDamage: 0, foe: null, friend });
  }

  /** Schaden durch einen Bürger, der seine Stadt verteidigt. */
  strikeByCitizen(unitId: number, amount: number, from: TilePos): void {
    const victim = this.soldiers.get(unitId);
    if (!victim || victim.unit.inside !== null || !(amount > 0)) return;
    const { state } = this.context;
    const nation = ownerOf(state.map, state.cities, from)?.nation ?? victim.unit.nation;
    this.pushStrike({ unitId: null, role: 'citizen', nation, from, to: victim.unit, splash: 0, seconds: MELEE_SECONDS });
    this.hurt(victim, amount, null);
  }

  /** Sichtbare Heilung ohne Heiler, etwa durch einen Tempel. */
  bless(friend: Soldier, amount: number, from: TilePos): void {
    this.pushStrike({ unitId: null, role: 'healer', nation: friend.unit.nation, from, to: friend.unit, splash: 0, seconds: MELEE_SECONDS });
    this.restore(friend, amount);
  }

  restore({ unit }: Soldier, amount: number): number {
    const healed = Math.min(unit.maxHp - unit.hp, amount);
    unit.hp += healed;
    return healed;
  }

  /** Alles, was bis zum Ende des Schritts ankommt. */
  land(dt: number): void {
    const { strikes, clock } = this.context.state;
    const until = clock.seconds + dt;
    for (let i = 0; i < this.blows.length; i += 1) {
      const blow = this.blows[i];
      if (!blow || blow.lands > until) continue;
      this.blows.splice(i, 1);
      i -= 1;
      if (blow.friend) this.mend(blow, blow.friend);
      else if (blow.foe) this.hit(blow, blow.foe);
    }
    while (strikes[0] && strikes[0].hitsAt + STRIKE_KEPT_SECONDS < clock.seconds) strikes.shift();
    for (const [id, { at }] of this.bruises) if (clock.seconds - at > CITIZEN_REST_SECONDS) this.bruises.delete(id);
  }

  private mend({ by, damage }: Blow, friend: Soldier): void {
    if (!this.soldiers.has(friend.unit.id)) return;
    const healed = this.restore(friend, damage);
    if (by) this.learn(by, healed);
  }

  private hit(blow: Blow, foe: Foe): void {
    const { by } = blow;
    if (!by) return;
    const { realmId } = by.unit;
    const { x, y } = figureOf(foe) ?? this.aim(by.unit, foe);
    if (this.field.isFoe(realmId, foe)) this.deal(blow, foe, 1);
    if (by.def.splash <= 0) return;
    // Wer neben dem Ziel steht, bekommt einen Teil ab. Eigene Truppen und Gebäude bleiben verschont.
    const { units, citizens, map } = this.context.state;
    const near = (pos: TilePos): boolean => torusDistance(map, pos, { x, y }) <= by.def.splash;
    const others: Foe[] = [
      ...units.filter(near).map((unit): Foe => ({ kind: 'unit', unit })),
      ...citizens.filter((citizen) => citizen.task === 'defend' && near(citizen)).map((citizen): Foe => ({ kind: 'citizen', citizen })),
    ];
    for (const other of others) {
      if (foeId(other) !== foeId(foe) && this.field.isFoe(realmId, other)) this.deal(blow, other, SPLASH_SHARE);
    }
  }

  private deal({ by, damage, wallDamage }: Blow, foe: Foe, share: number): void {
    if (foe.kind === 'unit') {
      const victim = this.soldiers.get(foe.unit.id);
      if (victim) this.hurt(victim, damage * share, by);
    } else if (foe.kind === 'citizen') {
      this.bruise(foe.citizen.id, damage * share);
      const home = cityById(this.context.state, foe.citizen.cityId);
      if (home) this.alarm.raise(home, foe.citizen);
      if (by) this.learn(by, damage * share);
    } else {
      const { building, city } = foe;
      if (by) this.learn(by, Math.min(building.hp, wallDamage) * WALL_EXPERIENCE);
      this.alarm.raise(city, building.door);
      this.city.damage(building, wallDamage * share, 'war');
    }
  }

  private hurt(victim: Soldier, amount: number, by: Soldier | null): void {
    const { state } = this.context;
    const { unit } = victim;
    const dealt = Math.min(unit.hp, amount);
    unit.hp -= dealt;
    victim.foughtAt = state.clock.seconds;
    if (by) this.learn(by, dealt);
    const ground = ownerOf(state.map, state.cities, unit);
    if (ground?.realmId === unit.realmId) this.alarm.raise(ground, unit);
    if (unit.hp <= 0) this.fall(unit);
    else if (by) this.provoke(victim, by);
  }

  /** Wer angegriffen wird und nichts Besseres zu tun hat, wehrt sich, auch gegen Schützen außer Sicht. */
  private provoke(victim: Soldier, { unit }: Soldier): void {
    const { order, inside } = victim.unit;
    if (victim.foe || victim.holding || inside !== null || unit.inside !== null) return;
    const isFree = order === null || order.kind === 'patrol' || (order.kind === 'attack' && order.target.kind === 'building' && !prefersBuildings(victim));
    if (isFree) victim.foe = { kind: 'unit', unit };
  }

  private fall(unit: UnitState): void {
    const { state, emit } = this.context;
    this.soldiers.delete(unit.id);
    const index = state.units.indexOf(unit);
    if (index !== -1) state.units.splice(index, 1);
    if (unit.realmId === playerRealm(state).id) emit({ kind: 'unitLost', unitId: unit.unitId, at: { x: unit.x, y: unit.y } });
  }

  private bruise(citizenId: number, amount: number): void {
    const { seconds } = this.context.state.clock;
    const hp = (this.bruises.get(citizenId)?.hp ?? CITIZEN_HP) - amount;
    if (hp > 0) {
      this.bruises.set(citizenId, { hp, at: seconds });
      return;
    }
    this.bruises.delete(citizenId);
    this.wound(citizenId);
  }

  private learn({ unit }: Soldier, amount: number): void {
    if (unit.hp <= 0) return;
    unit.experience += amount;
    for (let ahead = starAhead(unit); ahead && unit.experience >= ahead.experience; ahead = starAhead(unit)) {
      unit.star = ahead.star;
      unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * STAR_HEALING);
      if (unit.realmId === playerRealm(this.context.state).id) {
        this.context.emit({ kind: 'unitPromoted', unitId: unit.unitId, star: unit.star, at: { x: unit.x, y: unit.y } });
      }
    }
  }

  private powerOf({ def, unit }: Soldier): ReturnType<typeof unitPower> {
    const realm = realmById(this.context.state, unit.realmId);
    return unitPower(def, unit.star, !realm || !isUnpaid(realm.finance));
  }

  /** Zeigt Hieb oder Geschoss und liefert die Spielzeit des Einschlags. */
  private show(soldier: Soldier, to: TilePos, splash: number): number {
    const { unit, def: { role, nation } } = soldier;
    const { state } = this.context;
    soldier.cooldown = STRIKE_SECONDS;
    soldier.foughtAt = state.clock.seconds;
    const seconds = role === 'melee' || role === 'saboteur' ? MELEE_SECONDS
      : Math.max(MELEE_SECONDS, torusDistance(state.map, unit, to) / FLIGHT_SPEED[role]);
    return this.pushStrike({ unitId: unit.id, role, nation, from: unit, to, splash, seconds });
  }

  private pushStrike({ unitId, role, nation, from, to, splash, seconds }: Omit<StrikeState, 'id' | 'startedAt' | 'hitsAt'> & { seconds: number }): number {
    const { state, nextId } = this.context;
    const startedAt = state.clock.seconds;
    const hitsAt = startedAt + seconds;
    state.strikes.push({ id: nextId(), unitId, role, nation, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y }, splash, startedAt, hitsAt });
    return hitsAt;
  }

  /** Mitte der Figur, bei Gebäuden der nächste Punkt der Wand. */
  private aim(from: TilePos, foe: Foe): TilePos {
    if (foe.kind !== 'building') return foe.kind === 'unit' ? foe.unit : foe.citizen;
    const { map } = this.context.state;
    const { x, y, size } = foe.building;
    const clampTo = (value: number, start: number, span: number): number => {
      const offset = ((value - start + span * 1.5) % span) - span / 2;
      return wrap(start + Math.min(size - 0.2, Math.max(0.2, offset)), span);
    };
    return { x: clampTo(from.x, x, map.width), y: clampTo(from.y, y, map.height) };
  }
}
