import { Fog, Terrain } from '../core/contracts';
import type {
  BuildingId, Facing, PlacementCheck, PlacementProblem, RealmState, SettlementState, SimState, TilePos,
} from '../core/contracts';
import { cityById, playerRealm, realmOf } from '../core/realm';
import { tileIndex, wrap } from '../core/torus';
import { BUILDINGS } from '../data/buildings';
import { FOUNDING_SUPPLIES } from '../data/rules';
import { centerOf, doorOptions, floodFrom, footprintTiles, isUnbrokenRing, isWalkable, ringTiles, tilePos } from './ground';
import type { DoorOption, Footprint, Region } from './ground';
import { isNearCity, ownerOf } from './territory';

/** Reihenfolge der Meldungen: Was am Platz selbst liegt, steht vor Stadtlimit und Gold. */
const PROBLEM_ORDER: readonly PlacementProblem[] = [
  'outsideTerritory', 'nearCity', 'unexplored', 'water', 'building', 'doorway', 'nodes', 'rubble',
  'unreachable', 'doorBlocked', 'cityLimit', 'supplies', 'gold',
];

/** Daran scheitert ein Platz nicht, sondern nur dieser Augenblick. */
const PASSING: ReadonlySet<PlacementProblem> = new Set(['cityLimit', 'supplies', 'gold']);
/** So lange gilt eine Suche nach freien Plätzen. Bäume und Nebel ändern sich langsam. */
const ROOM_SECONDS = 10;

/** Gründung: `home` ist die Heimat des Gründers. Mit `prepaid` sind Vorräte und Gold schon abgezogen. */
export interface FoundingPlan { founderId: number; home: SettlementState; prepaid: boolean }

export interface CheckOptions {
  founding?: FoundingPlan | null;
  /** Gewählte Eingangsseite. Ohne Angabe die Seite zum Rathaus. */
  facing?: Facing | undefined;
  /** Wer bauen will, ohne Angabe der Spieler. */
  realm?: RealmState;
}

/**
 * Bauplatzregeln. Die Prüfung läuft bei jeder Zeigerbewegung, deshalb kommt die Wegsuche zuletzt und
 * das vom Rathaus aus erreichbare Gebiet bleibt gespeichert, bis sich Gebäude oder Wasser ändern.
 */
export class PlacementRules {
  /** Je Rathaustür. */
  private readonly regions = new Map<number, Region>();

  /** Je Stadt und Grundfläche. */
  private readonly room = new Map<string, { free: boolean; until: number }>();

  constructor(private readonly state: SimState) {}

  /** Nach jeder Änderung an Gebäuden oder Wasser aufrufen. */
  invalidate(): void {
    this.regions.clear();
    this.room.clear();
  }

  hasRoom(city: SettlementState, type: BuildingId): boolean {
    const { id, center, territory, outposts } = city;
    const { size } = BUILDINGS[type];
    const { seconds } = this.state.clock;
    const key = `${id}:${size}`;
    const known = this.room.get(key);
    if (known && seconds < known.until) return known.free;
    const free = [{ ...center, radius: territory }, ...outposts].some((area) => this.search(type, city, area, Math.ceil(area.radius)));
    this.room.set(key, { free, until: seconds + ROOM_SECONDS });
    return free;
  }

  private search(type: BuildingId, city: SettlementState, center: TilePos, reach: number): boolean {
    const realm = realmOf(this.state, city);
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const { cityId: owner, problems } = this.check(type, center.x + dx, center.y + dy, { realm });
        if (owner === city.id && problems.every((problem) => PASSING.has(problem))) return true;
      }
    }
    return false;
  }

  private regionFrom(start: number): Region {
    const known = this.regions.get(start);
    if (known) return known;
    const region = floodFrom(this.state.map, start);
    this.regions.set(start, region);
    return region;
  }

  check(
    type: BuildingId, rawX: number, rawY: number, { founding = null, facing, realm = playerRealm(this.state) }: CheckOptions = {},
  ): PlacementCheck {
    const { map, cities, rubble } = this.state;
    const { size, cost, maxPerCity } = BUILDINGS[type];
    const place = { x: wrap(Math.floor(rawX), map.width), y: wrap(Math.floor(rawY), map.height), size };
    const middle = centerOf(map, place);
    const owner = founding ? founding.home : ownerOf(map, cities, middle);
    // Fremdes Gebiet zählt wie herrenloses: Dort darf man nicht bauen.
    const city = owner?.realmId === realm.id ? owner : null;
    // Den Nebel gibt es nur für den Spieler.
    const isFoggy = realm === playerRealm(this.state);
    const footprint = footprintTiles(map, place.x, place.y, size, 0);
    const rubbleTiles = new Set(rubble.map((entry) => tileIndex(map, entry.x, entry.y)));
    // Wand an Wand ist erlaubt, nur vor einer Tür muss Platz bleiben.
    const doorTiles = new Set(cities.flatMap(({ buildings }) => buildings.map((b) => tileIndex(map, b.door.x, b.door.y))));
    const found = new Set<PlacementProblem>();

    const tiles = footprint.map((tile) => {
      const pos = tilePos(map, tile);
      const problems = this.tileProblems(tile, rubbleTiles, doorTiles, isFoggy);
      if (!founding && (!city || ownerOf(map, cities, { x: pos.x + 0.5, y: pos.y + 0.5 }) !== city)) problems.unshift('outsideTerritory');
      for (const problem of problems) found.add(problem);
      return { ...pos, ok: problems.length === 0 };
    });
    if (founding) {
      // Ein Dorf im Nebel verrät die Vorschau nicht.
      if (!found.has('unexplored') && isNearCity(map, cities, middle)) found.add('nearCity');
      if (!founding.prepaid) {
        const { wood, stone, food, gold } = FOUNDING_SUPPLIES;
        const { stock } = founding.home.storage;
        if (stock.wood < wood || stock.stone < stone || stock.food < food) found.add('supplies');
        if (realm.finance.gold < gold) found.add('gold');
      }
    } else {
      if (city && maxPerCity !== null && city.buildings.filter((b) => b.type === type).length >= maxPerCity) found.add('cityLimit');
      if (realm.finance.gold < cost.gold) found.add('gold');
    }

    const both = doorOptions(map, place, city?.center ?? middle);
    const options = facing ? both.filter((option) => option.facing === facing) : both;
    const open = options.filter((door) => isWalkable(map, tileIndex(map, door.x, door.y)));
    let door = open.find((option) => this.isClear(option)) ?? open[0] ?? options[0] ?? both[0];
    if ([...found].every((problem) => PASSING.has(problem)) && city) {
      const reachableDoor = this.findDoor(city, place, footprint, open);
      if (reachableDoor) door = reachableDoor;
      else {
        const turned = both.filter((option) => !options.includes(option) && isWalkable(map, tileIndex(map, option.x, option.y)));
        found.add(this.findDoor(city, place, footprint, turned) ? 'doorBlocked' : 'unreachable');
      }
    }

    // Ohne einzelne schuldige Kachel ist die ganze Fläche rot.
    const wholeAreaBad = found.size > 0 && tiles.every((tile) => tile.ok);
    return {
      cityId: city?.id ?? null,
      founderId: founding?.founderId ?? null,
      type,
      nation: realm.nation,
      ...place,
      door: { x: door.x, y: door.y },
      facing: door.facing,
      problems: PROBLEM_ORDER.filter((problem) => found.has(problem)),
      tiles: wholeAreaBad ? tiles.map((tile) => ({ ...tile, ok: false })) : tiles,
    };
  }

  private tileProblems(
    tile: number, rubbleTiles: ReadonlySet<number>, doorTiles: ReadonlySet<number>, isFoggy: boolean,
  ): PlacementProblem[] {
    const { map, fog } = this.state;
    // Was der Nebel verdeckt, darf die Vorschau nicht verraten.
    if (isFoggy && fog.enabled && fog.values[tile] === Fog.Hidden) return ['unexplored'];
    const problems: PlacementProblem[] = [];
    if (map.terrain[tile] === Terrain.Water) problems.push('water');
    if (map.buildingAt[tile] !== -1) problems.push('building');
    if (doorTiles.has(tile)) problems.push('doorway');
    if (map.nodeAt[tile] !== -1) problems.push('nodes');
    if (rubbleTiles.has(tile)) problems.push('rubble');
    return problems;
  }

  /**
   * Eine Tür, die vom Rathaus aus erreichbar bleibt, oder null. Auch null, wenn der Bau eine vorhandene Tür,
   * einen Bürger oder eine Einheit abschneiden würde.
   */
  private findDoor(
    city: SettlementState, place: Footprint, footprint: readonly number[], open: readonly DoorOption[],
  ): DoorOption | null {
    const { map, cities, citizens, units } = this.state;
    const hall = city.buildings.find((b) => b.type === 'townHall');
    if (!hall) return null;
    const start = tileIndex(map, hall.door.x, hall.door.y);
    const before = this.regionFrom(start);
    const tileOf = (pos: TilePos): number => tileIndex(map, pos.x, pos.y);
    const inReach = open.filter((door) => before.tiles[tileOf(door)] === 1);
    if (inReach.length === 0) return null;
    const best = (doors: readonly DoorOption[]): DoorOption | null => doors.find((door) => this.isClear(door)) ?? doors[0] ?? null;

    // Üblicher Fall: Man kann rundherum gehen, also trennt der Bau nichts ab.
    if (isUnbrokenRing(map, ringTiles(map, place))) return best(inReach);

    const after = floodFrom(map, start, footprint);
    const staysConnected = (pos: TilePos): boolean => {
      const tile = tileOf(pos);
      return before.tiles[tile] !== 1 || after.tiles[tile] === 1;
    };
    const covered = new Set(footprint);
    if (!cities.every(({ buildings }) => buildings.every((b) => staysConnected(b.door)))) return null;
    if (![...citizens, ...units].every((one) => one.inside !== null || covered.has(tileOf(one)) || staysConnected(one))) return null;
    return best(inReach.filter((door) => after.tiles[tileOf(door)] === 1));
  }

  /** Vor der Tür sollen weder Baum noch Fels stehen, wenn es eine Wahl gibt. */
  private isClear(door: TilePos): boolean {
    return this.state.map.nodeAt[tileIndex(this.state.map, door.x, door.y)] === -1;
  }

  /** Der Gründer samt Heimatstadt, oder null, wenn es ihn nicht gibt. */
  founding(founderId: number, prepaid: boolean): FoundingPlan | null {
    const founder = this.state.citizens.find(({ id }) => id === founderId);
    const home = cityById(this.state, founder?.cityId ?? null);
    return home ? { founderId, home, prepaid } : null;
  }
}
