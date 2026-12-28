import { css, lit, mix } from '../kit/color';
import type { Ctx } from '../kit/surface';
import { dab, line, poly } from '../kit/surface';
import { CITIZEN_CLIPS } from './poses';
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
}

const CHARGE = [0.3, 0.75, 1, 0.45, 0, 0.1] as const;
const STRIKE = [0, 0, 0, 0.5, 1, 0.5] as const;

export function beastPose(column: number): BeastPose {
  const { walk, work } = CITIZEN_CLIPS;
  if (column < walk.from) return { phase: 0, moving: false, breath: column, charge: 0, strike: 0 };
  if (column < work.from) return { phase: ((column - walk.from) / walk.count) * Math.PI * 2, moving: true, breath: 0, charge: 0, strike: 0 };
  const beat = column - work.from;
  return { phase: 0, moving: false, breath: 0, charge: CHARGE[beat] ?? 0, strike: STRIKE[beat] ?? 0 };
}

/** Sechs geknickte Käferbeine, immer drei gleichzeitig in der Luft. */
export function sixLegs(figure: Figure, pose: BeastPose, spots: readonly (readonly [number, number])[], root: number, reach: number, r: number, color: string, tip: string): void {
  spots.forEach(([f, spread], i) => {
    for (const side of [-1, 1]) {
      const turn = pose.phase + (i % 2 === (side > 0 ? 0 : 1) ? 0 : Math.PI);
      const swing = pose.moving ? Math.sin(turn) * 3.6 : 0;
      const lift = pose.moving ? Math.max(0, Math.cos(turn)) * 3 : 0;
      const hip: BodyPoint = [f * 0.7, side * reach * 0.42, root];
      const knee: BodyPoint = [f + swing * 0.5, side * reach * 0.92, root + 3.4 + lift];
      const foot: BodyPoint = [f + spread + swing, side * reach * 1.16, 0.9 + lift];
      figure.limb(hip, knee, r * 1.15, r, color, -0.4);
      figure.limb(knee, foot, r, r * 0.6, color, -0.2);
      figure.ball(foot, r * 0.72, tip, -0.1);
    }
  });
}

/** Zwei freundliche Augen, abgewandte bleiben verborgen. */
export function beastEyes(figure: Figure, ctx: Ctx, [f, s, z]: BodyPoint, r: number, iris = '#24182c', white = '#fff8e2'): void {
  for (const side of [-1, 1]) {
    if (figure.toward(0.6, side * 0.8) < -0.05) continue;
    figure.mark([f, side * s, z], (x, y) => {
      dab(ctx, x, y, r + 0.5, r * 1.12 + 0.5, 0, '#2a1a24');
      dab(ctx, x, y, r, r * 1.12, 0, white);
      dab(ctx, x + r * 0.12, y + r * 0.16, r * 0.62, r * 0.78, 0, iris);
      dab(ctx, x - r * 0.22, y - r * 0.3, r * 0.3, r * 0.3, 0, '#ffffff');
    }, 3);
  }
}

/** Naht und Punkte auf einem gewölbten Panzer. `at` liefert die Mitte und den Halbmesser zur Lage auf dem Rücken. */
export function shellMarks(figure: Figure, ctx: Ctx, at: (f: number) => readonly [number, number], from: number, to: number, spots: readonly (readonly [number, number, number])[], color: string): void {
  const seam: (readonly [number, number])[] = [];
  for (let i = 0; i <= 8; i += 1) {
    const f = from + ((to - from) * i) / 8;
    const [z, r] = at(f);
    seam.push(figure.screen([f, 0, z + r * 0.98]));
  }
  const [middle, thick] = at((from + to) / 2);
  figure.mark([(from + to) / 2, 0, middle + thick], () => line(ctx, seam, color, 1.1), 6);
  for (const [f, turn, size] of spots) {
    for (const side of [-1, 1]) {
      const [z, r] = at(f);
      const [s, up] = [Math.sin(turn) * side, Math.cos(turn)];
      // Auf der abgewandten Seite verdeckt der Panzer den Punkt.
      if (figure.toward(0, s) * Math.abs(s) * 0.86 + up * 0.7 < 0.16) continue;
      figure.mark([f, s * r * 0.96, z + up * r * 0.96], (x, y) => dab(ctx, x, y, size, size * 0.86, 0, color), 7);
    }
  }
}

/** Rad mit Speichen, das in Fahrtrichtung rollt. */
export function wheel(figure: Figure, ctx: Ctx, [f, s, z]: BodyPoint, r: number, spin: number, wood: string, metal: string): void {
  figure.mark([f, s, z], () => {
    const ring = (k: number, off = 0): (readonly [number, number])[] => Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2;
      return figure.screen([f + Math.cos(a) * r * k, s + off, z + Math.sin(a) * r * k]);
    });
    const out = Math.sign(s) * 1.4;
    poly(ctx, ring(1.08, -out), '#2f1e22');
    poly(ctx, ring(1.08), '#2f1e22');
    poly(ctx, ring(1), metal);
    poly(ctx, ring(0.86), css(mix(wood, '#2a1a20', 0.62)));
    for (let i = 0; i < 6; i += 1) {
      const a = spin + (i / 6) * Math.PI * 2;
      line(ctx, [figure.screen([f, s, z]), figure.screen([f + Math.cos(a) * r * 0.86, s, z + Math.sin(a) * r * 0.86])], css(lit(wood, 0.72)), 1.9);
    }
    const [x, y] = figure.screen([f, s + out * 0.5, z]);
    dab(ctx, x, y, r * 0.26, r * 0.26, 0, '#2f1e22');
    dab(ctx, x, y, r * 0.19, r * 0.19, 0, metal);
  }, 0.6);
}

/** Kantiger Balken mit heller Oberseite. */
export function beam(figure: Figure, ctx: Ctx, a: BodyPoint, b: BodyPoint, width: number, color: string, bias = 0): void {
  figure.mark([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], () => {
    const [from, to] = [figure.screen(a), figure.screen(b)];
    line(ctx, [from, to], '#2f1e22', width + 1.2);
    line(ctx, [from, to], css(lit(color, 0.46)), width);
    line(ctx, [[from[0], from[1] - width * 0.22], [to[0], to[1] - width * 0.22]], css(lit(color, 0.92)), width * 0.42);
  }, bias);
}
