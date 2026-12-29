import type { AnimalKind, BuildGood, BuildingId, NationId, NodeKind, ProfessionId } from '../core/contracts';
import type { CropStage, CropVariant } from './buildings/crops';
import { paintCrop } from './buildings/crops';
import type { PileCount, RubbleLevel } from './buildings/debris';
import { paintPile, paintRubble } from './buildings/debris';
import type { PaintedBuilding } from './buildings/paintBuilding';
import { paintBuilding } from './buildings/paintBuilding';
import type { WearLevel } from './buildings/wear';
import { paintWear, wearFor } from './buildings/wear';
import type { PlotPart, PlotSize, SiteStep } from './buildings/site';
import { paintPlot, paintSite } from './buildings/site';
import { ANIMAL_CELL, ANIMAL_COLUMNS, paintAnimalSheet } from './figures/animals';
import type { Steps } from './figures/citizens';
import { CITIZEN_CELL, CITIZEN_GROW, paintChaseSheet, paintCitizenSheet } from './figures/citizens';
import type { Look } from './figures/costume';
import { paintNear } from './figures/near';
import { paintUnitSheet, unitLayout } from './figures/units';
import type { CarriedGood } from './figures/goods';
import { paintGood } from './figures/goods';
import { CITIZEN_COLUMNS } from './figures/poses';
import { DIRECTIONS } from './figures/skeleton';
import { paintCriminalSheet } from './figures/criminals';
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

/** Leer: Eingang vorne links. */
export type Turn = '' | '-right';
/** Baustufen 0 bis 5 oder Verfall 1 bis 3 stehen zwischen Name und Seite. */
const isTurned = (detail: string): boolean => detail.endsWith('-right');

/** Ein Schlüssel je Grafik. Er ist zugleich der Pfad unter public/assets, ohne die Endung .png. */
export type SpriteKey =
  | `building/${NationId}/${BuildingId}${Turn}`
  | `unlit/${NationId}/${BuildingId}${Turn}`
  | `worn/${NationId}/${BuildingId}-${WearLevel}${Turn}`
  | `site/${NationId}/${BuildingId}-${SiteStep}${Turn}`
  | `plot/${NationId}/${PlotSize}-${PlotPart}`
  | `plantation/${NationId}/${PlantationPart}${Turn}`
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
  | `citizen/${NationId}/${ProfessionId}-${Look}`
  | `chase/${NationId}`
  | `criminal/${NationId}`
  /** Zweiter Teil: Schlüssel in UNITS. */
  | `unit/${NationId}/${string}`
  | `goods/${NationId}/${CarriedGood}`
  /** Feiner Streifen einer Figur für nahe Ansichten, siehe figures/near.ts. Es gibt dafür keine eigenen Dateien. */
  | `near/${string}`;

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
  image, columns, rows: DIRECTIONS, scale: cell === CITIZEN_CELL ? cell.scale / CITIZEN_GROW : cell.scale, anchor: [0.5, 1 - cell.foot / cell.height], emitters: [], crops: [],
});

/** Malt die Grafik ohne externe Dateien. Mit `later` bleiben große Bögen offen, bis alle Schritte darin gelaufen sind. */
export function paintSprite(key: SpriteKey, later?: Steps): SpriteArt {
  const [group, first, second] = keyParts(key);
  const turned = isTurned(second);
  switch (group) {
    case 'building': case 'unlit': return built(paintBuilding(first as NationId, second.split('-')[0] as BuildingId, { lit: group === 'building', turned }));
    case 'site': {
      const [building, step] = second.split('-');
      return built(paintSite(first as NationId, building as BuildingId, Number(step) as SiteStep, turned));
    }
    case 'worn': {
      const [building, level] = second.split('-');
      return still(paintWear(first as NationId, building as BuildingId, Number(level) as WearLevel, turned));
    }
    case 'plot': {
      const [size, part] = second.split('-');
      return built(paintPlot(first as NationId, Number(size) as PlotSize, part as PlotPart));
    }
    case 'plantation': {
      const [part] = second.split('-');
      return built(paintBuilding(first as NationId, 'plantation', { lit: part !== 'unlit', part: part === 'front' ? 'front' : 'base', turned }));
    }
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
    case 'animal': return sheet(paintAnimalSheet(first as AnimalKind, later), ANIMAL_CELL, ANIMAL_COLUMNS);
    case 'citizen': {
      const [profession, look = 0] = second.split('-');
      return sheet(paintCitizenSheet(first as NationId, profession as ProfessionId, Number(look) as Look, later), CITIZEN_CELL, CITIZEN_COLUMNS);
    }
    case 'chase': return sheet(paintChaseSheet(first as NationId, later), CITIZEN_CELL, CITIZEN_COLUMNS);
    case 'unit': return { image: paintUnitSheet(second, later), ...unitLayout(second), emitters: [], crops: [] };
    case 'criminal': return sheet(paintCriminalSheet(first as NationId, later), CITIZEN_CELL, CITIZEN_COLUMNS);
    case 'near': return paintNear(first, second, later);
    default: return {
      image: paintTerrain(first as TerrainTexture), columns: 1, rows: 1, scale: TERRAIN_PIXELS / 512, anchor: [0, 0], emitters: [], crops: [],
    };
  }
}

/** Liefert das PNG aus public/assets, falls vorhanden, sonst die gemalte Grafik. */
export async function resolve(key: SpriteKey, later?: Steps): Promise<SpriteArt> {
  const own = await loadOverride(key);
  if (own) return own;
  const [group, nation, detail] = keyParts(key);
  if (group === 'worn') {
    // Verfall eines eigenen Gebäudebilds folgt dessen Umriss, nicht dem der gemalten Fassung.
    const [building, level] = detail.split('-');
    const turn: Turn = isTurned(detail) ? '-right' : '';
    const house = await loadOverride((building === 'plantation' ? `plantation/${nation}/base${turn}` : `building/${nation}/${building}${turn}`) as SpriteKey);
    if (house) return still(wearFor(house.image, house.scale, house.anchor, Number(level) as WearLevel));
  }
  return paintSprite(key, later);
}
