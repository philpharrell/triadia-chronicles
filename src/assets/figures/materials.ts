/** Oberflächen der Figuren. Sie verändern Helligkeit und Glanz, die Farbe kommt vom Glied. */
export type Material = 'plain' | 'skin' | 'cloth' | 'leather' | 'metal' | 'hair' | 'wood' | 'shell' | 'fur' | 'leaf' | 'wool';

/** Zufallszahl 0 bis 1 zu einer ganzen Zahl, bei jedem Aufruf gleich. */
const hash = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Weiches Rauschen entlang einer Linie. */
export function wave(x: number): number {
  const i = Math.floor(x);
  const t = x - i;
  const k = t * t * (3 - 2 * t);
  return hash(i) * (1 - k) + hash(i + 1) * k;
}

/** Schmale dunkle Linie um die Mitte jeder Periode, 0 bis 1. */
const groove = (x: number, width: number): number => {
  const d = Math.abs(x - Math.floor(x) - 0.5);
  return d > width ? 0 : 1 - d / width;
};

/**
 * Helligkeitsänderung an einer Stelle: `u` Weltpixel entlang des Glieds, `v` quer von -1 bis 1, `seed` je Glied.
 * Glanz kommt gesondert aus `glossOf`.
 */
export function grain(mat: Material, u: number, v: number, seed: number): number {
  switch (mat) {
    case 'cloth': {
      // Schräge Falten, die sich zum Rand hin verlieren, und eine feine Webstruktur.
      const fold = groove(u * 0.24 + v * 0.55 + wave(u * 0.5 + seed * 9) * 0.6 + seed, 0.16) * (0.4 + 0.6 * Math.abs(v));
      return -0.17 * fold + (wave(u * 0.8 + v * 2 + seed * 31) - 0.5) * 0.09;
    }
    case 'wool': return (wave(u * 2.2 + seed * 7) * wave(v * 5 + seed * 3 + Math.floor(u * 1.1) * 0.5) - 0.25) * 0.24;
    case 'leather': return (wave(u * 0.9 + v * 1.7 + seed * 17) - 0.5) * 0.16 - 0.1 * groove(u * 0.17 + v * 0.3 + seed, 0.07);
    case 'hair': {
      const strand = v * 3.4 + wave(u * 0.45 + seed * 13) * 1.1 + seed;
      return -0.2 * groove(strand, 0.24) + 0.1 * groove(strand + 0.5, 0.2);
    }
    case 'fur': return (wave(v * 7 + u * 0.7 + seed * 5) - 0.5) * 0.2 - 0.1 * groove(u * 0.5 + wave(v * 6) * 1.4, 0.2);
    case 'wood': return -0.15 * groove(v * 1.9 + wave(u * 0.3 + seed) * 0.9, 0.18) + (wave(u * 0.7 + v * 3) - 0.5) * 0.08;
    case 'leaf': {
      const vein = Math.abs(v) < 0.13 ? 0.15 : 0;
      return vein - 0.13 * groove(u * 0.42 - Math.abs(v) * 0.8, 0.15);
    }
    case 'shell': return (wave(u * 0.6 + v * 1.4 + seed * 11) - 0.5) * 0.08;
    case 'metal': return (wave(u * 1.3 + v * 4 + seed * 3) - 0.5) * 0.06;
    case 'skin': return (wave(u * 0.7 + v * 1.3 + seed * 23) - 0.5) * 0.05;
    default: return 0;
  }
}

/** Glanz: Stärke und Schärfe des Lichtflecks. */
export const GLOSS: Record<Material, readonly [number, number]> = {
  plain: [0.1, 10], skin: [0.16, 9], cloth: [0.03, 6], wool: [0, 4], leather: [0.2, 14], metal: [0.75, 16], hair: [0.2, 10],
  wood: [0.08, 10], shell: [0.42, 15], fur: [0.02, 6], leaf: [0.12, 9],
};
