import type { NationDef } from '../core/contracts';

export type Rgb = readonly [number, number, number];

/** Liest #rgb und #rrggbb. Unlesbares wird zu mittlerem Braun. */
export function parseHex(hex: string): Rgb {
  const raw = hex.trim().replace('#', '');
  const full = raw.length === 3 ? [...raw].map((c) => c + c).join('') : raw;
  if (!/^[0-9a-f]{6}$/i.test(full)) return [122, 88, 54];
  const value = parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function luminance(color: Rgb): number {
  const [r, g, b] = color.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const DARK_INK = '#2b1d12';
const LIGHT_INK = '#fffaf0';

/** Schriftfarbe mit dem höheren Kontrast auf der gegebenen Fläche. */
export function inkOn(hex: string): string {
  const l = luminance(parseHex(hex));
  const onLight = 1.05 / (l + 0.05);
  const onDark = (l + 0.05) / (luminance(parseHex(DARK_INK)) + 0.05);
  return onLight >= onDark ? LIGHT_INK : DARK_INK;
}

export function applyNationColors(target: HTMLElement, nation: NationDef): void {
  const { primary, secondary, accent } = nation.colors;
  target.style.setProperty('--nation', primary);
  target.style.setProperty('--nation-ink', inkOn(primary));
  target.style.setProperty('--nation-second', secondary);
  target.style.setProperty('--nation-accent', accent);
}
