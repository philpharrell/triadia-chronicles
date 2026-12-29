/** Wer wessen Feind ist, was in Reichweite liegt und wo der nächste Feind steht. */
import type { CitizenState, SettlementState, SimState, TilePos, UnitState } from '../core/contracts';
import { atWar, buildingById, cityOfBuilding } from '../core/realm';
import { tileIndex, torusDistance, wrapDelta } from '../core/torus';
import type { Foe, Soldier } from './soldier';
import { figureOf, foeId } from './soldier';
import { outpostSlots, unitPower } from './stats';

/** Reichweite gilt bis zum Rand der Figur. So erreichen Nahkämpfer auch schräge Nachbarkacheln. */
export const BODY = 0.9;
/** Dasselbe an der Kante eines Gebäudes. */
export const WALL = 0.2;

interface Side { units: UnitState[]; defenders: CitizenState[]; cities: SettlementState[]; manned: Set<number> }

export interface Search {
  /** So weit um die Einheit herum. */
  radius: number;
  /** Höchstabstand vom bewachten Standort. */
  post: TilePos;
  leash: number;
  buildings: boolean;
}

/** Wer Gebäude lieber angreift als Truppen. */
export const prefersBuildings = ({ def: { role } }: Soldier): boolean => role === 'siege' || role === 'saboteur';

export class Battlefield {
  private readonly sides = new Map<number, Side>();

  constructor(private readonly state: SimState) {}

  /** Einmal je Schritt vor dem Kampf. */
  refresh(): void {
    const { realms, units, citizens, cities } = this.state;
    this.sides.clear();
    for (const { id } of realms) {
      const enemies = new Set(realms.filter((other) => atWar(this.state, id, other.id)).map((other) => other.id));
      if (enemies.size === 0) continue;
      const hostile = cities.filter(({ realmId }) => enemies.has(realmId));
      const cityIds = new Set(hostile.map((city) => city.id));
      const troops = units.filter(({ realmId }) => enemies.has(realmId));
      this.sides.set(id, {
        units: troops.filter(({ inside }) => inside === null),
        defenders: citizens.filter(({ task, inside, cityId }) => task === 'defend' && inside === null && cityIds.has(cityId)),
        cities: hostile,
        manned: new Set(troops.flatMap(({ inside }) => (inside === null ? [] : [inside]))),
      });
    }
  }

  /** Ob für dieses Reich gerade irgendwo Krieg ist. */
  isAtWar(realmId: number): boolean { return this.sides.has(realmId); }

  /** Das Ziel eines Angriffsbefehls. Wer sich in einen Außenposten gerettet hat, wird dort belagert. */
  resolve({ kind, id }: { kind: 'unit' | 'building'; id: number }): Foe | null {
    const unit = kind === 'unit' ? this.state.units.find((entry) => entry.id === id) : undefined;
    if (unit && unit.inside === null) return { kind: 'unit', unit };
    const buildingId = kind === 'building' ? id : unit?.inside ?? null;
    const building = buildingById(this.state, buildingId);
    const city = building && cityOfBuilding(this.state, building.id);
    return building && city ? { kind: 'building', building, city } : null;
  }

  /** Lebt, steht, ist nicht geschützt und gehört zu einem Reich, mit dem Krieg herrscht. */
  isFoe(realmId: number, foe: Foe): boolean {
    const { state } = this;
    if (foe.kind === 'unit') return foe.unit.hp > 0 && foe.unit.inside === null && atWar(state, realmId, foe.unit.realmId);
    if (foe.kind === 'citizen') return this.sides.get(realmId)?.defenders.includes(foe.citizen) === true && foe.citizen.task === 'defend';
    const { building, city } = foe;
    return state.map.buildingAt[tileIndex(state.map, building.x, building.y)] === building.id && atWar(state, realmId, city.realmId);
  }

  /** Abstand zum Rand der Figur oder zur Gebäudekante. */
  gap(from: TilePos, foe: Foe): number {
    const { map } = this.state;
    const figure = figureOf(foe);
    if (figure) return Math.max(0, torusDistance(map, from, figure) - BODY);
    if (foe.kind !== 'building') return Infinity;
    const { x, y, size } = foe.building;
    const dx = Math.max(0, Math.abs(wrapDelta(from.x, x + size / 2, map.width)) - size / 2);
    const dy = Math.max(0, Math.abs(wrapDelta(from.y, y + size / 2, map.height)) - size / 2);
    return Math.max(0, Math.hypot(dx, dy) - WALL);
  }

  /** Reichweite samt Bonus, aus einem Außenposten ab dessen Kante. */
  reachOf({ def, fort }: Soldier): number {
    return unitPower(def).range + (fort ? fort.size / 2 : 0);
  }

  isInReach(soldier: Soldier, foe: Foe): boolean { return this.gap(soldier.unit, foe) <= this.reachOf(soldier); }

  /** Nächste Bedrohung. Gebäude nur, wenn keine Truppen da sind, bei Belagerern und Saboteuren umgekehrt. */
  nearest(soldier: Soldier, search: Search): Foe | null {
    const side = this.sides.get(soldier.unit.realmId);
    if (!side) return null;
    if (search.buildings && prefersBuildings(soldier)) {
      return this.nearestBuilding(soldier, side, search) ?? this.nearestFigure(soldier, side, search);
    }
    return this.nearestFigure(soldier, side, search) ?? (search.buildings ? this.nearestBuilding(soldier, side, search) : null);
  }

  private nearestFigure(soldier: Soldier, side: Side, search: Search): Foe | null {
    let best: Foe | null = null;
    let bestGap = search.radius;
    const consider = (foe: Foe): void => {
      const gap = this.gap(soldier.unit, foe);
      if (gap > bestGap || !this.isAllowed(soldier, foe, search)) return;
      best = foe;
      bestGap = gap;
    };
    for (const unit of side.units) if (unit.hp > 0) consider({ kind: 'unit', unit });
    for (const citizen of side.defenders) if (citizen.task === 'defend') consider({ kind: 'citizen', citizen });
    return best;
  }

  /** Besetzte Außenposten zuerst, denn von dort wird geschossen. */
  private nearestBuilding(soldier: Soldier, side: Side, search: Search): Foe | null {
    let best: Foe | null = null;
    let bestScore = Infinity;
    for (const city of side.cities) {
      for (const building of city.buildings) {
        const foe: Foe = { kind: 'building', building, city };
        const gap = this.gap(soldier.unit, foe);
        if (gap > search.radius) continue;
        const score = gap - (outpostSlots(building) > 0 && side.manned.has(building.id) ? search.radius : 0);
        if (score >= bestScore || !this.isAllowed(soldier, foe, search)) continue;
        best = foe;
        bestScore = score;
      }
    }
    return best;
  }

  private isAllowed({ avoid }: Soldier, foe: Foe, { post, leash }: Search): boolean {
    if (avoid && avoid.id === foeId(foe) && avoid.until > this.state.clock.seconds) return false;
    return this.gap(post, foe) <= leash;
  }
}
