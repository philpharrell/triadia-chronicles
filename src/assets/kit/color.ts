/** Farbrechnung für die gemalten Grafiken. Farben sind [r, g, b] in 0..255. */
export type Rgb = readonly [number, number, number];

const cache = new Map<string, Rgb>();

export function rgb(color: string | Rgb): Rgb {
  if (typeof color !== 'string') return color;
  const known = cache.get(color);
  if (known) return known;
  const digits = color.slice(1);
  const full = digits.length === 3 ? [...digits].map((c) => c + c).join('') : digits;
  const value = Number.parseInt(full, 16);
  const parsed: Rgb = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  cache.set(color, parsed);
  return parsed;
}

export function mix(a: string | Rgb, b: string | Rgb, t: number): Rgb {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return [ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t];
}

export function css(color: string | Rgb, alpha = 1): string {
  const [r, g, b] = rgb(color);
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alpha})`;
}

/** Zufällige kleine Abweichung, damit keine zwei Ziegel oder Blätter gleich aussehen. */
export function jitter(color: string | Rgb, amount: number, rng: () => number): Rgb {
  const [r, g, b] = rgb(color);
  const bright = 1 + (rng() - 0.5) * 2 * amount;
  const warm = 1 + (rng() - 0.5) * amount * 0.7;
  const clamp = (v: number): number => Math.min(255, Math.max(0, v));
  return [clamp(r * bright * warm), clamp(g * bright), clamp((b * bright) / warm)];
}

const SHADOW: Rgb = [38, 30, 66];
const SUN: Rgb = [255, 244, 206];

/** Licht 0 (kühler Schatten) bis 1 (volle, warme Sonne). 0.56 lässt die Farbe unverändert. */
export function lit(color: string | Rgb, light: number): Rgb {
  if (light >= 0.56) return mix(color, SUN, Math.min(0.42, (light - 0.56) * 0.9));
  return mix(color, SHADOW, Math.min(0.72, (0.56 - light) * 1.05));
}
