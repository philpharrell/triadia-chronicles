/** Wildtiere: grasen, streifen umher, fliehen, überfallen ungeschützte Plantagen und vermehren sich langsam. */
import type { AnimalState, BuildingState, SimContext, SimSystem, TilePos } from '../../core/contracts';
import { buildingById } from '../../core/realm';
import { torusDistance } from '../../core/torus';
import type { Navigator } from '../../citizens/navigation';
import { tileCenter } from '../../citizens/movement';
import { isProtected } from '../protection';
import type { Beast, Herd } from './beast';
import { followPath, moveBy, nearestEdge, steer, weakestHerd } from './beast';
import { Countryside } from './Countryside';
import { fleeFactor, HERD_AREA, HERDS, HITS_TO_KILL, SPECIES } from './species';

export const HERD_MOVE_SECONDS = { min: 14, max: 35 } as const;
export const THREAT_CHECK_TICKS = 3;
/** Flucht endet ab alertRadius mal diesem Faktor. */
export const CALM_FACTOR = 1.7;
/** Jäger schleichen sich an: Ungestörte Tiere bemerken sie erst in dieser Entfernung. */
export const HUNTER_ALERT_RADIUS = 2.2;
/** So lange rennt ein getroffenes Tier auf jeden Fall. */
export const ALARM_SECONDS = 3;
/** Wer so lange nicht vorankommt, gibt das Ziel auf. */
export const BLOCKED_SECONDS = 0.6;
/** Abstand zwischen zwei Jungtieren, solange Tiere fehlen. Gilt für die normale Zahl an Herden. */
export const BREED_SECONDS = 40;
export const BITE_SECONDS = 3;
export const BITES_PER_ANIMAL = 3;
/** So lange gilt eine Plantage nach dem letzten Biss als überfallen. */
export const RAID_AFTERMATH_SECONDS = 10;
/** Tiere aus größerer Entfernung lassen sich nicht anlocken. */
export const RAID_LURE_RADIUS = 34;

const WANDER_CANDIDATES = 7;
const RAID_SPEED_FACTOR = 1.4;

interface Range { readonly min: number; readonly max: number }

export class WildlifeSystem implements SimSystem {
  private readonly land: Countryside;
  private readonly herds: Herd[] = [];
  private readonly beasts: Beast[] = [];
  private readonly alive = new Set<AnimalState>();
  private readonly breedSeconds: number;
  private ticks = 0;
  private breedTimer = 0;

  constructor(
    private readonly context: SimContext,
    private readonly nav: Navigator,
    private readonly onBite: (plantation: BuildingState) => void,
  ) {
    this.land = new Countryside(context);
    const { width, height } = context.state.map;
    const herds = Math.max(HERDS.length, Math.round((HERDS.length * width * height) / HERD_AREA));
    this.breedSeconds = (BREED_SECONDS * HERDS.length) / herds;
    for (let i = 0; i < herds; i += 1) {
      const { kind, size } = HERDS[i % HERDS.length] ?? { kind: 'deer', size: 4 };
      const anchor = this.land.findPasture(kind, this.herds.map((herd) => herd.anchor), false);
      if (!anchor) continue;
      const herd: Herd = { kind, size, anchor, timer: this.between(HERD_MOVE_SECONDS) };
      this.herds.push(herd);
      for (let member = 0; member < size; member += 1) this.addAnimal(herd);
    }
  }

  has(animal: AnimalState): boolean { return this.alive.has(animal); }

  tick(dt: number): void {
    this.ticks += 1;
    for (const herd of this.herds) {
      herd.timer -= dt;
      if (herd.timer <= 0) this.moveHerd(herd, this.context.rng() * Math.PI * 2, Math.PI);
    }
    this.beasts.forEach((beast, index) => this.live(beast, index, dt));
    this.breed(dt);
  }

  /** Ein Treffer des Jägers. Liefert true, wenn das Tier erlegt ist. */
  strike(animal: AnimalState, from: TilePos): boolean {
    const index = this.beasts.findIndex((beast) => beast.animal === animal);
    const beast = this.beasts[index];
    if (!beast) return false;
    animal.hits += 1;
    if (animal.hits >= HITS_TO_KILL) {
      this.beasts.splice(index, 1);
      this.alive.delete(animal);
      this.context.state.animals.splice(this.context.state.animals.indexOf(animal), 1);
      return true;
    }
    beast.alarm = ALARM_SECONDS;
    this.startFlight(beast, from);
    return false;
  }

  /** Schickt bis zu `count` der nächsten freien Tiere zu den Beeten. Liefert, wie viele losziehen. */
  raid(plantation: BuildingState, count: number): number {
    const { map } = this.context.state;
    const door = this.nav.tileOf(plantation.door);
    const near = this.beasts
      .filter(({ raid, threat, animal }) => !raid && !threat && torusDistance(map, animal, plantation.door) <= RAID_LURE_RADIUS
        && this.nav.regions.connected(this.nav.tileOf(animal), door))
      .sort((a, b) => torusDistance(map, a.animal, plantation.door) - torusDistance(map, b.animal, plantation.door));
    let sent = 0;
    for (const beast of near.slice(0, count)) {
      const goal = nearestEdge(this.nav, plantation, beast.animal, this.context.rng);
      if (goal === -1 || !this.setPath(beast, goal)) continue;
      beast.raid = { plantation, bites: 0, timer: 0 };
      beast.animal.activity = 'raid';
      sent += 1;
    }
    return sent;
  }

  private live(beast: Beast, index: number, dt: number): void {
    const { animal } = beast;
    animal.prevX = animal.x;
    animal.prevY = animal.y;
    beast.alarm = Math.max(0, beast.alarm - dt);
    if (!this.land.isFree(animal.x, animal.y)) {
      this.leaveBuilding(beast, dt);
      return;
    }
    if ((this.ticks + index) % THREAT_CHECK_TICKS === 0) this.senseThreat(beast);
    if (animal.activity === 'flee') this.flee(beast, dt);
    else if (animal.activity === 'raid') this.pursueRaid(beast, dt);
    else if (beast.path.length > 0) this.walkHome(beast, dt);
    else if (animal.activity === 'wander') this.wander(beast, dt);
    else {
      beast.timer -= dt;
      if (beast.timer <= 0) this.startWander(beast);
    }
  }

  /** Auf dem Tier wurde gebaut: auf kürzestem Weg hinaus. */
  private leaveBuilding(beast: Beast, dt: number): void {
    const { state } = this.context;
    const exit = this.nav.paths.nearestWalkable(beast.animal);
    if (exit === -1) return;
    const angle = this.land.angleTo(beast.animal, tileCenter(state, exit));
    this.clearPath(beast);
    moveBy(state.map, beast.animal, Math.cos(angle), Math.sin(angle), SPECIES[beast.herd.kind].fleeSpeed * dt);
    if (beast.animal.activity === 'raid') this.startGraze(beast, 0.3);
  }

  /** Vor Jägern fliehen alle, vor anderen Bürgern nur Tiere, die gerade keine Beete plündern. */
  private senseThreat(beast: Beast): void {
    const { animal, herd } = beast;
    const { map, citizens } = this.context.state;
    const { alertRadius } = SPECIES[herd.kind];
    const fleeing = animal.activity === 'flee';
    const raiding = animal.activity === 'raid';
    let nearest = Infinity;
    let threat: TilePos | null = null;
    for (const citizen of citizens) {
      const isHunter = citizen.profession === 'hunter';
      if (citizen.inside !== null || (raiding && !isHunter)) continue;
      const radius = isHunter && beast.alarm <= 0 && !raiding ? HUNTER_ALERT_RADIUS : alertRadius;
      const distance = torusDistance(map, animal, citizen);
      if (distance >= nearest || distance >= (fleeing ? radius * CALM_FACTOR : radius)) continue;
      nearest = distance;
      threat = citizen;
    }
    if (threat) {
      if (fleeing) beast.threat = threat;
      else this.startFlight(beast, threat);
    } else if (fleeing && beast.alarm <= 0) {
      beast.threat = null;
      this.startGraze(beast, 0.4);
    }
  }

  private startFlight(beast: Beast, from: TilePos): void {
    this.clearPath(beast);
    beast.raid = null;
    beast.threat = from;
    beast.animal.activity = 'flee';
    this.moveHerd(beast.herd, this.land.angleTo(from, beast.animal), 0.9);
  }

  private flee(beast: Beast, dt: number): void {
    const { animal, threat } = beast;
    if (!threat) {
      this.startGraze(beast, 0.4);
      return;
    }
    const speed = SPECIES[beast.herd.kind].fleeSpeed * fleeFactor(animal.hits);
    steer(this.land, this.context.state.map, beast, this.land.angleTo(threat, animal), speed * dt);
  }

  private pursueRaid(beast: Beast, dt: number): void {
    const { animal, raid } = beast;
    const { state } = this.context;
    if (!raid || !this.isWorthRaiding(raid.plantation) || raid.bites >= BITES_PER_ANIMAL) {
      this.goHome(beast);
      return;
    }
    const stride = SPECIES[beast.herd.kind].walkSpeed * RAID_SPEED_FACTOR * dt;
    const progress = followPath(this.land, state.map, beast, stride);
    if (progress === 'moving') return;
    if (progress === 'blocked') {
      this.goHome(beast);
      return;
    }
    animal.moving = false;
    raid.timer += dt;
    if (raid.timer < BITE_SECONDS) return;
    raid.timer = 0;
    raid.bites += 1;
    this.onBite(raid.plantation);
  }

  private isWorthRaiding(plantation: BuildingState): boolean {
    const { state } = this.context;
    return buildingById(state, plantation.id) === plantation
      && plantation.beds.some((growth) => growth > 0) && !isProtected(state, plantation);
  }

  private goHome(beast: Beast): void {
    beast.raid = null;
    this.clearPath(beast);
    const home = this.nav.tileOf(beast.herd.anchor);
    if (this.nav.regions.connected(this.nav.tileOf(beast.animal), home) && this.setPath(beast, home)) {
      beast.animal.activity = 'wander';
    } else {
      this.startGraze(beast, 0.5);
    }
  }

  private walkHome(beast: Beast, dt: number): void {
    const stride = SPECIES[beast.herd.kind].walkSpeed * RAID_SPEED_FACTOR * dt;
    if (followPath(this.land, this.context.state.map, beast, stride) === 'moving') return;
    this.clearPath(beast);
    this.startGraze(beast, 0.5);
  }

  private wander(beast: Beast, dt: number): void {
    const { animal, target } = beast;
    const { map } = this.context.state;
    const distance = torusDistance(map, animal, target);
    if (distance < 0.05) {
      this.startGraze(beast, 1);
      return;
    }
    const stride = Math.min(distance, SPECIES[beast.herd.kind].walkSpeed * dt);
    const direct = steer(this.land, map, beast, this.land.angleTo(animal, target), stride);
    beast.blocked = direct ? 0 : beast.blocked + dt;
    if (beast.blocked > BLOCKED_SECONDS) this.startGraze(beast, 0.3);
  }

  private startGraze(beast: Beast, factor: number): void {
    beast.animal.activity = 'graze';
    beast.animal.moving = false;
    beast.blocked = 0;
    beast.raid = null;
    beast.timer = this.between(SPECIES[beast.herd.kind].grazeSeconds) * factor;
  }

  /** Wählt unter mehreren frei erreichbaren Punkten einen nahe der Herdenmitte. */
  private startWander(beast: Beast): void {
    const { state: { map }, rng } = this.context;
    const { animal, herd } = beast;
    let best: TilePos | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < WANDER_CANDIDATES; i += 1) {
      const spot = this.land.spotNear(animal, 4.5);
      if (!spot || !this.land.hasFreeLine(animal, spot)) continue;
      const stray = Math.max(0, torusDistance(map, spot, herd.anchor) - SPECIES[herd.kind].herdRadius);
      const score = stray + rng() * 1.5;
      if (score >= bestScore) continue;
      best = spot;
      bestScore = score;
    }
    if (!best) {
      this.startGraze(beast, 0.5);
      return;
    }
    beast.target = best;
    beast.blocked = 0;
    animal.activity = 'wander';
  }

  private moveHerd(herd: Herd, heading: number, spread: number): void {
    herd.timer = this.between(HERD_MOVE_SECONDS);
    herd.anchor = this.land.nextAnchor(herd.anchor, heading, spread) ?? herd.anchor;
  }

  /** Ergänzt die am stärksten geschrumpfte Herde, immer außer Sicht der Siedlung. */
  private breed(dt: number): void {
    this.breedTimer += dt;
    if (this.breedTimer < this.breedSeconds) return;
    this.breedTimer = 0;
    const weakest = weakestHerd(this.herds, this.beasts);
    if (!weakest) return;
    if (!this.land.isUnseen(weakest.anchor) || !this.land.isWild(weakest.anchor)) {
      const pasture = this.land.findPasture(weakest.kind, this.herds.map((herd) => herd.anchor), true);
      if (!pasture) return;
      weakest.anchor = pasture;
    }
    this.addAnimal(weakest, true);
  }

  private addAnimal(herd: Herd, unseenOnly = false): void {
    const { state, rng, nextId } = this.context;
    const near = this.land.spotNear(herd.anchor, SPECIES[herd.kind].herdRadius);
    const pos = near && (!unseenOnly || this.land.isUnseen(near)) ? near : herd.anchor;
    const angle = rng() * Math.PI * 2;
    const animal: AnimalState = {
      id: nextId(), kind: herd.kind, x: pos.x, y: pos.y, prevX: pos.x, prevY: pos.y,
      dirX: Math.cos(angle), dirY: Math.sin(angle), moving: false, activity: 'graze', hits: 0,
    };
    state.animals.push(animal);
    this.alive.add(animal);
    this.beasts.push({
      animal, herd, timer: rng() * SPECIES[herd.kind].grazeSeconds.max, blocked: 0, side: rng() < 0.5 ? 1 : -1,
      target: { x: pos.x, y: pos.y }, threat: null, alarm: 0, path: [], step: 0, raid: null,
    });
  }

  private setPath(beast: Beast, goal: number): boolean {
    const path = this.nav.paths.find(beast.animal, goal);
    if (!path || path.length === 0) return false;
    beast.path = path.map((tile) => tileCenter(this.context.state, tile));
    beast.step = 0;
    return true;
  }

  private clearPath(beast: Beast): void {
    beast.path = [];
    beast.step = 0;
  }

  private between(range: Range): number {
    return range.min + this.context.rng() * (range.max - range.min);
  }
}
