import type { Rgb } from '../kit/color';
import { mix, rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import type { Material } from './materials';
import type { Decal, Limb, Mark } from './relief';
import { paintRelief } from './relief';

/** Punkt am Körper: f nach vorn, s zur rechten Körperseite, z nach oben, alles in Weltpixeln. */
export type BodyPoint = readonly [number, number, number];

/** Stoff, aus dem ein Körperteil besteht, und zu welchem Teil es gehört. Glieder eines Teils wachsen weich zusammen. */
export interface Fabric {
  part?: string;
  mat?: Material;
  /** Übergang zu den übrigen Gliedern desselben Teils in Weltpixeln. */
  soft?: number;
  /** Stärke der Konturlinie, 0 ohne. */
  ink?: number;
  /** Höhe zu Breite auf dem Bild, für Krempen und flache Mützen. */
  flat?: number;
  /** Waagerechte Scheibe: Ihr unterer Bildrand liegt näher am Betrachter als der obere. */
  level?: boolean;
  /** Muster auf der Oberfläche in Körperkoordinaten. Es gilt für das ganze Teil. */
  decal?: Decal;
}

export type Brush = Pick<Figure, 'limb' | 'ball' | 'mark' | 'toward' | 'sheet' | 'tube' | 'loop' | 'screen'>;

const ring = ([f, s, z]: BodyPoint, rf: number, rs: number, tilt = 0): BodyPoint[] => Array.from({ length: 17 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  return [f + Math.cos(a) * rf, s + Math.sin(a) * rs, z + Math.cos(a) * tilt];
});

/** Zehn gemalte Bilder je Schrittzyklus reichen, acht Richtungen entstehen aus fünf plus Spiegelung. */
export const DIRECTIONS = 5;

/** Der Blick fällt schräg von oben: Was höher liegt, ist auch etwas näher. */
const VIEW = 0.894;

const colorKey = (color: string | Rgb): string => (typeof color === 'string' ? color : color.map(Math.round).join());

/** Figur aus Gliedern, die zu glatten, von links oben beleuchteten Formen verschmelzen. Sie stimmt aus jeder Richtung. */
export class Figure {
  private readonly limbs: Limb[] = [];
  private readonly marks: Mark[] = [];
  private readonly hx: number;
  private readonly hy: number;

  /** direction 0 schaut zum Betrachter, 2 nach rechts, 4 vom Betrachter weg. */
  constructor(private readonly ctx: Ctx, direction: number) {
    const angle = Math.PI / 2 - (direction * Math.PI) / 4;
    this.hx = Math.cos(angle);
    this.hy = Math.sin(angle);
  }

  /** Dieselbe Figur mit eigenem Nullpunkt `forward` weiter vorn und um `turn` zur Seite gedreht, etwa für den Kopf. */
  shifted(forward: number, turn = 0): Brush {
    const [c, n] = [Math.cos(turn), Math.sin(turn)];
    const move = ([f, s, z]: BodyPoint): BodyPoint => [forward + f * c - s * n, f * n + s * c, z];
    // Muster rechnen im gedrehten Körper, also den Weg zurück.
    const dress = (fabric: Fabric = {}): Fabric => {
      const { decal } = fabric;
      return decal ? { ...fabric, decal: (f, s, z) => decal((f - forward) * c + s * n, s * c - (f - forward) * n, z) } : fabric;
    };
    const brush: Brush = {
      limb: (a, b, ra, rb, color, bias, fabric) => this.limb(move(a), move(b), ra, rb, color, bias, dress(fabric)),
      ball: (at, r, color, bias, fabric) => this.ball(move(at), r, color, bias, dress(fabric)),
      mark: (at, draw, bias) => this.mark(move(at), draw, bias),
      sheet: (points, draw, bias) => this.sheet(points.map(move), draw, bias),
      tube: (points, radii, color, bias, fabric) => this.tube(points.map(move), radii, color, bias, dress(fabric)),
      loop: (at, rf, rs, r, color, bias, fabric, tilt) => this.tube(ring(at, rf, rs, tilt).map(move), [r], color, bias, dress({ soft: 0.07, part: `reif/${at.join()}/${colorKey(color)}`, ...fabric })),
      toward: (f, s) => this.toward(f * c - s * n, f * n + s * c),
      screen: (at) => this.screen(move(at)),
    };
    return brush;
  }

  /** Wie stark eine Körperrichtung zum Betrachter zeigt, -1 bis 1. */
  toward(f: number, s: number): number {
    return (f * this.hy + s * this.hx) / (Math.hypot(f, s) || 1);
  }

  screen([f, s, z]: BodyPoint): readonly [number, number] {
    return [f * this.hx - s * this.hy, (f * this.hy + s * this.hx) * 0.5 - z];
  }

  depthOf([f, s, z]: BodyPoint): number {
    return ((f * this.hy + s * this.hx) + z * 0.5) * VIEW;
  }

  limb(a: BodyPoint, b: BodyPoint, ra: number, rb: number, color: string | Rgb, bias = 0, fabric: Fabric = {}): void {
    const { part, mat = 'plain', soft = 0.55, ink = Math.min(0.36, 0.14 + Math.max(ra, rb) * 0.2), flat = 1, level = false, decal } = fabric;
    const [ax, ay] = this.screen(a);
    const [bx, by] = this.screen(b);
    const side = (a[1] + b[1]) / 2;
    const own = part ?? `${colorKey(color)}/${Math.abs(side) < 0.4 ? 0 : Math.sign(side)}`;
    this.limbs.push({ ax, ay, bx, by, ra, rb, da: this.depthOf(a), db: this.depthOf(b), color: rgb(color), bias, part: own, mat, soft, ink, flat, level, ...(decal ? { decal: this.onBody(decal) } : {}) });
  }

  /** Rechnet Bildpunkt und Tiefe in die Lage am Körper zurück, dort fragt sie das Muster ab. */
  private onBody(decal: Decal): Decal {
    const { hx, hy } = this;
    return (x, y, depth) => {
      const q = (depth / VIEW + 0.5 * y) / 1.25;
      return decal(x * hx + q * hy, q * hx - x * hy, 0.5 * q - y);
    };
  }

  /** Kette von Gliedern durch mehrere Punkte. */
  tube(points: readonly BodyPoint[], radii: readonly number[], color: string | Rgb, bias = 0, fabric: Fabric = {}): void {
    const part = fabric.part ?? `${colorKey(color)}/${points[0]?.join() ?? ''}`;
    for (let i = 1; i < points.length; i += 1) {
      const [a, b] = [points[i - 1], points[i]];
      if (a && b) this.limb(a, b, radii[i - 1] ?? radii[0] ?? 1, radii[i] ?? radii[0] ?? 1, color, bias, { soft: 0.3, ...fabric, part });
    }
  }

  /** Reif um den Körper: Gürtel, Saum, Stirnband. `rf` und `rs` sind Halbmesser nach vorn und zur Seite, `tilt` hebt ihn vorn. */
  loop(at: BodyPoint, rf: number, rs: number, r: number, color: string | Rgb, bias = 0, fabric: Fabric = {}, tilt = 0): void {
    this.tube(ring(at, rf, rs, tilt), [r], color, bias, { soft: 0.07, part: `reif/${at.join()}/${colorKey(color)}`, ...fabric });
  }

  ball(at: BodyPoint, r: number, color: string | Rgb, bias = 0, fabric: Fabric = {}): void {
    this.limb(at, at, r, r, color, bias, fabric);
  }

  /** Eigene Zeichnung an einem Gelenk, einsortiert nach Tiefe. */
  mark(at: BodyPoint, draw: (x: number, y: number) => void, bias = 0): void {
    const [x, y] = this.screen(at);
    this.marks.push({ x, y, depth: this.depthOf(at) + bias, slopeX: 0, slopeY: 0, draw });
  }

  /** Flaches Stück Stoff, Leder oder Flügel zwischen Punkten. Es liegt mit seiner eigenen Schräge im Raum. */
  sheet(points: readonly BodyPoint[], draw: (outline: readonly (readonly [number, number])[], ctx: Ctx) => void, bias = 0): void {
    const spots = points.map((point) => [...this.screen(point), this.depthOf(point)] as const);
    const n = spots.length || 1;
    const [mx, my, md] = [0, 1, 2].map((i) => spots.reduce((sum, spot) => sum + (spot[i] ?? 0), 0) / n) as [number, number, number];
    let [xx, xy, yy, xd, yd] = [0, 0, 0, 0, 0];
    for (const [x, y, d] of spots) {
      xx += (x - mx) ** 2; xy += (x - mx) * (y - my); yy += (y - my) ** 2;
      xd += (x - mx) * (d - md); yd += (y - my) * (d - md);
    }
    // Von der Kante gesehen zählt nur die Neigung entlang der sichtbaren Linie.
    const calm = (xx + yy) * 0.08 + 0.01;
    xx += calm;
    yy += calm;
    const det = xx * yy - xy * xy;
    const slopeX = (xd * yy - yd * xy) / det;
    const slopeY = (yd * xx - xd * xy) / det;
    const outline = spots.map(([x, y]) => [x, y] as const);
    this.marks.push({ x: mx, y: my, depth: md + bias, slopeX, slopeY, draw: () => draw(outline, this.ctx) });
  }

  paint(): void {
    paintRelief(this.ctx, this.limbs, this.marks);
  }
}

/** Zwischenton zweier Farben, für Glieder, die Hautton und Kleidung verbinden. */
export const between = (a: string | Rgb, b: string | Rgb, t = 0.5): Rgb => mix(a, b, t);
