import type { NationDef } from '../../core/contracts';
import type { Shape, Vec3 } from './iso3d';
import { onSurface, project } from './iso3d';
import type { Ctx, Emitter } from './surface';

/** Platz einer einzelnen Pflanze: Kacheln um die Mitte der Grundfläche, Größe und Grafikvariante. */
export interface CropSpot { x: number; y: number; s: number; variant: number }

/** Alles, was ein Gebäudemaler braucht. */
export interface Brush {
  ctx: Ctx;
  /** Eigene Ebene für Boden und Kontaktschatten, sie bekommt keine Kontur. */
  ground: Ctx;
  rng: () => number;
  /** Kantenlänge der Grundfläche in Kacheln. */
  size: number;
  nation: NationDef;
  emitters: Emitter[];
  /** false: außer Betrieb, alle Fenster sind dunkel. */
  lit: boolean;
  /** Plantagen lassen sich in Teilen malen, damit die Engine Beete dazwischensetzen kann. */
  part: 'whole' | 'base' | 'front';
  /** Hier merkt sich der Plantagenmaler jede Pflanze in Malreihenfolge. */
  crops: CropSpot[];
}

export interface BodySpec {
  x: number;
  y: number;
  /** Halbe Breite des Baukörpers in Kacheln, ohne Dachüberstand. */
  r: number;
  /** Wandhöhe in Weltpixeln. */
  h: number;
  /** Dachhöhe über der Wand. */
  rise: number;
  roof?: string;
  door?: boolean;
  windows?: number;
  chimney?: boolean;
  /** Breite zu Tiefe, nur für rechteckige Bauten. */
  stretch?: number;
}

/** Baukasten eines Volkes. Alle Gebäudetypen lassen sich daraus zusammensetzen. */
export interface NationKit {
  ground(b: Brush): void;
  house(b: Brush, spec: BodySpec): void;
  tower(b: Brush, spec: BodySpec): void;
  pavilion(b: Brush, spec: BodySpec): void;
  /** Niedrige Mauer oder Zaun entlang der hinteren (true) oder vorderen Kanten. */
  fence(b: Brush, reach: number, back: boolean): void;
}

export function emit(b: Brush, kind: Emitter['kind'], at: Vec3, size: number): void {
  const [x, y] = project(at);
  b.emitters.push({ kind, x, y, size });
}

/** Wie onSurface, merkt sich aber zusätzlich einen Lichtpunkt an der Stelle. */
export function glowAt(b: Brush, shape: Shape, u: number, v: number, size: number, draw: (light: number) => void): void {
  onSurface(b.ctx, shape, u, v, draw);
  emit(b, 'window', shape(u, v), size);
}
