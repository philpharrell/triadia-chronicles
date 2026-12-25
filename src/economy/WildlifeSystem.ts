/** Wildtiere der Vorschau: kleine Gruppen grasen, streifen umher und fliehen vor Bürgern. */
import type { AnimalKind, AnimalState, SimContext, SimSystem, TerrainCode, TilePos } from '../core/contracts';
import { Terrain } from '../core/contracts';
import { tileIndex, torusDistance, wrap, wrapDelta } from '../core/torus';

interface Species {
  /** Kacheln pro Sekunde. */
  walkSpeed: number;
  fleeSpeed: number;
  /** Ab dieser Entfernung zu einem Bürger flieht das Tier. */
  alertRadius: number;
  /** Lockerer Radius um die Herdenmitte. */
  herdRadius: number;
  grazeSeconds: { min: number; max: number };
  terrain: readonly TerrainCode[];
}

export const SPECIES: Record<AnimalKind, Species> = {
  deer: {
    walkSpeed: 0.8, fleeSpeed: 3.2, alertRadius: 4.5, herdRadius: 3, grazeSeconds: { min: 3, max: 9 },
    terrain: [Terrain.Grass, Terrain.Meadow, Terrain.ForestFloor],
  },
  boar: {
    walkSpeed: 0.7, fleeSpeed: 2.5, alertRadius: 3, herdRadius: 2.2, grazeSeconds: { min: 3, max: 8 },
    terrain: [Terrain.ForestFloor, Terrain.Grass],
  },
  rabbit: {
    walkSpeed: 1.2, fleeSpeed: 3, alertRadius: 3.5, herdRadius: 2.2, grazeSeconds: { min: 1.5, max: 5 },
    terrain: [Terrain.Meadow, Terrain.Grass],
  },
};
export const HERDS: readonly { kind: AnimalKind; size: number }[] = [
  { kind: 'deer', size: 4 }, { kind: 'rabbit', size: 4 }, { kind: 'boar', size: 3 }, { kind: 'deer', size: 4 },
  { kind: 'rabbit', size: 4 }, { kind: 'boar', size: 3 }, { kind: 'deer', size: 4 },
];
/** Abstand der Herden zum Rand des Hoheitsgebiets in Kacheln. */
export const SETTLEMENT_MARGIN = 4;
export const HERD_MOVE_SECONDS = { min: 14, max: 35 } as const;
export const THREAT_CHECK_TICKS = 3;
/** Flucht endet ab alertRadius mal diesem Faktor. */
export const CALM_FACTOR = 1.7;
/** So weit voraus prüft ein Tier Ufer und Gebäude. */
export const LOOK_AHEAD = 0.45;
/** Wer so lange nicht vorankommt, gibt das Ziel auf. */
export const BLOCKED_SECONDS = 0.6;

const SPAWN_ATTEMPTS = 400;
const WANDER_CANDIDATES = 7;
/** Ausweichwinkel im Bogenmaß, vom kleinsten zum größten. */
const DEFLECTIONS = [0, 0.4, 0.8, 1.2, 1.6, 2] as const;

interface Herd { readonly kind: AnimalKind; anchor: TilePos; timer: number }
interface Beast {
  readonly animal: AnimalState;
  readonly herd: Herd;
  timer: number;
  blocked: number;
  /** Bevorzugte Ausweichseite, verhindert Zittern am Ufer. */
  side: 1 | -1;
  target: TilePos;
  threat: TilePos | null;
}

class WildlifeSystem implements SimSystem {
  private readonly herds: Herd[] = [];
  private readonly beasts: Beast[] = [];
  private ticks = 0;

  constructor(private readonly context: SimContext) {
    for (const { kind, size } of HERDS) this.spawnHerd(kind, size);
  }

  tick(dt: number): void {
    this.ticks += 1;
    for (const herd of this.herds) {
      herd.timer -= dt;
      if (herd.timer <= 0) this.moveHerd(herd, this.context.rng() * Math.PI * 2, Math.PI);
    }
    this.beasts.forEach((beast, index) => {
      const { animal } = beast;
      animal.prevX = animal.x;
      animal.prevY = animal.y;
      if ((this.ticks + index) % THREAT_CHECK_TICKS === 0) this.senseThreat(beast);
      if (animal.activity === 'flee') this.flee(beast, dt);
      else if (animal.activity === 'wander') this.wander(beast, dt);
      else {
        beast.timer -= dt;
        if (beast.timer <= 0) this.startWander(beast);
      }
    });
  }

  private spawnHerd(kind: AnimalKind, size: number): void {
    const { state, rng, nextId } = this.context;
    const anchor = this.findPasture(kind);
    if (!anchor) return;
    const herd: Herd = { kind, anchor, timer: this.between(HERD_MOVE_SECONDS) };
    this.herds.push(herd);
    for (let i = 0; i < size; i += 1) {
      const pos = this.spotNear(anchor, SPECIES[kind].herdRadius) ?? anchor;
      const angle = rng() * Math.PI * 2;
      const animal: AnimalState = {
        id: nextId(), kind, x: pos.x, y: pos.y, prevX: pos.x, prevY: pos.y,
        dirX: Math.cos(angle), dirY: Math.sin(angle), moving: false, activity: 'graze',
      };
      state.animals.push(animal);
      this.beasts.push({
        animal, herd, timer: rng() * SPECIES[kind].grazeSeconds.max, blocked: 0,
        side: rng() < 0.5 ? 1 : -1, target: pos, threat: null,
      });
    }
  }

  /** Passender, offener Boden fern der Siedlung und fern anderer Herden; Ansprüche sinken mit den Versuchen. */
  private findPasture(kind: AnimalKind): TilePos | null {
    const { state: { map }, rng } = this.context;
    for (let attempt = 0; attempt < SPAWN_ATTEMPTS; attempt += 1) {
      const strictness = 1 - attempt / SPAWN_ATTEMPTS;
      const x = Math.floor(rng() * map.width) + 0.5;
      const y = Math.floor(rng() * map.height) + 0.5;
      const spot = { x, y };
      const terrain = map.terrain[tileIndex(map, x, y)];
      if (!this.isFree(x, y) || !this.isWild(spot)) continue;
      if (strictness > 0.3 && !SPECIES[kind].terrain.some((code) => code === terrain)) continue;
      if (this.openTilesAround(x, y) < 12 + 12 * strictness) continue;
      if (this.herds.some((h) => torusDistance(map, h.anchor, spot) < 14 * strictness)) continue;
      return spot;
    }
    return null;
  }

  private openTilesAround(x: number, y: number): number {
    let open = 0;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) if (this.isFree(x + dx, y + dy)) open += 1;
    }
    return open;
  }

  /** Verlegt die Herdenmitte ein Stück; nur entlang freier Sichtlinien, also nie über Wasser. */
  private moveHerd(herd: Herd, heading: number, spread: number): void {
    const { state: { map }, rng } = this.context;
    herd.timer = this.between(HERD_MOVE_SECONDS);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const angle = heading + (rng() * 2 - 1) * spread;
      const distance = 3 + rng() * 4;
      const next = {
        x: wrap(herd.anchor.x + Math.cos(angle) * distance, map.width),
        y: wrap(herd.anchor.y + Math.sin(angle) * distance, map.height),
      };
      if (!this.isWild(next) || this.openTilesAround(next.x, next.y) < 16 || !this.hasFreeLine(herd.anchor, next)) continue;
      herd.anchor = next;
      return;
    }
  }

  private senseThreat(beast: Beast): void {
    const { animal, herd } = beast;
    const { map, citizens } = this.context.state;
    const { alertRadius } = SPECIES[herd.kind];
    const fleeing = animal.activity === 'flee';
    let nearest = fleeing ? alertRadius * CALM_FACTOR : alertRadius;
    beast.threat = null;
    for (const citizen of citizens) {
      const distance = torusDistance(map, animal, citizen);
      if (distance >= nearest) continue;
      nearest = distance;
      beast.threat = citizen;
    }
    if (beast.threat && !fleeing) {
      animal.activity = 'flee';
      const away = this.angleTo(beast.threat, animal);
      this.moveHerd(herd, away, 0.9);
    } else if (!beast.threat && fleeing) {
      this.startGraze(beast, 0.4);
    }
  }

  private flee(beast: Beast, dt: number): void {
    if (!beast.threat) return;
    const away = this.angleTo(beast.threat, beast.animal);
    this.move(beast, away, SPECIES[beast.herd.kind].fleeSpeed * dt);
  }

  private wander(beast: Beast, dt: number): void {
    const { animal, target } = beast;
    const distance = torusDistance(this.context.state.map, animal, target);
    const stride = Math.min(distance, SPECIES[beast.herd.kind].walkSpeed * dt);
    if (distance < 0.05) {
      this.startGraze(beast, 1);
      return;
    }
    const direct = this.move(beast, this.angleTo(animal, target), stride);
    beast.blocked = direct ? 0 : beast.blocked + dt;
    if (beast.blocked > BLOCKED_SECONDS) this.startGraze(beast, 0.3);
  }

  private startGraze(beast: Beast, factor: number): void {
    beast.animal.activity = 'graze';
    beast.animal.moving = false;
    beast.blocked = 0;
    beast.timer = this.between(SPECIES[beast.herd.kind].grazeSeconds) * factor;
  }

  /** Wählt unter mehreren frei erreichbaren Punkten einen nahe der Herdenmitte. */
  private startWander(beast: Beast): void {
    const { state: { map }, rng } = this.context;
    const { animal, herd } = beast;
    let best: TilePos | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < WANDER_CANDIDATES; i += 1) {
      const spot = this.spotNear(animal, 4.5);
      if (!spot || !this.hasFreeLine(animal, spot)) continue;
      const stray = Math.max(0, torusDistance(map, spot, herd.anchor) - SPECIES[herd.kind].herdRadius);
      const score = stray + rng() * 1.5;
      if (score < bestScore) {
        best = spot;
        bestScore = score;
      }
    }
    if (!best) {
      this.startGraze(beast, 0.5);
      return;
    }
    beast.target = best;
    beast.blocked = 0;
    animal.activity = 'wander';
  }

  /** Ein Schritt in Wunschrichtung, an Hindernissen seitlich vorbei. Liefert true ohne Ausweichen. */
  private move(beast: Beast, heading: number, stride: number): boolean {
    const { animal } = beast;
    const { map } = this.context.state;
    const trapped = !this.isFree(animal.x, animal.y);
    for (const deflection of DEFLECTIONS) {
      for (const side of [beast.side, -beast.side as 1 | -1]) {
        const angle = heading + deflection * side;
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        const reach = Math.max(stride, Math.min(LOOK_AHEAD, stride * 4));
        const free = this.isFree(animal.x + dirX * stride, animal.y + dirY * stride)
          && this.isFree(animal.x + dirX * reach, animal.y + dirY * reach);
        if (!free && !trapped) continue;
        animal.x = wrap(animal.x + dirX * stride, map.width);
        animal.y = wrap(animal.y + dirY * stride, map.height);
        animal.dirX = dirX;
        animal.dirY = dirY;
        animal.moving = true;
        if (deflection > 0) beast.side = side;
        return deflection === 0;
      }
    }
    animal.moving = false;
    return false;
  }

  /** Freier Punkt ohne Baum oder Fels im Umkreis. */
  private spotNear(center: TilePos, radius: number): TilePos | null {
    const { state: { map }, rng } = this.context;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const angle = rng() * Math.PI * 2;
      const distance = radius * Math.sqrt(0.08 + 0.92 * rng());
      const x = wrap(center.x + Math.cos(angle) * distance, map.width);
      const y = wrap(center.y + Math.sin(angle) * distance, map.height);
      if (this.isFree(x, y) && map.nodeAt[tileIndex(map, x, y)] === -1) return { x, y };
    }
    return null;
  }

  private hasFreeLine(from: TilePos, to: TilePos): boolean {
    const { map } = this.context.state;
    const dx = wrapDelta(from.x, to.x, map.width);
    const dy = wrapDelta(from.y, to.y, map.height);
    const steps = Math.ceil(Math.hypot(dx, dy) / 0.35);
    for (let i = 1; i <= steps; i += 1) {
      if (!this.isFree(from.x + (dx * i) / steps, from.y + (dy * i) / steps)) return false;
    }
    return true;
  }

  private isFree(x: number, y: number): boolean {
    const { map } = this.context.state;
    const tile = tileIndex(map, x, y);
    return map.terrain[tile] !== Terrain.Water && map.buildingAt[tile] === -1;
  }

  private isWild(pos: TilePos): boolean {
    const { map, settlement } = this.context.state;
    return torusDistance(map, pos, settlement.center) > settlement.territory + SETTLEMENT_MARGIN;
  }

  private angleTo(from: TilePos, to: TilePos): number {
    const { map } = this.context.state;
    return Math.atan2(wrapDelta(from.y, to.y, map.height), wrapDelta(from.x, to.x, map.width));
  }

  private between(range: { readonly min: number; readonly max: number }): number {
    return range.min + this.context.rng() * (range.max - range.min);
  }
}

export function createWildlife(context: SimContext): SimSystem {
  return new WildlifeSystem(context);
}
