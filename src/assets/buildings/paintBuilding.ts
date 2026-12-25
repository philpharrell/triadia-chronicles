import type { BuildingId, NationId } from '../../core/contracts';
import { BUILDINGS } from '../../data/buildings';
import { NATIONS } from '../../data/nations';
import { createRng } from '../../core/random';
import type { Brush, NationKit } from '../kit/brush';
import type { Emitter, Surface } from '../kit/surface';
import { createSurface, finish } from '../kit/surface';
import { azurierBuildings } from './azurier';
import { azurierKit } from './azurierKit';
import { COMMON_BUILDINGS, TONES } from './common';
import { khitariBuildings } from './khitari';
import { khitariKit } from './khitariKit';
import { sylvarisBuildings } from './sylvaris';
import { sylvarisKit } from './sylvarisKit';

const KITS: Record<NationId, NationKit> = { azurier: azurierKit, sylvaris: sylvarisKit, khitari: khitariKit };
const OWN: Record<NationId, Partial<Record<BuildingId, (b: Brush) => void>>> = {
  azurier: azurierBuildings, sylvaris: sylvarisBuildings, khitari: khitariBuildings,
};

/** Texturpixel je Weltpixel für Gebäude. */
const BUILDING_SCALE = 4;

export interface PaintedBuilding { surface: Surface; emitters: Emitter[] }

export function paintBuilding(nation: NationId, type: BuildingId): PaintedBuilding {
  const { size } = BUILDINGS[type];
  const width = size * 64 + 20;
  const above = 112 + size * 34;
  const surface = createSurface(width, above + size * 16 + 10, width / 2, above, BUILDING_SCALE);
  const ground = createSurface(width, above + size * 16 + 10, width / 2, above, BUILDING_SCALE);
  const emitters: Emitter[] = [];
  const brush: Brush = { ctx: surface.ctx, ground: ground.ctx, rng: createRng(type.length * 131 + nation.length * 17), size, nation: NATIONS[nation], emitters };
  const own = OWN[nation][type];
  const kit = KITS[nation];
  if (own) own(brush);
  else {
    kit.ground(brush);
    const common = COMMON_BUILDINGS[type];
    if (common) common(brush, kit, TONES[nation]);
    else kit.house(brush, { x: 0, y: 0, r: size * 0.32, h: 28, rise: 30 });
  }
  finish(surface, { rim: 0.42, outline: 0.5, sun: 0.12 });
  const { ctx } = surface;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(ground.canvas, 0, 0);
  return { surface, emitters };
}
