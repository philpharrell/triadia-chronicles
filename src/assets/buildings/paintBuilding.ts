import type { BuildingId, NationId } from '../../core/contracts';
import { BUILDINGS } from '../../data/buildings';
import { NATIONS } from '../../data/nations';
import { createRng } from '../../core/random';
import type { Brush, CropSpot, NationKit } from '../kit/brush';
import type { Emitter, FinishOptions, Surface } from '../kit/surface';
import { createSurface, finish } from '../kit/surface';
import { azurierBuildings } from './azurier';
import { azurierKit } from './azurierKit';
import { COMMON_BUILDINGS, TONES } from './common';
import { khitariBuildings } from './khitari';
import { khitariKit } from './khitariKit';
import { sylvarisBuildings } from './sylvaris';
import { sylvarisKit } from './sylvarisKit';

export const KITS: Record<NationId, NationKit> = { azurier: azurierKit, sylvaris: sylvarisKit, khitari: khitariKit };
const OWN: Record<NationId, Partial<Record<BuildingId, (b: Brush) => void>>> = {
  azurier: azurierBuildings, sylvaris: sylvarisBuildings, khitari: khitariBuildings,
};

/** Texturpixel je Weltpixel für Gebäude. */
export const BUILDING_SCALE = 4;

export interface PaintedBuilding { surface: Surface; emitters: Emitter[]; crops: CropSpot[] }
export interface BuildingOptions { lit?: boolean; part?: Brush['part'] }

export interface Sheet { width: number; height: number; anchorX: number; anchorY: number; seed: number; size: number }

/**
 * Malt auf zwei Ebenen: Nur der Baukörper bekommt Lichtkante und Kontur,
 * Boden und Kontaktschatten liegen weich darunter.
 */
export function paintLayers(nation: NationId, sheet: Sheet, options: BuildingOptions, look: FinishOptions, draw: (b: Brush) => void): PaintedBuilding {
  const { width, height, anchorX, anchorY, seed, size } = sheet;
  const surface = createSurface(width, height, anchorX, anchorY, BUILDING_SCALE);
  const ground = createSurface(width, height, anchorX, anchorY, BUILDING_SCALE);
  const { lit = true, part = 'whole' } = options;
  const brush: Brush = {
    ctx: surface.ctx, ground: ground.ctx, rng: createRng(seed), size, nation: NATIONS[nation], emitters: [], lit, part, crops: [],
  };
  draw(brush);
  finish(surface, look);
  const { ctx } = surface;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(ground.canvas, 0, 0);
  // Außer Betrieb brennt kein Feuer, raucht kein Schornstein und leuchtet kein Fenster.
  const emitters = lit ? brush.emitters : brush.emitters.filter(({ kind }) => kind === 'banner');
  return { surface, emitters, crops: brush.crops };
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
    const common = COMMON_BUILDINGS[type];
    if (common) common(brush, kit, TONES[nation]);
    else kit.house(brush, { x: 0, y: 0, r: size * 0.32, h: 28, rise: 30 });
  });
}
