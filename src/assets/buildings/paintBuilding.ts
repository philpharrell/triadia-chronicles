import type { BuildingId, NationId } from '../../core/contracts';
import { BUILDINGS } from '../../data/buildings';
import { NATIONS } from '../../data/nations';
import { createRng } from '../../core/random';
import type { Brush, CropSpot, NationKit } from '../kit/brush';
import { paintTurned } from '../kit/iso3d';
import type { Emitter, FinishOptions, Surface } from '../kit/surface';
import { createSurface, finish } from '../kit/surface';
import { azurierBuildings } from './azurier';
import { azurierGuard } from './azurierGuard';
import { azurierKit } from './azurierKit';
import { azurierWorks } from './azurierWorks';
import { khitariBuildings } from './khitari';
import { khitariGuard } from './khitariGuard';
import { khitariKit } from './khitariKit';
import { khitariWorks } from './khitariWorks';
import { sylvarisBuildings } from './sylvaris';
import { sylvarisGuard } from './sylvarisGuard';
import { sylvarisKit } from './sylvarisKit';
import { sylvarisWorks } from './sylvarisWorks';

export const KITS: Record<NationId, NationKit> = { azurier: azurierKit, sylvaris: sylvarisKit, khitari: khitariKit };
const OWN: Record<NationId, Partial<Record<BuildingId, (b: Brush) => void>>> = {
  azurier: { ...azurierBuildings, ...azurierWorks, ...azurierGuard }, sylvaris: { ...sylvarisBuildings, ...sylvarisWorks, ...sylvarisGuard }, khitari: { ...khitariBuildings, ...khitariWorks, ...khitariGuard },
};

/** Texturpixel je Weltpixel für Gebäude. */
export const BUILDING_SCALE = 4;

export interface PaintedBuilding { surface: Surface; emitters: Emitter[]; crops: CropSpot[] }
/** `turned`: Eingang vorne rechts statt vorne links. */
export interface BuildingOptions { lit?: boolean; part?: Brush['part']; turned?: boolean }

export interface Sheet { width: number; height: number; anchorX: number; anchorY: number; seed: number; size: number }

/**
 * Malt auf zwei Ebenen: Nur der Baukörper bekommt Lichtkante und Kontur,
 * Boden und Kontaktschatten liegen weich darunter.
 */
export function paintLayers(nation: NationId, sheet: Sheet, options: BuildingOptions, look: FinishOptions, draw: (b: Brush) => void): PaintedBuilding {
  const { width, height, anchorX, anchorY, seed, size } = sheet;
  const surface = createSurface(width, height, anchorX, anchorY, BUILDING_SCALE);
  const ground = createSurface(width, height, anchorX, anchorY, BUILDING_SCALE);
  const { lit = true, part = 'whole', turned = false } = options;
  const brush: Brush = {
    ctx: surface.ctx, ground: ground.ctx, rng: createRng(seed), size, nation: NATIONS[nation], emitters: [], lit, part, crops: [],
  };
  if (turned) paintTurned([surface.ctx, ground.ctx], () => draw(brush));
  else draw(brush);
  finish(surface, look);
  const { ctx } = surface;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(ground.canvas, 0, 0);
  // Außer Betrieb brennt kein Feuer, raucht kein Schornstein und leuchtet kein Fenster.
  const emitters = lit ? brush.emitters : brush.emitters.filter(({ kind }) => kind === 'banner');
  if (!turned) return { surface, emitters, crops: brush.crops };
  return { surface, emitters: emitters.map((spot) => ({ ...spot, x: -spot.x })), crops: brush.crops.map((spot) => ({ ...spot, x: spot.y, y: spot.x })) };
}

export function paintBuilding(nation: NationId, type: BuildingId, options: BuildingOptions = {}): PaintedBuilding {
  const { size } = BUILDINGS[type];
  const width = size * 64 + 20;
  const above = 112 + size * 34;
  const sheet: Sheet = {
    width, height: above + size * 16 + 10, anchorX: width / 2, anchorY: above, seed: type.length * 131 + nation.length * 17, size,
  };
  return paintLayers(nation, sheet, options, { rim: 0.42, outline: 0.5, sun: 0.12 }, (brush) => {
    const own = OWN[nation][type];
    const kit = KITS[nation];
    if (own) {
      own(brush);
      return;
    }
    kit.ground(brush);
    kit.house(brush, { x: 0, y: 0, r: size * 0.32, h: 28, rise: 30 });
  });
}
