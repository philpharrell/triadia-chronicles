import type { Rgb } from '../kit/color';
import { css, lit, mix, rgb } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import type { Material } from './materials';
import { CITIZEN_CLIPS } from './poses';
import type { Decal, Patch } from './relief';
import type { BodyPoint, Figure } from './skeleton';

/** Haltung einer Kreatur oder Maschine in einer Spalte des Bogens. Die Aufteilung ist dieselbe wie bei Bürgern. */
export interface BeastPose {
  /** Schrittphase in Bogenmaß. */
  phase: number;
  moving: boolean;
  /** Atmen im Stehen, 0 oder 1. */
  breath: number;
  /** Ausholen und Zuschlagen, je 0 bis 1. Der Schlag trifft im fünften Arbeitsbild. */
  charge: number;
  strike: number;
  /** Augen kurz geschlossen. */
  blink: boolean;
}

const CHARGE = [0.3, 0.75, 1, 0.45, 0, 0.1] as const;
const STRIKE = [0, 0, 0, 0.5, 1, 0.5] as const;

export function beastPose(column: number): BeastPose {
  const { walk, work } = CITIZEN_CLIPS;
  if (column < walk.from) return { phase: 0, moving: false, breath: column === 1 ? 1 : 0, charge: 0, strike: 0, blink: column === 2 };
  if (column < work.from) return { phase: ((column - walk.from) / walk.count) * Math.PI * 2, moving: true, breath: 0, charge: 0, strike: 0, blink: false };
  const beat = column - work.from;
  return { phase: 0, moving: false, breath: 0, charge: CHARGE[beat] ?? 0, strike: STRIKE[beat] ?? 0, blink: false };
}

export const patch = (color: string | Rgb, mat: Material = 'shell', plain = true): Patch => ({ color: rgb(color), mat, plain });

/** Runde Flecken an festen Stellen, je Fleck Lage nach vorn, zur Seite, in der Höhe und Halbmesser. Sie gelten für beide Seiten. */
export const spotted = (spots: readonly (readonly [number, number, number, number])[], fleck: Patch, ring?: Patch): Decal => (f, s, z) => {
  for (const [sf, ss, sz, r] of spots) {
    const d = Math.hypot(f - sf, Math.abs(s) - ss, z - sz);
    if (d < r) return fleck;
    if (ring && d < r + 0.6) return ring;
  }
  return null;
};

/** Fragt mehrere Muster nacheinander ab, das erste mit einer Antwort gilt. */
export const layered = (...decals: readonly Decal[]): Decal => (f, s, z) => {
  for (const decal of decals) {
    const hit = decal(f, s, z);
    if (hit) return hit;
  }
  return null;
};

/** Sechs gegliederte Käferbeine mit Dornen und Krallen, immer drei gleichzeitig in der Luft. */
export function sixLegs(figure: Figure, pose: BeastPose, spots: readonly (readonly [number, number])[], root: number, reach: number, r: number, color: string, tip: string): void {
  spots.forEach(([f, spread], i) => {
    for (const side of [-1, 1]) {
      const turn = pose.phase + (i % 2 === (side > 0 ? 0 : 1) ? 0 : Math.PI);
      const swing = pose.moving ? Math.sin(turn) * 3.6 : 0;
      const lift = pose.moving ? Math.max(0, Math.cos(turn)) * 3 : 0;
      const hip: BodyPoint = [f * 0.7, side * reach * 0.42, root];
      const knee: BodyPoint = [f + swing * 0.5, side * reach * 0.94, root + 3.8 + lift];
      const ankle: BodyPoint = [f + spread * 0.7 + swing * 0.8, side * reach * 1.1, 3.4 + lift];
      const foot: BodyPoint = [f + spread + swing, side * reach * 1.2, 0.9 + lift];
      const name = `bein${i}${side}`;
      figure.tube([hip, [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2, (hip[2] + knee[2]) / 2 + 0.6], knee], [r * 0.9, r * 1.36, r * 0.8], color, -0.4, { part: `${name}o`, mat: 'shell', soft: 0.4 });
      figure.tube([knee, ankle], [r * 1.02, r * 0.52], mix(color, tip, 0.3), -0.2, { part: `${name}u`, mat: 'shell', soft: 0.3 });
      figure.ball(knee, r * 0.86, tip, -0.05, { part: `${name}k`, mat: 'shell', ink: 0.3 });
      figure.tube([ankle, foot, [foot[0] + 1.2, foot[1] + side * 0.6, 0.5 + lift]], [r * 0.5, r * 0.44, r * 0.1], tip, -0.1, { part: `${name}f`, mat: 'shell' });
      figure.tube([[(knee[0] + ankle[0]) / 2, (knee[1] + ankle[1]) / 2, (knee[2] + ankle[2]) / 2], [(knee[0] + ankle[0]) / 2 - 0.8, (knee[1] + ankle[1]) / 2 + side * 1.4, (knee[2] + ankle[2]) / 2 + 0.6]], [r * 0.4, r * 0.08], tip, 0, { part: `${name}d`, ink: 0.2 });
    }
  });
}

/** Zwei freundliche Augen mit Lid und Glanz, abgewandte bleiben verborgen. `lid` ist die Hautfarbe. */
export function beastEyes(figure: Figure, ctx: Ctx, [f, s, z]: BodyPoint, r: number, iris = '#5a3520', white = '#fff8e2', lid = '#6b4436', blink = false): void {
  for (const side of [-1, 1]) {
    if (figure.toward(0.6, side * 0.8) < -0.05) continue;
    figure.mark([f, side * s, z], (x, y) => {
      const h = r * 1.14;
      dab(ctx, x, y, r + 0.46, h + 0.46, 0, '#2a1a24');
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
      ctx.clip();
      dab(ctx, x, y, r, h, 0, blink ? lid : white);
      if (!blink) {
        dab(ctx, x + r * 0.14, y + r * 0.14, r * 0.74, r * 0.88, 0, css(mix(iris, '#1b1020', 0.4)));
        dab(ctx, x + r * 0.14, y + r * 0.34, r * 0.56, r * 0.6, 0, css(mix(iris, '#ffb060', 0.24)));
        dab(ctx, x + r * 0.14, y + r * 0.16, r * 0.34, r * 0.46, 0, '#140c14');
        dab(ctx, x - r * 0.22, y - r * 0.3, r * 0.28, r * 0.28, 0, '#ffffff');
        dab(ctx, x, y - h * 1.36, r * 1.6, h * 0.8, 0, lid);
      }
      ctx.restore();
      line(ctx, blink ? [[x - r, y + h * 0.2], [x, y + h * 0.42], [x + r, y + h * 0.2]] : [[x - r, y - h * 0.42], [x, y - h * 0.66], [x + r, y - h * 0.42]], '#2a1a24', r * 0.24);
    }, 3);
  }
}

/** Gegliederter Fühler mit Kolben am Ende. */
export function feeler(figure: Figure, points: readonly BodyPoint[], r: number, color: string, knob: string, name: string): void {
  figure.tube(points, [r, r * 0.8, r * 0.66], color, 1, { part: name, mat: 'shell', soft: 0.3, ink: 0.3, decal: (_, __, z) => ((z * 0.7) % 1 < 0.3 ? patch(mix(color, '#1c1018', 0.4)) : null) });
  const end = points[points.length - 1];
  if (end) figure.ball(end, r * 1.8, knob, 1.2, { part: `${name}k`, mat: 'shell', ink: 0.3 });
}

/** Rad mit Speichen, Eisenreif und Nägeln, das in Fahrtrichtung rollt. */
export function wheel(figure: Figure, ctx: Ctx, [f, s, z]: BodyPoint, r: number, spin: number, wood: string, metal: string): void {
  figure.mark([f, s, z], () => {
    const at = (a: number, k: number, off = 0): readonly [number, number] => figure.screen([f + Math.cos(a) * r * k, s + off, z + Math.sin(a) * r * k]);
    const ring = (k: number, off = 0): (readonly [number, number])[] => Array.from({ length: 28 }, (_, i) => at((i / 28) * Math.PI * 2, k, off));
    const out = Math.sign(s) * 1.4;
    poly(ctx, ring(1.08, -out), '#2f1e22');
    poly(ctx, ring(1.08), '#2f1e22');
    poly(ctx, ring(1), metal);
    poly(ctx, ring(0.9), css(lit(wood, 0.66)));
    poly(ctx, ring(0.72), '#2f1e22');
    poly(ctx, ring(0.68), css(mix(wood, '#2a1a20', 0.72)));
    // Fugen zwischen den Felgenstücken und ihre Nägel.
    for (let i = 0; i < 12; i += 1) {
      const a = spin + (i / 12) * Math.PI * 2;
      if (i % 2) line(ctx, [at(a, 0.72), at(a, 0.9)], '#4a2c22', 0.5);
      else { const [x, y] = at(a, 0.95); dab(ctx, x, y, 0.5, 0.5, 0, '#6b4a1c'); }
    }
    for (let i = 0; i < 6; i += 1) {
      const a = spin + (i / 6) * Math.PI * 2;
      line(ctx, [at(a, 0), at(a, 0.8)], '#2f1e22', 2.7);
      line(ctx, [at(a, 0), at(a, 0.8)], css(lit(wood, 0.6)), 1.9);
      line(ctx, [at(a + 0.05, 0.2), at(a + 0.03, 0.76)], css(lit(wood, 1)), 0.5);
    }
    const [x, y] = figure.screen([f, s + out * 0.5, z]);
    dab(ctx, x, y, r * 0.28, r * 0.28, 0, '#2f1e22');
    dab(ctx, x, y, r * 0.22, r * 0.22, 0, metal);
    dab(ctx, x - r * 0.05, y - r * 0.06, r * 0.09, r * 0.08, 0, '#fff0c0');
  }, 0.6);
}

/** Holzbalken mit Maserung und Eisenschellen an den Enden. */
export function beam(figure: Figure, a: BodyPoint, b: BodyPoint, width: number, color: string, bias = 0, bands = true): void {
  const r = width / 2;
  const name = `balken${a.join()}/${b.join()}`;
  figure.limb(a, b, r, r, color, bias, { part: name, mat: 'wood', soft: 0.1, ink: 0.5 });
  if (!bands) return;
  const at = (t: number): BodyPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  for (const t of [0.1, 0.9]) figure.limb(at(t - 0.015), at(t + 0.015), r * 1.16, r * 1.16, '#7d8698', bias + 0.1, { part: `${name}/${t}`, mat: 'metal', ink: 0.36 });
}
