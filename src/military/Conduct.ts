/** Was eine Einheit in jedem Schritt tut: Befehl ausführen, Feinde stellen, Verwundete versorgen, zurückkehren. */
import type { SimState, TilePos } from '../core/contracts';
import { torusDistance } from '../core/torus';
import { lookAt } from '../citizens/movement';
import type { Battlefield } from './Battlefield';
import { BODY, prefersBuildings, WALL } from './Battlefield';
import type { Combat } from './Combat';
import type { Formation } from './formation';
import type { Garrisons } from './Garrisons';
import type { March } from './March';
import type { Foe, Soldier } from './soldier';
import { figureOf, foeId, isFlying } from './soldier';

/** So weit bemerkt eine Einheit Feinde, Schützen mindestens etwas über ihre Reichweite hinaus. */
export const ALERT_RADIUS = 6;
/** So weit entfernt sie sich ohne Befehl von ihrem Standort. */
export const LEASH = 11;
const SEARCH_SECONDS = 0.4;
const STAND_SECONDS = 0.5;
/** Ein unerreichbares Ziel bleibt so lange unbeachtet. */
const AVOID_SECONDS = 6;
/** Abstand zum Rand der Reichweite beim Aussuchen des Standplatzes. */
const REACH_MARGIN = 0.25;
/** Weiter gehen Heiler ohne Befehl nicht zu einem Verwundeten. */
const CARE_RADIUS = 7;
/** Kratzer sind kein Fall für den Heiler. */
const WOUNDED_SHARE = 0.97;
/** In dieser Nähe zum Ziel geht jeder wieder sein eigenes Tempo. */
const CHARGE_RADIUS = 9;

export class Conduct {
  /** Standplätze im Kampf, damit sich niemand stapelt. */
  private readonly stands = new Map<number, Soldier>();

  constructor(
    private readonly state: SimState,
    private readonly soldiers: ReadonlyMap<number, Soldier>,
    private readonly march: March,
    private readonly field: Battlefield,
    private readonly combat: Combat,
    private readonly formation: Formation,
    private readonly garrisons: Garrisons,
  ) {}

  act(soldier: Soldier, dt: number): void {
    const { unit } = soldier;
    unit.prevX = unit.x;
    unit.prevY = unit.y;
    unit.moving = false;
    unit.activity = 'idle';
    soldier.cooldown = Math.max(0, soldier.cooldown - dt);
    soldier.searchIn -= dt;
    soldier.standIn -= dt;
    if (unit.inside !== null) this.watch(soldier);
    else if (!this.march.leaveBuilding(soldier, dt)) this.follow(soldier, dt);
    if (unit.moving && unit.activity === 'idle') unit.activity = 'walk';
  }

  /** Vergisst Ziel und Standplatz, vor jedem neuen Befehl. */
  disengage(soldier: Soldier): void {
    soldier.foe = null;
    this.leaveStand(soldier);
  }

  /** Plätze gefallener Einheiten werden frei. */
  beginTick(): void {
    for (const [tile, soldier] of this.stands) if (this.soldiers.get(soldier.unit.id) !== soldier) this.stands.delete(tile);
  }

  /** Beendet den Befehl. Der Standort ist ab jetzt hier. */
  settle(soldier: Soldier): void {
    const { unit } = soldier;
    unit.order = null;
    const here = soldier.stand === -1 ? this.march.tileOf(unit) : soldier.stand;
    this.disengage(soldier);
    this.march.halt(soldier);
    this.march.setPace(soldier);
    soldier.rally = -1;
    soldier.post = this.formation.spotNear(soldier, here, (tile) => this.isPost(tile, soldier));
  }

  /** Ob ein anderer diese Kachel bewacht oder ansteuert. */
  isPost(tile: number, except: Soldier | null = null): boolean {
    for (const other of this.soldiers.values()) {
      if (other !== except && other.post === tile && other.unit.inside === null) return true;
    }
    return false;
  }

  /** Wessen Außenposten gefallen oder geschlossen ist, der steht am Ende des Schritts davor. */
  leaveRuins(): void {
    for (const soldier of this.soldiers.values()) {
      if (soldier.unit.inside === null || (soldier.fort && this.garrisons.isOpen(soldier.fort))) continue;
      this.garrisons.release(soldier);
      this.settle(soldier);
    }
  }

  private follow(soldier: Soldier, dt: number): void {
    const { unit } = soldier;
    const { order } = unit;
    if (order?.kind === 'attack') this.assault(soldier, order.target, dt);
    else if (order?.kind === 'garrison') this.enter(soldier, order.buildingId, dt);
    else if (order?.kind === 'move') this.travel(soldier, order, dt);
    else if (!this.tend(soldier, dt) && !this.guard(soldier, dt)) this.goOn(soldier, dt);
  }

  /** Aus dem Außenposten heraus wird nur geschossen. */
  private watch(soldier: Soldier): void {
    const { unit } = soldier;
    if (!this.field.isAtWar(unit.realmId)) {
      unit.order = null;
      return;
    }
    let foe = unit.order?.kind === 'attack' ? this.field.resolve(unit.order.target) : null;
    if (foe && !(this.field.isFoe(unit.realmId, foe) && this.field.isInReach(soldier, foe))) foe = null;
    if (!foe) {
      unit.order = null;
      foe = this.seek(soldier, unit, this.field.reachOf(soldier));
    }
    if (foe && this.field.isInReach(soldier, foe)) this.strike(soldier, foe);
  }

  private assault(soldier: Soldier, target: { kind: 'unit' | 'building'; id: number }, dt: number): void {
    const { unit } = soldier;
    const foe = this.field.resolve(target);
    if (!foe || !this.field.isFoe(unit.realmId, foe)) {
      this.settle(soldier);
      return;
    }
    // Das Ziel hat sich in einen Außenposten gerettet.
    if (target.kind === 'unit' && foe.kind === 'building') unit.order = { kind: 'attack', target: { kind: 'building', id: foe.building.id } };
    if (this.field.gap(unit, foe) < CHARGE_RADIUS) this.march.setPace(soldier);
    if (this.tend(soldier, dt, true)) return;
    // Vor und an einem Gebäude stellen Soldaten zuerst jeden Feind in der Nähe. Belagerer bleiben am Ziel.
    if (foe.kind === 'building' && !prefersBuildings(soldier)) {
      if (this.guard(soldier, dt, false)) return;
      soldier.post = this.march.tileOf(unit);
    }
    // Weit weg folgen alle demselben Weg, erst am Ziel sucht sich jeder seinen Platz.
    if (soldier.rally !== -1) {
      if (this.field.gap(unit, foe) > CHARGE_RADIUS && this.march.walk(soldier, soldier.rally, dt) === 'walking') return;
      soldier.rally = -1;
    }
    if (!this.engage(soldier, foe, dt)) this.settle(soldier);
  }

  private enter(soldier: Soldier, buildingId: number, dt: number): void {
    const fort = this.garrisons.find(soldier.unit.realmId, buildingId);
    if (!fort) {
      this.settle(soldier);
      return;
    }
    const walk = this.march.walk(soldier, this.march.tileOf(fort.door), dt);
    if (walk === 'unreachable') this.settle(soldier);
    else if (walk === 'arrived') {
      this.disengage(soldier);
      this.garrisons.admit(soldier, fort);
    }
  }

  private travel(soldier: Soldier, goal: TilePos, dt: number): void {
    const tile = this.march.tileOf(goal);
    this.strikeInPassing(soldier);
    const walk = this.march.walk(soldier, tile, dt);
    if (walk === 'walking') return;
    if (walk === 'unreachable') {
      // Das Ziel wurde zugebaut oder abgeschnitten: so nah heran wie möglich.
      const next = this.march.nearestReachable(soldier, tile, ALERT_RADIUS);
      if (next !== -1 && next !== tile) {
        soldier.unit.order = { kind: 'move', ...this.march.centerOf(next) };
        return;
      }
    }
    this.settle(soldier);
  }

  /** Ohne Befehl zurück zum Standort, auf Patrouille weiter zum nächsten Wendepunkt. */
  private goOn(soldier: Soldier, dt: number): void {
    const { unit } = soldier;
    const { order } = unit;
    if (order?.kind !== 'patrol') {
      if (this.march.walk(soldier, soldier.post, dt) !== 'unreachable') return;
      if (this.march.canStand(soldier, this.march.tileOf(unit))) this.settle(soldier);
      return;
    }
    const next = order.route[order.step];
    const walk = next ? this.march.walk(soldier, this.march.tileOf(next), dt) : 'unreachable';
    soldier.post = this.march.tileOf(unit);
    if (walk === 'walking') return;
    const step = (order.step + 1) % Math.max(1, order.route.length);
    const other = order.route[step];
    if (walk === 'unreachable' && !(other && this.march.canReach(soldier, this.march.tileOf(other)))) this.settle(soldier);
    else unit.order = { ...order, step };
  }

  /** Unterwegs bleibt niemand stehen, trifft aber, was in Reichweite kommt. */
  private strikeInPassing(soldier: Soldier): void {
    const { unit, def } = soldier;
    if (def.role === 'healer' || !this.field.isAtWar(unit.realmId)) return;
    const foe = this.seek(soldier, unit, this.field.reachOf(soldier), false);
    if (foe && this.field.isInReach(soldier, foe)) this.strike(soldier, foe);
  }

  /** Stellt Feinde in der Nähe. Liefert false, wenn nichts zu tun ist. */
  private guard(soldier: Soldier, dt: number, buildings = true): boolean {
    if (!this.field.isAtWar(soldier.unit.realmId)) {
      if (soldier.foe) this.disengage(soldier);
      return false;
    }
    const reach = this.field.reachOf(soldier);
    const radius = soldier.holding ? reach : Math.max(ALERT_RADIUS, reach + 1);
    const foe = this.seek(soldier, this.march.centerOf(soldier.post), radius, buildings);
    if (!foe) return false;
    if (soldier.holding) {
      if (!this.field.isInReach(soldier, foe)) return false;
      this.strike(soldier, foe);
      return true;
    }
    if (this.engage(soldier, foe, dt)) return true;
    soldier.avoid = { id: foeId(foe), until: this.state.clock.seconds + AVOID_SECONDS };
    this.disengage(soldier);
    return false;
  }

  /** Behält ein Ziel in Reichweite, sonst zählt bei jeder Umschau die nächste Bedrohung. */
  private seek(soldier: Soldier, post: TilePos, radius: number, buildings = true): Foe | null {
    const { field } = this;
    const { unit, foe } = soldier;
    const isValid = foe !== null && (buildings || foe.kind !== 'building') && field.isFoe(unit.realmId, foe) && field.gap(post, foe) <= LEASH;
    if (isValid) {
      const isFavourite = (foe.kind === 'building') === prefersBuildings(soldier);
      if (soldier.searchIn > 0 || (isFavourite && field.isInReach(soldier, foe))) return foe;
    } else if (foe) this.disengage(soldier);
    else if (soldier.searchIn > 0) return null;
    soldier.searchIn = SEARCH_SECONDS;
    const next = field.nearest(soldier, { radius, post, leash: LEASH, buildings });
    // Wer von außerhalb seiner Sicht beschossen wird, behält den Schützen im Auge.
    soldier.foe = next ?? (isValid ? foe : null);
    return soldier.foe;
  }

  /** Geht auf einen freien Platz in Reichweite und schlägt zu. Liefert false, wenn das Ziel nicht zu erreichen ist. */
  private engage(soldier: Soldier, foe: Foe, dt: number): boolean {
    const { unit } = soldier;
    const near = this.field.isInReach(soldier, foe);
    const here = this.march.tileOf(unit);
    if (near) this.strike(soldier, foe);
    if (near && this.takeStand(soldier, here, foe)) {
      this.march.halt(soldier);
      return true;
    }
    const stand = this.standFor(soldier, foe);
    // Alle Plätze am Ziel sind besetzt: aus der Nähe mitkämpfen oder dahinter warten.
    if (stand === -1) return near || (soldier.crowded && this.closeIn(soldier, foe, dt));
    if (this.march.walk(soldier, stand, dt) !== 'unreachable') return true;
    this.leaveStand(soldier);
    return near;
  }

  private strike(soldier: Soldier, foe: Foe): void {
    soldier.unit.activity = 'fight';
    lookAt(this.state, soldier.unit, figureOf(foe) ?? this.middleOf(foe, soldier.unit));
    this.combat.attack(soldier, foe);
  }

  private closeIn(soldier: Soldier, foe: Foe, dt: number): boolean {
    const goal = this.march.tileOf(foe.kind === 'building' ? foe.building.door : figureOf(foe) ?? soldier.unit);
    const tile = this.march.nearestReachable(soldier, goal, ALERT_RADIUS);
    if (tile === -1 || torusDistance(this.state.map, soldier.unit, this.march.centerOf(tile)) < ALERT_RADIUS / 2) return tile !== -1;
    return this.march.walk(soldier, tile, dt) !== 'unreachable';
  }

  private middleOf(foe: Foe, fallback: TilePos): TilePos {
    return foe.kind === 'building' ? { x: foe.building.x + foe.building.size / 2, y: foe.building.y + foe.building.size / 2 } : fallback;
  }

  /** Der nächste freie Platz, von dem aus das Ziel in Reichweite liegt, oder -1. */
  private standFor(soldier: Soldier, foe: Foe): number {
    const id = foeId(foe);
    const reach = this.field.reachOf(soldier) - REACH_MARGIN;
    const fits = (tile: number): boolean => this.field.gap(this.march.centerOf(tile), foe) <= reach;
    if (soldier.standFor === id && (soldier.standIn > 0 || (soldier.stand !== -1 && fits(soldier.stand)))) return soldier.stand;
    this.leaveStand(soldier);
    soldier.standFor = id;
    soldier.standIn = STAND_SECONDS;
    const middle = foe.kind === 'building' ? this.middleOf(foe, soldier.unit) : figureOf(foe) ?? soldier.unit;
    const span = Math.ceil(reach + (foe.kind === 'building' ? foe.building.size / 2 + WALL : BODY)) + 1;
    let best = -1;
    let bestScore = Infinity;
    soldier.crowded = false;
    for (let dy = -span; dy <= span; dy += 1) {
      for (let dx = -span; dx <= span; dx += 1) {
        const pos = { x: middle.x + dx, y: middle.y + dy };
        const tile = this.march.tileOf(pos);
        if (!this.march.canStand(soldier, tile)) continue;
        if (this.stands.has(tile)) {
          soldier.crowded ||= fits(tile) && this.march.canReach(soldier, tile);
          continue;
        }
        const rough = !isFlying(soldier) && this.march.nav.paths.isRough(tile) ? 1 : 0;
        const score = torusDistance(this.state.map, soldier.unit, this.march.centerOf(tile)) + rough;
        if (score >= bestScore || !fits(tile) || !this.march.canReach(soldier, tile)) continue;
        best = tile;
        bestScore = score;
      }
    }
    if (best !== -1) this.takeStand(soldier, best, foe);
    return best;
  }

  private takeStand(soldier: Soldier, tile: number, foe: Foe): boolean {
    const holder = this.stands.get(tile);
    if (holder && holder !== soldier) return false;
    if (soldier.stand !== tile) this.leaveStand(soldier);
    soldier.stand = tile;
    soldier.standFor = foeId(foe);
    this.stands.set(tile, soldier);
    return true;
  }

  private leaveStand(soldier: Soldier): void {
    if (this.stands.get(soldier.stand) === soldier) this.stands.delete(soldier.stand);
    soldier.stand = -1;
    soldier.standFor = -1;
    soldier.standIn = 0;
  }

  /** Heiler: der am schwersten Verwundete in der Nähe. Mit Angriffsbefehl nur, wer schon in Reichweite ist. */
  private tend(soldier: Soldier, dt: number, onlyInReach = false): boolean {
    if (soldier.def.role !== 'healer') return false;
    const { map } = this.state;
    const { unit, def } = soldier;
    const radius = onlyInReach ? def.range : CARE_RADIUS;
    let friend: Soldier | null = null;
    for (const other of this.soldiers.values()) {
      if (other === soldier || other.unit.realmId !== unit.realmId || other.unit.inside !== null) continue;
      if (other.unit.hp >= other.unit.maxHp * WOUNDED_SHARE || torusDistance(map, unit, other.unit) > radius) continue;
      if (!friend || other.unit.hp / other.unit.maxHp < friend.unit.hp / friend.unit.maxHp) friend = other;
    }
    if (!friend) return false;
    this.disengage(soldier);
    if (torusDistance(map, unit, friend.unit) > def.range) return this.march.walk(soldier, this.march.tileOf(friend.unit), dt) !== 'unreachable';
    this.march.halt(soldier);
    lookAt(this.state, unit, friend.unit);
    this.combat.heal(soldier, friend);
    unit.activity = 'heal';
    return true;
  }
}
