import type { AnimalKind, BuildGood, BuildingId, NationId, NodeKind, ProfessionId } from '../core/contracts';
import type { CropStage, CropVariant } from './buildings/crops';
import { paintCrop } from './buildings/crops';
import type { PileCount, RubbleLevel } from './buildings/debris';
import { paintPile, paintRubble } from './buildings/debris';
import type { PaintedBuilding } from './buildings/paintBuilding';
import { paintBuilding } from './buildings/paintBuilding';
import type { PlotPart, PlotSize, SiteStep } from './buildings/site';
import { paintPlot, paintSite } from './buildings/site';
import { ANIMAL_CELL, ANIMAL_COLUMNS, paintAnimalSheet } from './figures/animals';
import { CITIZEN_CELL, paintCitizenSheet } from './figures/citizens';
import type { CarriedGood } from './figures/goods';
import { paintGood } from './figures/goods';
import { CITIZEN_COLUMNS } from './figures/poses';
import { DIRECTIONS } from './figures/skeleton';
import type { CropSpot } from './kit/brush';
import type { Emitter, Surface } from './kit/surface';
import type { DecorKind } from './nature/decor';
import { paintDecor } from './nature/decor';
import { paintNode } from './nature/nodes';
import type { TerrainTexture } from './nature/terrain';
import { paintTerrain, TERRAIN_PIXELS } from './nature/terrain';
import { keyParts, loadOverride } from './overrides';
import type { MarkerKind, ParticleKind, StatusKind } from './symbols';
import { paintMarker, paintParticle, paintStatus } from './symbols';

export type NodeVariant = 0 | 1 | 2 | 3;
/** `base` ist Boden samt Haus, `unlit` dasselbe außer Betrieb, `front` alles vor den Beeten. */
export type PlantationPart = 'base' | 'unlit' | 'front';

/** Ein Schlüssel je Grafik. Er ist zugleich der Pfad unter public/assets, ohne die Endung .png. */
export type SpriteKey =
  | `building/${NationId}/${BuildingId}`
  | `unlit/${NationId}/${BuildingId}`
  | `site/${NationId}/${BuildingId}-${SiteStep}`
  | `plot/${NationId}/${PlotSize}-${PlotPart}`
  | `plantation/${NationId}/${PlantationPart}`
  | `crop/${NationId}/${CropStage}-${CropVariant}`
  | `pile/${BuildGood}/${PileCount}`
  | `rubble/${NationId}/${RubbleLevel}`
  | `status/${StatusKind}`
  | `marker/${MarkerKind}`
  | `particle/${ParticleKind}`
  | `terrain/${TerrainTexture}`
  | `node/${NodeKind}/${NodeVariant}`
  | `decor/${DecorKind}`
  | `animal/${AnimalKind}`
  | `citizen/${NationId}/${ProfessionId}`
  | `goods/${NationId}/${CarriedGood}`;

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
  /** Nur Plantagen: Plätze der Pflanzen von hinten nach vorn. */
  crops: readonly CropSpot[];
  /** Eigenes PNG aus public/assets. */
  own?: boolean;
}

const still = (surface: Surface, emitters: readonly Emitter[] = [], crops: readonly CropSpot[] = []): SpriteArt => ({
  image: surface.canvas, columns: 1, rows: 1, scale: surface.scale,
  anchor: [surface.anchorX / surface.width, surface.anchorY / surface.height], emitters, crops,
});
const built = ({ surface, emitters, crops }: PaintedBuilding): SpriteArt => still(surface, emitters, crops);

const sheet = (image: HTMLCanvasElement, cell: typeof CITIZEN_CELL | typeof ANIMAL_CELL, columns: number): SpriteArt => ({
  image, columns, rows: DIRECTIONS, scale: cell.scale, anchor: [0.5, 1 - cell.foot / cell.height], emitters: [], crops: [],
});

/** Malt die Grafik ohne externe Dateien. */
export function paintSprite(key: SpriteKey): SpriteArt {
  const [group, first, second] = keyParts(key);
  switch (group) {
    case 'building': return built(paintBuilding(first as NationId, second as BuildingId));
    case 'unlit': return built(paintBuilding(first as NationId, second as BuildingId, { lit: false }));
    case 'site': {
      const [building, step] = second.split('-');
      return built(paintSite(first as NationId, building as BuildingId, Number(step) as SiteStep));
    }
    case 'plot': {
      const [size, part] = second.split('-');
      return built(paintPlot(first as NationId, Number(size) as PlotSize, part as PlotPart));
    }
    case 'plantation': return built(paintBuilding(first as NationId, 'plantation', { lit: second !== 'unlit', part: second === 'front' ? 'front' : 'base' }));
    case 'crop': {
      const [stage, variant] = second.split('-');
      return still(paintCrop(first as NationId, stage as CropStage, Number(variant) as CropVariant));
    }
    case 'pile': return still(paintPile(first as BuildGood, Number(second) as PileCount));
    case 'rubble': return still(paintRubble(first as NationId, Number(second) as RubbleLevel));
    case 'status': return still(paintStatus(first as StatusKind));
    case 'marker': return still(paintMarker(first as MarkerKind));
    case 'particle': return still(paintParticle(first as ParticleKind));
    case 'node': return still(paintNode(first as NodeKind, Number(second)));
    case 'decor': return still(paintDecor(first as DecorKind));
    case 'goods': return still(paintGood(second as CarriedGood, first as NationId));
    case 'animal': return sheet(paintAnimalSheet(first as AnimalKind), ANIMAL_CELL, ANIMAL_COLUMNS);
    case 'citizen': return sheet(paintCitizenSheet(first as NationId, second as ProfessionId), CITIZEN_CELL, CITIZEN_COLUMNS);
    default: return {
      image: paintTerrain(first as TerrainTexture), columns: 1, rows: 1, scale: TERRAIN_PIXELS / 512, anchor: [0, 0], emitters: [], crops: [],
    };
  }
}

/** Liefert das PNG aus public/assets, falls vorhanden, sonst die gemalte Grafik. */
export async function resolve(key: SpriteKey): Promise<SpriteArt> {
  return await loadOverride(key) ?? paintSprite(key);
}
