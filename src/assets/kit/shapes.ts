import type { Shape } from './iso3d';

/** Radius in Kacheln und Höhe in Pixeln entlang des Profils, von unten nach oben. */
export type Profile = readonly (readonly [number, number])[];

/** Vom Betrachter sichtbarer Teil eines Rundkörpers: von links hinten über vorn nach rechts hinten. */
const FROM = Math.PI * 0.86;
const TO = -Math.PI * 0.36;

function alongProfile(profile: Profile, t: number): readonly [number, number] {
  const n = profile.length - 1;
  const position = Math.min(n - 1e-6, Math.max(0, t * n));
  const i = Math.floor(position);
  const f = position - i;
  const p = (k: number): readonly [number, number] => profile[Math.min(n, Math.max(0, k))] ?? [0, 0];
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
  const spline = (k: 0 | 1): number =>
    0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f
      + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f);
  return [Math.max(0, spline(0)), spline(1)];
}

/** Drehkörper mit weich geschwungenem Profil. */
export function revolve(cx: number, cy: number, profile: Profile, full = false): Shape {
  const from = full ? Math.PI * 1.25 : FROM;
  const to = full ? -Math.PI * 0.75 : TO;
  return (u, v) => {
    const [radius, z] = alongProfile(profile, v);
    const angle = from + (to - from) * u;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, z];
  };
}

export function cylinder(cx: number, cy: number, radius: number, z0: number, z1: number): Shape {
  return revolve(cx, cy, [[radius, z0], [radius, z1]]);
}

/** u für die Blickrichtung im Drehkörper: -1 links, 0 genau vorn, 1 rechts. */
export function facing(side: number): number {
  const front = (Math.PI / 4 - FROM) / (TO - FROM);
  return front + side * 0.26;
}

export interface Block { x: number; y: number; w: number; d: number; z: number; h: number }

/** Linke Vorderseite (Richtung +y, sonnig). */
export function leftWall({ x, y, w, d, z, h }: Block): Shape {
  return (u, v) => [x - w / 2 + w * u, y + d / 2, z + h * v];
}

/** Rechte Vorderseite (Richtung +x, schattig). */
export function rightWall({ x, y, w, d, z, h }: Block): Shape {
  return (u, v) => [x + w / 2, y + d / 2 - d * u, z + h * v];
}

export function topFace({ x, y, w, d, z, h }: Block): Shape {
  return (u, v) => [x - w / 2 + w * u, y + d / 2 - d * v, z + h];
}

export interface RoofOptions {
  /** Dachüberstand in Kacheln. */
  over: number;
  rise: number;
  /** 0 gerade, 1 stark geschwungen (konkav), negativ gewölbt. */
  sweep: number;
  /** Hochgezogene Ecken in Pixeln. */
  flare: number;
}

const bend = (v: number, sweep: number): number =>
  sweep >= 0 ? v * (1 - sweep) + v * v * sweep : v * (1 + sweep) + (1 - (1 - v) * (1 - v)) * -sweep;

/** Walmdach: vier Seiten in Malreihenfolge (hinten zuerst). `ridge` ist die Firstlänge entlang x. */
export function hipRoof(block: Block, options: RoofOptions, ridge = 0): Shape[] {
  const { x, y, z, h } = block;
  const w = block.w / 2 + options.over;
  const d = block.d / 2 + options.over;
  const base = z + h;
  const at = (sx: number, sy: number, along: number, v: number, alongX: boolean): readonly [number, number, number] => {
    const px = alongX ? along * (w + (ridge / 2 - w) * v) : sx * (w + (ridge / 2 - w) * v);
    const py = alongX ? sy * d * (1 - v) : along * d * (1 - v);
    const corner = Math.abs(along) ** 3 * options.flare * (1 - v) ** 2;
    return [x + px, y + py, base + options.rise * bend(v, options.sweep) + corner];
  };
  return [
    (u, v) => at(-1, 0, 1 - 2 * u, v, false),
    (u, v) => at(0, -1, 1 - 2 * u, v, true),
    (u, v) => at(1, 0, 1 - 2 * u, v, false),
    (u, v) => at(0, 1, 2 * u - 1, v, true),
  ];
}

/** Satteldach mit First entlang x: hintere und vordere Dachfläche. */
export function gableRoof(block: Block, { over, rise, sweep, flare }: RoofOptions): { back: Shape; front: Shape; gable: Shape } {
  const { x, y, z, h, w, d } = block;
  const half = w / 2 + over;
  const depth = d / 2 + over;
  const base = z + h;
  const height = (v: number, u: number): number =>
    base - 2 + rise * bend(v, sweep) + Math.abs(2 * u - 1) ** 3 * flare;
  return {
    back: (u, v) => [x + half - 2 * half * u, y - depth * (1 - v), height(v, u)],
    front: (u, v) => [x - half + 2 * half * u, y + depth * (1 - v), height(v, u)],
    gable: (u, v) => {
      const side = 1 - 2 * u;
      const limit = Math.max(0, 1 - Math.abs(side));
      return [x + w / 2, y + (side * d) / 2, base + (rise - 3) * bend(limit, sweep) * v];
    },
  };
}
