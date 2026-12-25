import { Fog, Terrain } from '../core/contracts';
import type {
  BuildingId, PlacementCheck, PlacementProblem, SimState, TilePos,
} from '../core/contracts';
import { tileIndex, torusDistance, wrap } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { doorOptions, floodFrom, footprintTiles, isUnbrokenRing, isWalkable, ringTiles, tilePos } from './ground';
import type { Footprint, Region } from './ground';

/** Reihenfolge der Meldungen: Was am Platz selbst liegt, steht vor Stadtlimit und Gold. */
const PROBLEM_ORDER: readonly PlacementProblem[] = [
  'outsideTerritory', 'unexplored', 'water', 'building', 'tooClose', 'nodes', 'rubble', 'unreachable', 'cityLimit', 'gold',
];

/**
 * Bauplatzregeln. Die Prüfung läuft bei jeder Zeigerbewegung, deshalb kommt die Wegsuche zuletzt und
 * das vom Rathaus aus erreichbare Gebiet bleibt gespeichert, bis sich Gebäude oder Wasser ändern.
 */
export class PlacementRules {
  private region: Region | null = null;

  constructor(private readonly state: SimState) {}

  /** Nach jeder Änderung an Gebäuden oder Wasser aufrufen. */
  invalidate(): void {
    this.region = null;
  }

  /** Vom Rathaus aus zu Fuß erreichbares Gebiet, ohne Rathaus null. */
  private reachable(): Region | null {
    const start = this.hallDoor();
    if (start === null) return null;
    this.region ??= floodFrom(this.state.map, start);
    return this.region;
  }

  check(type: BuildingId, rawX: number, rawY: number): PlacementCheck {
    const { map, settlement, finance, rubble } = this.state;
    const { size, cost, maxPerCity } = BUILDINGS[type];
    const place = { x: wrap(Math.floor(rawX), map.width), y: wrap(Math.floor(rawY), map.height), size };
    const footprint = footprintTiles(map, place.x, place.y, size, 0);
    const rubbleTiles = new Set(rubble.map((entry) => tileIndex(map, entry.x, entry.y)));
    const found = new Set<PlacementProblem>();

    const tiles = footprint.map((tile) => {
      const pos = tilePos(map, tile);
      const problems = this.tileProblems(tile, pos, rubbleTiles);
      for (const problem of problems) found.add(problem);
      return { ...pos, ok: problems.length === 0 };
    });
    // Wer auf einem Gebäude steht, ist ihm auch zu nah. Eine Meldung genügt.
    if (found.has('building')) found.delete('tooClose');
    if (maxPerCity !== null && settlement.buildings.filter((b) => b.type === type).length >= maxPerCity) found.add('cityLimit');
    if (finance.gold < cost.gold) found.add('gold');

    const options = doorOptions(map, place, settlement.center);
    const open = options.filter((door) => isWalkable(map, tileIndex(map, door.x, door.y)));
    let door = open.find((option) => this.isClear(option)) ?? open[0] ?? options[0];
    if (found.size === 0) {
      const reachableDoor = this.findDoor(place, footprint, open);
      if (reachableDoor) door = reachableDoor;
      else found.add('unreachable');
    }

    // Ohne einzelne schuldige Kachel ist die ganze Fläche rot.
    const wholeAreaBad = found.size > 0 && tiles.every((tile) => tile.ok);
    return {
      type,
      nation: settlement.nation,
      ...place,
      door,
      problems: PROBLEM_ORDER.filter((problem) => found.has(problem)),
      tiles: wholeAreaBad ? tiles.map((tile) => ({ ...tile, ok: false })) : tiles,
    };
  }

  private tileProblems(tile: number, pos: TilePos, rubbleTiles: ReadonlySet<number>): PlacementProblem[] {
    const { map, settlement, fog } = this.state;
    const problems: PlacementProblem[] = [];
    const middle = { x: pos.x + 0.5, y: pos.y + 0.5 };
    if (torusDistance(map, middle, settlement.center) > settlement.territory) problems.push('outsideTerritory');
    // Was der Nebel verdeckt, darf die Vorschau nicht verraten.
    if (fog.enabled && fog.values[tile] === Fog.Hidden) return [...problems, 'unexplored'];
    if (map.terrain[tile] === Terrain.Water) problems.push('water');
    if (map.buildingAt[tile] !== -1) problems.push('building');
    else if (footprintTiles(map, pos.x, pos.y, 1, 1).some((near) => map.buildingAt[near] !== -1)) problems.push('tooClose');
    if (map.nodeAt[tile] !== -1) problems.push('nodes');
    if (rubbleTiles.has(tile)) problems.push('rubble');
    return problems;
  }

  /**
   * Eine Tür, die vom Rathaus aus erreichbar bleibt, oder null. Auch null, wenn der Bau eine vorhandene Tür
   * oder einen Bürger abschneiden würde.
   */
  private findDoor(place: Footprint, footprint: readonly number[], open: readonly TilePos[]): TilePos | null {
    const { map, settlement, citizens } = this.state;
    const start = this.hallDoor();
    const before = this.reachable();
    if (start === null || !before) return null;
    const tileOf = (pos: TilePos): number => tileIndex(map, pos.x, pos.y);
    const inReach = open.filter((door) => before.tiles[tileOf(door)] === 1);
    if (inReach.length === 0) return null;
    const best = (doors: readonly TilePos[]): TilePos | null => doors.find((door) => this.isClear(door)) ?? doors[0] ?? null;

    // Üblicher Fall: Man kann rundherum gehen, also trennt der Bau nichts ab.
    if (isUnbrokenRing(map, ringTiles(map, place))) return best(inReach);

    const after = floodFrom(map, start, footprint);
    const staysConnected = (pos: TilePos): boolean => {
      const tile = tileOf(pos);
      return before.tiles[tile] !== 1 || after.tiles[tile] === 1;
    };
    const covered = new Set(footprint);
    if (!settlement.buildings.every((b) => staysConnected(b.door))) return null;
    if (!citizens.every((c) => c.inside !== null || covered.has(tileOf(c)) || staysConnected(c))) return null;
    return best(inReach.filter((door) => after.tiles[tileOf(door)] === 1));
  }

  /** Vor der Tür sollen weder Baum noch Fels stehen, wenn es eine Wahl gibt. */
  private isClear(door: TilePos): boolean {
    return this.state.map.nodeAt[tileIndex(this.state.map, door.x, door.y)] === -1;
  }

  private hallDoor(): number | null {
    const { map, settlement } = this.state;
    const hall = settlement.buildings.find((b) => b.type === 'townHall');
    return hall ? tileIndex(map, hall.door.x, hall.door.y) : null;
  }
}
