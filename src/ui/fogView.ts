import { Fog, type BuildingState, type SimState, type TilePos } from '../core/contracts';
import { tileIndex } from '../core/torus';

/** Sicht auf einen Ort. Mit ausgeschaltetem Nebel gilt alles als sichtbar. */
export function fogAt({ fog, map }: SimState, pos: TilePos): number {
  return fog.enabled ? fog.values[tileIndex(map, pos.x, pos.y)] ?? Fog.Hidden : Fog.Visible;
}

/** Ob ein Gebäude im Bild zu sehen ist: Es genügt, dass seine Mitte oder seine Tür entdeckt ist. */
export function isBuildingKnown(state: SimState, { x, y, size, door }: BuildingState): boolean {
  return fogAt(state, { x: x + size / 2, y: y + size / 2 }) !== Fog.Hidden || fogAt(state, door) !== Fog.Hidden;
}
