export const CITIZEN_CLIPS = { idle: { from: 0, count: 2 }, walk: { from: 2, count: 8 }, work: { from: 10, count: 6 } } as const;
export const CITIZEN_COLUMNS = 16;

/** Früheres Bogenformat, eigene PNGs in dieser Aufteilung funktionieren weiter und werden auf die neue Größe gebracht. */
export const OLD_SHEET = { columns: 14, width: 34, height: 44, foot: 7, work: 4, grow: 1.15 } as const;

/** Bild eines Bogens für Bewegung und Takt. `beat` zählt Einzelbilder. */
export function citizenFrame(columns: number, clip: keyof typeof CITIZEN_CLIPS, beat: number): number {
  const { from, count } = CITIZEN_CLIPS[clip];
  const frames = clip === 'work' && columns === OLD_SHEET.columns ? OLD_SHEET.work : count;
  return from + (Math.floor(beat) % frames);
}

/** Arbeitsbewegung eines Berufs. */
export type Motion = 'chop' | 'mine' | 'hammer' | 'thrust' | 'plant' | 'gather' | 'look' | 'tend';

/** Haltung eines Einzelbilds. */
export interface Pose {
  /** Beinausschlag, Fußhub und Körperhub. */
  swing: number;
  lift: number;
  bob: number;
  /** Vorbeugen des Oberkörpers in Weltpixeln am Kopf. */
  lean: number;
  /** Arbeitshand nach vorn und relativ zur Schulter nach oben, null = Arm hängt und schwingt mit. */
  hand: readonly [number, number] | null;
  /** Neigung des Werkzeugs: 0 senkrecht nach oben, positiv nach vorn. */
  tilt: number;
  /** Beide Hände am Stiel oder am Boden. */
  both: boolean;
}

/** Hand vor, Hand hoch, Werkzeugneigung, Vorbeugen. */
type Key = readonly [number, number, number, number];

/** Sechs Bilder je Schlag, das fünfte ist der Treffer. */
const WORK: Record<Motion, { both: boolean; keys: readonly Key[] }> = {
  chop: { both: true, keys: [[2.2, -1, -0.7, 0], [0.8, 1.4, -1.3, -0.8], [1, 2, -1.45, -1], [4, 0.4, 0.5, 1], [4.4, -2.8, 1.6, 2.2], [4.2, -2, 1.25, 1.6]] },
  mine: { both: true, keys: [[3.2, 1, -0.2, 0.2], [2, 4.6, -0.8, -0.8], [2.2, 5.4, -1.15, -1], [4.6, 1.6, 0.7, 1.2], [4.4, -3.6, 1.66, 2.8], [4.2, -3, 1.45, 2.4]] },
  hammer: { both: false, keys: [[3.4, 0.6, -0.25, 0.4], [2.8, 2.6, -0.8, 0], [4.6, 0, 0.6, 0.8], [5.4, -2.6, 1.45, 1.4], [3.8, 0.2, 0.1, 0.6], [5.4, -2.6, 1.45, 1.4]] },
  thrust: { both: true, keys: [[0.6, -3, 1.36, 0.4], [-1.2, -2.6, 1.32, -0.4], [-1.8, -2.4, 1.3, -0.6], [3.2, -2.8, 1.46, 1.4], [5.4, -3.2, 1.52, 2.4], [3, -3, 1.42, 1.2]] },
  plant: { both: true, keys: [[4, -2.2, 0.7, 1.2], [3.2, 0.2, 0.1, 0.6], [3.4, 1, -0.2, 0.4], [4.4, -2.2, 1.2, 1.8], [4.6, -4.4, 1.86, 3], [3.6, -4.6, 1.92, 2.8]] },
  gather: { both: true, keys: [[3.6, -6, 0, 2], [4.6, -8, 0, 3], [5.2, -9.4, 0, 3.6], [4.6, -8.2, 0, 3.2], [3.4, -4.6, 0, 1.6], [3, -4, 0, 1]] },
  look: { both: true, keys: [[4.2, 3.4, 1.5, 0.2], [4.2, 3.5, 1.48, 0.2], [4.3, 3.6, 1.44, 0.3], [4.4, 3.7, 1.42, 0.4], [4.3, 3.6, 1.44, 0.3], [4.2, 3.5, 1.48, 0.2]] },
  tend: { both: false, keys: [[3.2, -2.6, 0.2, 0.4], [3.4, -2.2, 0.26, 0.5], [3.6, -1.8, 0.32, 0.6], [3.6, -1.7, 0.34, 0.6], [3.4, -2.1, 0.28, 0.5], [3.2, -2.5, 0.22, 0.4]] },
};

export function poseOf(column: number, motion: Motion): Pose {
  const { idle, walk, work } = CITIZEN_CLIPS;
  const rest = { swing: 0, lift: 0, bob: 0, lean: 0, hand: null, tilt: 0.06, both: false } as const;
  if (column < walk.from) return { ...rest, bob: (column - idle.from) * 0.5 };
  if (column < work.from) {
    const phase = ((column - walk.from) / walk.count) * Math.PI * 2;
    return { ...rest, swing: Math.sin(phase), lift: Math.cos(phase), bob: Math.abs(Math.cos(phase)) * 1.1, tilt: 0.06 + Math.sin(phase) * 0.12, lean: 0.5 };
  }
  const { both, keys } = WORK[motion];
  const [forward, up, tilt, lean] = keys[column - work.from] ?? [3, 0, 0, 0];
  return { swing: 0.42, lift: 0, bob: 0, lean, hand: [forward, up], tilt, both };
}
