import type { Rgb } from '../kit/color';
import { css, lit } from '../kit/color';
import type { Ctx } from '../kit/surface';

/** Punkt am Körper: f nach vorn, s zur rechten Körperseite, z nach oben, alles in Weltpixeln. */
export type BodyPoint = readonly [number, number, number];

/** Sich verjüngende Kapsel zwischen zwei Gelenken, die kleinste Einheit aller Figuren. */
interface Limb { a: BodyPoint; b: BodyPoint; ra: number; rb: number; color: string | Rgb; depth: number; draw?: (x: number, y: number) => void }

/** Zehn gemalte Bilder je Schrittzyklus reichen, acht Richtungen entstehen aus fünf plus Spiegelung. */
export const DIRECTIONS = 5;

/** Kleine Figur aus schattierten Kapseln, die aus jeder Richtung stimmig aussieht. */
export class Figure {
  private readonly limbs: Limb[] = [];
  private readonly hx: number;
  private readonly hy: number;

  /** direction 0 schaut zum Betrachter, 2 nach rechts, 4 vom Betrachter weg. */
  constructor(private readonly ctx: Ctx, direction: number) {
    const angle = Math.PI / 2 - (direction * Math.PI) / 4;
    this.hx = Math.cos(angle);
    this.hy = Math.sin(angle);
  }

  /** Dieselbe Figur, deren Nullpunkt um `forward` nach vorn verschoben ist, etwa für einen gebeugten Kopf. */
  shifted(forward: number): Pick<Figure, 'limb' | 'ball' | 'mark' | 'toward'> {
    const move = ([f, s, z]: BodyPoint): BodyPoint => [f + forward, s, z];
    return {
      limb: (a, b, ra, rb, color, bias) => this.limb(move(a), move(b), ra, rb, color, bias),
      ball: (at, r, color, bias) => this.ball(move(at), r, color, bias),
      mark: (at, draw, bias) => this.mark(move(at), draw, bias),
      toward: (f, s) => this.toward(f, s),
    };
  }

  /** Wie stark eine Körperrichtung zum Betrachter zeigt, -1 bis 1. */
  toward(f: number, s: number): number {
    return (f * this.hy + s * this.hx) / (Math.hypot(f, s) || 1);
  }

  screen([f, s, z]: BodyPoint): readonly [number, number] {
    return [f * this.hx - s * this.hy, (f * this.hy + s * this.hx) * 0.5 - z];
  }

  private depthOf([f, s, z]: BodyPoint): number {
    return f * this.hy + s * this.hx + z * 0.12;
  }

  limb(a: BodyPoint, b: BodyPoint, ra: number, rb: number, color: string | Rgb, bias = 0): void {
    this.limbs.push({ a, b, ra, rb, color, depth: (this.depthOf(a) + this.depthOf(b)) / 2 + bias });
  }

  ball(at: BodyPoint, r: number, color: string | Rgb, bias = 0): void {
    this.limb(at, at, r, r, color, bias);
  }

  /** Eigene Zeichnung an einem Gelenk, einsortiert nach Tiefe. */
  mark(at: BodyPoint, draw: (x: number, y: number) => void, bias = 0): void {
    this.limbs.push({ a: at, b: at, ra: 0, rb: 0, color: '#000000', depth: this.depthOf(at) + bias, draw });
  }

  paint(): void {
    const { ctx } = this;
    this.limbs.sort((p, q) => p.depth - q.depth);
    for (const { a, b, ra, rb, color, draw } of this.limbs) {
      const [ax, ay] = this.screen(a);
      const [bx, by] = this.screen(b);
      if (draw) { draw(ax, ay); continue; }
      this.capsule(ax, ay, ra + 0.42, bx, by, rb + 0.42);
      ctx.fillStyle = css(lit(color, -0.12));
      ctx.fill();
      const r = Math.max(ra, rb);
      const cx = (ax + bx) / 2;
      const cy = (ay + by) / 2;
      const span = r + Math.hypot(bx - ax, by - ay) / 2;
      const fill = ctx.createLinearGradient(cx - span * 0.6, cy - span * 0.8, cx + span * 0.6, cy + span * 0.8);
      fill.addColorStop(0, css(lit(color, 0.98)));
      fill.addColorStop(0.45, css(lit(color, 0.68)));
      fill.addColorStop(1, css(lit(color, 0.3)));
      this.capsule(ax, ay, ra, bx, by, rb);
      ctx.fillStyle = fill;
      ctx.fill();
    }
  }

  private capsule(ax: number, ay: number, ra: number, bx: number, by: number, rb: number): void {
    const { ctx } = this;
    const length = Math.hypot(bx - ax, by - ay);
    ctx.beginPath();
    if (length <= Math.abs(ra - rb) + 0.01) {
      const big = ra >= rb;
      ctx.arc(big ? ax : bx, big ? ay : by, Math.max(ra, rb), 0, Math.PI * 2);
      return;
    }
    const angle = Math.atan2(by - ay, bx - ax);
    const spread = Math.acos((ra - rb) / length);
    ctx.arc(ax, ay, ra, angle + spread, angle - spread + Math.PI * 2);
    ctx.arc(bx, by, rb, angle - spread, angle + spread);
    ctx.closePath();
  }
}
