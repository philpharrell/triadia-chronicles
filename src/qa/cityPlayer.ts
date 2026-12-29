import { PLAYER } from './helpers';
/** Ein gemütlicher Anfänger als Skript: überlegt alle paar Sekunden und tut dann höchstens eine Sache. */
import type {
  BuildingId, BuildingState, NationId, PlacementCheck, ProfessionId, SettlementState, SimEvent, TechId, UnitState,
} from '../core/contracts';
import { ringTiles } from '../city/ground';
import { knows, playerRealm } from '../core/realm';
import { BUILDINGS } from '../data/buildings';
import { CURRENT_PHASE, PROFESSIONS } from '../data/professions';
import { TECHNOLOGIES } from '../data/technologies';
import { unitsOf } from '../data/units';
import { Simulation } from '../sim/Simulation';

const STEP = 0.1;
/** So oft fällt ihm etwas ein. */
const THINK_SECONDS = 12;
/** Gold, das er nicht anrührt. */
const RESERVE = 30;

/** `troops`: die ersten zwei Einheiten stehen vor der Kaserne. `arcane`: Magie oder Belagerung ist erforscht. */
export type Milestone = 'firstTech' | 'tavern' | 'market' | 'barracks' | 'troops' | 'tier3' | 'founding' | 'arcane' | 'allTechs';

/** Gewünschte Gebäude der Reihe nach, sobald sie freigeschaltet sind, mit der nötigen Einwohnerzahl. */
const PLAN: readonly { type: BuildingId; count: number; residents: number }[] = [
  { type: 'laboratory', count: 1, residents: 0 },
  { type: 'tavern', count: 1, residents: 0 },
  { type: 'plantation', count: 1, residents: 7 },
  { type: 'warehouse', count: 1, residents: 0 },
  { type: 'market', count: 1, residents: 9 },
  { type: 'plantation', count: 2, residents: 16 },
  { type: 'watchtower', count: 1, residents: 14 },
  { type: 'police', count: 1, residents: 14 },
  { type: 'newsstand', count: 1, residents: 12 },
  { type: 'mine', count: 1, residents: 14 },
  { type: 'weaponsmith', count: 1, residents: 14 },
  { type: 'barracks', count: 1, residents: 14 },
  { type: 'embassy', count: 1, residents: 16 },
  { type: 'temple', count: 1, residents: 16 },
  { type: 'bank', count: 1, residents: 16 },
  { type: 'plantation', count: 3, residents: 26 },
  { type: 'laboratory', count: 2, residents: 24 },
  { type: 'warehouse', count: 2, residents: 24 },
  { type: 'luxuryFactory', count: 1, residents: 20 },
  { type: 'theater', count: 1, residents: 24 },
  { type: 'smallOutpost', count: 1, residents: 24 },
  { type: 'mageTower', count: 1, residents: 26 },
  { type: 'beastFarm', count: 1, residents: 28 },
  { type: 'police', count: 2, residents: 36 },
  { type: 'library', count: 1, residents: 28 },
];

export class CityPlayer {
  readonly sim: Simulation;
  readonly reached: Partial<Record<Milestone, number>> = {};
  readonly events: (SimEvent & { seconds: number })[] = [];
  /** Hier hört die Stadt auf zu wachsen. */
  maxResidents = 45;
  /** So viele Truppen hält er sich. */
  maxTroops = 6;
  /** Er baut Wand an Wand statt mit einem Weg zwischen den Häusern. */
  dense = false;
  private nextThought = THINK_SECONDS;
  private housedLast = false;
  /** Dafür fand sich kein Platz mehr, er verzichtet darauf. */
  private readonly noRoom = new Set<BuildingId>();

  constructor(seed: number, nation: NationId, private readonly thinkSeconds = THINK_SECONDS, neighbors: readonly NationId[] = []) {
    this.sim = new Simulation(seed, nation, { neighbors });
  }

  get troops(): UnitState[] { return this.sim.state.units.filter(({ realmId }) => realmId === PLAYER); }

  get city(): SettlementState {
    const [city] = this.sim.state.cities;
    if (!city) throw new Error('Keine Stadt.');
    return city;
  }

  get residents(): number { return this.sim.state.citizens.filter(({ cityId }) => cityId === this.city.id).length; }

  run(minutes: number, done: () => boolean = () => false, watch: () => void = () => undefined): void {
    const { state } = this.sim;
    const end = state.clock.seconds + minutes * 60;
    while (state.clock.seconds < end && !done()) {
      this.sim.step(STEP);
      for (const event of this.sim.takeEvents()) this.events.push({ ...event, seconds: state.clock.seconds });
      if (state.clock.seconds < this.nextThought) continue;
      this.nextThought += this.thinkSeconds;
      this.note();
      this.think();
      watch();
    }
  }

  private note(): void {
    const { known } = playerRealm(this.sim.state).research;
    const mark = (milestone: Milestone, done: boolean): void => {
      if (done) this.reached[milestone] ??= this.sim.state.clock.seconds / 60;
    };
    const techs = Object.values(TECHNOLOGIES);
    mark('firstTech', known.length > 2);
    for (const type of ['tavern', 'market', 'barracks'] as const) mark(type, this.city.buildings.some((b) => b.type === type && b.status === 'active'));
    mark('troops', this.troops.length >= 2);
    mark('arcane', known.includes('magic') || known.includes('siegecraft'));
    mark('tier3', techs.every(({ id, tier }) => tier > 3 || known.includes(id)));
    mark('founding', known.includes('founding'));
    mark('allTechs', known.length === techs.length);
  }

  private think(): void {
    this.steerResearch();
    const act = [() => this.staff(), () => this.trainWorkers(), () => this.recruit(), () => this.grow(), () => this.repair()];
    act.some((attempt) => attempt());
  }

  /** Reihenfolge des Baums, Regler etwa beim Überschuss. Wer Gold übrig hat, legt etwas drauf. */
  private steerResearch(): void {
    const { tech, state } = this.sim;
    const { id, finance, research } = playerRealm(state);
    const next = Object.values(TECHNOLOGIES)
      .filter((t) => !research.known.includes(t.id))
      .sort((a, b) => a.tier - b.tier || a.cost - b.cost)[0];
    if (research.queue.length === 0 && next) tech.research(id, next.id);
    if (!this.has('laboratory')) return;
    // Für das nächste Gebäude spart er, sonst gibt er den Überschuss und einen Teil des Ersparten aus.
    const goal = this.wanted();
    const savings = goal === null ? 60 : BUILDINGS[goal].cost.gold + RESERVE;
    const surplus = Math.max(0, finance.taxIncome - finance.upkeep - finance.unitUpkeep);
    const budget = surplus * (goal === null || finance.gold >= savings ? 1 : 0.4) + Math.max(0, finance.gold - savings) * 0.35;
    tech.setResearchBudget(id, finance.gold < RESERVE ? 5 : Math.max(5, Math.round(budget / 5) * 5));
  }

  private has(type: BuildingId): boolean { return this.city.buildings.some((b) => b.type === type && b.construction >= 1); }

  private count(type: BuildingId): number { return this.city.buildings.filter((b) => b.type === type).length; }

  private get gold(): number { return playerRealm(this.sim.state).finance.gold; }

  private staff(): boolean {
    const planned = new Set(this.city.buildings.flatMap(({ queue }) => queue.map(({ postId }) => postId)));
    const open = this.city.buildings.find((b) => {
      const { operator } = BUILDINGS[b.type];
      return operator !== null && b.status === 'waiting' && b.operatorId === null && !planned.has(b.id)
        && this.gold >= PROFESSIONS[operator].cost;
    });
    return open !== undefined && this.sim.economy.assignOperator(open.id, { from: 'carrier' }).ok;
  }

  private trainWorkers(): boolean {
    const n = this.residents;
    const { food, wood } = this.city.storage.stock;
    const goal: Partial<Record<ProfessionId, number>> = {
      stonemason: n >= 24 ? 2 : 1,
      hunter: n >= 28 ? 3 : n >= 14 ? 2 : food < 15 || n >= 9 ? 1 : 0,
      woodcutter: n >= 20 && wood < 5 ? 3 : n >= 16 ? 2 : 1,
      builder: n >= 15 ? 2 : 1,
      scout: n >= 18 ? 1 : 0,
    };
    const people = this.sim.state.citizens.filter(({ cityId }) => cityId === this.city.id);
    if (people.filter(({ profession }) => profession === 'carrier').length <= 2) return false;
    for (const target of Object.keys(goal) as (keyof typeof goal)[]) {
      const pupils = this.city.buildings.flatMap(({ queue }) => queue).filter((order) => order.target === target).length;
      const have = people.filter(({ profession }) => profession === target).length + pupils;
      if (have >= (goal[target] ?? 0) || this.gold < PROFESSIONS[target].cost + RESERVE) continue;
      if (this.sim.economy.train(this.city.id, { from: 'carrier' }, target).ok) return true;
    }
    return false;
  }

  /** Nah- und Fernkämpfer im Wechsel, einer nach dem anderen. */
  private recruit(): boolean {
    const { state, military } = this.sim;
    const { nation, research } = playerRealm(state);
    const barracks = this.city.buildings.find((b) => b.type === 'barracks' && b.status === 'active');
    if (!barracks || barracks.muster.length > 0 || this.troops.length >= this.maxTroops) return false;
    const basics = unitsOf(nation, 'barracks').filter(({ requiresTech }) => requiresTech === 'warfare' && research.known.includes(requiresTech));
    const unit = basics[this.troops.length % basics.length];
    return unit !== undefined && this.gold >= unit.cost.gold + RESERVE && military.recruit(barracks.id, unit.id).ok;
  }

  private get sites(): readonly BuildingState[] { return this.city.buildings.filter((b) => b.construction < 1); }

  /** Häuser und alles andere im Wechsel, damit weder Wachstum noch Wünsche liegen bleiben. */
  private grow(): boolean {
    const turns = [() => this.house(), () => this.develop()];
    if (this.housedLast) turns.reverse();
    const [first, second] = turns;
    if (first?.()) {
      this.housedLast = !this.housedLast;
      return true;
    }
    // Wer auf ein Wunschgebäude spart, baut nicht vorher das nächste Haus.
    return (!this.housedLast || this.wanted() === null) && (second?.() ?? false);
  }

  private house(): boolean {
    const { limit, hunger } = this.city.population;
    if (hunger !== 'none' || this.city.storage.stock.food < 8) return false;
    if (this.residents < limit - 1 || limit >= this.maxResidents || this.sites.length > 1 || !this.has('laboratory')) return false;
    const type = this.unlocked('largeHouse') ? 'largeHouse' : 'smallHouse';
    return !this.sites.some((b) => b.type === type) && this.build(type);
  }

  private unlocked(type: BuildingId): boolean {
    const { phase, requiresTech } = BUILDINGS[type];
    return phase <= CURRENT_PHASE && knows(playerRealm(this.sim.state), requiresTech);
  }

  private wanted(): BuildingId | null {
    return PLAN.find(({ type, count, residents }) => (
      this.unlocked(type) && !this.noRoom.has(type) && this.residents >= residents && this.count(type) < count
      && BUILDINGS[type].cost.wood <= this.city.storage.capacityPerGood + 5
    ))?.type ?? null;
  }

  private develop(): boolean {
    const type = this.wanted();
    return type !== null && this.sites.length === 0 && this.build(type);
  }

  private repair(): boolean {
    return this.gold > 100 && this.sim.city.restoreAll(this.city.id).ok;
  }

  /** Erster erlaubter Platz, von der Mitte nach außen. */
  build(type: BuildingId): boolean {
    if (this.gold < BUILDINGS[type].cost.gold + (type === 'laboratory' ? 0 : RESERVE)) return false;
    const { center, id } = this.city;
    for (let ring = 3; ring <= 14; ring += 1) {
      for (let dy = -ring; dy <= ring; dy += 1) {
        for (let dx = -ring; dx <= ring; dx += Math.abs(dy) === ring ? 1 : 2 * ring) {
          const x = Math.floor(center.x) + dx;
          const y = Math.floor(center.y) + dy;
          const check = this.sim.city.checkPlacement(type, x, y);
          if (check.cityId === id && check.problems.length === 0 && (this.dense || this.hasPath(check))) return this.sim.city.place(PLAYER, type, x, y).ok;
        }
      }
    }
    this.noRoom.add(type);
    return false;
  }

  /** Rund um den Platz steht nichts, dort bleibt ein Weg. */
  private hasPath(place: PlacementCheck): boolean {
    const { map } = this.sim.state;
    return ringTiles(map, place).every((tile) => map.buildingAt[tile] === -1);
  }

  learn(...techs: readonly TechId[]): void {
    const { research } = playerRealm(this.sim.state);
    for (const tech of techs) if (!research.known.includes(tech)) research.known.push(tech);
  }
}
