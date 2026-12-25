import type { BuildingState } from '../../core/contracts';
import type { StatusKind } from '../../assets/symbols';
import { SpritePool } from '../SpritePool';
import { forEachImage } from '../view';
import { outlineKey } from './buildingArt';
import type { Frame, Layers } from './scene';
import { fogAlpha } from './scene';

/** Höhe des Schilds auf dem Bildschirm bleibt gleich, nur ganz nah wächst es leicht mit. */
const sizeAt = (zoom: number): number => Math.max(0.95 / zoom, 0.62);

/** Genau ein Hinweis je Gebäude: Überfall vor Pause vor dem größten Hindernis. */
export function statusOf({ status, issue, paused }: BuildingState): StatusKind | null {
  if (issue === 'raided') return issue;
  if (paused || status === 'paused') return 'paused';
  return issue;
}

/** Kleine Pergamentschilder über Gebäuden, die Aufmerksamkeit brauchen. */
export class StatusLayer {
  private readonly pool: SpritePool;

  constructor(layers: Layers) {
    this.pool = new SpritePool(layers.overlay);
  }

  update(frame: Frame): void {
    const { state: { settlement, map }, view, store, fog, time } = frame;
    this.pool.begin();
    const scale = sizeAt(view.zoom);
    for (const building of settlement.buildings) {
      const kind = statusOf(building);
      if (!kind) continue;
      const centerX = building.x + building.size / 2;
      const centerY = building.y + building.size / 2;
      const alpha = fogAlpha(Math.max(fog.level(centerX, centerY), fog.level(building.door.x, building.door.y)));
      const art = store.get(`status/${kind}`);
      if (!art || alpha < 0.01) continue;
      const top = store.get(outlineKey(building))?.top ?? building.size * 40;
      const lively = kind === 'raided' ? 2.4 : 1;
      const bob = Math.sin(time * 2.1 * lively + building.id) * 1.6 * lively * scale;
      forEachImage(map, centerX, centerY, view, 320, (x, y) => {
        const icon = this.pool.frame(art, 0, x, y - top - 3 * scale - Math.abs(bob), scale, 0);
        if (icon) icon.alpha = alpha;
      });
    }
    this.pool.end();
  }
}
