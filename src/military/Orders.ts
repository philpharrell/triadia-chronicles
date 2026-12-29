/** Befehle des Spielers und der Nachbarn: prüfen, verteilen, losschicken. */
import type { CommandResult, PointTarget, SimState, TilePos } from '../core/contracts';
import { atWar, buildingById, cityOfBuilding } from '../core/realm';
import { targetPosition } from '../core/selection';
import { SNAP_RADIUS } from '../data/rules';
import type { Battlefield } from './Battlefield';
import { BODY } from './Battlefield';
import type { Conduct } from './Conduct';
import type { Formation, Place } from './formation';
import type { Garrisons } from './Garrisons';
import type { March } from './March';
import type { Foe, Soldier } from './soldier';
import { figureOf, isFlying } from './soldier';
import { freeSlots, garrisonOf, outpostSlots } from './stats';

export class Orders {
  constructor(
    private readonly state: SimState,
    private readonly soldiers: ReadonlyMap<number, Soldier>,
    private readonly march: March,
    private readonly field: Battlefield,
    private readonly formation: Formation,
    private readonly garrisons: Garrisons,
    private readonly conduct: Conduct,
  ) {}

  command(ids: readonly number[], target: PointTarget, patrol: boolean): number {
    const group = this.pick(ids);
    const [first] = group;
    if (!first) return 0;
    const { realmId } = first.unit;
    if (!patrol && (target.kind === 'unit' || target.kind === 'building')) {
      const owner = this.ownerOf(target);
      if (owner !== null && owner !== realmId) return atWar(this.state, realmId, owner) ? this.attack(group, target) : 0;
      const building = target.kind === 'building' ? buildingById(this.state, target.id) : null;
      if (building && outpostSlots(building) > 0 && building.construction >= 1) return this.occupy(group, building.id);
    }
    const at = targetPosition(this.state, target);
    return at ? this.send(group, at, patrol) : 0;
  }

  stop(ids: readonly number[]): void {
    for (const soldier of this.pick(ids)) {
      if (soldier.unit.inside !== null) {
        soldier.unit.order = null;
        this.conduct.disengage(soldier);
        continue;
      }
      this.conduct.disengage(soldier);
      this.conduct.settle(soldier);
      soldier.holding = true;
    }
  }

  vacate(buildingId: number): CommandResult {
    const building = buildingById(this.state, buildingId);
    if (!building || outpostSlots(building) === 0) return { ok: false, reason: 'notFound' };
    const inside = this.pick(garrisonOf(this.state, buildingId).map(({ id }) => id));
    const underway = [...this.soldiers.values()].filter(({ unit: { order } }) => order?.kind === 'garrison' && order.buildingId === buildingId);
    if (inside.length + underway.length === 0) return { ok: false, reason: 'notAllowed' };
    for (const soldier of inside) this.garrisons.release(soldier);
    for (const soldier of [...inside, ...underway]) this.conduct.settle(soldier);
    return { ok: true };
  }

  private pick(ids: readonly number[]): Soldier[] {
    return [...new Set(ids)].flatMap((id) => this.soldiers.get(id) ?? []);
  }

  private ownerOf(target: { kind: 'unit' | 'building'; id: number }): number | null {
    if (target.kind === 'unit') return this.state.units.find(({ id }) => id === target.id)?.realmId ?? null;
    return cityOfBuilding(this.state, target.id)?.realmId ?? null;
  }

  /** Neuer Befehl: Altes ist vergessen, wer drinnen steht, kommt heraus. */
  private prepare(soldier: Soldier): void {
    if (soldier.unit.inside !== null) this.garrisons.release(soldier);
    this.conduct.disengage(soldier);
    this.march.halt(soldier);
    soldier.rally = -1;
    soldier.holding = false;
    soldier.avoid = null;
  }

  /** Die Gruppe geht im Tempo der Langsamsten, damit sie gemeinsam ankommt. */
  private keepPace(group: readonly Soldier[]): void {
    const slowest = Math.min(...group.map(({ def }) => def.speed));
    for (const soldier of group) this.march.setPace(soldier, slowest);
  }

  private attack(group: readonly Soldier[], target: { kind: 'unit' | 'building'; id: number }): number {
    const foe = this.field.resolve(target);
    if (!foe) return 0;
    const willing = group.filter((soldier) => this.canStrike(soldier, foe));
    for (const soldier of willing) {
      // Aus dem Außenposten heraus trifft mancher schon von hier.
      if (soldier.unit.inside === null || !this.field.isInReach(soldier, foe)) this.prepare(soldier);
      soldier.unit.order = { kind: 'attack', target: { kind: target.kind, id: target.id } };
    }
    this.keepPace(willing);
    this.rally(willing.filter(({ unit }) => unit.inside === null), foe);
    return willing.length;
  }

  /** Eine Suche für alle: Sonst liefe die halbe Gruppe auf der anderen Seite um die Welt. */
  private rally(group: readonly Soldier[], foe: Foe): void {
    const walkers = group.filter((soldier) => !isFlying(soldier));
    const [first] = walkers;
    if (!first) return;
    const goal = this.march.tileOf(foe.kind === 'building' ? foe.building.door : figureOf(foe) ?? first.unit);
    const tile = this.march.nearestReachable(first, goal, SNAP_RADIUS);
    if (tile === -1) return;
    const starts = walkers.map((soldier) => this.march.startOf(soldier));
    this.march.nav.paths.findShared(starts, tile).forEach((path, i) => {
      const soldier = walkers[i];
      const start = starts[i];
      if (!soldier || !path || start === undefined) return;
      soldier.rally = tile;
      this.march.nav.follow(soldier, [start, ...path], tile);
    });
  }

  /** Ob es einen Platz gibt, zu dem sie gelangt und von dem aus sie trifft. */
  private canStrike(soldier: Soldier, foe: Foe): boolean {
    if (soldier.fort && this.field.isInReach(soldier, foe)) return true;
    const from = this.outside(soldier);
    const figure = figureOf(foe);
    if (figure) {
      const tile = this.march.tileOf(figure);
      return this.march.nearestReachable(from, tile, soldier.def.range + BODY) !== -1;
    }
    if (foe.kind !== 'building') return false;
    const { x, y, size } = foe.building;
    return this.march.nearestReachable(from, this.march.tileOf({ x: x + size / 2, y: y + size / 2 }), soldier.def.range + size) !== -1;
  }

  /** Wer drinnen steht, rechnet ab der Tür. */
  private outside(soldier: Soldier): Soldier {
    const { fort } = soldier;
    if (!fort) return soldier;
    const unit = { ...soldier.unit, ...this.march.centerOf(this.march.tileOf(fort.door)) };
    return { ...soldier, unit, figure: unit };
  }

  private occupy(group: readonly Soldier[], buildingId: number): number {
    const [first] = group;
    const fort = first && this.garrisons.find(first.unit.realmId, buildingId);
    if (!fort) return 0;
    const door = this.march.tileOf(fort.door);
    // Wer schon drin ist oder dorthin geht, behält seinen Platz.
    const isSettled = ({ unit: { inside, order } }: Soldier): boolean => (
      inside === buildingId || (order?.kind === 'garrison' && order.buildingId === buildingId)
    );
    const archers = group.filter(({ def }) => def.role === 'ranged');
    const settled = archers.filter(isSettled);
    const coming = archers.filter((soldier) => {
      return !isSettled(soldier) && this.march.nearestReachable(this.outside(soldier), door, 0) !== -1;
    }).slice(0, freeSlots(this.state, fort));
    for (const soldier of coming) {
      this.prepare(soldier);
      this.march.setPace(soldier);
      soldier.unit.order = { kind: 'garrison', buildingId };
    }
    return settled.length + coming.length;
  }

  private send(group: readonly Soldier[], at: TilePos, patrol: boolean): number {
    const members = new Set(group);
    const others = new Set([...this.soldiers.values()].flatMap((soldier) => (
      members.has(soldier) || soldier.unit.inside !== null ? [] : [soldier.post]
    )));
    // Vor der Planung hinaus, damit jeder von seiner wirklichen Stelle aus losgeht.
    for (const soldier of group) if (soldier.unit.inside !== null) this.garrisons.release(soldier);
    const places = this.formation.plan(group, at, (tile) => others.has(tile));
    this.keepPace([...places.keys()]);
    for (const [soldier, place] of places) this.dispatch(soldier, place, patrol);
    return places.size;
  }

  private dispatch(soldier: Soldier, { tile, path }: Place, patrol: boolean): void {
    const { unit } = soldier;
    const pace = soldier.pace;
    this.prepare(soldier);
    soldier.pace = pace;
    const goal = this.march.centerOf(tile);
    const start = this.march.centerOf(this.march.tileOf(unit));
    unit.order = patrol ? { kind: 'patrol', route: [start, goal], step: 1 } : { kind: 'move', ...goal };
    soldier.post = patrol ? this.march.tileOf(unit) : tile;
    if (path) this.march.nav.follow(soldier, path, tile);
  }
}
