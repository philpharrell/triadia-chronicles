export const CITIZEN_CLIPS = { idle: { from: 0, count: 4 }, walk: { from: 4, count: 10 }, work: { from: 14, count: 6 } } as const;
export const CITIZEN_COLUMNS = 20;

/** Früheres Bogenformat, eigene PNGs in dieser Aufteilung funktionieren weiter und werden auf die neue Größe gebracht. */
export const OLD_SHEET = { columns: 14, width: 34, height: 44, foot: 7, walk: 8, work: 4, grow: 1.15 } as const;

const OLD_CLIPS = { idle: [0, 2], walk: [2, OLD_SHEET.walk], work: [10, OLD_SHEET.work] } as const;

/** Bild eines Bogens für Bewegung und Takt. `beat` zählt Einzelbilder. */
export function citizenFrame(columns: number, clip: keyof typeof CITIZEN_CLIPS, beat: number): number {
  if (columns === OLD_SHEET.columns) return OLD_CLIPS[clip][0] + (Math.floor(beat) % OLD_CLIPS[clip][1]);
  const { from, count } = CITIZEN_CLIPS[clip];
  return from + (Math.floor(beat) % count);
}

/** Bild im Schritt, `phase` läuft je Schrittzyklus von 0 bis 1. */
export const walkFrame = (columns: number, phase: number): number =>
  citizenFrame(columns, 'walk', phase * (columns === OLD_SHEET.columns ? OLD_CLIPS.walk[1] : CITIZEN_CLIPS.walk.count));

/** Ruhe: ein- und ausatmen (0, 1), ab und zu blinzeln (2) oder sich umsehen (3). */
const REST = [0, 0, 1, 1, 0, 0, 1, 2, 0, 0, 1, 1, 0, 3, 3, 3, 3, 1, 0, 0, 1, 1, 2, 0] as const;
export function restFrame(columns: number, beat: number): number {
  if (columns === OLD_SHEET.columns) return Math.floor(beat / 2) % OLD_CLIPS.idle[1];
  return CITIZEN_CLIPS.idle.from + (REST[Math.floor(beat) % REST.length] ?? 0);
}

/** Arbeitsbewegung eines Berufs. */
export type Motion = 'chop' | 'mine' | 'hammer' | 'thrust' | 'plant' | 'gather' | 'look' | 'tend' | 'raise' | 'pry' | 'shoot'
  | 'slash' | 'aim' | 'cast' | 'throw' | 'spit' | 'claw' | 'frenzy';
/** Grundhaltung eines ganzen Bogens: normal, geduckt schleichend oder rennend mit erhobenem Werkzeug. */
export type Stance = 'normal' | 'sneak' | 'chase';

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
  /** Wie tief die Figur in den Knien steht. */
  crouch: number;
  /** Linke Hand mit eigener Waffe: nach vorn, nach oben, Neigung. */
  other?: readonly [number, number, number];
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
  raise: { both: true, keys: [[3.4, 0.4, 0.1, 0.2], [3, 3, -0.1, -0.4], [3, 4.4, -0.15, -0.6], [3.6, 0.6, 0.04, 0.8], [3.8, -1.8, 0.1, 1.6], [3.6, -1, 0.06, 1]] },
  pry: { both: true, keys: [[3.6, -3, 0.8, 1.2], [4.4, -3.6, 1.2, 2], [4.6, -4.2, 1.5, 2.8], [3.6, -3.2, 0.9, 1.6], [2.4, -1.6, 0.2, 0], [3, -2.2, 0.5, 0.6]] },
  // Die Neigung sagt hier, wie weit die Sehne gespannt ist: Das fünfte Bild lässt los.
  shoot: { both: true, keys: [[4.6, -1.6, 0.1, 0.2], [5.4, -0.4, 0.45, 0], [5.8, 0, 0.8, -0.2], [5.8, 0, 1, -0.3], [5.8, 0, 0, 0.2], [5.4, -0.6, 0.02, 0.2]] },
  slash: { both: false, keys: [[2, 1.8, -0.5, 0], [0.6, 3.6, -1.1, -0.7], [0.2, 4.2, -1.4, -0.9], [4.2, 2.2, 0.4, 0.9], [5.6, -1.6, 1.5, 1.9], [4.4, -2.6, 1.8, 1.3]] },
  // Die Neigung hebt die Armbrust beim Rückstoß an.
  aim: { both: true, keys: [[4.2, -2.6, -0.3, 0.4], [4.8, -1, -0.06, 0.2], [5.2, -0.4, 0, 0.1], [5.2, -0.4, 0, 0.1], [3.9, 0.3, 0.4, -0.7], [4.4, -0.8, 0.2, -0.3]] },
  cast: { both: false, keys: [[3.4, 0.4, 0.05, 0], [2.6, 2.8, -0.25, -0.5], [2.4, 4.2, -0.4, -0.9], [3.4, 4.6, -0.1, -0.4], [5.6, 2.4, 0.7, 1.2], [5.2, 2, 0.62, 0.9]] },
  throw: { both: false, keys: [[2.4, 0.6, -0.2, 0], [-0.8, 3.2, -0.9, -0.8], [-1.8, 4, -1.2, -1.1], [2.8, 5, 0.2, 0.4], [6, 2, 1, 1.6], [4.6, -0.4, 0.9, 1]] },
  // Tief Luft holen, dann nach vorn beugen: Die Neigung sagt, wie viel Feuer kommt.
  spit: { both: true, keys: [[2, -0.6, 0, -0.4], [1.8, 0, 0, -1.4], [1.6, 0.4, 0, -2], [2.4, 1.2, 0.3, 0.6], [2.8, 1.6, 1, 2.2], [2.6, 1.4, 0.7, 1.7]] },
  claw: { both: false, keys: [[2, 0.8, -0.4, 0.2], [0.8, 2.6, -0.9, -0.2], [0.6, 3.4, -1, -0.4], [4.2, 2, 0.4, 1.2], [6.4, -1.4, 1.2, 2.2], [4.6, -1.6, 1, 1.4]] },
  frenzy: { both: false, keys: [[1.4, 2.4, -0.7, 0], [0.4, 4.6, -1.2, -0.8], [0.2, 5, -1.4, -1], [4, 2.4, 0.5, 1], [5.6, -2.2, 1.6, 2.4], [3.6, -1, 1, 1.4]] },
  tend: { both: false, keys: [[3.2, -2.6, 0.2, 0.4], [3.4, -2.2, 0.26, 0.5], [3.6, -1.8, 0.32, 0.6], [3.6, -1.7, 0.34, 0.6], [3.4, -2.1, 0.28, 0.5], [3.2, -2.5, 0.22, 0.4]] },
};

/** Schläge der linken Hand, etwas versetzt zur rechten. */
const LEFT: Partial<Record<Motion, readonly (readonly [number, number, number])[]>> = {
  claw: [[5.2, -0.8, 1], [4, -1, 0.7], [2.4, 0.6, 0], [1.4, 2.2, -0.6], [1.2, 3, -0.9], [3.4, 1.4, 0]],
  frenzy: [[4.2, -1.4, 1.3], [2.6, 0.8, 0.4], [1.2, 3, -0.6], [0.6, 4.4, -1.1], [4.6, -1, 1.4], [5, -2, 1.5]],
};

export function poseOf(column: number, motion: Motion, stance: Stance = 'normal'): Pose {
  const { walk, work } = CITIZEN_CLIPS;
  const rest = { swing: 0, lift: 0, bob: 0, lean: 0, hand: null, tilt: 0.06, both: false, crouch: stance === 'sneak' ? 1.5 : 0 } as const;
  const breath = column === 1 ? 1 : 0;
  if (stance === 'sneak' && column < walk.from) return { ...rest, bob: breath * 0.4, lean: 2.2, hand: [2.4, -2.4], tilt: 0.5, both: true };
  if (column < walk.from) return { ...rest, bob: breath * 0.45, tilt: 0.06 + breath * 0.02 };
  if (column < work.from) {
    const phase = ((column - walk.from) / walk.count) * Math.PI * 2;
    const run = { swing: Math.sin(phase) * 1.35, lift: Math.cos(phase) * 1.5, bob: Math.abs(Math.cos(phase)) * 1.7 };
    // Der Schlagstock wippt über dem Kopf.
    if (stance === 'chase') return { ...rest, ...run, lean: 2, hand: [2, 5.4 + Math.cos(phase * 2) * 0.7], tilt: -0.35 + Math.sin(phase * 2) * 0.3 };
    if (stance === 'sneak') return { ...rest, swing: Math.sin(phase) * 1.15, lift: Math.cos(phase) * 1.6, bob: Math.abs(Math.cos(phase)) * 0.8, lean: 2.6, hand: [2.6 + Math.sin(phase) * 0.5, -2.2], tilt: 0.5, both: true };
    return { ...rest, swing: Math.sin(phase), lift: Math.cos(phase), bob: Math.abs(Math.cos(phase)) * 1.1, tilt: 0.06 + Math.sin(phase) * 0.12, lean: 0.5 };
  }
  const { both, keys } = WORK[motion];
  const [forward, up, tilt, lean] = keys[column - work.from] ?? [3, 0, 0, 0];
  const other = LEFT[motion]?.[column - work.from];
  return { ...rest, swing: 0.42, lean, hand: [forward, up], tilt, both, ...(other ? { other } : {}) };
}
