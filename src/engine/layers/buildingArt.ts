import type { BuildingState } from '../../core/contracts';
import type { CropStage } from '../../assets/buildings/crops';
import type { PileCount } from '../../assets/buildings/debris';
import { siteStep } from '../../assets/buildings/site';
import type { CropSpot } from '../../assets/kit/brush';
import type { SpriteKey } from '../../assets/spriteRegistry';
import { BUILDINGS } from '../../data/buildings';
import type { TextureStore } from '../TextureStore';

export const buildingKey = ({ nation, type }: Pick<BuildingState, 'nation' | 'type'>): SpriteKey => `building/${nation}/${type}`;

/** Grafik, deren Umriss gerade zu sehen ist: Baustelle oder fertiges Gebäude. */
export const outlineKey = (building: BuildingState): SpriteKey =>
  building.construction < 1 ? `site/${building.nation}/${building.type}-${siteStep(building.construction)}` : buildingKey(building);

/** Ohne Betreiber oder in der Pause brennt kein Licht. */
export const isResting = ({ status }: BuildingState): boolean => status === 'paused' || status === 'waiting';

/** Material eines Stapels, das noch nicht verbaut ist, als Bild mit einem bis sechs Stücken. */
export function pileCount({ type, delivered, construction }: BuildingState, good: 'wood' | 'stone'): PileCount | 0 {
  const cost = BUILDINGS[type].cost[good];
  const left = delivered[good] - cost * construction;
  if (cost <= 0 || left < 0.5) return 0;
  return Math.min(6, Math.max(1, Math.ceil((left / cost) * 6))) as PileCount;
}

/** Höhe des Pflocks in der hinteren Ecke über deren Bodenpunkt. */
const STAKE = 12;
/** Oberster Punkt eines Gebäudes oder einer Baustelle samt Absperrung. */
export function topOf(store: TextureStore, building: BuildingState): number | null {
  const art = store.get(outlineKey(building));
  if (!art) return null;
  return building.construction < 1 ? Math.max(art.top, building.size * 16 + STAKE) : art.top;
}

/** Wachstumsstufe eines Beets und Größe seiner Pflanzen. */
export function cropLook(growth: number): { stage: CropStage; size: number } | null {
  if (growth <= 0.02) return null;
  if (growth < 0.34) return { stage: 'sprout', size: 0.8 + growth * 1.1 };
  if (growth < 0.999) return { stage: 'young', size: 0.42 + growth * 0.56 };
  return { stage: 'ripe', size: 1 };
}

/** Verteilt die Pflanzen gleichmäßig auf neun Beete: drei Reihen nach y, darin drei Felder nach x. */
export function bedsOf(crops: readonly CropSpot[]): number[] {
  const beds = new Array<number>(crops.length).fill(0);
  const order = crops.map((_, i) => i).sort((a, b) => (crops[a]?.y ?? 0) - (crops[b]?.y ?? 0));
  for (let row = 0; row < 3; row += 1) {
    const line = order.slice(Math.round((order.length * row) / 3), Math.round((order.length * (row + 1)) / 3));
    line.sort((a, b) => (crops[a]?.x ?? 0) - (crops[b]?.x ?? 0));
    line.forEach((index, i) => { beds[index] = row * 3 + Math.min(2, Math.floor((i * 3) / line.length)); });
  }
  return beds;
}
