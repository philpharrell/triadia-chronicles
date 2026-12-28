/** Geländefragen der Wildtiere: freie Punkte, Sichtlinien und Weideplätze fern der Siedlung. */
import type { AnimalKind, SimContext, TilePos } from '../../core/contracts';
import { Fog, Terrain } from '../../core/contracts';
import { tileIndex, torusDistance, wrap, wrapDelta } from '../../core/torus';
import { SPECIES } from './species';

/** Abstand der Herden zum Rand des Hoheitsgebiets in Kacheln. */
export const SETTLEMENT_MARGIN = 4;

const PASTURE_ATTEMPTS = 400;
/** Abstand neuer Tiere zum Rand des Sichtbereichs. */
const UNSEEN_MARGIN = 2;

export class Countryside {
  constructor(private readonly context: SimContext) {}

  isFree(x: number, y: number): boolean {
    const { map } = this.context.state;
    const tile = tileIndex(map, x, y);
    return map.terrain[tile] !== Terrain.Water && map.buildingAt[tile] === -1;
  }

  isWild(pos: TilePos): boolean {
    const { map, cities } = this.context.state;
    return cities.every(({ center, territory }) => torusDistance(map, pos, center) > territory + SETTLEMENT_MARGIN);
  }

  /** Auch mit etwas Abstand nicht im Blick der Siedlung, damit niemand ein Tier auftauchen sieht. */
  isUnseen(pos: TilePos): boolean {
    const { map, fog } = this.context.state;
    for (let dy = -UNSEEN_MARGIN; dy <= UNSEEN_MARGIN; dy += UNSEEN_MARGIN) {
      for (let dx = -UNSEEN_MARGIN; dx <= UNSEEN_MARGIN; dx += UNSEEN_MARGIN) {
        if (fog.values[tileIndex(map, pos.x + dx, pos.y + dy)] === Fog.Visible) return false;
      }
    }
    return true;
  }

  angleTo(from: TilePos, to: TilePos): number {
    const { map } = this.context.state;
    return Math.atan2(wrapDelta(from.y, to.y, map.height), wrapDelta(from.x, to.x, map.width));
  }

  hasFreeLine(from: TilePos, to: TilePos): boolean {
    const { map } = this.context.state;
    const dx = wrapDelta(from.x, to.x, map.width);
    const dy = wrapDelta(from.y, to.y, map.height);
    const steps = Math.ceil(Math.hypot(dx, dy) / 0.35);
    for (let i = 1; i <= steps; i += 1) {
      if (!this.isFree(from.x + (dx * i) / steps, from.y + (dy * i) / steps)) return false;
    }
    return true;
  }

  /** Freie Kacheln im Feld 5 × 5 um den Punkt. */
  openTilesAround(x: number, y: number): number {
    let open = 0;
    for (let dy = -2; dy <= 2; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) if (this.isFree(x + dx, y + dy)) open += 1;
    }
    return open;
  }

  /** Freier Punkt ohne Baum oder Fels im Umkreis. */
  spotNear(center: TilePos, radius: number): TilePos | null {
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

  /** Neue Herdenmitte ein Stück weiter; nur entlang freier Sichtlinien, also nie über Wasser. */
  nextAnchor(anchor: TilePos, heading: number, spread: number): TilePos | null {
    const { state: { map }, rng } = this.context;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const angle = heading + (rng() * 2 - 1) * spread;
      const distance = 3 + rng() * 4;
      const next = {
        x: wrap(anchor.x + Math.cos(angle) * distance, map.width),
        y: wrap(anchor.y + Math.sin(angle) * distance, map.height),
      };
      if (this.isWild(next) && this.openTilesAround(next.x, next.y) >= 16 && this.hasFreeLine(anchor, next)) return next;
    }
    return null;
  }

  /** Passender, offener Boden fern der Siedlung und fern der `others`. Ansprüche sinken mit den Versuchen. */
  findPasture(kind: AnimalKind, others: readonly TilePos[], unseenOnly: boolean): TilePos | null {
    const { state: { map }, rng } = this.context;
    for (let attempt = 0; attempt < PASTURE_ATTEMPTS; attempt += 1) {
      const strictness = 1 - attempt / PASTURE_ATTEMPTS;
      const x = Math.floor(rng() * map.width) + 0.5;
      const y = Math.floor(rng() * map.height) + 0.5;
      const spot = { x, y };
      const terrain = map.terrain[tileIndex(map, x, y)];
      if (!this.isFree(x, y) || !this.isWild(spot) || (unseenOnly && !this.isUnseen(spot))) continue;
      if (strictness > 0.3 && !SPECIES[kind].terrain.some((code) => code === terrain)) continue;
      if (this.openTilesAround(x, y) < 12 + 12 * strictness) continue;
      if (others.some((other) => torusDistance(map, other, spot) < 14 * strictness)) continue;
      return spot;
    }
    return null;
  }
}
