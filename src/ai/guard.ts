/** Garnison eines Nachbardorfs: Besatzung im Außenposten, wachsende Wache am Rathaus, Ersatz für Gefallene. */
import type { BuildingState, MilitaryService, NationId, RealmState, SettlementState, SimContext, UnitState } from '../core/contracts';
import { citiesOf, knows, playerRealm, stanceBetween } from '../core/realm';
import { torusDistance } from '../core/torus';
import { OUTPOST_SLOTS } from '../data/rules';
import { unitDef, unitsOf } from '../data/units';
import { createUnit } from '../military/soldier';
import { freeSlots, outpostSlots } from '../military/stats';

const ARCHER: Record<NationId, string> = { azurier: 'azurierArcher', sylvaris: 'sylvarisCrossbow', khitari: 'khitariFireSpitter' };
/** Wachen am Dorf, die wichtigste zuerst. Überfälle nehmen sich ihre Leute aus derselben Reihe. */
const WATCH: Record<NationId, readonly string[]> = {
  azurier: ['azurierSwordsman', 'azurierArcher', 'azurierSwordsman'],
  sylvaris: ['sylvarisLongsword', 'sylvarisCrossbow'],
  khitari: ['khitariClawWarrior', 'khitariFireSpitter', 'khitariClawWarrior'],
};
/** Die Wache wächst mit der Spielzeit, damit ein Dorf auch gegen eine große Armee standhält. */
export const GROWTH = { startSeconds: 900, everySeconds: 330, most: 4 } as const;
/** So viele Schützen stehen höchstens in einem Außenposten. */
const POST_CREW = OUTPOST_SLOTS.smallOutpost;
/** So lange dauert es, bis ein Gefallener ersetzt wird. */
export const REPLACE_SECONDS = 75;
export const REPLACE_SECONDS_AT_WAR = 45;
const CHECK_SECONDS = 3;
const DEFEND_SECONDS = 1;
/** Weiter weg vom Rathaus steht im Alltag keine Wache, sonst träfe ein Angriff sie einzeln. */
const HOME_RADIUS = 6;

export class Guard {
  private checkIn = CHECK_SECONDS;
  private defendIn = DEFEND_SECONDS;
  private replaceAt: number | null = null;

  constructor(
    private readonly context: SimContext,
    private readonly military: MilitaryService,
    private readonly realm: RealmState,
    /** Zusätzliche Truppen für Überfälle, 0 außerhalb des Kriegs. */
    private readonly extra: () => number,
    private readonly isAway: (unitId: number) => boolean,
  ) {
    this.settleIn();
  }

  tick(dt: number): void {
    this.defendIn -= dt;
    if (this.defendIn <= 0) {
      this.defendIn = DEFEND_SECONDS;
      for (const city of citiesOf(this.context.state, this.realm.id)) this.defend(city);
    }
    this.checkIn -= dt;
    if (this.checkIn > 0) return;
    this.checkIn = CHECK_SECONDS;
    this.manOutposts();
    this.replace();
  }

  /** Die Truppe, mit der das Dorf ins Spiel startet. */
  private settleIn(): void {
    const { state } = this.context;
    const { id: realmId, nation } = this.realm;
    for (const { buildings } of citiesOf(state, realmId)) {
      for (const fort of this.forts(buildings)) {
        const at = { x: fort.x + fort.size / 2, y: fort.y + fort.size / 2 };
        for (let i = 0; i < POST_CREW; i += 1) createUnit(this.context, { unitId: ARCHER[nation], realmId, at, inside: fort.id });
      }
      const hall = buildings.find(({ type }) => type === 'townHall');
      if (!hall) continue;
      const at = { x: hall.door.x + 0.5, y: hall.door.y + 0.5 };
      for (const unitId of WATCH[nation]) createUnit(this.context, { unitId, realmId, at });
    }
  }

  private forts(buildings: readonly BuildingState[]): BuildingState[] {
    return buildings.filter((building) => outpostSlots(building) > 0 && building.status === 'active');
  }

  private troops(): UnitState[] { return this.context.state.units.filter(({ realmId }) => realmId === this.realm.id); }

  /** Bei einem Angriff kämpfen alle Wachen zusammen, jede gegen den nächsten Feind. Danach sammeln sie sich am Rathaus. */
  private defend({ id: cityId, center, buildings }: SettlementState): void {
    const { state: { map } } = this.context;
    const watch = this.troops().filter(({ id, inside }) => inside === null && !this.isAway(id));
    const threats = this.military.threats(cityId);
    if (threats.length > 0) {
      for (const unit of watch) {
        if (unit.order !== null || unit.activity !== 'idle') continue;
        const [near] = [...threats].sort((a, b) => torusDistance(map, unit, a) - torusDistance(map, unit, b));
        if (near) this.military.command([unit.id], { kind: 'unit', id: near.id });
      }
      return;
    }
    const hall = buildings.find(({ type }) => type === 'townHall');
    const strayed = watch.filter((unit) => (
      unit.order?.kind === 'attack' || (unit.order === null && unit.activity === 'idle' && torusDistance(map, unit, center) > HOME_RADIUS)
    ));
    if (hall && strayed.length > 0) this.military.command(strayed.map(({ id }) => id), { kind: 'building', id: hall.id });
  }

  /** Freie Schützen rücken in leere Außenposten nach. */
  private manOutposts(): void {
    const { state } = this.context;
    for (const fort of citiesOf(state, this.realm.id).flatMap(({ buildings }) => this.forts(buildings))) {
      const missing = POST_CREW - (outpostSlots(fort) - freeSlots(state, fort));
      if (missing <= 0) continue;
      const idle = this.troops().filter(({ id, unitId, inside, order }) => (
        inside === null && order === null && !this.isAway(id) && unitDef(unitId).role === 'ranged'
      ));
      this.military.command(idle.slice(0, missing).map(({ id }) => id), { kind: 'building', id: fort.id });
    }
  }

  private replace(): void {
    const { state } = this.context;
    const { seconds } = state.clock;
    const cities = citiesOf(state, this.realm.id);
    const buildings = cities.flatMap((city) => city.buildings);
    const watch = WATCH[this.realm.nation];
    const crew = this.forts(buildings).length * POST_CREW;
    const have = [...this.troops(), ...buildings.flatMap(({ muster }) => muster)].map(({ unitId }) => unitId);
    const grown = Math.floor((seconds - GROWTH.startSeconds) / GROWTH.everySeconds) + 1;
    const wanted = crew + (watch.length + Math.min(GROWTH.most, Math.max(0, grown))) * cities.length + this.extra();
    if (have.length >= wanted) {
      this.replaceAt = null;
      return;
    }
    const isWar = stanceBetween(state, this.realm.id, playerRealm(state).id) === 'war';
    this.replaceAt ??= seconds + (isWar ? REPLACE_SECONDS_AT_WAR : REPLACE_SECONDS);
    if (seconds < this.replaceAt) return;
    const barracks = buildings.find(({ type, status }) => type === 'barracks' && status === 'active');
    if (!barracks || this.recruit(barracks, have, crew)) this.replaceAt = null;
  }

  /** Zuerst Schützen für den Außenposten, dann reihum, was dem Volk am besten liegt. */
  private recruit(barracks: BuildingState, have: readonly string[], crew: number): boolean {
    const { nation } = this.realm;
    const archers = have.filter((unitId) => unitDef(unitId).role === 'ranged').length;
    const watch = WATCH[nation];
    const favourite = archers < crew ? ARCHER[nation] : watch[have.length % watch.length] ?? ARCHER[nation];
    const known = unitsOf(nation, 'barracks').filter(({ requiresTech }) => knows(this.realm, requiresTech)).map(({ id }) => id);
    const unitId = known.includes(favourite) ? favourite : ARCHER[nation];
    return this.military.recruit(barracks.id, unitId).ok;
  }
}
