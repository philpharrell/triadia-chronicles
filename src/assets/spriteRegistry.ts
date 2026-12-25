import { assetFiles } from 'virtual:asset-manifest';
import type { AnimalKind, BuildingId, GoodId, NationId, NodeKind, ProfessionId } from '../core/contracts';
import { BUILDING_IDS } from '../core/contracts';
import { BUILDINGS } from '../data/buildings';
import { paintBuilding } from './buildings/paintBuilding';
import { ANIMAL_CELL, ANIMAL_COLUMNS, paintAnimalSheet } from './figures/animals';
import { CITIZEN_CELL, CITIZEN_COLUMNS, paintCitizenSheet } from './figures/citizens';
import { paintGood } from './figures/goods';
import { DIRECTIONS } from './figures/skeleton';
import type { Emitter, Surface } from './kit/surface';
import type { DecorKind } from './nature/decor';
import { paintDecor } from './nature/decor';
import { paintNode } from './nature/nodes';
import type { TerrainTexture } from './nature/terrain';
import { paintTerrain, TERRAIN_PIXELS } from './nature/terrain';

export type NodeVariant = 0 | 1 | 2 | 3;

/** Ein Schlüssel je Grafik. Er ist zugleich der Pfad unter public/assets, ohne die Endung .png. */
export type SpriteKey =
  | `building/${NationId}/${BuildingId}`
  | `terrain/${TerrainTexture}`
  | `node/${NodeKind}/${NodeVariant}`
  | `decor/${DecorKind}`
  | `animal/${AnimalKind}`
  | `citizen/${NationId}/${ProfessionId}`
  | `goods/${NationId}/${GoodId}`;

export interface SpriteArt {
  image: HTMLCanvasElement | HTMLImageElement;
  /** Bilder nebeneinander (Bewegungsphasen) und untereinander (Blickrichtungen). */
  columns: number;
  rows: number;
  /** Texturpixel je Weltpixel bei Zoom 1. */
  scale: number;
  /** Fußpunkt als Anteil eines Einzelbilds, 0..1. */
  anchor: readonly [number, number];
  emitters: readonly Emitter[];
}

/** Inhalt der optionalen JSON-Datei neben einem PNG. */
interface SpriteOverride {
  anchor?: [number, number];
  scale?: number;
  columns?: number;
  rows?: number;
  emitters?: Emitter[];
}

const FILES = new Set<string>(assetFiles);

const still = (surface: Surface, emitters: readonly Emitter[] = []): SpriteArt => ({
  image: surface.canvas, columns: 1, rows: 1, scale: surface.scale,
  anchor: [surface.anchorX / surface.width, surface.anchorY / surface.height], emitters,
});

const sheet = (image: HTMLCanvasElement, cell: typeof CITIZEN_CELL | typeof ANIMAL_CELL, columns: number): SpriteArt => ({
  image, columns, rows: DIRECTIONS, scale: cell.scale, anchor: [0.5, 1 - cell.foot / cell.height], emitters: [],
});

function parts(key: SpriteKey): [string, string, string] {
  const [group = '', first = '', second = ''] = key.split('/');
  return [group, first, second];
}

/** Malt die Grafik ohne externe Dateien. */
export function paintSprite(key: SpriteKey): SpriteArt {
  const [group, first, second] = parts(key);
  switch (group) {
    case 'building': {
      const { surface, emitters } = paintBuilding(first as NationId, second as BuildingId);
      return still(surface, emitters);
    }
    case 'node': return still(paintNode(first as NodeKind, Number(second)));
    case 'decor': return still(paintDecor(first as DecorKind));
    case 'goods': return still(paintGood(second as GoodId, first as NationId));
    case 'animal': return sheet(paintAnimalSheet(first as AnimalKind), ANIMAL_CELL, ANIMAL_COLUMNS);
    case 'citizen': return sheet(paintCitizenSheet(first as NationId, second as ProfessionId), CITIZEN_CELL, CITIZEN_COLUMNS);
    default: return {
      image: paintTerrain(first as TerrainTexture), columns: 1, rows: 1, scale: TERRAIN_PIXELS / 512, anchor: [0, 0], emitters: [],
    };
  }
}

/** Pfad des vorhandenen PNG ohne Endung. Bürger fallen vom Beruf auf das Volk zurück. */
function overridePath(key: SpriteKey): string | null {
  const [group, nation] = parts(key);
  const candidates = group === 'citizen' ? [key, `citizen/${nation}`] : [key];
  return candidates.find((path) => FILES.has(`${path}.png`)) ?? null;
}

export const hasOverride = (key: SpriteKey): boolean => overridePath(key) !== null;

function loadImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  return image.decode().then(() => image);
}

/** Sinnvolle Vorgaben, wenn neben dem PNG keine JSON-Datei liegt. */
function defaults(key: SpriteKey, image: HTMLImageElement): Omit<SpriteArt, 'image' | 'emitters'> {
  const [group, , second] = parts(key);
  const { naturalWidth: width, naturalHeight: height } = image;
  if (group === 'building') {
    const { size } = BUILDINGS[BUILDING_IDS.find((id) => id === second) ?? 'smallHouse'];
    const scale = width / (size * 64);
    return { columns: 1, rows: 1, scale, anchor: [0.5, Math.max(0.3, 1 - (size * 16 * scale) / height)] };
  }
  if (group === 'citizen' || group === 'animal') {
    const cell = group === 'citizen' ? CITIZEN_CELL : ANIMAL_CELL;
    const columns = group === 'citizen' ? CITIZEN_COLUMNS : ANIMAL_COLUMNS;
    return { columns, rows: DIRECTIONS, scale: width / columns / cell.width, anchor: [0.5, 1 - cell.foot / cell.height] };
  }
  if (group === 'terrain') return { columns: 1, rows: 1, scale: width / 512, anchor: [0, 0] };
  return { columns: 1, rows: 1, scale: 4, anchor: [0.5, group === 'node' ? 0.92 : 0.78] };
}

/** Liefert das PNG aus public/assets, falls vorhanden, sonst die gemalte Grafik. */
export async function resolve(key: SpriteKey): Promise<SpriteArt> {
  const path = overridePath(key);
  if (!path) return paintSprite(key);
  const base = `${import.meta.env.BASE_URL}assets/${path}`;
  try {
    const image = await loadImage(`${base}.png`);
    const extra: SpriteOverride = FILES.has(`${path}.json`)
      ? (await (await fetch(`${base}.json`)).json()) as SpriteOverride
      : {};
    return { image, emitters: [], ...defaults(key, image), ...extra };
  } catch (error) {
    console.warn(`Grafik ${path}.png ist nicht lesbar, die gemalte Fassung wird benutzt.`, error);
    return paintSprite(key);
  }
}
