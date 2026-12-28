/** Kriminelle: schleichen herein, stehlen oder beschädigen etwas und fliehen aus der Stadt. */
import type { BuildingState, CityService, CriminalState, SimContext, SimSystem } from '../../core/contracts';
import { Fog } from '../../core/contracts';
import { torusDistance, wrap } from '../../core/torus';
import type { Home } from '../../citizens/home';
import { tileCenter, travel } from '../../citizens/movement';
import type { Navigator } from '../../citizens/navigation';
import { isDepot, isSite } from '../../citizens/town';
import type { Traveller } from '../../citizens/worker';
import type { Mischief } from './loot';
import { chooseMischief, goldLoot, goodsLoot, VANDALISM_DAMAGE } from './loot';

/** Darunter ist die Stadt sicher. */
export const MIN_CRIME = 10;
/** Mittlerer Abstand zweier Taten bei Kriminalität 100. Bei 25 dauert es viermal so lange. */
export const CRIME_SECONDS = 70;
/** Je so viel Kriminalität darf ein weiterer Krimineller zugleich unterwegs sein. */
export const CRIME_PER_ROGUE = 35;
export const DEED_SECONDS = 4;
export const SNEAK_PACE = 0.75;
export const FLEE_PACE = 1.1;
/** So weit außerhalb des Hoheitsgebiets kommen und verschwinden sie. */
export const HIDEOUT_MARGIN = { min: 2, max: 6 } as const;

const HIDEOUT_ATTEMPTS = 40;

interface Rogue extends Traveller {
  readonly figure: CriminalState;
  readonly home: Home;
  readonly mischief: Mischief;
  readonly target: BuildingState;
  goal: number;
  timer: number;
  /** Menge der Beute, 0 ohne `figure.loot`. */
  booty: number;
}

export class CrimeSystem implements SimSystem {
  private readonly rogues: Rogue[] = [];
  /** Angesammelte Verlockung je Stadt, ab 1 kommt jemand. */
  private readonly lure = new Map<number, number>();

  constructor(
    private readonly context: SimContext,
    private readonly nav: Navigator,
    private readonly city: CityService,
    private readonly homes: readonly Home[],
  ) {}

  tick(dt: number): void {
    for (const home of this.homes) this.tempt(home, dt);
    // Rückwärts, weil Entkommene dabei verschwinden.
    for (let i = this.rogues.length - 1; i >= 0; i -= 1) {
      const rogue = this.rogues[i];
      if (rogue) this.live(rogue, dt);
    }
  }

  has(criminal: CriminalState): boolean { return this.rogueOf(criminal) !== null; }

  /** Mit der Stadt verschwinden auch ihre Kriminellen. */
  forget(home: Home): void {
    for (const rogue of this.rogues.filter((entry) => entry.home === home)) this.remove(rogue);
    this.lure.delete(home.services.settlement.id);
  }

  /** Erschrickt vor einem nahen Polizisten und lässt von seinem Vorhaben ab. */
  scare(criminal: CriminalState): void {
    const rogue = this.rogueOf(criminal);
    if (rogue && rogue.figure.activity !== 'flee') this.flee(rogue);
  }

  /** Gefasst: Die Beute geht zurück an die Stadt. */
  arrest(criminal: CriminalState): void {
    const rogue = this.rogueOf(criminal);
    if (!rogue) return;
    const { figure, home: { services: { storage, realm, announcer } }, booty } = rogue;
    if (figure.loot === 'gold') realm.finance.gold += booty;
    else if (figure.loot) storage.putBack(figure.loot, booty);
    this.remove(rogue);
    announcer.tell({ kind: 'criminalCaught', at: { x: figure.x, y: figure.y } });
  }

  private rogueOf(criminal: CriminalState): Rogue | null {
    return this.rogues.find(({ figure }) => figure === criminal) ?? null;
  }

  private tempt(home: Home, dt: number): void {
    const { settlement } = home.services;
    const { crime } = settlement.morale;
    if (crime < MIN_CRIME) return;
    const { rng } = this.context;
    const lure = (this.lure.get(settlement.id) ?? rng() * 0.5) + (dt * crime) / 100 / CRIME_SECONDS;
    if (lure < 1) {
      this.lure.set(settlement.id, lure);
      return;
    }
    this.lure.set(settlement.id, rng() * 0.6 - 0.3);
    const active = this.rogues.filter((rogue) => rogue.home === home).length;
    if (active < 1 + Math.floor(crime / CRIME_PER_ROGUE)) this.sendRogue(home);
  }

  private sendRogue(home: Home): void {
    const { context: { state, rng, nextId }, nav } = this;
    const { settlement, realm } = home.services;
    const mischief = chooseMischief(settlement, realm.finance.gold, rng);
    const target = mischief && this.targetOf(home, mischief);
    const start = target ? this.hideout(home, nav.tileOf(target.door)) : -1;
    if (!mischief || !target || start === -1) return;
    const { x, y } = tileCenter(state, start);
    const figure: CriminalState = {
      id: nextId(), cityId: settlement.id, nation: settlement.nation, x, y, prevX: x, prevY: y, dirX: 1, dirY: 0,
      moving: false, activity: 'sneak', loot: null,
    };
    state.criminals.push(figure);
    this.rogues.push({
      figure, home, mischief, target, goal: nav.tileOf(target.door), timer: 0, booty: 0,
      laneX: 0, laneY: 0, destination: -1, path: [], step: 0, stampedTile: start, pace: SNEAK_PACE,
    });
  }

  private targetOf({ services: { town } }: Home, mischief: Mischief): BuildingState | null {
    if (mischief.kind === 'vandalize') return mischief.building;
    if (mischief.kind === 'gold') return town.hall;
    const depots = town.buildings.filter(isDepot);
    return depots[Math.floor(this.context.rng() * depots.length)] ?? null;
  }

  /** Kachel vor der Stadt, von der man zur Tür kommt, möglichst außer Sicht. -1, wenn es keine gibt. */
  private hideout({ services: { settlement: { center, territory } } }: Home, door: number): number {
    const { context: { state: { map, fog }, rng }, nav } = this;
    let visible = -1;
    for (let i = 0; i < HIDEOUT_ATTEMPTS; i += 1) {
      const angle = rng() * Math.PI * 2;
      const distance = territory + HIDEOUT_MARGIN.min + rng() * (HIDEOUT_MARGIN.max - HIDEOUT_MARGIN.min);
      const tile = nav.tileOf({
        x: wrap(center.x + Math.cos(angle) * distance, map.width), y: wrap(center.y + Math.sin(angle) * distance, map.height),
      });
      if (!nav.regions.connected(tile, door)) continue;
      if (fog.values[tile] !== Fog.Visible) return tile;
      visible = tile;
    }
    return visible;
  }

  private live(rogue: Rogue, dt: number): void {
    const { figure, home: { services: { town } }, target } = rogue;
    figure.prevX = figure.x;
    figure.prevY = figure.y;
    figure.moving = false;
    if (this.leaveBuilding(rogue, dt)) return;
    if (figure.activity === 'flee') {
      const walk = this.nav.walkTo(rogue, rogue.goal, dt);
      if (walk !== 'walking') this.remove(rogue);
      return;
    }
    if (!town.has(target) || isSite(target)) {
      this.flee(rogue);
      return;
    }
    if (figure.activity !== 'sneak') {
      rogue.timer += dt;
      if (rogue.timer >= DEED_SECONDS) this.commit(rogue);
      return;
    }
    const walk = this.nav.walkTo(rogue, rogue.goal, dt);
    if (walk === 'unreachable') this.flee(rogue);
    else if (walk === 'arrived') figure.activity = rogue.mischief.kind === 'vandalize' ? 'vandalize' : 'steal';
  }

  /** Auf ihm wurde gebaut: zuerst hinaus. */
  private leaveBuilding(rogue: Rogue, dt: number): boolean {
    const { nav, context: { state } } = this;
    if (nav.paths.isWalkable(nav.tileOf(rogue.figure))) return false;
    const exit = nav.paths.nearestWalkable(rogue.figure);
    if (exit === -1) {
      this.remove(rogue);
      return true;
    }
    if (rogue.path[0] !== exit) nav.follow(rogue, [exit], -1);
    travel(state, nav.paths, rogue, dt);
    return true;
  }

  private commit(rogue: Rogue): void {
    const { figure, mischief, target, home: { services: { settlement: { storage }, realm: { finance }, announcer } } } = rogue;
    if (mischief.kind === 'vandalize') {
      const { building } = mischief;
      // Stürzt es dabei ein, meldet das schon die Stadt.
      if (!this.city.damage(building, building.maxHp * VANDALISM_DAMAGE, 'crime')) {
        announcer.tell({ kind: 'vandalism', building: building.type, at: { ...target.door } });
      }
    } else if (mischief.kind === 'gold') {
      rogue.booty = goldLoot(finance.gold);
      finance.gold -= rogue.booty;
    } else {
      rogue.booty = goodsLoot(storage.stock[mischief.good]);
      storage.stock[mischief.good] -= rogue.booty;
    }
    if (rogue.booty > 0 && mischief.kind !== 'vandalize') {
      const loot = mischief.kind === 'gold' ? 'gold' : mischief.good;
      figure.loot = loot;
      announcer.tell({ kind: 'theft', loot, amount: rogue.booty, at: { ...target.door } });
    }
    this.flee(rogue);
  }

  private flee(rogue: Rogue): void {
    const { figure, home } = rogue;
    figure.activity = 'flee';
    rogue.pace = FLEE_PACE;
    const { map } = this.context.state;
    const here = this.nav.tileOf(figure);
    // Von mehreren Verstecken das nächste, damit die Flucht nicht quer durch die Stadt führt.
    const options = [0, 1, 2, 3].map(() => this.hideout(home, here)).filter((tile) => tile !== -1);
    const distance = (tile: number): number => torusDistance(map, figure, tileCenter(this.context.state, tile));
    rogue.goal = options.reduce((best, tile) => (best === -1 || distance(tile) < distance(best) ? tile : best), -1);
    if (rogue.goal === -1) rogue.goal = here;
  }

  private remove(rogue: Rogue): void {
    this.rogues.splice(this.rogues.indexOf(rogue), 1);
    const { criminals } = this.context.state;
    criminals.splice(criminals.indexOf(rogue.figure), 1);
  }
}
