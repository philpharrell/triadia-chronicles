import type { StrikeState } from '../../core/contracts';
import { wrap, wrapDelta } from '../../core/torus';
import { SpritePool } from '../SpritePool';
import type { StrikeBook } from '../strikeBook';
import type { Impact, StrikeStyle } from '../strikeStyles';
import { styleOf } from '../strikeStyles';
import type { TextureStore } from '../TextureStore';
import { forEachImage } from '../view';
import type { Frame, Layers } from './scene';

const SWING_SECONDS = 0.26;
const IMPACT_SECONDS = 0.75;
const MARGIN = 480;
const GLOW: Partial<Record<Impact, number>> = { fire: 0xffa040, burst: 0xffc27a };

/** Geschosse, Hiebe, Zauber und Treffer aus `state.strikes`. */
export class StrikeLayer {
  private readonly pool: SpritePool;
  private readonly ground: SpritePool;

  constructor(layers: Layers, private readonly book: StrikeBook) {
    this.pool = new SpritePool(layers.effects);
    this.ground = new SpritePool(layers.markers);
  }

  update(frame: Frame): void {
    this.pool.begin();
    this.ground.begin();
    for (const strike of frame.state.strikes) this.strike(frame, strike);
    this.pool.end();
    this.ground.end();
  }

  private strike({ state: { map }, view, fog, store }: Frame, strike: StrikeState): void {
    const { id, from, to, startedAt, hitsAt, splash } = strike;
    const age = this.book.now - startedAt;
    const after = (this.book.now - hitsAt) / IMPACT_SECONDS;
    if (age < 0 || after >= 1) return;
    const launch = this.book.launchOf(id);
    const wayX = wrapDelta(from.x, to.x, map.width);
    const wayY = wrapDelta(from.y, to.y, map.height);
    const distance = Math.hypot(wayX, wayY);
    const look = styleOf(strike, launch.unitId, distance);
    const endX = (wayX - wayY) * 32;
    const endY = (wayX + wayY) * 16;
    const progress = Math.min(1, age / Math.max(0.01, hitsAt - startedAt));
    if (!fog.isVisible(wrap(from.x + wayX * progress, map.width), wrap(from.y + wayY * progress, map.height))) return;
    const peak = look.arc * distance;
    /** Punkt der Flugbahn ab dem Fußpunkt des Schützen. */
    const at = (p: number): readonly [number, number] => [
      launch.dx * (1 - p) + endX * p,
      endY * p - (launch.from + (launch.to - launch.from) * p + peak * 4 * p * (1 - p)),
    ];
    forEachImage(map, from.x, from.y, view, MARGIN, (x, y) => {
      if (!look.missile && age < SWING_SECONDS) this.swing(store, x + endX, y + endY - launch.to, Math.atan2(endY, endX), age / SWING_SECONDS, look.tint);
      if (look.missile && progress < 1) {
        const [px, py] = at(progress);
        const [qx, qy] = at(Math.min(1, progress + 0.02));
        if (look.trail !== null) for (let i = 1; i <= 5; i += 1) {
          const p = progress - (i * 0.24) / Math.max(1, distance);
          if (p <= 0) break;
          const [tx, ty] = at(p);
          const tail = this.pool.effect(store.effect('orb'), x + tx, y + ty, look.size * (0.62 - i * 0.09));
          tail.tint = look.trail;
          tail.alpha = 0.55 - i * 0.09;
        }
        const missile = this.pool.effect(store.effect(look.missile), x + px, y + py, look.size);
        missile.tint = look.tint;
        missile.rotation = look.spins ? age * 7 : Math.atan2(qy - py, qx - px);
        // Hoch fliegende Geschosse werfen einen kleinen Schatten auf den Weg.
        if (peak > 12) this.ground.effect(store.effect('blob'), x + endX * progress, y + endY * progress, 0.5).alpha = 0.5;
      }
      if (after >= 0) this.impact(store, look, x + endX, y + endY, launch.to, after, splash, id);
    });
  }

  private swing(store: TextureStore, x: number, y: number, angle: number, t: number, tint: number): void {
    const sprite = this.pool.effect(store.effect('slash'), x, y, 0.8 + t * 0.3);
    sprite.rotation = angle - 0.7 + t * 1.4;
    sprite.tint = tint;
    sprite.alpha = Math.sin(Math.min(1, t * 1.1) * Math.PI) * 0.95;
  }

  private impact(store: TextureStore, { impact, tint, size, trail }: StrikeStyle, x: number, y: number, height: number, t: number, splash: number, seed: number): void {
    const out = 1 - (1 - t) ** 3;
    const color = GLOW[impact] ?? trail ?? tint;
    if (splash > 0) {
      // Die Welle reicht genau so weit wie die Wirkung.
      const wave = this.ground.effect(store.effect('ripple'), x, y, ((splash * 45) / 41) * (0.3 + 0.7 * out));
      wave.tint = color;
      wave.alpha = (1 - t) ** 1.4 * 0.9;
    }
    if (impact === 'heal') {
      this.blossom(store, x, y - height + 10, t, seed);
      return;
    }
    const centerY = splash > 0 ? y - 6 : y - height;
    const big = splash > 0 ? 1.1 + splash * 0.4 : size;
    if (impact !== 'spark') {
      const flash = this.pool.effect(store.effect('orb'), x, centerY, big * (0.8 + out * 0.9));
      flash.tint = color;
      flash.alpha = (1 - t) ** 2 * 0.9;
    }
    if (impact === 'burst') for (let i = 0; i < 6; i += 1) {
      const angle = seed + i * 1.05;
      const cloud = this.pool.effect(store.effect('dust'), x + Math.cos(angle) * out * 15 * big, centerY + Math.sin(angle) * out * 7.5 * big - out * 9, 0.26 + out * 0.34);
      cloud.alpha = Math.min(1, t * 9) * (1 - t) ** 1.2 * 0.9;
    }
    const rays = impact === 'spark' ? 4 : 7;
    for (let i = 0; i < rays; i += 1) {
      const angle = seed * 1.3 + (i / rays) * Math.PI * 2;
      const reach = (4 + out * 13) * big;
      const ray = this.pool.effect(store.effect('spark'), x + Math.cos(angle) * reach, centerY + Math.sin(angle) * reach * 0.7, (impact === 'spark' ? 0.5 : 0.74) * (1 - t * 0.6));
      ray.rotation = Math.atan2(Math.sin(angle) * 0.7, Math.cos(angle));
      ray.tint = impact === 'spark' ? 0xffe9b0 : color;
      ray.alpha = (1 - t) ** 1.6;
    }
  }

  /** Heilung: Blütenblätter und Lichtpunkte steigen auf. */
  private blossom(store: TextureStore, x: number, y: number, t: number, seed: number): void {
    for (let i = 0; i < 6; i += 1) {
      const petal = i % 2 === 1;
      const rise = this.pool.effect(store.effect(petal ? 'petal' : 'twinkle'), x + Math.sin(seed + i * 2.4) * 13, y - t * (18 + i * 5), petal ? 0.8 : 0.5);
      if (!petal) rise.tint = 0xffe08a;
      if (petal) rise.rotation = seed + t * 3;
      rise.alpha = Math.min(1, t * 6) * (1 - t);
    }
  }
}
